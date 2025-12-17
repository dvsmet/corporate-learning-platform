const API_BASE = 'http://localhost:5233/api';
let currentInstructor = null;
let questionCounter = 0;

document.addEventListener('DOMContentLoaded', () => {
    const userStr = sessionStorage.getItem('currentUser') || localStorage.getItem('currentUser');
    if (!userStr) { location.href = 'login.html'; return; }
    try {
        currentInstructor = JSON.parse(userStr);
    } catch (e) {
        sessionStorage.removeItem('currentUser');
        location.href = 'login.html';
        return;
    }

    const nameEl = document.getElementById('instructor-name');
    if (nameEl) nameEl.textContent = currentInstructor.name || '';

    loadInstructorProfile();
    initMenu();
    loadMyCourses();
    document.getElementById('instructor-logout-btn')?.addEventListener('click', () => {
        sessionStorage.removeItem('currentUser');
        localStorage.removeItem('currentUser');
        location.href = 'login.html';
    });

    document.getElementById('instr-add-lesson-btn')?.addEventListener('click', showInstrLessonForm);
    document.getElementById('instr-lesson-form-el')?.addEventListener('submit', submitInstrLesson);

    document.getElementById('instr-add-quiz-btn')?.addEventListener('click', openInstrQuizForm);
    document.getElementById('instr-quiz-form')?.addEventListener('submit', submitInstrQuizForm);
    document.getElementById('instr-quiz-cancel')?.addEventListener('click', () => document.getElementById('instr-quiz-form-container')?.classList.add('hidden'));
    document.getElementById('instr-add-question-btn')?.addEventListener('click', () => {
        const editor = document.getElementById('instr-quiz-questions-editor');
        if (!editor) return;
        editor.appendChild(createQuestionElement(null));
    });
});

function fetchAuth(url, opts = {}) {
    const headers = Object.assign({}, opts.headers || {}, { 'X-User-Id': String(currentInstructor.id) });
    return fetch(url, Object.assign({}, opts, { headers }));
}

function initMenu(){
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.menu-item').forEach(x=>x.classList.remove('active'));
            item.classList.add('active');
            const tab = item.dataset.tab;
            document.querySelectorAll('.tab-content').forEach(c=>c.classList.remove('active'));
            const sec = document.getElementById(`${tab}-section`);
            if (sec) sec.classList.add('active');
            if (tab === 'courses') loadMyCourses();
            if (tab === 'lessons') loadLessons();
            if (tab === 'quizzes') loadQuizzes();
            if (tab === 'reviews') loadReviews();
        });
    });
}

