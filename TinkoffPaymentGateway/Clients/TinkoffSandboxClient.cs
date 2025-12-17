using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TinkoffPaymentGateway.Configuration;
using TinkoffPaymentGateway.Models;
using TinkoffPaymentGateway.Exceptions;

namespace TinkoffPaymentGateway.Clients
{
    // Реализация клиента для работы с Tinkoff Sandbox API
    public class TinkoffSandboxClient : ITinkoffSandboxClient
    {
        private readonly HttpClient _httpClient;
        private readonly TinkoffSandboxOptions _options;
        private readonly ILogger<TinkoffSandboxClient> _logger;
        private readonly JsonSerializerOptions _jsonOptions;

        public TinkoffSandboxClient(
            HttpClient httpClient,
            IOptions<TinkoffSandboxOptions> options,
            ILogger<TinkoffSandboxClient> logger)
        {
            _httpClient = httpClient;
            _options = options.Value;
            _logger = logger;

            // Настройка HttpClient
            _httpClient.BaseAddress = new Uri(_options.BaseUrl);
            _httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", _options.BearerToken);
            _httpClient.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            _httpClient.Timeout = TimeSpan.FromSeconds(_options.TimeoutSeconds);

            // Настройка JSON сериализации
            _jsonOptions = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
        }

        public async Task<StatementResponse> GetStatementAsync(
            string accountNumber,
            DateTime from,
            DateTime? to = null,
            string? cursor = null,
            CancellationToken cancellationToken = default)
        {
            var result = await GetStatementWithErrorHandlingAsync(accountNumber, from, to, cursor, cancellationToken);
            
            if (!result.IsSuccess)
            {
                var errorMessage = result.Error?.ErrorMessage ?? "Unknown error";
                var errorId = result.Error?.ErrorId ?? "Unknown";
                _logger.LogError("Tinkoff API error: {ErrorMessage}, ErrorId: {ErrorId}, RequestId: {RequestId}", 
                    errorMessage, errorId, result.RequestId);
                throw new TinkoffApiException(errorMessage, result.Error, result.StatusCode, result.RequestId);
            }

            return result.Data!;
        }

        public async Task<TinkoffApiResult<StatementResponse>> GetStatementWithErrorHandlingAsync(
            string accountNumber,
            DateTime from,
            DateTime? to = null,
            string? cursor = null,
            CancellationToken cancellationToken = default)
        {
            try
            {
                // Валидация номера счета
                if (string.IsNullOrWhiteSpace(accountNumber))
                {
                    throw new ArgumentException("Account number cannot be empty", nameof(accountNumber));
                }

                if (!System.Text.RegularExpressions.Regex.IsMatch(accountNumber, @"^(\d{20}|\d{22})$"))
                {
                    throw new ArgumentException(
                        $"Account number must be 20 or 22 digits, but was '{accountNumber}'", 
                        nameof(accountNumber));
                }

                // Формирование URL с параметрами
                var queryParams = new List<string>
                {
                    $"accountNumber={Uri.EscapeDataString(accountNumber)}",
                    $"from={from:yyyy-MM-ddTHH:mm:ss.fffZ}"
                };

                if (to.HasValue)
                {
                    queryParams.Add($"to={to.Value:yyyy-MM-ddTHH:mm:ss.fffZ}");
                }

                if (!string.IsNullOrWhiteSpace(cursor))
                {
                    queryParams.Add($"cursor={Uri.EscapeDataString(cursor)}");
                }

                var url = $"statement?{string.Join("&", queryParams)}";

                _logger.LogInformation("Requesting statement for account {AccountNumber} from {From} to {To}", 
                    accountNumber, from, to);

                var response = await _httpClient.GetAsync(url, cancellationToken);
                var requestId = response.Headers.GetValues("X-Request-Id").FirstOrDefault();

                var content = await response.Content.ReadAsStringAsync(cancellationToken);

                _logger.LogDebug("Response status: {StatusCode}, RequestId: {RequestId}, Content length: {Length}", 
                    response.StatusCode, requestId, content.Length);

                if (response.IsSuccessStatusCode)
                {
                    var statement = JsonSerializer.Deserialize<StatementResponse>(content, _jsonOptions);
                    if (statement == null)
                    {
                        _logger.LogError("Failed to deserialize response. RequestId: {RequestId}", requestId);
                        return TinkoffApiResult<StatementResponse>.Failure(
                            new ErrorResponse
                            {
                                ErrorCode = "DESERIALIZATION_ERROR",
                                ErrorMessage = "Failed to deserialize response",
                                ErrorId = requestId ?? "Unknown"
                            },
                            (int)response.StatusCode,
                            requestId);
                    }

                    return TinkoffApiResult<StatementResponse>.Success(statement, (int)response.StatusCode, requestId);
                }
                else
                {
                    // Попытка десериализовать ошибку
                    ErrorResponse? error = null;
                    try
                    {
                        error = JsonSerializer.Deserialize<ErrorResponse>(content, _jsonOptions);
                    }
                    catch (JsonException ex)
                    {
                        _logger.LogWarning(ex, "Failed to deserialize error response. RequestId: {RequestId}", requestId);
                        error = new ErrorResponse
                        {
                            ErrorCode = "UNKNOWN_ERROR",
                            ErrorMessage = $"HTTP {(int)response.StatusCode}: {response.ReasonPhrase}",
                            ErrorId = requestId ?? "Unknown"
                        };
                    }

                    _logger.LogError(
                        "Tinkoff API error: StatusCode={StatusCode}, ErrorCode={ErrorCode}, ErrorMessage={ErrorMessage}, ErrorId={ErrorId}, RequestId={RequestId}",
                        response.StatusCode,
                        error?.ErrorCode,
                        error?.ErrorMessage,
                        error?.ErrorId,
                        requestId);

                    return TinkoffApiResult<StatementResponse>.Failure(
                        error ?? new ErrorResponse
                        {
                            ErrorCode = "UNKNOWN_ERROR",
                            ErrorMessage = $"HTTP {(int)response.StatusCode}: {response.ReasonPhrase}",
                            ErrorId = requestId ?? "Unknown"
                        },
                        (int)response.StatusCode,
                        requestId);
                }
            }
            catch (HttpRequestException ex)
            {
                _logger.LogError(ex, "HTTP request exception");
                return TinkoffApiResult<StatementResponse>.Failure(
                    new ErrorResponse
                    {
                        ErrorCode = "HTTP_ERROR",
                        ErrorMessage = ex.Message,
                        ErrorId = "Unknown"
                    },
                    0,
                    null);
            }
            catch (TaskCanceledException ex) when (ex.InnerException is TimeoutException)
            {
                _logger.LogError(ex, "Request timeout");
                return TinkoffApiResult<StatementResponse>.Failure(
                    new ErrorResponse
                    {
                        ErrorCode = "TIMEOUT",
                        ErrorMessage = "Request timeout",
                        ErrorId = "Unknown"
                    },
                    0,
                    null);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unexpected error");
                return TinkoffApiResult<StatementResponse>.Failure(
                    new ErrorResponse
                    {
                        ErrorCode = "UNEXPECTED_ERROR",
                        ErrorMessage = ex.Message,
                        ErrorId = "Unknown"
                    },
                    0,
                    null);
            }
        }
    }
}

