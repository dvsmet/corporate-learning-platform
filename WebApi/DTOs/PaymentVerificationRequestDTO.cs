namespace LearningPlatformAPI.DTOs
{
    // Запрос на проверку платежа по заказу
    public class PaymentVerificationRequestDTO
    {
        // ID заказа для проверки
        public int OrderId { get; set; }

        // Номер счета для проверки в Tinkoff
        public string AccountNumber { get; set; } = string.Empty;

        // Дата начала периода для проверки (опционально, по умолчанию - дата создания заказа)
        public DateTime? From { get; set; }

        // Дата окончания периода для проверки (опционально, по умолчанию - текущая дата)
        public DateTime? To { get; set; }

        // Ключевые слова для поиска в описании платежа (опционально)
        public List<string>? DescriptionKeywords { get; set; }
    }
}