async function loadMyCourses(){
    try {
        const resp = await fetchAuth(`${API_BASE}/Courses`);
        if (!resp.ok) throw new Error('Не удалось загрузить курсы');
        const courses = await resp.json();
        const tbody = document.getElementById('instr-courses-tbody');
        if (tbody) tbody.innerHTML = (courses || []).map(c=>`<tr><td>${c.id}</td><td>${escapeHtml(c.title)}</td><td>${c.durationHours}</td><td>${Number(c.price).toLocaleString('ru-RU')} ₽</td><td><button class="btn btn-primary" onclick="openCourse(${c.id})">Уроки</button></td></tr>`).join('') || '<tr><td colspan="5" class="loading">Курсов нет</td></tr>';
        const sel = document.getElementById('instr-lesson-course');
        if (sel) sel.innerHTML = (courses || []).map(c => `<option value="${c.id}">${escapeHtml(c.title)}</option>`).join('');
    } catch (err) {
        console.error(err);
        const tbody = document.getElementById('instr-courses-tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="loading">Ошибка загрузки курсов</td></tr>';
    }
}

function openCourse(courseId){
    document.querySelectorAll('.menu-item').forEach(x=>x.classList.remove('active'));
    const lessonsTab = document.querySelector('[data-tab="lessons"]');
    if (lessonsTab) lessonsTab.classList.add('active');
    document.querySelectorAll('.tab-content').forEach(c=>c.classList.remove('active'));
    document.getElementById('lessons-section')?.classList.add('active');
    loadLessons(courseId);
}

async function loadLessons(filterCourseId = null){
    try {
        const resp = await fetchAuth(`${API_BASE}/Lessons`);
        if (!resp.ok) throw new Error('Не удалось загрузить уроки');
        const lessons = await resp.json();
        const filtered = (lessons || []).filter(l => (filterCourseId ? l.courseId === filterCourseId : true));
        const tbody = document.getElementById('instr-lessons-tbody');
        if (!tbody) return;
        tbody.innerHTML = filtered.sort((a,b)=> (a.lessonNumber||0)-(b.lessonNumber||0)).map(l=>`<tr><td>${l.id}</td><td>${escapeHtml(l.title)}</td><td>${l.lessonNumber}</td><td>${l.videoUrl? 'Да':'Нет'}</td><td><button class="btn btn-primary" onclick="editLessonInstr(${l.id})">✏️</button> <button class="btn btn-danger" onclick="deleteLessonInstr(${l.id})">🗑️</button></td></tr>`).join('') || '<tr><td colspan="5" class="loading">Уроков нет</td></tr>';
    } catch (err) {
        console.error(err);
        const tbody = document.getElementById('instr-lessons-tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="loading">Ошибка загрузки уроков</td></tr>';
    }
}

async function deleteLessonInstr(id){
    if(!confirm('Удалить урок?')) return;
    try { await fetchAuth(`${API_BASE}/Lessons/${id}`, { method:'DELETE' }); loadLessons(); } catch(e){ alert('Ошибка удаления: '+e); }
}

function showInstrLessonForm(){ document.getElementById('instr-lesson-form')?.classList.remove('hidden'); document.getElementById('instr-lesson-form-el')?.reset(); }
function hideInstrLessonForm(){ document.getElementById('instr-lesson-form')?.classList.add('hidden'); }

async function submitInstrLesson(e){
    e.preventDefault();
    try {
        const id = document.getElementById('instr-lesson-id').value;
        const payload = {
            title: document.getElementById('instr-lesson-title').value,
            courseId: parseInt(document.getElementById('instr-lesson-course').value),
            lessonNumber: parseInt(document.getElementById('instr-lesson-number').value)
        };
        if (id) await fetchAuth(`${API_BASE}/Lessons/${id}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
        else await fetchAuth(`${API_BASE}/Lessons`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
        hideInstrLessonForm(); loadLessons();
    } catch (err) { alert('Ошибка сохранения урока: '+err); }
}

async function editLessonInstr(id){
    try {
        const r = await fetchAuth(`${API_BASE}/Lessons/${id}`);
        if (!r.ok) throw new Error('Не удалось загрузить урок');
        const l = await r.json();
        document.getElementById('instr-lesson-id').value = l.id;
        document.getElementById('instr-lesson-course').value = l.courseId;
        document.getElementById('instr-lesson-title').value = l.title;
        document.getElementById('instr-lesson-number').value = l.lessonNumber;
        document.getElementById('instr-lesson-form')?.classList.remove('hidden');
    } catch (err) { alert('Ошибка загрузки урока: '+err); }
}

async function loadReviews(){
    try {
        const resp = await fetchAuth(`${API_BASE}/Reviews`);
        if (!resp.ok) throw new Error('Не удалось загрузить отзывы');
        const reviews = await resp.json();
        const tbody = document.getElementById('instr-reviews-tbody');
        if (!tbody) return;
        tbody.innerHTML = (reviews || []).map(r => `<tr><td>${r.id}</td><td>${escapeHtml(r.user?.name||'')}</td><td>${escapeHtml(r.course?.title||'')}</td><td>${escapeHtml(r.reviewText||'')}</td><td>${'⭐'.repeat(r.rating)}</td></tr>`).join('') || '<tr><td colspan="5" class="loading">Отзывов нет</td></tr>';
    } catch (err) {
        console.error(err);
        const tbody = document.getElementById('instr-reviews-tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="loading">Ошибка загрузки отзывов</td></tr>';
    }
}

function createOptionElement(qUniqueId, optionText = '', isCorrect = false) {
    const row = document.createElement('div');
    row.className = 'qe-option-row';
    row.style.display = 'flex';
    row.style.gap = '8px';
    row.style.alignItems = 'center';
    row.style.margin = '6px 0';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = `instr-correct-${qUniqueId}`;
    radio.style.marginRight = '8px';
    if (isCorrect) radio.checked = true;
    radio.addEventListener('click', (e)=>e.stopPropagation());

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'qe-option-text';
    input.placeholder = 'Вариант ответа';
    input.value = optionText;
    input.required = true;
    input.style.flex = '1';
    input.style.padding = '6px';
    input.addEventListener('mousedown', (e)=>e.stopPropagation());

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn btn-secondary remove-option-btn';
    removeBtn.textContent = 'Удалить';
    removeBtn.style.marginLeft = '6px';
    removeBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const container = row.parentElement;
        if (!container) return;
        if (container.querySelectorAll('.qe-option-row').length <= 1) {
            alert('В вопросе должен быть хотя бы один вариант');
            return;
        }
        row.remove();
    });

    row.appendChild(radio);
    row.appendChild(input);
    row.appendChild(removeBtn);
    return row;
}

function addOption(qElem, optionText = '', isCorrect = false) {
    const optsContainer = qElem.querySelector('.qe-options');
    const qUniqueId = qElem.dataset.qid;
    const optEl = createOptionElement(qUniqueId, optionText, isCorrect);
    optsContainer.appendChild(optEl);
}

function createQuestionElement(initial = null) {
    const qid = ++questionCounter;
    const wrapper = document.createElement('div');
    wrapper.className = 'form-group qe-question';
    wrapper.dataset.qid = qid;

    const label = document.createElement('label');
    label.innerHTML = `<strong>Вопрос</strong>`;
    wrapper.appendChild(label);

    const qInput = document.createElement('input');
    qInput.type = 'text';
    qInput.className = 'qe-question-text';
    qInput.placeholder = 'Текст вопроса';
    qInput.required = true;
    qInput.style.margin = '8px 0';
    qInput.style.padding = '8px';
    wrapper.appendChild(qInput);

    const optsContainer = document.createElement('div');
    optsContainer.className = 'qe-options';
    wrapper.appendChild(optsContainer);

    const optsActions = document.createElement('div');
    optsActions.style.marginTop = '6px';
    const addOptBtn = document.createElement('button');
    addOptBtn.type = 'button';
    addOptBtn.className = 'btn btn-secondary';
    addOptBtn.textContent = '+ Добавить вариант';
    addOptBtn.addEventListener('click', () => addOption(wrapper));
    optsActions.appendChild(addOptBtn);

    const removeQuestionBtn = document.createElement('button');
    removeQuestionBtn.type = 'button';
    removeQuestionBtn.className = 'btn btn-danger';
    removeQuestionBtn.textContent = 'Удалить вопрос';
    removeQuestionBtn.style.marginLeft = '8px';
    removeQuestionBtn.addEventListener('click', () => {
        const editor = document.getElementById('instr-quiz-questions-editor');
        if (editor.querySelectorAll('.qe-question').length <= 1) {
            alert('Должен быть хотя бы один вопрос в тесте');
            return;
        }
        wrapper.remove();
    });
    optsActions.appendChild(removeQuestionBtn);

    wrapper.appendChild(optsActions);

    if (initial) {
        qInput.value = initial.questionText || '';
        const options = initial.options || [];
        if (options.length) {
            options.forEach(opt => addOption(wrapper, opt.optionText || '', !!opt.isCorrect));
        } else {
            addOption(wrapper, '', false);
        }
    } else {
        addOption(wrapper, '', true);
        addOption(wrapper, '', false);
        addOption(wrapper, '', false);
        addOption(wrapper, '', false);
    }

    return wrapper;
}

function addQuestionDefaultCount(n) {
    const editor = document.getElementById('instr-quiz-questions-editor');
    if (!editor) return;
    for (let i = 0; i < n; i++) editor.appendChild(createQuestionElement(null));
}

async function openInstrQuizForm() {
    try {
        const lessonsResp = await fetchAuth(`${API_BASE}/Lessons`);
        if (!lessonsResp.ok) throw new Error('Не удалось загрузить уроки');
        const lessons = await lessonsResp.json();
        const myLessons = (lessons || []).filter(l => (l.course && l.course.instructorId === currentInstructor.id) || l.courseId && l.courseIdOwner === currentInstructor.id || true);
        const select = document.getElementById('instr-quiz-lesson');
        if (select) {
            const coursesResp = await fetchAuth(`${API_BASE}/Courses`);
            const courses = await coursesResp.json();
            const myCourseIds = (courses || []).map(c => c.id);
            const filteredLessons = (lessons || []).filter(l => myCourseIds.includes(l.courseId));
            select.innerHTML = (filteredLessons || []).map(l => `<option value="${l.id}">${escapeHtml(l.title)} (ID:${l.id})</option>`).join('');
        }

        document.getElementById('instr-quiz-id').value = '';
        document.getElementById('instr-quiz-title').value = '';
        document.getElementById('instr-quiz-maxscore').value = '10';
        const editor = document.getElementById('instr-quiz-questions-editor');
        if (editor) { editor.innerHTML = ''; addQuestionDefaultCount(3); }

        document.getElementById('instr-quiz-form-title').textContent = 'Создать тест';
        document.getElementById('instr-quiz-form-container')?.classList.remove('hidden');
    } catch (err) {
        alert('Ошибка подготовки формы теста: ' + err);
    }
}

async function submitInstrQuizForm(e){
    e.preventDefault();
    try {
        const id = document.getElementById('instr-quiz-id').value;
        const title = document.getElementById('instr-quiz-title').value.trim();
        const lessonId = parseInt(document.getElementById('instr-quiz-lesson').value);
        const maxScore = parseInt(document.getElementById('instr-quiz-maxscore').value) || 10;
        const editor = document.getElementById('instr-quiz-questions-editor');
        const qNodes = Array.from(editor.querySelectorAll('.qe-question'));

        const questions = qNodes.map((qn) => {
            const qText = qn.querySelector('.qe-question-text').value.trim();
            const optionInputs = Array.from(qn.querySelectorAll('.qe-option-row'));
            const options = optionInputs.map((optRow) => {
                const txt = optRow.querySelector('.qe-option-text').value.trim();
                const radio = optRow.querySelector('input[type="radio"]');
                const name = radio.name;
                const siblings = Array.from(qn.querySelectorAll('.qe-option-row'));
                const radios = siblings.map(s => s.querySelector('input[type="radio"]'));
                const checkedIndex = radios.findIndex(r => r.checked);
                const isCorrect = (siblings.indexOf(optRow) === checkedIndex);
                return { optionText: txt, isCorrect };
            });
            return { questionText: qText, options };
        });

        if (!title || questions.some(q => !q.questionText || q.options.some(o => !o.optionText))) {
            alert('Заполните все поля вопросов и вариантов');
            return;
        }

        const payload = { title, lessonId, maxScore, questions };
        let resp;
        if (id) {
            resp = await fetchAuth(`${API_BASE}/Quizzes/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        } else {
            resp = await fetchAuth(`${API_BASE}/Quizzes`, {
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
        document.getElementById('instr-quiz-form-container')?.classList.add('hidden');
        loadQuizzes();
    } catch (err) {
        alert('Ошибка при сохранении теста: ' + err);
    }
}

async function loadQuizzes(){
    try {
        const resp = await fetchAuth(`${API_BASE}/Quizzes`);
        if (!resp.ok) throw new Error('Не удалось загрузить тесты');
        const quizzes = await resp.json();
        const tbody = document.getElementById('instr-quizzes-tbody');
        if (!tbody) return;
        tbody.innerHTML = (quizzes || []).map(q => `<tr><td>${q.id}</td><td>${escapeHtml(q.title)}</td><td>Урок ${q.lessonId}</td><td>${q.maxScore}</td><td><button class="btn btn-primary" onclick="editQuizInstr(${q.id})">Редактировать</button> <button class="btn btn-danger" onclick="deleteQuizInstr(${q.id})">Удалить</button></td></tr>`).join('') || '<tr><td colspan="5" class="loading">Тестов нет</td></tr>';
    } catch (err) {
        console.error(err);
        const tbody = document.getElementById('instr-quizzes-tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="loading">Ошибка загрузки тестов</td></tr>';
    }
}

async function editQuizInstr(id){
    try {
        const [quizResp, lessonsResp] = await Promise.all([ fetchAuth(`${API_BASE}/Quizzes/${id}`), fetchAuth(`${API_BASE}/Lessons`) ]);
        if (!quizResp.ok) throw new Error('Не удалось загрузить тест');
        const quiz = await quizResp.json();
        const lessons = await lessonsResp.json();

        const select = document.getElementById('instr-quiz-lesson');
        if (select) {
            const coursesResp = await fetchAuth(`${API_BASE}/Courses`);
            const courses = await coursesResp.json();
            const myCourseIds = (courses || []).map(c => c.id);
            const filteredLessons = (lessons || []).filter(l => myCourseIds.includes(l.courseId));
            select.innerHTML = filteredLessons.map(l => `<option value="${l.id}" ${l.id===quiz.lessonId ? 'selected' : ''}>${escapeHtml(l.title)} (ID:${l.id})</option>`).join('');
        }

        document.getElementById('instr-quiz-id').value = quiz.id;
        document.getElementById('instr-quiz-title').value = quiz.title || '';
        document.getElementById('instr-quiz-maxscore').value = quiz.maxScore || 10;

        const editor = document.getElementById('instr-quiz-questions-editor');
        editor.innerHTML = '';
        questionCounter = 0;
        const questions = quiz.questions || [];
        if (questions.length === 0) editor.appendChild(createQuestionElement(null));
        else questions.forEach(q => editor.appendChild(createQuestionElement({ questionText: q.questionText, options: (q.options || []).map(o => ({ optionText: o.optionText, isCorrect: !!o.isCorrect })) })));

        document.getElementById('instr-quiz-form-title').textContent = `Редактировать тест (ID:${quiz.id})`;
        document.getElementById('instr-quiz-form-container')?.classList.remove('hidden');
    } catch (err) {
        alert('Ошибка при загрузке теста: ' + err);
    }
}

async function deleteQuizInstr(id){
    if(!confirm('Удалить тест?')) return;
    try {
        const resp = await fetchAuth(`${API_BASE}/Quizzes/${id}`, { method: 'DELETE' });
        if (!resp.ok) {
            const text = await resp.text();
            throw new Error(text || 'Ошибка удаления');
        }
        await loadQuizzes();
    } catch (err) {
        alert('Ошибка удаления теста: ' + err);
    }
}

function escapeHtml(s){ return (s||'').toString().replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }

function loadInstructorProfile() {
    const container = document.getElementById('instr-profile-info');
    if (!container || !currentInstructor) return;
    const reg = currentInstructor.registrationDate ?? currentInstructor.registration_date ?? '';
    container.innerHTML = `
        <div class="info-row"><div class="info-label">Имя:</div><div class="info-value">${escapeHtml(currentInstructor.name)}</div></div>
        <div class="info-row"><div class="info-label">Email:</div><div class="info-value">${escapeHtml(currentInstructor.email)}</div></div>
        <div class="info-row"><div class="info-label">Дата регистрации:</div><div class="info-value">${reg ? new Date(reg).toLocaleString() : '—'}</div></div>
    `;
}

function openInstrChangePasswordModal() {
    closeInstrChangePasswordModal();
    const html = `
    <div id="instr-change-password-modal" class="modal">
      <div class="modal-content">
        <h2>Смена пароля</h2>
        <form id="instr-change-password-form">
          <div class="form-group">
            <label>Новый пароль</label>
            <input id="instr-new-password" type="password" required>
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-success">Сменить</button>
            <button type="button" id="instr-change-password-cancel" class="btn btn-secondary">Отмена</button>
          </div>
        </form>
      </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', html);
    document.getElementById('instr-change-password-cancel').addEventListener('click', closeInstrChangePasswordModal);
    document.getElementById('instr-change-password-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await submitInstrChangePassword();
    });
}

function closeInstrChangePasswordModal() {
    const m = document.getElementById('instr-change-password-modal');
    if (m) m.remove();
}

async function submitInstrChangePassword() {
    const newPassEl = document.getElementById('instr-new-password');
    if (!newPassEl) { alert('Форма не найдена'); return; }
    const newPass = newPassEl.value;
    if (!newPass) { alert('Введите новый пароль'); return; }

    try {
        const resp = await fetch(`${API_BASE}/Users/${currentInstructor.id}/change-password`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-User-Id': String(currentInstructor.id)
            },
            body: JSON.stringify({ newPassword: newPass })
        });

        if (!resp.ok) {
            const text = await resp.text();
            throw new Error(text || resp.statusText || 'Ошибка сервера');
        }

        alert('Пароль успешно изменён');
        closeInstrChangePasswordModal();
    } catch (err) {
        console.error('submitInstrChangePassword error:', err);
        alert('Не удалось сменить пароль: ' + (err.message || err));
    }
}
