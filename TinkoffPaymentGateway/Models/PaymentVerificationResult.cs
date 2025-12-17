using System.Text.Json.Serialization;

namespace TinkoffPaymentGateway.Models
{
    // Результат проверки платежа
    public class PaymentVerificationResult
    {
        // Платеж найден
        [JsonPropertyName("isPaymentFound")]
        public bool IsPaymentFound { get; set; }

        // Найденные операции, соответствующие критериям
        [JsonPropertyName("matchingOperations")]
        public List<Operation> MatchingOperations { get; set; } = new();

        // Общая сумма найденных платежей
        [JsonPropertyName("totalAmount")]
        public decimal TotalAmount { get; set; }

        // Количество найденных операций
        [JsonPropertyName("operationsCount")]
        public int OperationsCount => MatchingOperations.Count;

        // Сообщение о результате проверки
        [JsonPropertyName("message")]
        public string? Message { get; set; }

        // Информация об ошибке (если была)
        [JsonPropertyName("error")]
        public ErrorResponse? Error { get; set; }

        // RequestId для логирования
        [JsonPropertyName("requestId")]
        public string? RequestId { get; set; }
    }
}

