namespace LearningPlatformAPI.DTOs
{
    public class PaymentInitResponseDTO
    {
        public bool Success { get; set; }
        public string? TerminalKey { get; set; }
        public long? PaymentId { get; set; }
        public string? OrderId { get; set; }
        public int? Amount { get; set; }
        public string? Status { get; set; }
        public string? PaymentURL { get; set; }
        public string? ErrorCode { get; set; }
        public string? Message { get; set; }
    }
}
