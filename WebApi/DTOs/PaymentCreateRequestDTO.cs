namespace LearningPlatformAPI.DTOs
{
    public class PaymentCreateRequestDTO
    {
        public int OrderId { get; set; }
        public decimal Amount { get; set; }
        public string? Description { get; set; }
    }
}
