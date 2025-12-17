const API_BASE = 'http://localhost:5233/api';
let currentAdmin = null;

let questionCounter = 0;

document.addEventListener('DOMContentLoaded', () => {
    const userStr = sessionStorage.getItem('currentUser') || localStorage.getItem('currentUser');
    if (!userStr) {
        window.location.href = 'login.html';
        return;
    }
    
    currentAdmin = JSON.parse(userStr);
    document.getElementById('admin-name').textContent = currentAdmin.name;
    
    initMenu();
    loadUsers();
    document.getElementById('admin-logout-btn').addEventListener('click', logout);
});

function initMenu() {
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tab = item.dataset.tab;
            switchTab(tab);
        });
    });
}

function switchTab(tabName) {
    document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    document.getElementById(`${tabName}-section`).classList.add('active');
    
    const titles = {
        'users': 'Управление пользователями',
        'courses': 'Управление курсами',
        'categories': 'Управление категориями',
        'lessons': 'Управление уроками',
        'quizzes': 'Управление тестами',
        'orders': 'Управление заказами',
        'reviews': 'Управление отзывами'
    };
    document.getElementById('page-title').textContent = titles[tabName];
    
    if (tabName === 'courses') loadCourses();
    if (tabName === 'categories') loadCategories();
    if (tabName === 'lessons') loadLessons();
    if (tabName === 'quizzes') loadQuizzes();
    if (tabName === 'orders') loadOrders();
    if (tabName === 'reviews') loadReviews();
}

async function loadUsers() {
    try {
        const response = await fetch(`${API_BASE}/Users`);
        const users = await response.json();
        renderUsers(users);
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

function renderUsers(users) {
    const tbody = document.getElementById('users-tbody');
    tbody.innerHTML = users.map(user => {
        const role = (user.isAdmin || user.IsAdmin) ? 'Админ' : ((user.isInstructor || user.IsInstructor) ? 'Инструктор' : 'Пользователь');
        return `
        <tr>
            <td>${user.id}</td>
            <td>${escapeHtml(user.name)}</td>
            <td>${escapeHtml(user.email)}</td>
            <td>${role}</td>
            <td>${new Date(user.registrationDate).toLocaleDateString('ru-RU')}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary" onclick="editUser(${user.id})">Редактировать</button>
                    <button class="btn btn-secondary" onclick="resetPasswordAdmin(${user.id})">Сброс пароля</button>
                    <button class="btn btn-danger" onclick="deleteUser(${user.id})">Удалить</button>
                </div>
            </td>
        </tr>
    `}).join('');
}

document.getElementById('add-user-btn').addEventListener('click', showUserForm);
document.getElementById('user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('user-id').value;
    const userData = {
        name: document.getElementById('user-name').value,
        email: document.getElementById('user-email').value,
        password: document.getElementById('user-password').value,
        isInstructor: !!document.getElementById('user-is-instructor')?.checked,
        isAdmin: !!document.getElementById('user-is-admin')?.checked
    };
    
    try {
        if (id) {
            userData.id = parseInt(id);
            await fetch(`${API_BASE}/Users/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData)
            });
            alert('Пользователь обновлен');
        } else {
            await fetch(`${API_BASE}/Users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData)
            });
            alert('Пользователь создан');
        }
        hideUserForm();
        loadUsers();
    } catch (error) {
        alert('Ошибка: ' + error);
    }
});

function showUserForm() {
    document.getElementById('user-form').reset();
    document.getElementById('user-id').value = '';
    document.getElementById('user-form-title').textContent = 'Добавить пользователя';
    document.getElementById('user-form-container').classList.remove('hidden');
}

function hideUserForm() {
    document.getElementById('user-form-container').classList.add('hidden');
}

