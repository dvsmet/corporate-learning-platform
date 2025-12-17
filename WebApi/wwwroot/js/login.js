const API_BASE = 'http://localhost:5233/api';

const ADMIN_EMAILS = ['admin@company.com'];

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    
    try {

        const response = await fetch(`${API_BASE}/Users/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        if (!response.ok) {
            const error = await response.json();
            showError(error.message || 'Ошибка входа');
            return;
        }
        
        const user = await response.json();
        
        const isAdmin = (user.isAdmin ?? user.IsAdmin) === true;
        user.isAdmin = isAdmin;
        user.isInstructor = (user.isInstructor ?? user.IsInstructor) === true;

        sessionStorage.setItem('currentUser', JSON.stringify(user));

        if (user.isAdmin) {
            window.location.href = 'admin-dashboard.html';
        } else if (user.isInstructor) {
            window.location.href = 'instructor-dashboard.html';
        } else {
            window.location.href = 'user-dashboard.html';
        }
        
    } catch (error) {
        console.error('Ошибка:', error);
        showError('Не удалось войти в систему');
    }
});

function showError(message) {
    const errorDiv = document.getElementById('error-message');
    errorDiv.textContent = message;
    errorDiv.classList.remove('hidden');
    
    setTimeout(() => {
        errorDiv.classList.add('hidden');
    }, 5000);
}
