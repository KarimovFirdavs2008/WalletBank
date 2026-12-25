
// Проверяем, авторизован ли пользователь
function requireAuth() {
    if (!getToken()) {
        window.location.href = "/login.html";
    }
}

// Если пользователь уже вошёл,
// не показываем ему повторно регистрацию и вход
function redirectIfAuthenticated() {
    if (getToken()) {
        window.location.href = "/dashboard.html";
    }
}

// Выход из аккаунта
function logout() {
    clearAuth();
    window.location.href = "/login.html";
}
