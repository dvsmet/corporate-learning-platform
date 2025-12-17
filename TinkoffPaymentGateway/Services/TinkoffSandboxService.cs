using Microsoft.Extensions.Logging;
using TinkoffPaymentGateway.Clients;
using TinkoffPaymentGateway.Models;

namespace TinkoffPaymentGateway.Services
{
    // Реализация сервиса для работы с Tinkoff Sandbox API
    public class TinkoffSandboxService : ITinkoffSandboxService
    {
        private readonly ITinkoffSandboxClient _client;
        private readonly ILogger<TinkoffSandboxService> _logger;

        public TinkoffSandboxService(
            ITinkoffSandboxClient client,
            ILogger<TinkoffSandboxService> logger)
        {
            _client = client;
            _logger = logger;
        }

        public async Task<StatementResponse> GetStatementAsync(
            string accountNumber,
            DateTime from,
            DateTime? to = null,
            CancellationToken cancellationToken = default)
        {
            return await _client.GetStatementAsync(accountNumber, from, to, null, cancellationToken);
        }

        public async Task<TinkoffApiResult<StatementResponse>> GetStatementWithErrorHandlingAsync(
            string accountNumber,
            DateTime from,
            DateTime? to = null,
            CancellationToken cancellationToken = default)
        {
            return await _client.GetStatementWithErrorHandlingAsync(accountNumber, from, to, null, cancellationToken);
        }

        public async Task<List<Operation>> GetAllOperationsAsync(
            string accountNumber,
            DateTime from,
            DateTime? to = null,
            CancellationToken cancellationToken = default)
        {
            var allOperations = new List<Operation>();
            string? cursor = null;
            var previousCursors = new HashSet<string>(); // Для защиты от зацикливания
            const int maxIterations = 100;
            int iteration = 0;

            do
            {
                iteration++;
                
                // Защита от бесконечного цикла
                if (iteration > maxIterations)
                {
                    _logger.LogWarning(
                        "Reached maximum iterations ({MaxIterations}) for pagination. Stopping to prevent infinite loop.",
                        maxIterations);
                    break;
                }

                // Проверка на повторяющийся cursor (защита от зацикливания)
                if (!string.IsNullOrWhiteSpace(cursor))
                {
                    if (previousCursors.Contains(cursor))
                    {
                        _logger.LogWarning(
                            "Detected duplicate cursor '{Cursor}'. Stopping pagination to prevent infinite loop.",
                            cursor);
                        break;
                    }
                    previousCursors.Add(cursor);
                }

                var result = await _client.GetStatementWithErrorHandlingAsync(
                    accountNumber,
                    from,
                    to,
                    cursor,
                    cancellationToken);

                if (!result.IsSuccess)
                {
                    _logger.LogError(
                        "Failed to get statement: ErrorCode={ErrorCode}, ErrorMessage={ErrorMessage}, ErrorId={ErrorId}, RequestId={RequestId}",
                        result.Error?.ErrorCode,
                        result.Error?.ErrorMessage,
                        result.Error?.ErrorId,
                        result.RequestId);
                    throw new Exceptions.TinkoffApiException(
                        result.Error?.ErrorMessage ?? "Failed to get statement",
                        result.Error,
                        result.StatusCode,
                        result.RequestId);
                }

                if (result.Data?.Operations != null)
                {
                    allOperations.AddRange(result.Data.Operations);
                }

                var newCursor = result.Data?.NextCursor;
                
                // Если cursor не изменился или пустой, прекращаем пагинацию
                if (string.IsNullOrWhiteSpace(newCursor) || newCursor == cursor)
                {
                    break;
                }

                cursor = newCursor;
            } while (!string.IsNullOrWhiteSpace(cursor));

            _logger.LogInformation(
                "Retrieved {Count} operations for account {AccountNumber} in {Iterations} iterations",
                allOperations.Count,
                accountNumber,
                iteration);

            return allOperations;
        }
    }
}

