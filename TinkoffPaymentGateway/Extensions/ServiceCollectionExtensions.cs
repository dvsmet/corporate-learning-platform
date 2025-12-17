using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using TinkoffPaymentGateway.Configuration;
using TinkoffPaymentGateway.Clients;
using TinkoffPaymentGateway.Services;

namespace TinkoffPaymentGateway.Extensions
{
    // Методы расширения для регистрации сервисов Tinkoff Payment Gateway
    public static class ServiceCollectionExtensions
    {
        // Добавить сервисы Tinkoff Sandbox API
        // returns - Коллекция сервисов
        public static IServiceCollection AddTinkoffSandbox(
            this IServiceCollection services, // Коллекция сервисов
            Action<TinkoffSandboxOptions>? configureOptions = null) // Действие для настройки опций
        {
            // Регистрация опций конфигурации
            if (configureOptions != null)
            {
                services.Configure(configureOptions);
            }
            else
            {
                services.Configure<TinkoffSandboxOptions>(options =>
                {
                    options.BaseUrl = "https://business.tbank.ru/openapi/sandbox/api/v1/";
                    options.BearerToken = "TBankSandboxToken";
                    options.TimeoutSeconds = 30;
                });
            }

            // Регистрация HttpClient для клиента
            services.AddHttpClient<ITinkoffSandboxClient, TinkoffSandboxClient>((serviceProvider, client) =>
            {
                var options = serviceProvider.GetRequiredService<IOptions<TinkoffSandboxOptions>>().Value;
                // Базовая настройка будет выполнена в конструкторе TinkoffSandboxClient
            });

            // Регистрация сервисов
            services.AddScoped<ITinkoffSandboxService, TinkoffSandboxService>();
            services.AddScoped<IPaymentVerificationService, PaymentVerificationService>();

            return services;
        }

        // Добавить сервисы Tinkoff Sandbox API с использованием конфигурации из IConfiguration
        // returns - Коллекция сервисов
        public static IServiceCollection AddTinkoffSandbox(
            this IServiceCollection services, // Коллекция сервисов
            Microsoft.Extensions.Configuration.IConfiguration configuration, // Конфигурация
            string sectionName = "TinkoffSandbox") // Имя секции конфигурации (по умолчанию "TinkoffSandbox")
        {
            services.Configure<TinkoffSandboxOptions>(configuration.GetSection(sectionName));
            
            services.AddHttpClient<ITinkoffSandboxClient, TinkoffSandboxClient>();
            services.AddScoped<ITinkoffSandboxService, TinkoffSandboxService>();
            services.AddScoped<IPaymentVerificationService, PaymentVerificationService>();

            return services;
        }
    }
}

