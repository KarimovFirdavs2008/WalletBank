
const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const message = document.getElementById("message");

redirectIfAuthenticated();

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message ${type}`;
}

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    loginButton.disabled = true;
    loginButton.textContent = "Выполняется вход...";

    try {
        const result = await apiRequest("/Auth/login", {
            method: "POST",
            body: JSON.stringify({
                email: email,
                password: password
            })
        });

        saveAuth(result);

        showMessage("Вход выполнен успешно!", "success");

        setTimeout(() => {
            window.location.href = "/dashboard.html";
        }, 500);

    } catch (error) {
        showMessage(error.message, "error");

        loginButton.disabled = false;
        loginButton.textContent = "Войти в аккаунт";
    }
});
