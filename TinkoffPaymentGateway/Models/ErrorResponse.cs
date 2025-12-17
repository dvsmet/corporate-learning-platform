using System.Text.Json.Serialization;

namespace TinkoffPaymentGateway.Models
{
    // Ответ с ошибкой от Tinkoff API
    public class ErrorResponse
    {
        [JsonPropertyName("errorCode")]
        public string? ErrorCode { get; set; }

        [JsonPropertyName("errorDetails")]
        public ErrorDetails? ErrorDetails { get; set; }

        [JsonPropertyName("errorId")]
        public string? ErrorId { get; set; }

        [JsonPropertyName("errorMessage")]
        public string? ErrorMessage { get; set; }
    }

    // Детали ошибки
    public class ErrorDetails
    {
        [JsonPropertyName("value")]
        public string? Value { get; set; }
    }
}

