using TinkoffPaymentGateway.Models;

namespace TinkoffPaymentGateway.Exceptions
{
    // Исключение при работе с Tinkoff API
    public class TinkoffApiException : Exception
    {
        public ErrorResponse? Error { get; }
        public int StatusCode { get; }
        public string? RequestId { get; }

        public TinkoffApiException(string message, ErrorResponse? error = null, int statusCode = 0, string? requestId = null)
            : base(message)
        {
            Error = error;
            StatusCode = statusCode;
            RequestId = requestId;
        }

        public override string ToString()
        {
            var errorInfo = Error != null
                ? $"ErrorCode: {Error.ErrorCode}, ErrorId: {Error.ErrorId}, ErrorMessage: {Error.ErrorMessage}"
                : "No error details";
            
            return $"TinkoffApiException: {Message}, StatusCode: {StatusCode}, RequestId: {RequestId}, {errorInfo}";
        }
    }
}