async function editUser(id) {
    const response = await fetch(`${API_BASE}/Users/${id}`);
    const user = await response.json();
    
    document.getElementById('user-id').value = user.id;
    document.getElementById('user-name').value = user.name;
    document.getElementById('user-email').value = user.email;
    document.getElementById('user-password').value = '';
    const isInstr = user.isInstructor ?? user.IsInstructor ?? false;
    const isAdm = user.isAdmin ?? user.IsAdmin ?? false;
    document.getElementById('user-is-instructor').checked = !!isInstr;
    document.getElementById('user-is-admin').checked = !!isAdm;
    document.getElementById('user-form-title').textContent = 'Редактировать пользователя';
    document.getElementById('user-form-container').classList.remove('hidden');
}

async function deleteUser(id) {
    if (!confirm('Удалить пользователя?')) return;
    try {
        await fetch(`${API_BASE}/Users/${id}`, { method: 'DELETE' });
        loadUsers();
    } catch (error) {
        alert('Ошибка удаления');
    }
}

// === КУРСЫ ===
async function loadCourses() {
    try {
        const response = await fetch(`${API_BASE}/Courses`);
        const courses = await response.json();
        renderCourses(courses);
        
        const usersResponse = await fetch(`${API_BASE}/Users`);
        const users = await usersResponse.json();
        const select = document.getElementById('course-instructor');
        select.innerHTML = users.map(u => `<option value="${u.id}">${u.name}</option>`).join('');
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

function renderCourses(courses) {
    const tbody = document.getElementById('courses-tbody');
    tbody.innerHTML = courses.map(c => `
        <tr>
            <td>${c.id}</td>
            <td>${c.title}</td>
            <td>${c.durationHours}</td>
            <td>${c.price.toLocaleString('ru-RU')} ₽</td>
            <td>Инструктор ${c.instructorId}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary" onclick="editCourse(${c.id})">Редактировать</button>
                    <button class="btn btn-danger" onclick="deleteCourse(${c.id})">Удалить</button>
                </div>
            </td>
        </tr>
    `).join('');
}

document.getElementById('add-course-btn').addEventListener('click', () => {
    document.getElementById('course-form').reset();
    document.getElementById('course-id').value = '';
    document.getElementById('course-form-container').classList.remove('hidden');
});

document.getElementById('course-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('course-id').value;
    const courseData = {
        title: document.getElementById('course-title').value,
        description: document.getElementById('course-description').value,
        durationHours: parseInt(document.getElementById('course-duration').value),
        instructorId: parseInt(document.getElementById('course-instructor').value),
        price: parseFloat(document.getElementById('course-price').value)
    };
    
    try {
        if (id) {
            courseData.id = parseInt(id);
            await fetch(`${API_BASE}/Courses/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(courseData)
            });
        } else {
            await fetch(`${API_BASE}/Courses`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(courseData)
            });
        }
        alert('Курс сохранен');
        document.getElementById('course-form-container').classList.add('hidden');
        loadCourses();
    } catch (error) {
        alert('Ошибка: ' + error);
    }
});

function hideCourseForm() {
    document.getElementById('course-form-container').classList.add('hidden');
}

async function editCourse(id) {
    const response = await fetch(`${API_BASE}/Courses/${id}`);
    const course = await response.json();
    
    document.getElementById('course-id').value = course.id;
    document.getElementById('course-title').value = course.title;
    document.getElementById('course-description').value = course.description || '';
    document.getElementById('course-duration').value = course.durationHours;
    document.getElementById('course-instructor').value = course.instructorId;
    document.getElementById('course-price').value = course.price;
    document.getElementById('course-form-container').classList.remove('hidden');
}

async function deleteCourse(id) {
    if (!confirm('Удалить курс?')) return;
    try {
        await fetch(`${API_BASE}/Courses/${id}`, { method: 'DELETE' });
        loadCourses();
    } catch (error) {
        alert('Ошибка удаления');
    }
}

// === КАТЕГОРИИ ===
async function loadCategories() {
    try {
        const response = await fetch(`${API_BASE}/CourseCategories`);
        let categories = await response.json();

        categories.sort((a, b) => a.id - b.id);
        
        const tbody = document.getElementById('categories-tbody');
        tbody.innerHTML = categories.map(c => `
            <tr>
                <td>${c.id}</td>
                <td>${c.categoryName}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-primary" onclick="editCategory(${c.id})">Редактировать</button>
                        <button class="btn btn-danger" onclick="deleteCategory(${c.id})">Удалить</button>
                    </div>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Ошибка:', error);
    }
}


document.getElementById('add-category-btn')?.addEventListener('click', () => {
    const name = prompt('Введите название категории:');
    if (!name) return;
    
    fetch(`${API_BASE}/CourseCategories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryName: name })
    }).then(() => {
        alert('Категория создана');
        loadCategories();
    }).catch(error => alert('Ошибка: ' + error));
});

async function editCategory(id) {
    const response = await fetch(`${API_BASE}/CourseCategories/${id}`);
    const category = await response.json();
    const newName = prompt('Отредактируйте название категории:', category.categoryName);
    if (!newName) return;
    
    try {
        await fetch(`${API_BASE}/CourseCategories/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: category.id, categoryName: newName })
        });
        alert('Категория обновлена');
        loadCategories();
    } catch (error) {
        alert('Ошибка: ' + error);
    }
}

async function deleteCategory(id) {
    if (!confirm('Удалить категорию?')) return;
    try {
        await fetch(`${API_BASE}/CourseCategories/${id}`, { method: 'DELETE' });
        loadCategories();
    } catch (error) {
        alert('Ошибка удаления');
    }
}

// === УРОКИ ===
async function loadLessons() {
    try {
        const response = await fetch(`${API_BASE}/Lessons`);
        const lessons = await response.json();

        lessons.sort((a, b) => {
            if ((a.courseId || 0) !== (b.courseId || 0)) return (a.courseId || 0) - (b.courseId || 0);
            return (a.lessonNumber || 0) - (b.lessonNumber || 0);
        });

        const tbody = document.getElementById('lessons-tbody');
        tbody.innerHTML = lessons.map(l => `
            <tr>
                <td>${l.id}</td>
                <td>${l.title}</td>
                <td>${l.course?.title || 'Курс ' + l.courseId}</td>
                <td>${l.lessonNumber}</td>
                <td>${l.videoUrl ? ' Да' : ' Нет'}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-primary" onclick="editLesson(${l.id})">Редактировать</button>
                        <button class="btn btn-danger" onclick="deleteLesson(${l.id})">Удалить</button>
                    </div>
                </td>
            </tr>
        `).join('');

        const coursesResponse = await fetch(`${API_BASE}/Courses`);
        const courses = await coursesResponse.json();
        const select = document.getElementById('lesson-course');
        if (select) {
            select.innerHTML = courses.map(c => `<option value="${c.id}">${c.title}</option>`).join('');
        }
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

document.getElementById('add-lesson-btn')?.addEventListener('click', () => {
    document.getElementById('lesson-form').reset();
    document.getElementById('lesson-id').value = '';
    document.getElementById('lesson-form-container').classList.remove('hidden');
});

document.getElementById('lesson-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('lesson-id').value;
    const lessonData = {
        title: document.getElementById('lesson-title').value,
        courseId: parseInt(document.getElementById('lesson-course').value),
        lessonNumber: parseInt(document.getElementById('lesson-number').value),
        content: document.getElementById('lesson-content').value,
        videoUrl: document.getElementById('lesson-video').value || null
    };
    
    try {
        if (id) {
            lessonData.id = parseInt(id);
            await fetch(`${API_BASE}/Lessons/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(lessonData)
            });
        } else {
            await fetch(`${API_BASE}/Lessons`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(lessonData)
            });
        }
        alert('Урок сохранен');
        hideLessonForm();
        loadLessons();
    } catch (error) {
        alert('Ошибка: ' + error);
    }
});

function hideLessonForm() {
    document.getElementById('lesson-form-container').classList.add('hidden');
}

async function editLesson(id) {
    const response = await fetch(`${API_BASE}/Lessons/${id}`);
    const lesson = await response.json();
    
    document.getElementById('lesson-id').value = lesson.id;
    document.getElementById('lesson-title').value = lesson.title;
    document.getElementById('lesson-course').value = lesson.courseId;
    document.getElementById('lesson-number').value = lesson.lessonNumber;
    document.getElementById('lesson-content').value = lesson.content || '';
    document.getElementById('lesson-video').value = lesson.videoUrl || '';
    document.getElementById('lesson-form-container').classList.remove('hidden');
}

async function deleteLesson(id) {
    if (!confirm('Удалить урок?')) return;
    try {
        await fetch(`${API_BASE}/Lessons/${id}`, { method: 'DELETE' });
        loadLessons();
    } catch (error) {
        alert('Ошибка удаления');
    }
}


// === ТЕСТЫ ===
async function loadQuizzes() {
    try {
        const response = await fetch(`${API_BASE}/Quizzes`);
        const quizzes = await response.json();
        quizzes.sort((a, b) => a.id - b.id);
        const tbody = document.getElementById('quizzes-tbody');
        tbody.innerHTML = quizzes.map(q => `
            <tr>
                <td>${q.id}</td>
                <td>${q.title}</td>
                <td>Урок ${q.lessonId}</td>
                <td>${q.maxScore}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-primary" onclick="editQuiz(${q.id})">Редактировать</button>
                        <button class="btn btn-danger" onclick="deleteQuiz(${q.id})">Удалить</button>
                    </div>
                </td>
            </tr>
        `).join('');

        const lessonsResponse = await fetch(`${API_BASE}/Lessons`);
        const lessons = await lessonsResponse.json();
        const select = document.getElementById('quiz-lesson');
        if (select) {
            select.innerHTML = lessons.map(l => `<option value="${l.id}">${l.title}</option>`).join('');
        }
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

document.getElementById('add-quiz-btn')?.addEventListener('click', async () => {
	try {
		const lessonsResp = await fetch(`${API_BASE}/Lessons`);
		const lessons = await lessonsResp.json();

		const container = document.getElementById('quiz-form-container');
		const select = document.getElementById('quiz-lesson');
		select.innerHTML = lessons.map(l => `<option value="${l.id}">${escapeHtml(l.title)} (ID:${l.id})</option>`).join('');

		document.getElementById('quiz-id').value = '';
		document.getElementById('quiz-title').value = '';
		document.getElementById('quiz-maxscore').value = '10';

		Array.from(container.querySelectorAll('.qe-question')).forEach(qn => {
			qn.querySelector('.qe-question-text').value = '';
			Array.from(qn.querySelectorAll('.qe-option-text')).forEach((ot, idx) => {
				ot.value = '';
				if (idx === 0) qn.querySelector(`input[type="radio"][value="${1}"]`).checked = true;
			});
		});

		document.getElementById('quiz-form-title').textContent = 'Создать тест';
		container.classList.remove('hidden');

		document.getElementById('quiz-cancel').onclick = () => container.classList.add('hidden');
	} catch (err) {
		alert('Ошибка при подготовке формы: ' + err);
	}
});

function hideQuizForm() {
	const container = document.getElementById('quiz-form-container');
	if (container) container.classList.add('hidden');
}

document.getElementById('quiz-form')?.addEventListener('submit', async (e) => {
	e.preventDefault();
	const id = document.getElementById('quiz-id').value;
	const title = document.getElementById('quiz-title').value.trim();
	const lessonId = parseInt(document.getElementById('quiz-lesson').value);
	const maxScore = parseInt(document.getElementById('quiz-maxscore').value) || 10;

	const container = document.getElementById('quiz-form-container');
	const questionNodes = Array.from(container.querySelectorAll('.qe-question'));

	const questions = questionNodes.map((qn, qIndex) => {
		const qText = qn.querySelector('.qe-question-text').value.trim();
		const optionTexts = Array.from(qn.querySelectorAll('.qe-option-text')).map(i => i.value.trim());
		const radios = qn.querySelectorAll(`input[type="radio"]`);
		let correctIndex = 0;
		radios.forEach((r, rIdx) => { if (r.checked) correctIndex = rIdx; });
		const options = optionTexts.map((t, i) => ({ optionText: t, isCorrect: (i === correctIndex) }));
		return { questionText: qText, options };
	});

	if (!title || questions.some(q => !q.questionText || q.options.some(o => !o.optionText))) {
		alert('Заполните все поля вопросов и вариантов');
		return;
	}

	const payload = { title, lessonId, maxScore, questions };

	try {
		let resp;
		if (id) {
			resp = await fetch(`${API_BASE}/Quizzes/${id}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});
		} else {
			resp = await fetch(`${API_BASE}/Quizzes`, {
				method: 'POST',
			 headers: { 'Content-Type': 'application/json' },
			 body: JSON.stringify(payload)
			});
		}

		if (!resp.ok) {
			const text = await resp.text();
			throw new Error(text || 'Server error');
		}

		alert(id ? 'Тест обновлён' : 'Тест создан');
		hideQuizForm();
		loadQuizzes();
	} catch (err) {
		alert('Ошибка при сохранении теста: ' + err);
	}
});

async function editQuiz(id) {
	try {
		const [quizResp, lessonsResp] = await Promise.all([
			fetch(`${API_BASE}/Quizzes/${id}`),
			fetch(`${API_BASE}/Lessons`)
		]);
		if (!quizResp.ok) throw new Error('Не удалось загрузить тест');
		const quiz = await quizResp.json();
		const lessons = await lessonsResp.json();

		const container = document.getElementById('quiz-form-container');
		const select = document.getElementById('quiz-lesson');
		select.innerHTML = lessons.map(l => `<option value="${l.id}" ${l.id===quiz.lessonId ? 'selected' : ''}>${escapeHtml(l.title)} (ID:${l.id})</option>`).join('');

		document.getElementById('quiz-id').value = quiz.id;
		document.getElementById('quiz-title').value = quiz.title || '';
		document.getElementById('quiz-maxscore').value = quiz.maxScore || 10;

		const qNodes = Array.from(container.querySelectorAll('.qe-question'));
		for (let i = 0; i < qNodes.length; i++) {
			const qn = qNodes[i];
			const q = (quiz.questions && quiz.questions[i]) || { questionText: '', options: [] };
			qn.querySelector('.qe-question-text').value = q.questionText || '';

			const opts = q.options || [];
			const optInputs = Array.from(qn.querySelectorAll('.qe-option-text'));
			optInputs.forEach((oi, idx) => {
				oi.value = (opts[idx] && opts[idx].optionText) ? opts[idx].optionText : '';
				const radio = qn.querySelectorAll(`input[type="radio"]`)[idx];
				if (opts[idx] && opts[idx].isCorrect) radio.checked = true;
				else if (!opts[idx] && idx === 0) radio.checked = true;
			});
		}

		document.getElementById('quiz-form-title').textContent = `Редактировать тест (ID:${quiz.id})`;
		container.classList.remove('hidden');
		document.getElementById('quiz-cancel').onclick = () => container.classList.add('hidden');
	} catch (err) {
		alert('Ошибка при загрузке теста: ' + err);
	}
}

async function deleteQuiz(id) {
    if (!confirm('Удалить тест?')) return;
    try {
        await fetch(`${API_BASE}/Quizzes/${id}`, { method: 'DELETE' });
        loadQuizzes();
    } catch (error) {
        alert('Ошибка удаления');
    }
}

// === ЗАКАЗЫ ===
async function loadOrders() {
    try {
        const response = await fetch(`${API_BASE}/Orders`);
        const orders = await response.json();
        const tbody = document.getElementById('orders-tbody');

        let html = '';
        for (const o of orders) {

            const coursesHtml = (o.orderItems || []).map(oi => {
                const title = oi.course?.title || ('Курс ' + oi.courseId);
                const price = Number(oi.priceAtPurchase || 0).toLocaleString('ru-RU');
                return `${title} — ${price} ₽`;
            }).join('<br/>');

            const total = (typeof o.totalAmount !== 'undefined' && o.totalAmount !== null)
                ? Number(o.totalAmount)
                : (o.orderItems || []).reduce((sum, it) => sum + (Number(it.priceAtPurchase) || 0), 0);

            html += `
                <tr>
                    <td>${o.id}</td>
                    <td>${o.user?.name || 'Unknown'}</td>
                    <td>${new Date(o.orderDate).toLocaleDateString('ru-RU')}</td>
                    <td>
                        <select onchange="updateOrderStatus(${o.id}, this.value)" class="status-select ${o.status}">
                            <option value="pending" ${o.status === 'pending' ? 'selected' : ''}> Ожидание</option>
                            <option value="paid" ${o.status === 'paid' ? 'selected' : ''}> Оплачено</option>
                            <option value="cancelled" ${o.status === 'cancelled' ? 'selected' : ''}> Отменено</option>
                        </select>
                    </td>
                    <td>${coursesHtml || '—'}</td>
                    <td>${total.toLocaleString('ru-RU')} ₽</td>
                    <td>
                        <div class="action-buttons">
                            ${o.status === 'pending' ? `<button class="btn btn-success" onclick="verifyPayment(${o.id}, ${total})" title="Проверить платеж через Tinkoff API">Проверить платеж</button>` : ''}
                            <button class="btn btn-danger" onclick="deleteOrder(${o.id})">Удалить</button>
                        </div>
                    </td>
                </tr>
            `;
        }

        tbody.innerHTML = html;
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

async function updateOrderStatus(orderId, newStatus) {
    try {
        const response = await fetch(`${API_BASE}/Orders/${orderId}`);
        const order = await response.json();

        await fetch(`${API_BASE}/Orders/${orderId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: order.id,
                userId: order.userId,
                orderDate: order.orderDate,
                status: newStatus
            })
        });
        
        // Если статус изменен на "paid", подтверждаем через API для автоматического предоставления доступа
        if (newStatus === 'paid' && order.status !== 'paid') {
            try {
                const confirmResp = await fetch(`${API_BASE}/Payments/confirm/${orderId}`, {
                    method: 'POST',
                    headers: { 'X-User-Id': String(currentAdmin.id) }
                });
                
                if (confirmResp.ok) {
                    const confirmData = await confirmResp.json();
                    alert(
                        `Статус заказа обновлен на: ${newStatus}\n\n` +
                        `✅ Доступ к курсам предоставлен автоматически.\n` +
                        `Создано записей прогресса: ${confirmData.learningProgressRecordsCreated || 0}`
                    );
                } else {
                    alert('Статус заказа обновлен, но произошла ошибка при предоставлении доступа к курсам');
                }
            } catch (confirmError) {
                console.error('Ошибка подтверждения платежа:', confirmError);
                alert('Статус заказа обновлен, но произошла ошибка при предоставлении доступа к курсам');
            }
        } else {
            alert('Статус заказа обновлен на: ' + newStatus);
        }
        
        loadOrders();
    } catch (error) {
        alert('Ошибка обновления статуса: ' + error);
    }
}

async function deleteOrder(id) {
    if (!confirm('Удалить заказ?')) return;
    try {
        await fetch(`${API_BASE}/Orders/${id}`, { method: 'DELETE' });
        loadOrders();
    } catch (error) {
        alert('Ошибка удаления');
    }
}

// === ПРОВЕРКА ПЛАТЕЖЕЙ ЧЕРЕЗ TINKOFF API ===
async function verifyPayment(orderId, expectedAmount) {
    // Показываем модальное окно для ввода номера счета
    const accountNumber = prompt(
        `Проверка платежа для заказа #${orderId}\n\n` +
        `Ожидаемая сумма: ${expectedAmount.toLocaleString('ru-RU')} ₽\n\n` +
        `Введите номер счета для проверки (20 или 22 цифры):\n` +
        `По умолчанию: 40702810110011000000`,
        '40702810110011000000'
    );
    
    if (!accountNumber) return;
    
    if (!/^(\d{20}|\d{22})$/.test(accountNumber.trim())) {
        alert('Номер счета должен содержать 20 или 22 цифры');
        return;
    }
    
    try {
        // Показываем индикатор загрузки
        const loadingMsg = `Проверка платежа через Tinkoff API...\nЭто может занять несколько секунд.`;
        const loadingAlert = alert(loadingMsg);
        
        // Получаем информацию о заказе для определения периода проверки
        const orderResp = await fetch(`${API_BASE}/Orders/${orderId}`);
        if (!orderResp.ok) throw new Error('Не удалось получить информацию о заказе');
        const order = await orderResp.json();
        
        const from = new Date(order.orderDate);
        const to = new Date();
        
        // Проверяем платеж через Tinkoff API
        const verifyResp = await fetch(`${API_BASE}/Payments/verify-and-confirm?autoConfirm=true`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-User-Id': String(currentAdmin.id)
            },
            body: JSON.stringify({
                orderId: orderId,
                accountNumber: accountNumber.trim(),
                from: from.toISOString(),
                to: to.toISOString()
            })
        });
        
        if (!verifyResp.ok) {
            const errorText = await verifyResp.text();
            throw new Error(`Ошибка проверки: ${errorText}`);
        }
        
        const result = await verifyResp.json();
        
        if (result.isPaymentFound) {
            alert(
                `✅ Платеж найден!\n\n` +
                `Найдено операций: ${result.operationsCount}\n` +
                `Общая сумма: ${result.totalAmount.toLocaleString('ru-RU')} ₽\n` +
                `Ожидаемая сумма: ${result.expectedAmount.toLocaleString('ru-RU')} ₽\n\n` +
                `${result.message || 'Платеж подтвержден автоматически. Доступ к курсам предоставлен.'}`
            );
            // Обновляем список заказов
            loadOrders();
        } else {
            alert(
                `❌ Платеж не найден\n\n` +
                `Ожидаемая сумма: ${result.expectedAmount.toLocaleString('ru-RU')} ₽\n` +
                `Период проверки: ${from.toLocaleDateString('ru-RU')} - ${to.toLocaleDateString('ru-RU')}\n\n` +
                `${result.message || 'Платеж на указанную сумму не найден за указанный период.'}\n\n` +
                `Проверьте:\n` +
                `- Правильность номера счета\n` +
                `- Период проверки\n` +
                `- Сумму платежа`
            );
        }
    } catch (error) {
        console.error('Ошибка проверки платежа:', error);
        alert('Ошибка при проверке платежа: ' + (error.message || error));
    }
}

// === ОТЗЫВЫ ===
async function loadReviews() {
    try {
        const response = await fetch(`${API_BASE}/Reviews`);
        const reviews = await response.json();
        const tbody = document.getElementById('reviews-tbody');
        const isAdmin = !!(currentAdmin?.isAdmin ?? currentAdmin?.IsAdmin);
        tbody.innerHTML = (reviews || []).map(r => {
            const deleteBtn = isAdmin ? `<button class="btn btn-danger" onclick="deleteReview(${r.id})">Удалить</button>` : '';
            return `
            <tr>
                <td>${r.id}</td>
                <td>${escapeHtml(r.user?.name || 'Unknown')}</td>
                <td>${escapeHtml(r.course?.title || 'Unknown')}</td>
                <td>${escapeHtml(r.reviewText || '')}</td>
                <td>${'⭐'.repeat(r.rating)}</td>
                <td>${new Date(r.reviewDate).toLocaleDateString('ru-RU')}</td>
                <td>${deleteBtn}</td>
            </tr>`;
        }).join('');
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

async function deleteReview(id) {
    if (!confirm('Удалить отзыв?')) return;
    try {
        const resp = await fetch(`${API_BASE}/Reviews/${id}`, {
            method: 'DELETE',
            headers: { 'X-User-Id': String(currentAdmin?.id ?? '') }
        });
        if (!resp.ok) {
            const txt = await resp.text();
            throw new Error(txt || `Ошибка ${resp.status}`);
        }
        await loadReviews();
    } catch (error) {
        console.error('Ошибка удаления отзыва:', error);
        alert('Ошибка удаления отзыва: ' + (error.message || error));
    }
}

function logout() {
    sessionStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

async function resetPasswordAdmin(userId) {
    if (!confirm('Сбросить пароль для пользователя? Система сгенерирует временный пароль и вернет его.')) return;
    try {
        const resp = await fetch(`${API_BASE}/Users/${userId}/reset-password-admin`, {
            method: 'POST',
            headers: { 'X-User-Id': String(currentAdmin.id) }
        });
        if (!resp.ok) {
            const txt = await resp.text();
            throw new Error(txt || `Ошибка ${resp.status}`);
        }
        const data = await resp.json();
        const temp = data?.tempPassword;
        if (temp) {
            openPasswordResetModal(temp, userId);
        } else {
            alert('Сервер вернул нечёткий ответ при сбросе пароля.');
        }
    } catch (err) {
        console.error('resetPasswordAdmin error:', err);
        alert('Не удалось сбросить пароль: ' + (err.message || err));
    }
}

function openPasswordResetModal(tempPassword, userId) {
    closePasswordResetModal();
    
    const html = `
    <div id="password-reset-modal" class="modal">
      <div class="modal-content">
        <h2>Пароль сброшен</h2>
        <p style="margin-bottom: 15px; color: #666;">Временный пароль для пользователя:</p>
        <div class="password-display-container">
          <input type="text" id="reset-password-display" value="${escapeHtml(tempPassword)}" readonly class="password-display-input">
          <button type="button" id="copy-password-btn" class="btn btn-primary" onclick="copyResetPassword()">
            <span id="copy-password-text">Копировать</span>
          </button>
        </div>
        <p style="margin-top: 15px; color: #999; font-size: 0.9rem;">Поменяйте пароль у пользователя после входа!!!</p>
        <div class="form-actions" style="margin-top: 20px;">
          <button type="button" id="password-reset-close" class="btn btn-secondary">Закрыть</button>
        </div>
      </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    
    document.getElementById('password-reset-close').addEventListener('click', closePasswordResetModal);
    
    // Автоматически выделить текст в поле
    const passwordInput = document.getElementById('reset-password-display');
    passwordInput.select();
    passwordInput.setSelectionRange(0, 99999); // Для мобильных устройств
}

function closePasswordResetModal() {
    const modal = document.getElementById('password-reset-modal');
    if (modal) modal.remove();
}

async function copyResetPassword() {
    const passwordInput = document.getElementById('reset-password-display');
    const password = passwordInput.value;
    
    try {
        // Используем современный Clipboard API
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(password);
        } else {
            // Fallback для старых браузеров
            passwordInput.select();
            passwordInput.setSelectionRange(0, 99999); // Для мобильных устройств
            document.execCommand('copy');
        }
        
        // Обновляем текст кнопки
        const copyBtn = document.getElementById('copy-password-btn');
        const copyText = document.getElementById('copy-password-text');
        const originalText = copyText.textContent;
        copyText.textContent = 'Скопировано!';
        copyBtn.style.background = 'linear-gradient(135deg,rgb(0, 255, 106) 0%, #229954 100%)';
        
        // Возвращаем исходный текст через 2 секунды
        setTimeout(() => {
            copyText.textContent = originalText;
            copyBtn.style.background = '';
        }, 2000);
    } catch (err) {
        console.error('Ошибка копирования:', err);
        // Fallback: выделяем текст для ручного копирования
        passwordInput.select();
        passwordInput.setSelectionRange(0, 99999);
        alert('Не удалось скопировать автоматически. Пароль выделен - нажмите Ctrl+C для копирования.');
    }
}

function escapeHtml(str) {
    return (str || '').toString()
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
