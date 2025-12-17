namespace TinkoffPaymentGateway.Models
{
    // Результат выполнения запроса к Tinkoff API
    // typeparam name="T" - Тип данных успешного ответа
    public class TinkoffApiResult<T>
    {
        // Успешный результат
        public bool IsSuccess => Error == null && Data != null;

        // Данные ответа
        public T? Data { get; set; }

        // Информация об ошибке
        public ErrorResponse? Error { get; set; }

        // HTTP статус код
        public int StatusCode { get; set; }

        // X-Request-Id из заголовков ответа
        public string? RequestId { get; set; }

        // Создать успешный результат
        public static TinkoffApiResult<T> Success(T data, int statusCode = 200, string? requestId = null)
        {
            return new TinkoffApiResult<T>
            {
                Data = data,
                StatusCode = statusCode,
                RequestId = requestId
            };
        }

        // Создать результат с ошибкой
        public static TinkoffApiResult<T> Failure(ErrorResponse error, int statusCode, string? requestId = null)
        {
            return new TinkoffApiResult<T>
            {
                Error = error,
                StatusCode = statusCode,
                RequestId = requestId
            };
        }
    }
}

