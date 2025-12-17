using TinkoffPaymentGateway.Models;

namespace LearningPlatformAPI.DTOs
{
    // Ответ на запрос проверки платежа
    public class PaymentVerificationResponseDTO
    {
        public bool IsPaymentFound { get; set; }
        public int OperationsCount { get; set; }
        public decimal TotalAmount { get; set; }
        public decimal ExpectedAmount { get; set; }
        public string? Message { get; set; }
        public ErrorResponse? Error { get; set; }
        public string? RequestId { get; set; }
    }
}

