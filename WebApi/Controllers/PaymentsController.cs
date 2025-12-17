using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TinkoffPaymentGateway.Services;
using TinkoffPaymentGateway.Exceptions;
using LearningPlatformAPI.Data;
using LearningPlatformAPI.DTOs;
using LearningPlatformAPI.Services;
using LearningPlatformAPI.Models;

namespace LearningPlatformAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class PaymentsController : ControllerBase
    {
        private readonly ITinkoffSandboxService _tinkoffService;
        private readonly IPaymentVerificationService _paymentVerificationService;
        private readonly LearningPlatformContext _context;
        private readonly CourseAccessService _courseAccessService;
        private readonly ILogger<PaymentsController> _logger;

        public PaymentsController(
            ITinkoffSandboxService tinkoffService,
            IPaymentVerificationService paymentVerificationService,
            LearningPlatformContext context,
            CourseAccessService courseAccessService,
            ILogger<PaymentsController> logger)
        {
            _tinkoffService = tinkoffService;
            _paymentVerificationService = paymentVerificationService;
            _context = context;
            _courseAccessService = courseAccessService;
            _logger = logger;
        }

        // Получить выписку по счету за период
        // returns - Выписка по счету
        [HttpGet("statement")]
        public async Task<IActionResult> GetStatement(
            [FromQuery] string accountNumber, // Номер счета (20 или 22 цифры)
            [FromQuery] DateTime from, // Дата начала периода (ISO 8601, например: 2024-04-26T21:00:00.000Z)
            [FromQuery] DateTime? to = null) // Дата окончания периода (ISO 8601, опционально)
        {
            try
            {
                var statement = await _tinkoffService.GetStatementAsync(accountNumber, from, to);
                return Ok(statement);
            }
            catch (TinkoffApiException ex)
            {
                _logger.LogError(
                    "Tinkoff API error: ErrorCode={ErrorCode}, ErrorMessage={ErrorMessage}, ErrorId={ErrorId}, RequestId={RequestId}",
                    ex.Error?.ErrorCode,
                    ex.Error?.ErrorMessage,
                    ex.Error?.ErrorId,
                    ex.RequestId);

                return StatusCode(ex.StatusCode, new
                {
                    error = ex.Error,
                    requestId = ex.RequestId,
                    message = ex.Message
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        // Получить выписку по счету за период (с безопасной обработкой ошибок)
        // returns - Результат запроса с данными или ошибкой
        [HttpGet("statement-safe")]
        public async Task<IActionResult> GetStatementSafe(
            [FromQuery] string accountNumber,
            [FromQuery] DateTime from,
            [FromQuery] DateTime? to = null)
        {
            var result = await _tinkoffService.GetStatementWithErrorHandlingAsync(accountNumber, from, to);

            if (result.IsSuccess)
            {
                return Ok(result.Data);
            }

            // Логирование errorId и X-Request-Id для поддержки Tinkoff
            _logger.LogError(
                "Tinkoff API error: ErrorCode={ErrorCode}, ErrorMessage={ErrorMessage}, ErrorId={ErrorId}, RequestId={RequestId}",
                result.Error?.ErrorCode,
                result.Error?.ErrorMessage,
                result.Error?.ErrorId,
                result.RequestId);

            return StatusCode(result.StatusCode, new
            {
                error = result.Error,
                requestId = result.RequestId
            });
        }

        // Получить все операции по счету за период (с автоматической пагинацией
        // returns - Список всех операций
        [HttpGet("operations")]
        public async Task<IActionResult> GetAllOperations(
            [FromQuery] string accountNumber,
            [FromQuery] DateTime from,
            [FromQuery] DateTime? to = null)
        {
            try
            {
                var operations = await _tinkoffService.GetAllOperationsAsync(accountNumber, from, to);
                return Ok(new { operations, count = operations.Count });
            }
            catch (TinkoffApiException ex)
            {
                _logger.LogError(
                    "Tinkoff API error: ErrorCode={ErrorCode}, ErrorMessage={ErrorMessage}, ErrorId={ErrorId}, RequestId={RequestId}",
                    ex.Error?.ErrorCode,
                    ex.Error?.ErrorMessage,
                    ex.Error?.ErrorId,
                    ex.RequestId);

                return StatusCode(ex.StatusCode, new
                {
                    error = ex.Error,
                    requestId = ex.RequestId,
                    message = ex.Message
                });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        // POST api/Payments/init/{orderId}
        [HttpPost("init/{orderId}")]
        public IActionResult InitPayment(int orderId)
        {
            return StatusCode(410, new { message = "410" });
        }

        // POST api/Payments/create
        [HttpPost("create")]
        public IActionResult CreatePayment()
        {
            return StatusCode(410, new { message = "410" });
        }

        // GET api/Payments/status/{id}
        [HttpGet("status/{id}")]
        public IActionResult GetStatus(string id)
        {
            return StatusCode(410, new { message = "410" });
        }

        // Проверить платеж по заказу через Tinkoff API (только для админов)
        // request - Данные для проверки платежа
        // returns - Результат проверки платежа
        [HttpPost("verify")]
        public async Task<IActionResult> VerifyPayment([FromBody] PaymentVerificationRequestDTO request)
        {
            // Проверка прав доступа (админ)
            if (!Request.Headers.TryGetValue("X-User-Id", out var uidVals) || 
                !int.TryParse(uidVals.FirstOrDefault(), out var userId))
            {
                return Forbid("X-User-Id header required");
            }

            var user = await _context.Users.FindAsync(userId);
            if (user == null || !user.IsAdmin)
            {
                return Forbid("Admin access required");
            }

            // Получаем заказ
            var order = await _context.Orders
                .Include(o => o.OrderItems)
                .Include(o => o.User)
                .FirstOrDefaultAsync(o => o.Id == request.OrderId);

            if (order == null)
            {
                return NotFound(new { message = $"Order with id {request.OrderId} not found" });
            }

            // Вычисляем сумму заказа
            var expectedAmount = order.OrderItems.Sum(oi => oi.PriceAtPurchase);

            // Определяем период проверки
            var from = request.From ?? order.OrderDate;
            var to = request.To ?? DateTime.UtcNow;

            // Проверяем платеж через Tinkoff API
            var verificationResult = await _paymentVerificationService.VerifyPaymentAsync(
                request.AccountNumber,
                from,
                to,
                expectedAmount,
                request.DescriptionKeywords);

            var response = new PaymentVerificationResponseDTO
            {
                IsPaymentFound = verificationResult.IsPaymentFound,
                OperationsCount = verificationResult.OperationsCount,
                TotalAmount = verificationResult.TotalAmount,
                ExpectedAmount = expectedAmount,
                Message = verificationResult.Message,
                Error = verificationResult.Error,
                RequestId = verificationResult.RequestId
            };

            return Ok(response);
        }

        // Подтвердить оплату заказа и предоставить доступ к курсам (только для админов)
        // orderId - ID заказа
        // returns - Результат подтверждения
        [HttpPost("confirm/{orderId}")]
        public async Task<IActionResult> ConfirmPayment(int orderId)
        {
            // Проверка прав доступа (админ)
            if (!Request.Headers.TryGetValue("X-User-Id", out var uidVals) || 
                !int.TryParse(uidVals.FirstOrDefault(), out var userId))
            {
                return Forbid("X-User-Id header required");
            }

            var user = await _context.Users.FindAsync(userId);
            if (user == null || !user.IsAdmin)
            {
                return Forbid("Admin access required");
            }

            // Получаем заказ
            var order = await _context.Orders
                .Include(o => o.OrderItems)
                .FirstOrDefaultAsync(o => o.Id == orderId);

            if (order == null)
            {
                return NotFound(new { message = $"Order with id {orderId} not found" });
            }

            if (order.Status == "paid")
            {
                return BadRequest(new { message = "Order is already paid" });
            }

            // Обновляем статус заказа
            order.Status = "paid";
            await _context.SaveChangesAsync();

            // Предоставляем доступ к курсам
            try
            {
                var createdProgressCount = await _courseAccessService.GrantCourseAccessAsync(orderId);

                _logger.LogInformation(
                    "Payment confirmed for order {OrderId} by admin {AdminId}. Created {Count} learning progress records.",
                    orderId,
                    userId,
                    createdProgressCount);

                return Ok(new
                {
                    message = "Payment confirmed and course access granted",
                    orderId = orderId,
                    learningProgressRecordsCreated = createdProgressCount
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error while granting course access for order {OrderId}", orderId);
                
                // Статус заказа уже обновлен, но доступ не предоставлен
                return StatusCode(500, new
                {
                    message = "Payment confirmed but error occurred while granting course access",
                    orderId = orderId,
                    error = ex.Message,
                    inner = ex.InnerException?.Message
                });
            }
        }

        // Проверить платеж и автоматически подтвердить, если найден (только для админов)
        // returns - Результат проверки и подтверждения
        [HttpPost("verify-and-confirm")]
        public async Task<IActionResult> VerifyAndConfirmPayment(
            [FromBody] PaymentVerificationRequestDTO request, // Данные для проверки платежа
            [FromQuery] bool autoConfirm = false) // Автоматически подтвердить, если платеж найден (по умолчанию false)
        {
            // Проверка прав доступа (админ)
            if (!Request.Headers.TryGetValue("X-User-Id", out var uidVals) || 
                !int.TryParse(uidVals.FirstOrDefault(), out var userId))
            {
                return Forbid("X-User-Id header required");
            }

            var user = await _context.Users.FindAsync(userId);
            if (user == null || !user.IsAdmin)
            {
                return Forbid("Admin access required");
            }

            // Получаем заказ
            var order = await _context.Orders
                .Include(o => o.OrderItems)
                .FirstOrDefaultAsync(o => o.Id == request.OrderId);

            if (order == null)
            {
                return NotFound(new { message = $"Order with id {request.OrderId} not found" });
            }

            // Вычисляем сумму заказа
            var expectedAmount = order.OrderItems.Sum(oi => oi.PriceAtPurchase);

            // Определяем период проверки
            var from = request.From ?? order.OrderDate;
            var to = request.To ?? DateTime.UtcNow;

            // Проверяем платеж
            var verificationResult = await _paymentVerificationService.VerifyPaymentAsync(
                request.AccountNumber,
                from,
                to,
                expectedAmount,
                request.DescriptionKeywords);

            var response = new PaymentVerificationResponseDTO
            {
                IsPaymentFound = verificationResult.IsPaymentFound,
                OperationsCount = verificationResult.OperationsCount,
                TotalAmount = verificationResult.TotalAmount,
                ExpectedAmount = expectedAmount,
                Message = verificationResult.Message,
                Error = verificationResult.Error,
                RequestId = verificationResult.RequestId
            };

            // Если платеж найден и включено автоматическое подтверждение
            if (verificationResult.IsPaymentFound && autoConfirm && order.Status != "paid")
            {
                order.Status = "paid";
                await _context.SaveChangesAsync();

                try
                {
                    var createdProgressCount = await _courseAccessService.GrantCourseAccessAsync(request.OrderId);
                    response.Message += $". Payment automatically confirmed. Created {createdProgressCount} learning progress records.";

                    _logger.LogInformation(
                        "Payment automatically confirmed for order {OrderId} by admin {AdminId}",
                        request.OrderId,
                        userId);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error while auto-granting course access for order {OrderId}", request.OrderId);
                    var inner = ex.InnerException?.Message;
                    response.Message += $". Payment confirmed but error occurred while granting access: {ex.Message}";
                    if (!string.IsNullOrWhiteSpace(inner))
                    {
                        response.Message += $" (Inner: {inner})";
                    }
                }
            }

            return Ok(response);
        }
    }
}
