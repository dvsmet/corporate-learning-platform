using TinkoffPaymentGateway.Models;

namespace TinkoffPaymentGateway.Services
{
    // Сервис для проверки платежей через Tinkoff API
    public interface IPaymentVerificationService
    {
        // Найти платежи по счету за период, соответствующие указанной сумме и описанию
        // returns - Список найденных операций, соответствующих критериям
        Task<List<Operation>> FindMatchingPaymentsAsync(
            string accountNumber, // Номер счета для проверки
            DateTime from, // Дата начала периода
            DateTime to, // Дата окончания периода
            decimal expectedAmount, // Ожидаемая сумма платежа
            List<string>? descriptionKeywords = null, // Ключевые слова для поиска в описании платежа
            CancellationToken cancellationToken = default); // Токен отмены

        // Проверить, есть ли платеж на указанную сумму в указанный период
        // returns - Результат проверки с информацией о найденных платежах
        Task<PaymentVerificationResult> VerifyPaymentAsync(
            string accountNumber,
            DateTime from,
            DateTime to,
            decimal expectedAmount,
            List<string>? descriptionKeywords = null,
            CancellationToken cancellationToken = default);
    }
}

