using TinkoffPaymentGateway.Services;
using TinkoffPaymentGateway.Exceptions;

namespace TinkoffPaymentGateway.Examples
{
    // Примеры использования Tinkoff Sandbox микросервиса
    public class UsageExample
    {
        private readonly ITinkoffSandboxService _tinkoffService;

        public UsageExample(ITinkoffSandboxService tinkoffService)
        {
            _tinkoffService = tinkoffService;
        }

        // Пример 1: Получение выписки с обработкой исключений
        public async Task Example1_GetStatementWithExceptionHandling()
        {
            try
            {
                var accountNumber = "40702810110011000000";
                var from = DateTime.UtcNow.AddDays(-30);
                var to = DateTime.UtcNow;

                var statement = await _tinkoffService.GetStatementAsync(accountNumber, from, to);

                Console.WriteLine($"Balance Begin: {statement.Balances?.BalanceBegin}");
                Console.WriteLine($"Balance End: {statement.Balances?.BalanceEnd}");
                Console.WriteLine($"Operations Count: {statement.Operations?.Count ?? 0}");
            }
            catch (TinkoffApiException ex)
            {
                // Ошибка содержит всю необходимую информацию для логирования
                Console.WriteLine($"Error: {ex.Error?.ErrorMessage}");
                Console.WriteLine($"ErrorId: {ex.Error?.ErrorId}");
                Console.WriteLine($"RequestId: {ex.RequestId}");
                Console.WriteLine($"StatusCode: {ex.StatusCode}");
            }
        }

        // Пример 2: Получение выписки с безопасной обработкой ошибок (без исключений)
        public async Task Example2_GetStatementWithErrorHandling()
        {
            var accountNumber = "40702810110011000000";
            var from = DateTime.UtcNow.AddDays(-30);
            var to = DateTime.UtcNow;

            var result = await _tinkoffService.GetStatementWithErrorHandlingAsync(accountNumber, from, to);

            if (result.IsSuccess)
            {
                Console.WriteLine($"Success! Operations: {result.Data?.Operations?.Count ?? 0}");
            }
            else
            {
                // Логирование для поддержки Tinkoff
                Console.WriteLine($"Error: {result.Error?.ErrorMessage}");
                Console.WriteLine($"ErrorId: {result.Error?.ErrorId}"); // Для поддержки Tinkoff
                Console.WriteLine($"RequestId: {result.RequestId}"); // Для поддержки Tinkoff
                Console.WriteLine($"StatusCode: {result.StatusCode}");
            }
        }

        // Пример 3: Получение всех операций с автоматической пагинацией
        public async Task Example3_GetAllOperations()
        {
            try
            {
                var accountNumber = "40702810110011000000";
                var from = DateTime.UtcNow.AddDays(-30);
                var to = DateTime.UtcNow;

                var operations = await _tinkoffService.GetAllOperationsAsync(accountNumber, from, to);

                Console.WriteLine($"Total operations: {operations.Count}");

                foreach (var operation in operations)
                {
                    Console.WriteLine($"Operation: {operation.OperationId}, Amount: {operation.OperationAmount}, Date: {operation.OperationDate}");
                }
            }
            catch (TinkoffApiException ex)
            {
                Console.WriteLine($"Error: {ex.Error?.ErrorMessage}");
                Console.WriteLine($"ErrorId: {ex.Error?.ErrorId}");
                Console.WriteLine($"RequestId: {ex.RequestId}");
            }
        }

        // Пример 4: Обработка различных типов ошибок
        public async Task Example4_ErrorHandling()
        {
            // Неправильный номер счета (валидация на стороне клиента)
            try
            {
                var result = await _tinkoffService.GetStatementWithErrorHandlingAsync("123", DateTime.UtcNow);
            }
            catch (ArgumentException ex)
            {
                Console.WriteLine($"Validation error: {ex.Message}");
            }

            // Правильный формат, но возможна ошибка от API
            var result2 = await _tinkoffService.GetStatementWithErrorHandlingAsync(
                "40702810110011000000",
                DateTime.UtcNow);

            if (!result2.IsSuccess)
            {
                switch (result2.StatusCode)
                {
                    case 400:
                        Console.WriteLine("Bad Request - проверьте формат данных");
                        break;
                    case 401:
                        Console.WriteLine("Unauthorized - проверьте токен");
                        break;
                    case 403:
                        Console.WriteLine("Forbidden - проверьте доступы");
                        // Важно: логируйте errorId и RequestId для поддержки Tinkoff
                        Console.WriteLine($"ErrorId: {result2.Error?.ErrorId}, RequestId: {result2.RequestId}");
                        break;
                    default:
                        Console.WriteLine($"Unexpected error: {result2.StatusCode}");
                        break;
                }
            }
        }
    }
}

