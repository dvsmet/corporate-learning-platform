using Microsoft.Extensions.Logging;
using TinkoffPaymentGateway.Clients;
using TinkoffPaymentGateway.Models;

namespace TinkoffPaymentGateway.Services
{
    // Реализация сервиса для проверки платежей через Tinkoff API
    public class PaymentVerificationService : IPaymentVerificationService
    {
        private readonly ITinkoffSandboxClient _tinkoffClient;
        private readonly ILogger<PaymentVerificationService> _logger;

        // Допустимая погрешность при сравнении сумм (в рублях)
        private const decimal AmountTolerance = 0.01m;

        public PaymentVerificationService(
            ITinkoffSandboxClient tinkoffClient,
            ILogger<PaymentVerificationService> logger)
        {
            _tinkoffClient = tinkoffClient;
            _logger = logger;
        }

        public async Task<List<Operation>> FindMatchingPaymentsAsync(
            string accountNumber,
            DateTime from,
            DateTime to,
            decimal expectedAmount,
            List<string>? descriptionKeywords = null,
            CancellationToken cancellationToken = default)
        {
            try
            {
                // Для проверки платежей не нужна полная пагинация - достаточно проверить первую страницу
                // Если платеж не найден на первой странице, можно расширить поиск
                var statementResult = await _tinkoffClient.GetStatementWithErrorHandlingAsync(
                    accountNumber,
                    from,
                    to,
                    null,
                    cancellationToken);

                if (!statementResult.IsSuccess)
                {
                    _logger.LogError(
                        "Failed to get statement: ErrorCode={ErrorCode}, ErrorMessage={ErrorMessage}",
                        statementResult.Error?.ErrorCode,
                        statementResult.Error?.ErrorMessage);
                    throw new Exceptions.TinkoffApiException(
                        statementResult.Error?.ErrorMessage ?? "Failed to get statement",
                        statementResult.Error,
                        statementResult.StatusCode,
                        statementResult.RequestId);
                }

                var operations = statementResult.Data?.Operations ?? new List<Operation>();

                // Логируем все найденные операции для отладки
                if (operations.Any())
                {
                    _logger.LogInformation(
                        "Found {Count} operations in statement. Operation amounts: {Amounts}",
                        operations.Count,
                        string.Join(", ", operations
                            .Where(op => op.OperationAmount.HasValue)
                            .Select(op => $"{op.OperationAmount:F2} ₽")));
                }

                // Фильтруем операции по критериям
                var matchingOperations = operations
                    .Where(op => IsMatchingOperation(op, expectedAmount, descriptionKeywords))
                    .ToList();

                _logger.LogInformation(
                    "Found {Count} matching operations out of {Total} for expected amount {Amount} on first page",
                    matchingOperations.Count,
                    operations.Count,
                    expectedAmount);

                // Если на первой странице не нашли, но есть еще страницы, можно продолжить поиск
                // Но для большинства случаев первой страницы достаточно
                if (!matchingOperations.Any() && !string.IsNullOrWhiteSpace(statementResult.Data?.NextCursor))
                {
                    _logger.LogInformation(
                        "Payment not found on first page, but more pages available. Consider expanding search if needed.");
                }

                return matchingOperations;
            }
            catch (Exceptions.TinkoffApiException ex)
            {
                _logger.LogError(ex, "Error while finding matching payments");
                throw;
            }
        }

        public async Task<PaymentVerificationResult> VerifyPaymentAsync(
            string accountNumber,
            DateTime from,
            DateTime to,
            decimal expectedAmount,
            List<string>? descriptionKeywords = null,
            CancellationToken cancellationToken = default)
        {
            try
            {
                // Получаем выписку для формирования детального сообщения
                var statementResult = await _tinkoffClient.GetStatementWithErrorHandlingAsync(
                    accountNumber,
                    from,
                    to,
                    null,
                    cancellationToken);

                var matchingOperations = await FindMatchingPaymentsAsync(
                    accountNumber,
                    from,
                    to,
                    expectedAmount,
                    descriptionKeywords,
                    cancellationToken);

                var totalAmount = matchingOperations
                    .Where(op => op.OperationAmount.HasValue)
                    .Sum(op => op.OperationAmount!.Value);

                // Формируем детальное сообщение
                string message;
                if (matchingOperations.Any())
                {
                    message = $"Найдено {matchingOperations.Count} платеж(ей) на общую сумму {totalAmount:F2}";
                }
                else
                {
                    var operations = statementResult.IsSuccess && statementResult.Data?.Operations != null
                        ? statementResult.Data.Operations
                        : new List<Operation>();
                    
                    var foundAmounts = operations
                        .Where(op => op.OperationAmount.HasValue)
                        .Select(op => op.OperationAmount!.Value)
                        .Distinct()
                        .OrderBy(a => a)
                        .ToList();

                    if (foundAmounts.Any())
                    {
                        message = $"Платеж на сумму {expectedAmount:F2} не найден за указанный период.\n\n" +
                                 $"В выписке найдены операции на суммы: {string.Join(", ", foundAmounts.Select(a => $"{a:F2} ₽"))}.\n\n" +
                                 $"В песочнице Tinkoff всегда возвращаются одинаковые тестовые данные ( 484.5 ₽).";
                    }
                    else
                    {
                        message = $"Платеж на сумму {expectedAmount:F2} не найден за указанный период.\n\n" +
                                 $"В выписке не найдено операций за указанный период.";
                    }
                }

                var result = new PaymentVerificationResult
                {
                    IsPaymentFound = matchingOperations.Any(),
                    MatchingOperations = matchingOperations,
                    TotalAmount = totalAmount,
                    Message = message
                };

                return result;
            }
            catch (Exceptions.TinkoffApiException ex)
            {
                _logger.LogError(
                    "Tinkoff API error during payment verification: ErrorId={ErrorId}, RequestId={RequestId}",
                    ex.Error?.ErrorId,
                    ex.RequestId);

                return new PaymentVerificationResult
                {
                    IsPaymentFound = false,
                    Error = ex.Error,
                    RequestId = ex.RequestId,
                    Message = $"Ошибка при проверке платежа: {ex.Error?.ErrorMessage ?? ex.Message}"
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unexpected error during payment verification");

                return new PaymentVerificationResult
                {
                    IsPaymentFound = false,
                    Message = $"Неожиданная ошибка при проверке платежа: {ex.Message}"
                };
            }
        }

        // Проверяет, соответствует ли операция критериям поиска
        private bool IsMatchingOperation(
            Operation operation,
            decimal expectedAmount,
            List<string>? descriptionKeywords)
        {
            // Проверка суммы
            if (!operation.OperationAmount.HasValue)
                return false;

            var operationAmount = operation.OperationAmount.Value;
            var amountMatches = Math.Abs(operationAmount - expectedAmount) <= AmountTolerance;

            if (!amountMatches)
                return false;

            // Проверка типа операции (должна быть кредитовая - поступление)
            if (operation.TypeOfOperation != "Сredit" && operation.TypeOfOperation != "Credit")
                return false;

            // Проверка статуса (должна быть завершенная транзакция)
            if (operation.OperationStatus != "Transaction")
                return false;

            // Проверка ключевых слов в описании (если указаны)
            if (descriptionKeywords != null && descriptionKeywords.Any())
            {
                var description = (operation.Description ?? "") + " " + (operation.PayPurpose ?? "");
                var descriptionLower = description.ToLowerInvariant();

                var hasKeywords = descriptionKeywords
                    .Any(keyword => descriptionLower.Contains(keyword.ToLowerInvariant()));

                if (!hasKeywords)
                    return false;
            }

            return true;
        }
    }
}

