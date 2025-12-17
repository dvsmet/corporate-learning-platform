namespace LearningPlatformAPI.DTOs
{
    public class PaymentNotificationDTO
    {
        public string? TerminalKey { get; set; }
        public long? PaymentId { get; set; }
        public string? OrderId { get; set; }
        public int? Amount { get; set; }
        public string? Status { get; set; }
        public string? Token { get; set; }
    }
}
