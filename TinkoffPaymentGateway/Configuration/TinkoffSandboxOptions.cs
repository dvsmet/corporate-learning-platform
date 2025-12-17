namespace TinkoffPaymentGateway.Configuration
{
    // Настройки для подключения к Tinkoff Sandbox API
    public class TinkoffSandboxOptions
    {
        // Базовый URL API песочницы
        public string BaseUrl { get; set; } = "https://business.tbank.ru/openapi/sandbox/api/v1/";

        // Токен для авторизации в песочнице
        public string BearerToken { get; set; } = "TBankSandboxToken";

        // Таймаут запросов в секундах
        public int TimeoutSeconds { get; set; } = 30;
    }
}

