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
    public class QuizzesController : ControllerBase
    {
        private readonly LearningPlatformContext _context;
        private readonly IMapper _mapper;

        public QuizzesController(LearningPlatformContext context, IMapper mapper)
        {
            _context = context;
            _mapper = mapper;
        }

        private IQueryable<Quiz> Query() =>
            _context.Quizzes
                .Include(q => q.Lesson)
                .Include(q => q.QuizResults)
                .Include(q => q.Questions)
                    .ThenInclude(qn => qn.Options);

        [HttpGet]
        public async Task<ActionResult<IEnumerable<QuizDTO>>> GetAll()
        {
            if (Request.Headers.TryGetValue("X-User-Id", out var uidVals) && int.TryParse(uidVals.FirstOrDefault(), out var uid))
            {
                var items = await Query()
                    .Where(q => q.Lesson != null && q.Lesson.Course != null && q.Lesson.Course.InstructorId == uid)
                    .ToListAsync();
                return Ok(_mapper.Map<IEnumerable<QuizDTO>>(items));
            }

            var itemsAll = await Query().ToListAsync();
            return Ok(_mapper.Map<IEnumerable<QuizDTO>>(itemsAll));
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<QuizDTO>> GetById(int id)
        {
            var item = await Query().FirstOrDefaultAsync(q => q.Id == id);
            if (item == null) return NotFound();

            if (Request.Headers.TryGetValue("X-User-Id", out var uidVals) && int.TryParse(uidVals.FirstOrDefault(), out var uid))
            {
                if (item.Lesson == null || item.Lesson.Course == null || item.Lesson.Course.InstructorId != uid) return Forbid();
            }

            return Ok(_mapper.Map<QuizDTO>(item));
        }

        [HttpPost]
        public async Task<ActionResult<QuizDTO>> Create([FromBody] QuizDTO dto)
        {
            if (Request.Headers.TryGetValue("X-User-Id", out var uidVals) && int.TryParse(uidVals.FirstOrDefault(), out var uid))
            {
                var lesson = await _context.Lessons.FindAsync(dto.LessonId);
                if (lesson == null) return BadRequest(new { message = "Урок не найден" });
                var course = await _context.Courses.FindAsync(lesson.CourseId);
                if (course == null) return BadRequest(new { message = "Курс не найден" });
                if (course.InstructorId != uid) return Forbid();
            }

            if (await _context.Quizzes.AnyAsync(q => q.LessonId == dto.LessonId))
            {
                return Conflict(new { message = $"Тест для урока {dto.LessonId} уже существует. Удалите/обновите существующий тест или выберите другой урок." });
            }

            var entity = _mapper.Map<Quiz>(dto);

            _context.Quizzes.Add(entity);
            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
            {
                return BadRequest(new { message = "Ошибка сохранения теста в БД.", detail = ex.Message });
            }

            var saved = await Query().FirstOrDefaultAsync(q => q.Id == entity.Id);
            return CreatedAtAction(nameof(GetById), new { id = entity.Id }, _mapper.Map<QuizDTO>(saved));
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(int id, [FromBody] QuizDTO dto)
        {
            var existing = await _context.Quizzes
                .Include(q => q.Questions).ThenInclude(qn => qn.Options)
                .FirstOrDefaultAsync(q => q.Id == id);

            if (existing == null) return NotFound();

            if (Request.Headers.TryGetValue("X-User-Id", out var uidVals) && int.TryParse(uidVals.FirstOrDefault(), out var uid))
            {
                var lessonToCheckId = dto.LessonId != 0 ? dto.LessonId : existing.LessonId;
                var lesson = await _context.Lessons.FindAsync(lessonToCheckId);
                if (lesson == null) return BadRequest(new { message = "Урок не найден" });
                var course = await _context.Courses.FindAsync(lesson.CourseId);
                if (course == null) return BadRequest(new { message = "Курс не найден" });
                if (course.InstructorId != uid) return Forbid();
            }

            if (existing.LessonId != dto.LessonId)
            {
                var conflict = await _context.Quizzes.AnyAsync(q => q.LessonId == dto.LessonId && q.Id != id);
                if (conflict)
                {
                    return Conflict(new { message = $"Невозможно привязать тест к уроку {dto.LessonId}: уже существует другой тест для этого урока." });
                }
            }

            existing.Title = dto.Title;
            existing.MaxScore = dto.MaxScore;
            existing.LessonId = dto.LessonId;

            if (dto.Questions != null)
            {
                _context.QuizOptions.RemoveRange(existing.Questions.SelectMany(q => q.Options));
                _context.QuizQuestions.RemoveRange(existing.Questions);

                var newQuestions = _mapper.Map<List<QuizQuestion>>(dto.Questions);
                foreach (var q in newQuestions) q.QuizId = existing.Id;
                existing.Questions = newQuestions;
                _context.QuizQuestions.AddRange(newQuestions);
            }

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
            {
                return BadRequest(new { message = "Ошибка при сохранении изменений теста в БД.", detail = ex.Message });
            }

            return NoContent();
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var entity = await _context.Quizzes.FindAsync(id);
            if (entity == null) return NotFound();

            if (Request.Headers.TryGetValue("X-User-Id", out var uidVals) && int.TryParse(uidVals.FirstOrDefault(), out var uid))
            {
                var lesson = await _context.Lessons.FindAsync(entity.LessonId);
                if (lesson == null) return BadRequest(new { message = "Урок не найден" });
                var course = await _context.Courses.FindAsync(lesson.CourseId);
                if (course == null) return BadRequest(new { message = "Курс не найден" });
                if (course.InstructorId != uid) return Forbid();
            }

            _context.Quizzes.Remove(entity);
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
