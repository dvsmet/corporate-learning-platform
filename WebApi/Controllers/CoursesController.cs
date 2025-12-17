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
    public class CoursesController : ControllerBase
    {
        private readonly LearningPlatformContext _context;
        private readonly IMapper _mapper;

        public CoursesController(LearningPlatformContext context, IMapper mapper)
        {
            _context = context;
            _mapper = mapper;
        }

        private IQueryable<Course> Query() =>
            _context.Courses
                .Include(c => c.Instructor)
                .Include(c => c.CourseCategory)
                .Include(c => c.Lessons)
                .Include(c => c.Reviews);

        [HttpGet]
        public async Task<ActionResult<IEnumerable<CourseDTO>>> GetAll()
        {
            if (Request.Headers.TryGetValue("X-User-Id", out var uidVals) && int.TryParse(uidVals.FirstOrDefault(), out var uid))
            {
                var mine = await Query().Where(c => c.InstructorId == uid).ToListAsync();
                return Ok(_mapper.Map<IEnumerable<CourseDTO>>(mine));
            }

            var items = await Query().ToListAsync();
            return Ok(_mapper.Map<IEnumerable<CourseDTO>>(items));
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<CourseDTO>> GetById(int id)
        {
            var item = await Query().FirstOrDefaultAsync(c => c.Id == id);
            if (item == null) return NotFound();

            if (Request.Headers.TryGetValue("X-User-Id", out var uidVals) && int.TryParse(uidVals.FirstOrDefault(), out var uid))
            {
                if (item.InstructorId != uid) return Forbid();
            }

            return Ok(_mapper.Map<CourseDTO>(item));
        }

        [HttpPost]
        public async Task<ActionResult<CourseDTO>> Create([FromBody] CourseDTO dto)
        {
            // Если запрос содержит X-User-Id — проверим, что это админ
            if (Request.Headers.TryGetValue("X-User-Id", out var uidVals) && int.TryParse(uidVals.FirstOrDefault(), out var uid))
            {
                var user = await _context.Users.FindAsync(uid);
                if (user == null) return Forbid();
                if (!user.IsAdmin) return Forbid();
            }

            var entity = _mapper.Map<Course>(dto);
            _context.Courses.Add(entity);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = entity.Id }, _mapper.Map<CourseDTO>(entity));
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, [FromBody] CourseDTO dto)
        {
            if (Request.Headers.TryGetValue("X-User-Id", out var uidValsU) && int.TryParse(uidValsU.FirstOrDefault(), out var uidU))
            {
                var user = await _context.Users.FindAsync(uidU);
                if (user == null) return Forbid();
                if (!user.IsAdmin) return Forbid();
            }

            var entity = await _context.Courses.FindAsync(id);
            if (entity == null) return NotFound();
            _mapper.Map(dto, entity);
            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            if (Request.Headers.TryGetValue("X-User-Id", out var uidValsD) && int.TryParse(uidValsD.FirstOrDefault(), out var uidD))
            {
                var user = await _context.Users.FindAsync(uidD);
                if (user == null) return Forbid();
                if (!user.IsAdmin) return Forbid();
            }

            var entity = await _context.Courses.FindAsync(id);
            if (entity == null) return NotFound();
            _context.Courses.Remove(entity);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
