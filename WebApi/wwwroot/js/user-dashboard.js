const API_BASE = 'http://localhost:5233/api';
let currentUser = null;

document.addEventListener('DOMContentLoaded', () => {
    const userStr = sessionStorage.getItem('currentUser') || localStorage.getItem('currentUser');
    if (!userStr) {
        window.location.href = 'login.html';
        return;
    }
    
    currentUser = JSON.parse(userStr);
    document.getElementById('user-name').textContent = currentUser.name;
    
    initNavigation();
    loadCourses();
    loadProfile();
    
    document.getElementById('logout-btn').addEventListener('click', logout);
});

function initNavigation() {
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const view = item.dataset.view;
            switchView(view);
        });
    });
}

function switchView(viewName) {
    document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));

    document.querySelector(`[data-view="${viewName}"]`).classList.add('active');
    document.getElementById(`${viewName}-view`).classList.add('active');

    const titles = {
        'courses': 'Каталог курсов',
        'my-courses': 'Мои курсы',
        'progress': 'Мой прогресс',
        'profile': 'Профиль'
    };
    document.getElementById('page-title').textContent = titles[viewName];

    if (viewName === 'my-courses') loadMyCourses();
    if (viewName === 'progress') loadProgress();
}

async function loadCourses() {
    try {
        const response = await fetch(`${API_BASE}/Courses`);
        const courses = await response.json();
        renderCourses(courses);
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

function renderCourses(courses) {
    const grid = document.getElementById('courses-grid');
    grid.innerHTML = courses.map(course => `
        <div class="course-card">
            <h3>${course.title}</h3>
            <p>${course.description || 'Описание отсутствует'}</p>
            <div class="course-meta">
                <span> ${course.durationHours} часов</span>
                <span> Инструктор ID: ${course.instructorId}</span>
            </div>
            <div class="course-price">${course.price.toLocaleString('ru-RU')} ₽</div>
            <button class="btn-enroll" onclick="enrollCourse(${course.id})">Записаться</button>
        </div>
    `).join('');
}

async function enrollCourse(courseId) {
    if (!confirm('Оформить заказ на курс?')) return;

    try {
        const orderResponse = await fetch(`${API_BASE}/Orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: currentUser.id,
                orderDate: new Date().toISOString(),
                status: 'pending'
            })
        });

        if (!orderResponse.ok) {
            const text = await orderResponse.text();
            console.error('Orders POST failed:', orderResponse.status, text);
            throw new Error(`Ошибка создания заказа: ${orderResponse.status} ${text}`);
        }
        const order = await orderResponse.json();

        const courseResponse = await fetch(`${API_BASE}/Courses/${courseId}`);
        if (!courseResponse.ok) {
            const text = await courseResponse.text();
            console.error('Course fetch failed:', courseResponse.status, text);
            throw new Error('Не удалось получить данные курса');
        }
        const course = await courseResponse.json();

        const itemResp = await fetch(`${API_BASE}/OrderItems`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                orderId: order.id,
                courseId: courseId,
                priceAtPurchase: course.price
            })
        });
        if (!itemResp.ok) {
            const text = await itemResp.text();
            console.error('OrderItem POST failed:', itemResp.status, text);
            throw new Error('Не удалось создать позицию заказа');
        }

        alert('Заказ создан. После подтверждения доступ к курсу появится в разделе "Мои курсы".');
    } catch (error) {
        console.error('Ошибка при оформлении заказа:', error);
        alert('Не удалось оформить заказ: ' + (error.message || error));
    }
}

async function loadMyCourses() {
    try {
        const ordersResponse = await fetch(`${API_BASE}/Orders/user/${currentUser.id}`);
        if (!ordersResponse.ok) throw new Error('Не удалось получить заказы');
        const orders = await ordersResponse.json();

        const paidOrders = (orders || []).filter(o => o.status === 'paid');
        if (!paidOrders.length) {
            document.getElementById('my-courses-container').innerHTML = '<p class="loading">У вас нет оплаченных курсов</p>';
            return;
        }

        const courseMap = new Map();
        for (const o of paidOrders) {
            (o.orderItems || []).forEach(oi => {
                if (!courseMap.has(oi.courseId)) {
                    if (oi.course) courseMap.set(oi.courseId, oi.course);
                    else courseMap.set(oi.courseId, null);
                }
            });
        }

        const [lessonsResp, reviewsResp] = await Promise.all([
            fetch(`${API_BASE}/Lessons`),
            fetch(`${API_BASE}/Reviews`)
        ]);
        const lessons = lessonsResp.ok ? await lessonsResp.json() : [];
        const reviews = reviewsResp.ok ? await reviewsResp.json() : [];

        const missingCourseIds = Array.from(courseMap.entries()).filter(([_, v]) => v == null).map(([k, _]) => k);
        if (missingCourseIds.length) {
            await Promise.all(missingCourseIds.map(async (cid) => {
                try {
                    const r = await fetch(`${API_BASE}/Courses/${cid}`);
                    if (r.ok) {
                        const c = await r.json();
                        courseMap.set(cid, c);
                    } else {
                        courseMap.delete(cid);
                    }
                } catch (err) {
                    courseMap.delete(cid);
                }
            }));
        }

        let html = '';
        for (const [courseId, course] of courseMap.entries()) {
            if (!course) continue;
            const courseLessons = (lessons || []).filter(l => l.courseId === course.id).sort((a,b)=> (a.lessonNumber||0)-(b.lessonNumber||0));

            const alreadyReview = (reviews || []).some(r => r.userId === currentUser.id && r.courseId === course.id);

            html += `<div class="course-details">
                        <h3>${escapeHtml(course.title)}</h3>
                        <p>${escapeHtml(course.description || '')}</p>
                        <div class="lessons-list">
                            <h4> Уроки:</h4>
                            ${courseLessons.map(lesson => `
                                <div class="lesson-card">
                                    <h5>${lesson.lessonNumber}. ${escapeHtml(lesson.title)}</h5>
                                    <p>${escapeHtml(lesson.content || 'Нет описания')}</p>
                                    ${lesson.videoUrl ? `<div class="video-container"><iframe width="100%" height="300" src="https://www.youtube.com/embed/${extractYouTubeId(lesson.videoUrl)}" frameborder="0" allowfullscreen></iframe></div>` : '<p class="no-video"> Видео недоступно</p>'}
                                    <button class="btn btn-primary" onclick="loadLessonQuiz(${lesson.id})"> Пройти тест</button>
                                </div>
                            `).join('')}
                        </div>
                        <div style="margin-top:12px;">`;

            if (!alreadyReview) {
                html += `<button class="btn btn-secondary" onclick="openReviewModal(${course.id}, '${escapeHtml(course.title)}')">Оставить отзыв</button>`;
            } else {
                html += `<span style="color:#555">Вы уже оставили отзыв для этого курса</span>`;
            }

            html += `</div></div>`;
        }

        document.getElementById('my-courses-container').innerHTML = html || '<p class="loading">У вас нет оплаченных курсов</p>';
    } catch (error) {
        console.error('Ошибка:', error);
        document.getElementById('my-courses-container').innerHTML = '<p class="loading">Ошибка загрузки моих курсов</p>';
    }
}

function openReviewModal(courseId, courseTitle) {
    closeReviewModal();

    const html = `
    <div id="review-modal" class="modal">
      <div class="modal-content">
        <h2>Оставить отзыв — ${courseTitle ? escapeHtml(courseTitle) : ''}</h2>
        <form id="review-submit-form">
          <div class="form-group">
            <label>Рейтинг (1-5)</label>
            <select id="review-rating" required>
              <option value="5">5 — Отлично</option>
              <option value="4">4 — Хорошо</option>
              <option value="3">3 — Нормально</option>
              <option value="2">2 — Плохо</option>
              <option value="1">1 — Ужасно</option>
            </select>
          </div>
          <div class="form-group">
            <label>Текст отзыва</label>
            <textarea id="review-text" rows="5" placeholder="Поделитесь впечатлениями..."></textarea>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-success">Отправить</button>
            <button type="button" class="btn btn-secondary" id="review-cancel">Отмена</button>
          </div>
        </form>
      </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', html);

    document.getElementById('review-cancel').addEventListener('click', closeReviewModal);
    document.getElementById('review-submit-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await submitReview(courseId);
    });
}

function closeReviewModal() {
    const modal = document.getElementById('review-modal');
    if (!modal) return;
    modal.remove();
}

async function submitReview(courseId) {
    try {
        const rating = parseInt(document.getElementById('review-rating').value);
        const text = document.getElementById('review-text').value.trim();

        const payload = {
            userId: currentUser.id,
            courseId: courseId,
            reviewText: text,
            rating: rating
        };

        const resp = await fetch(`${API_BASE}/Reviews`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!resp.ok) {
            const txt = await resp.text();
            throw new Error(txt || 'Ошибка сервера');
        }

        alert('Спасибо — отзыв отправлен');
        closeReviewModal();
        loadMyCourses();
    } catch (err) {
        alert('Ошибка отправки отзыва: ' + (err.message || err));
    }
}

async function loadProgress() {
    const container = document.getElementById('progress-container');
    container.innerHTML = '<p class="loading">Загрузка прогресса...</p>';
    try {
        const [lpResp, lessonsResp, coursesResp, quizzesResp, qrResp] = await Promise.all([
            fetch(`${API_BASE}/LearningProgress`),
            fetch(`${API_BASE}/Lessons`),
            fetch(`${API_BASE}/Courses`),
            fetch(`${API_BASE}/Quizzes`),
            fetch(`${API_BASE}/QuizResults`)
        ]);
        const [lps, lessons, courses, quizzes, quizResults] = await Promise.all([
            lpResp.json(), lessonsResp.json(), coursesResp.json(), quizzesResp.json(), qrResp.json()
        ]);

        const userLps = (lps || []).filter(lp => lp.userId === currentUser.id);
        if (!userLps.length) {
            container.innerHTML = '<p class="loading">Прогресс по урокам ещё не начат</p>';
            return;
        }

        const userQrs = (quizResults || []).filter(qr => qr.userId === currentUser.id);
        const bestByQuiz = {};
        userQrs.forEach(qr => {
            const qid = qr.quizId;
            const score = Number(qr.score || 0);
            const date = qr.completionDate ? new Date(qr.completionDate) : new Date(0);
            if (!bestByQuiz[qid]) {
                bestByQuiz[qid] = { score, date };
            } else {
                if (score > bestByQuiz[qid].score || (score === bestByQuiz[qid].score && date > new Date(bestByQuiz[qid].date))) {
                    bestByQuiz[qid] = { score, date };
                }
            }
        });

        const grouped = {};
        userLps.forEach(lp => {
            const lesson = lessons.find(ls => ls.id === lp.lessonId);
            const course = lesson ? courses.find(c => c.id === lesson.courseId) : null;
            const courseTitle = course ? course.title : `Курс ${lesson?.courseId || lp.lessonId}`;
            if (!grouped[courseTitle]) grouped[courseTitle] = [];

            const quiz = (quizzes || []).find(q => q.lessonId === lp.lessonId);
            const quizScore = quiz ? (bestByQuiz[quiz.id]?.score ?? null) : null;
            const quizMax = quiz ? (quiz.maxScore ?? null) : null;

            grouped[courseTitle].push({
                lessonNumber: lesson ? lesson.lessonNumber : null,
                lessonTitle: lesson ? lesson.title : `Урок ${lp.lessonId}`,
                status: lp.status,
                lastUpdated: lp.lastUpdated,
                quizScore,
                quizMax
            });
        });

        Object.keys(grouped).forEach(courseTitle => {
            grouped[courseTitle].sort((a, b) => (a.lessonNumber || 0) - (b.lessonNumber || 0));
        });

        let html = '';
        for (const courseTitle of Object.keys(grouped)) {
            html += `<div class="course-details"><h3>${escapeHtml(courseTitle)}</h3><div class="lessons-list">`;
            grouped[courseTitle].forEach(item => {
                const scoreHtml = item.quizScore !== null
                    ? `<p>Тест: <strong>${escapeHtml(String(item.quizScore))}${item.quizMax ? ' / ' + escapeHtml(String(item.quizMax)) : ''} баллов</strong></p>`
                    : `<p>Тест: <em>не пройден</em></p>`;
                html += `<div class="lesson-card">
                    <h5>${item.lessonNumber ? (escapeHtml(String(item.lessonNumber)) + '. ') : ''}${escapeHtml(item.lessonTitle)}</h5>
                    <p>Статус: <strong>${escapeHtml(item.status)}</strong></p>
                    ${scoreHtml}
                    <p>Обновлено: ${item.lastUpdated ? new Date(item.lastUpdated).toLocaleString() : '—'}</p>
                </div>`;
            });
            html += `</div></div>`;
        }

        container.innerHTML = html;
    } catch (err) {
        console.error('Ошибка загрузки прогресса:', err);
        container.innerHTML = '<p class="loading">Не удалось загрузить прогресс</p>';
    }
}

function escapeHtml(str) {
    return (str || '').toString().replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function loadProfile() {
	const container = document.getElementById('profile-info');
	if (!container) return;

	try {
		if (!currentUser) {
			container.innerHTML = '<p class="loading">Пользователь не авторизован</p>';
			return;
		}

		const name = currentUser.name ?? '';
		const email = currentUser.email ?? '';
		const reg = currentUser.registrationDate ?? currentUser.registration_date ?? '';

		container.innerHTML = `
			<div class="info-row">
				<div class="info-label">Имя</div>
				<div class="info-value">${escapeHtml(name)}</div>
			</div>
			<div class="info-row">
				<div class="info-label">Email</div>
				<div class="info-value">${escapeHtml(email)}</div>
			</div>
			<div class="info-row">
				<div class="info-label">Дата регистрации</div>
				<div class="info-value">${reg ? new Date(reg).toLocaleString() : '—'}</div>
			</div>
            <div style="margin-top:12px;">
                <button class="btn btn-secondary" onclick="openChangePasswordModal()">Сменить пароль</button>
            </div>
		`;
	} catch (err) {
		console.error('Ошибка loadProfile:', err);
		container.innerHTML = '<p class="loading">Не удалось загрузить профиль</p>';
	}
}

function openChangePasswordModal() {
    closeChangePasswordModal();
    const html = `
    <div id="change-password-modal" class="modal">
      <div class="modal-content">
        <h2>Смена пароля</h2>
        <form id="change-password-form">
          <div class="form-group">
            <label>Новый пароль</label>
            <input id="new-password" type="password" required minlength="6" placeholder="Введите новый пароль (минимум 6 символов)">
          </div>
          <div class="form-group">
            <label>Подтвердите пароль</label>
            <input id="confirm-password" type="password" required minlength="6" placeholder="Повторите новый пароль">
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-success">Сменить</button>
            <button type="button" id="change-password-cancel" class="btn btn-secondary">Отмена</button>
          </div>
        </form>
      </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    document.getElementById('change-password-cancel').addEventListener('click', closeChangePasswordModal);
    document.getElementById('change-password-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await submitChangePassword();
    });
}

function closeChangePasswordModal() {
    const m = document.getElementById('change-password-modal');
    if (m) m.remove();
}

async function submitChangePassword() {
    const newPass = document.getElementById('new-password').value;
    const confirmPass = document.getElementById('confirm-password').value;
    
    if (!newPass) { 
        alert('Введите новый пароль'); 
        return; 
    }
    
    if (newPass.length < 6) {
        alert('Пароль должен содержать минимум 6 символов');
        return;
    }
    
    if (newPass !== confirmPass) {
        alert('Пароли не совпадают');
        return;
    }
    
    try {
        const resp = await fetch(`${API_BASE}/Users/${currentUser.id}/change-password`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-User-Id': String(currentUser.id)
            },
            body: JSON.stringify({ newPassword: newPass })
        });
        if (!resp.ok) {
            const txt = await resp.text();
            throw new Error(txt || resp.statusText);
        }
        alert('Пароль успешно изменён');
        closeChangePasswordModal();
    } catch (err) {
        alert('Не удалось сменить пароль: ' + (err.message || err));
    }
}

function extractYouTubeId(url) {
    if (!url) return '';
    try {
        const u = url.trim();
        const rx = /(?:youtube\.com\/.*v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/;
        const m = u.match(rx);
        if (m && m[1]) return m[1];
        const p = new URL(u);
        const seg = p.pathname.split('/').pop();
        return seg || '';
    } catch {
        return '';
    }
}

async function loadLessonQuiz(lessonId) {
    try {
        // Получаем тест для урока
        const quizzesResp = await fetch(`${API_BASE}/Quizzes`);
        if (!quizzesResp.ok) {
            throw new Error('Не удалось загрузить тесты');
        }
        const quizzes = await quizzesResp.json();
        const quiz = quizzes.find(q => q.lessonId === lessonId);

        if (!quiz) {
            alert('Тест для этого урока не найден');
            return;
        }

        // Открываем модальное окно с тестом
        openQuizModal(quiz);
    } catch (error) {
        console.error('Ошибка загрузки теста:', error);
        alert('Ошибка загрузки теста: ' + (error.message || error));
    }
}

function openQuizModal(quiz) {
    closeQuizModal();

    let questionsHtml = '';
    if (quiz.questions && quiz.questions.length > 0) {
        questionsHtml = quiz.questions.map((q, qIndex) => {
            let optionsHtml = '';
            if (q.options && q.options.length > 0) {
                optionsHtml = q.options.map((opt, optIndex) => `
                    <label class="quiz-option">
                        <input type="radio" name="question_${qIndex}" value="${optIndex}" required>
                        <span>${escapeHtml(opt.optionText || '')}</span>
                    </label>
                `).join('');
            }
            return `
                <div class="question">
                    <h4>${qIndex + 1}. ${escapeHtml(q.questionText || '')}</h4>
                    <div class="quiz-options">
                        ${optionsHtml}
                    </div>
                </div>
            `;
        }).join('');
    } else {
        questionsHtml = '<p class="loading">Вопросы не найдены</p>';
    }

    const html = `
    <div id="quiz-modal" class="modal">
      <div class="modal-content quiz-modal-content">
        <h2>${escapeHtml(quiz.title || 'Тест')}</h2>
        <form id="quiz-submit-form">
          ${questionsHtml}
          <div class="modal-actions">
            <button type="submit" class="btn btn-success">Отправить ответы</button>
            <button type="button" id="quiz-cancel" class="btn btn-secondary">Отмена</button>
          </div>
        </form>
      </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', html);

    document.getElementById('quiz-cancel').addEventListener('click', closeQuizModal);
    document.getElementById('quiz-submit-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await submitQuiz(quiz);
    });
}

function closeQuizModal() {
    const modal = document.getElementById('quiz-modal');
    if (modal) modal.remove();
}

async function submitQuiz(quiz) {
    try {
        // Собираем ответы
        const answers = [];
        quiz.questions.forEach((q, qIndex) => {
            const selectedOption = document.querySelector(`input[name="question_${qIndex}"]:checked`);
            if (selectedOption) {
                answers.push({
                    questionId: q.id,
                    selectedOptionIndex: parseInt(selectedOption.value)
                });
            }
        });

        // Проверяем, что все вопросы отвечены
        if (answers.length !== quiz.questions.length) {
            alert('Пожалуйста, ответьте на все вопросы');
            return;
        }

        // Вычисляем результат (простая проверка правильности)
        let correctAnswers = 0;
        quiz.questions.forEach((q, qIndex) => {
            const answer = answers.find(a => a.questionId === q.id);
            if (answer && q.options && q.options[answer.selectedOptionIndex]) {
                const selectedOption = q.options[answer.selectedOptionIndex];
                if (selectedOption.isCorrect) {
                    correctAnswers++;
                }
            }
        });

        const score = Math.round((correctAnswers / quiz.questions.length) * quiz.maxScore);

        // Отправляем результат
        const payload = {
            userId: currentUser.id,
            quizId: quiz.id,
            score: score,
            completedAt: new Date().toISOString()
        };

        const resp = await fetch(`${API_BASE}/QuizResults`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-User-Id': String(currentUser.id)
            },
            body: JSON.stringify(payload)
        });

        if (!resp.ok) {
            const txt = await resp.text();
            throw new Error(txt || 'Ошибка сервера');
        }

        alert(`Тест завершен! Ваш результат: ${score} из ${quiz.maxScore} баллов`);
        closeQuizModal();
        
        // Обновляем страницу, чтобы показать новый результат
        if (document.getElementById('my-courses-view').classList.contains('active')) {
            loadMyCourses();
        }
        if (document.getElementById('progress-view').classList.contains('active')) {
            loadProgress();
        }
    } catch (err) {
        console.error('Ошибка отправки теста:', err);
        alert('Ошибка отправки теста: ' + (err.message || err));
    }
}

function logout() {
	sessionStorage.removeItem('currentUser');
	localStorage.removeItem('currentUser');
	window.location.href = 'login.html';
}
