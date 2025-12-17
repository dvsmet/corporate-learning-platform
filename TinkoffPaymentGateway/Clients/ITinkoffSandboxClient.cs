using TinkoffPaymentGateway.Models;

namespace TinkoffPaymentGateway.Clients
{
    // Клиент для работы с Tinkoff Sandbox API
    public interface ITinkoffSandboxClient
    {
        // Получить выписку по счету клиента за определенный период
        // returns - Выписка по счету
        Task<StatementResponse> GetStatementAsync(
            string accountNumber, // Номер счета (20 или 22 цифры)
            DateTime from, // Дата начала периода (ISO 8601)
            DateTime? to = null, // Дата окончания периода (ISO 8601, опционально)
            string? cursor = null, // Курсор для пагинации (опционально)
            CancellationToken cancellationToken = default); // Токен отмены

        // Получить выписку по счету клиента за определенный период (с обработкой ошибок)
        // returns - Результат запроса с данными или ошибкой
        Task<TinkoffApiResult<StatementResponse>> GetStatementWithErrorHandlingAsync(
            string accountNumber,
            DateTime from,
            DateTime? to = null,
            string? cursor = null,
            CancellationToken cancellationToken = default);
    }
}

