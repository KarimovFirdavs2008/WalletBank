
const userSelect = document.getElementById("userSelect");
const permissionsList = document.getElementById("permissionsList");
const userInfo = document.getElementById("userInfo");
const message = document.getElementById("message");
const saveButton = document.getElementById("saveButton");
const resetButton = document.getElementById("resetButton");

let allPermissions = [];
let selectedUserId = null;

// Проверка доступа к странице
async function initializePermissionsPage() {
    requireAuth();

    if (localStorage.getItem("role") !== "SuperAdmin") {
        document.body.innerHTML = `
            <div style="text-align:center; padding:60px">
                <h2>Доступ запрещён</h2>
                <p>Эта страница доступна только SuperAdmin.</p>
                <a href="/dashboard.html">Вернуться в кабинет</a>
            </div>
        `;
        return;
    }

    try {
        await loadPermissions();
        await loadUsers();

    } catch (error) {
        showMessage(error.message, "error");
    }
}

// Получить все разрешения
async function loadPermissions() {
    allPermissions = await apiRequest("/Permissions");

}

// Получить всех пользователей
async function loadUsers() {
    const users = await apiRequest("/Permissions/users");

    userSelect.innerHTML = `
        <option value="">Выбери пользователя</option>
    `;

    users.forEach(user => {
        const option = document.createElement("option");

        option.value = user.id;
        option.textContent =
            `${user.fullName} (${user.role}) — ${user.email}`;

        // SuperAdmin нельзя редактировать через этот интерфейс
        if (user.role === "SuperAdmin") {
            option.disabled = true;
        }

        userSelect.appendChild(option);
    });
}

// Выбор пользователя
userSelect.addEventListener("change", async () => {
    selectedUserId = userSelect.value || null;

    clearMessage();

    if (!selectedUserId) {
        permissionsList.innerHTML =
            '<p class="empty">Сначала выбери пользователя.</p>';

        userInfo.textContent = "";
        saveButton.disabled = true;
        resetButton.disabled = true;
        return;
    }

    await loadUserPermissions(selectedUserId);
});

// Получить разрешения выбранного пользователя
async function loadUserPermissions(userId) {
    try {
        const result = await apiRequest(
            `/Permissions/users/${userId}`
        );

        userInfo.textContent =
            `${result.user.fullName} | ${result.user.email} | Роль: ${result.user.role}`;

        const assignedIds = result.permissions.map(
            permission => permission.permissionId
        );

        renderPermissions(assignedIds);

        saveButton.disabled = false;
        resetButton.disabled = false;

    } catch (error) {
        showMessage(error.message, "error");
    }
}

// Показать разрешения
function renderPermissions(assignedIds) {
    permissionsList.innerHTML = "";

    if (allPermissions.length === 0) {
        permissionsList.innerHTML =
            '<p class="empty">Разрешения не найдены.</p>';
        return;
    }

    allPermissions.forEach(permission => {
        const row = document.createElement("div");
        row.className = "permission";

        const info = document.createElement("div");
        info.className = "permission-info";

        const title = document.createElement("strong");
        title.textContent = permission.description;

        const code = document.createElement("small");
        code.textContent = permission.code;

        info.appendChild(title);
        info.appendChild(code);

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "permission-checkbox";
        checkbox.value = permission.id;
        checkbox.checked = assignedIds.includes(permission.id);

        row.appendChild(info);
        row.appendChild(checkbox);

        permissionsList.appendChild(row);
    });
}

// Сохранить разрешения
saveButton.addEventListener("click", async () => {
    if (!selectedUserId) return;

    try {
        saveButton.disabled = true;

        const permissionIds = Array.from(
            document.querySelectorAll(".permission-checkbox:checked")
        ).map(checkbox => Number(checkbox.value));

        await apiRequest(`/Permissions/users/${selectedUserId}`, {
            method: "PUT",
            body: JSON.stringify({
                permissionIds: permissionIds
            })
        });

        showMessage(
            "Разрешения успешно сохранены!",
            "success"
        );

    } catch (error) {
        showMessage(error.message, "error");

    } finally {
        saveButton.disabled = false;
    }
});

// Снять все галочки
resetButton.addEventListener("click", () => {
    document.querySelectorAll(".permission-checkbox")
        .forEach(checkbox => {
            checkbox.checked = false;
        });

    clearMessage();
});

// Показать сообщение
function showMessage(text, type) {
    message.textContent = text;
    message.className = type;
}

// Очистить сообщение
function clearMessage() {
    message.textContent = "";
    message.className = "";
}

// Запуск страницы
initializePermissionsPage();
