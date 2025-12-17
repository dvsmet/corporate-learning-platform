using TinkoffPaymentGateway.Models;

namespace TinkoffPaymentGateway.Services
{
    // Сервис для работы с Tinkoff Sandbox API
    public interface ITinkoffSandboxService
    {
        // Получить выписку по счету за период
        // returns - Выписка по счету
        Task<StatementResponse> GetStatementAsync(
            string accountNumber, // Номер счета (20 или 22 цифры)
            DateTime from, // Дата начала периода
            DateTime? to = null, // Дата окончания периода
            CancellationToken cancellationToken = default); // Токен отмены

        // Получить выписку по счету за период с обработкой ошибок
        // returns - Результат запроса с данными или ошибкой
        Task<TinkoffApiResult<StatementResponse>> GetStatementWithErrorHandlingAsync(
            string accountNumber,
            DateTime from,
            DateTime? to = null,
            CancellationToken cancellationToken = default);

        // Получить все операции по счету за период (с пагинацией)
        // returns - Список всех операций
        Task<List<Operation>> GetAllOperationsAsync(
            string accountNumber,
            DateTime from,
            DateTime? to = null,
            CancellationToken cancellationToken = default);
    }
}

