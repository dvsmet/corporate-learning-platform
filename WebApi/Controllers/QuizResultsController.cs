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
    public class QuizResultsController : ControllerBase
    {
        private readonly LearningPlatformContext _context;
        private readonly IMapper _mapper;

        public QuizResultsController(LearningPlatformContext context, IMapper mapper)
        {
            _context = context;
            _mapper = mapper;
        }

        private IQueryable<QuizResult> Query() =>
            _context.QuizResults.Include(qr => qr.User).Include(qr => qr.Quiz);

        [HttpGet]
        public async Task<ActionResult<IEnumerable<QuizResultDTO>>> GetAll()
        {
            var items = await Query().ToListAsync();
            return Ok(_mapper.Map<IEnumerable<QuizResultDTO>>(items));
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<QuizResultDTO>> GetById(int id)
        {
            var item = await Query().FirstOrDefaultAsync(qr => qr.Id == id);
            if (item == null) return NotFound();
            return Ok(_mapper.Map<QuizResultDTO>(item));
        }

        [HttpPost]
        public async Task<ActionResult<QuizResultDTO>> Create([FromBody] QuizResultDTO dto)
        {
            var entity = _mapper.Map<QuizResult>(dto);
            _context.QuizResults.Add(entity);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = entity.Id }, _mapper.Map<QuizResultDTO>(entity));
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, [FromBody] QuizResultDTO dto)
        {
            var entity = await _context.QuizResults.FindAsync(id);
            if (entity == null) return NotFound();
            _mapper.Map(dto, entity);
            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var entity = await _context.QuizResults.FindAsync(id);
            if (entity == null) return NotFound();
            _context.QuizResults.Remove(entity);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
