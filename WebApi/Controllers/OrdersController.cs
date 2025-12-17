using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Linq;
using System.Threading.Tasks;
using LearningPlatformAPI.Data;
using LearningPlatformAPI.Models;
using LearningPlatformAPI.DTOs;
using AutoMapper;

namespace LearningPlatformAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class OrdersController : ControllerBase
    {
        private readonly LearningPlatformContext _context;
        private readonly IMapper _mapper;

        public OrdersController(LearningPlatformContext context, IMapper mapper)
        {
            _context = context;
            _mapper = mapper;
        }

        private IQueryable<Order> Query() =>
            _context.Orders.Include(o => o.User)
                           .Include(o => o.OrderItems).ThenInclude(oi => oi.Course);

        [HttpGet]
        public async Task<ActionResult<IEnumerable<OrderDTO>>> GetAll()
        {
            var items = await Query().ToListAsync();
            var dtos = _mapper.Map<IEnumerable<OrderDTO>>(items).ToList();

            foreach (var dto in dtos)
            {
                dto.TotalAmount = dto.OrderItems?.Sum(oi => oi.PriceAtPurchase) ?? 0m;
            }

            return Ok(dtos);
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<OrderDTO>> GetById(int id)
        {
            var item = await Query().FirstOrDefaultAsync(o => o.Id == id);
            if (item == null) return NotFound();
            return Ok(_mapper.Map<OrderDTO>(item));
        }

        [HttpPost]
        public async Task<ActionResult<OrderDTO>> Create([FromBody] OrderDTO dto)
        {
            var entity = _mapper.Map<Order>(dto);
            _context.Orders.Add(entity);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = entity.Id }, _mapper.Map<OrderDTO>(entity));
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, [FromBody] OrderDTO dto)
        {
            var entity = await _context.Orders.FindAsync(id);
            if (entity == null) return NotFound();
            _mapper.Map(dto, entity);
            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var entity = await _context.Orders.FindAsync(id);
            if (entity == null) return NotFound();
            _context.Orders.Remove(entity);
            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpGet("user/{userId}")]
        public async Task<ActionResult<IEnumerable<OrderDTO>>> GetByUser(int userId)
        {
            var items = await _context.Orders
                .Where(o => o.UserId == userId)
                .Include(o => o.OrderItems).ThenInclude(oi => oi.Course)
                .Include(o => o.User)
                .ToListAsync();

            var dtos = _mapper.Map<IEnumerable<OrderDTO>>(items).ToList();
            foreach (var dto in dtos)
            {
                dto.TotalAmount = dto.OrderItems?.Sum(oi => oi.PriceAtPurchase) ?? 0m;
            }

            return Ok(dtos);
        }
    }
}
