
const API_URL = "/api";

// Получаем JWT-токен
function getToken() {
    return localStorage.getItem("token");
}

// Сохраняем данные авторизованного пользователя
function saveAuth(data) {
    if (!data || !data.token) {
        throw new Error("Сервер не вернул JWT-токен.");
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("userId", data.userId);
    localStorage.setItem("fullName", data.fullName);
    localStorage.setItem("email", data.email);
    localStorage.setItem("role", data.role);
}

// Удаляем данные авторизации
function clearAuth() {
    localStorage.removeItem("token");
    localStorage.removeItem("userId");
    localStorage.removeItem("fullName");
    localStorage.removeItem("email");
    localStorage.removeItem("role");
}

// Универсальный HTTP-запрос
async function apiRequest(endpoint, options = {}) {
    const headers = {
        ...(options.headers || {})
    };

    if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    const token = getToken();

    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers
    });

    const contentType = response.headers.get("content-type") || "";

    let data = null;

    if (contentType.includes("application/json")) {
        data = await response.json();
    } else {
        const text = await response.text();
        data = text || null;
    }

    if (!response.ok) {
        let message = "Произошла ошибка сервера.";

        if (typeof data === "string" && data.trim()) {
            message = data;
        } else if (data?.message) {
            message = data.message;
        } else if (data?.title) {
            message = data.title;
        } else if (data?.errors) {
            message = Object.values(data.errors)
                .flat()
                .join(" ");
        }

        const error = new Error(message);
        error.status = response.status;

        throw error;
    }

    return data;
}
