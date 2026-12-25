
const registerForm = document.getElementById("registerForm");
const registerButton = document.getElementById("registerButton");
const message = document.getElementById("message");

redirectIfAuthenticated();

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message ${type}`;
}

registerForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword =
        document.getElementById("confirmPassword").value;

    if (password.length < 8) {
        showMessage("Пароль должен содержать минимум 8 символов.", "error");
        return;
    }

    if (password !== confirmPassword) {
        showMessage("Пароли не совпадают.", "error");
        return;
    }

    registerButton.disabled = true;
    registerButton.textContent = "Регистрация...";

    try {
        const result = await apiRequest("/Auth/register", {
            method: "POST",
            body: JSON.stringify({
                fullName: fullName,
                email: email,
                password: password
            })
        });

        saveAuth(result);

        showMessage("Регистрация успешна! Перенаправление...", "success");

        setTimeout(() => {
            window.location.href = "/dashboard.html";
        }, 700);

    } catch (error) {
        showMessage(error.message, "error");

        registerButton.disabled = false;
        registerButton.textContent = "Создать аккаунт";
    }
});
