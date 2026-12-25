
// ==========================================
// ЭЛЕМЕНТЫ СТРАНИЦЫ
// ==========================================

const loadingSection = document.getElementById("loadingSection");
const createWalletSection = document.getElementById("createWalletSection");
const walletSection = document.getElementById("walletSection");

const pageMessage = document.getElementById("pageMessage");
const createMessage = document.getElementById("createMessage");

const createWalletForm = document.getElementById("createWalletForm");
const createWalletButton = document.getElementById("createWalletButton");

const sidebar = document.getElementById("sidebar");




// ==========================================
// ПРОВЕРКА АВТОРИЗАЦИИ
// ==========================================

if (!getToken()) {
    window.location.href = "/login.html";
} else {
    initializeDashboard();
}


// ==========================================
// ИНИЦИАЛИЗАЦИЯ DASHBOARD
// ==========================================
async function initializeDashboard() {
    const role = localStorage.getItem("role");

    // Кнопка админ-панели
    const adminLink = document.getElementById("adminLink");

    if (adminLink && (role === "Admin" || role === "SuperAdmin")) {
        adminLink.hidden = false;
    }

    // Кнопка управления разрешениями
    const permissionsLink = document.getElementById("permissionsLink");

    if (permissionsLink && role === "SuperAdmin") {
        permissionsLink.hidden = false;
    }

    const fullName = localStorage.getItem("fullName") || "Пользователь";
    const email = localStorage.getItem("email") || "";

    document.getElementById("userName").textContent = fullName;
    document.getElementById("userEmail").textContent = email;

    document.getElementById("userAvatar").textContent =
        fullName.charAt(0).toUpperCase();

    document.getElementById("walletOwner").textContent = fullName;

    document.getElementById("fullName").value = fullName;

    // Выход из аккаунта
    document.getElementById("logoutButton")
        ?.addEventListener("click", logout);

    // Создание кошелька
    createWalletForm?.addEventListener("submit", createWallet);
    

    await loadWallet();
}

// ==========================================
// СООБЩЕНИЯ
// ==========================================

function showMessage(element, text, type) {
    if (!element) return;

    element.textContent = text;
    element.className = `form-message ${type}`;
}

function clearMessage(element) {
    if (!element) return;

    element.textContent = "";
    element.className = "form-message";
}


// ==========================================
// ФОРМАТИРОВАНИЕ
// ==========================================

function formatAmount(value) {
    return new Intl.NumberFormat("ru-RU", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(Number(value) || 0);
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleString("ru-RU");
}


// ==========================================
// СТАТУС КОШЕЛЬКА
// ==========================================

function getWalletStatus(status) {
    const statuses = {
        Active: ["Активен", "active"],
        Pending: ["Ожидает проверки", "pending"],
        Blocked: ["Заблокирован", "blocked"],
        Closed: ["Закрыт", "closed"],
        Rejected: ["Отклонён", "rejected"]
    };

    return statuses[status] || [
        status || "Неизвестен",
        "pending"
    ];
}


// ==========================================
// ЗАГРУЗКА КОШЕЛЬКА
// ==========================================

async function loadWallet() {
    sidebar.hidden = true;

    loadingSection.hidden = false;
    createWalletSection.hidden = true;
    walletSection.hidden = true;

    clearMessage(pageMessage);  

    try {
        const wallet = await apiRequest("/Wallet/my", {
            method: "GET"
        });

        loadingSection.hidden = true;

        if (!wallet) {
            showCreateWalletForm();
            return;
        }

        displayWallet(wallet);

    } catch (error) {
        loadingSection.hidden = true;

        if (error.status === 404) {
            showCreateWalletForm();
            return;
        }

        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        showMessage(
            pageMessage,
            error.message || "Не удалось загрузить кошелёк.",
            "error"
        );
    }
}


// ==========================================
// ФОРМА СОЗДАНИЯ КОШЕЛЬКА
// ==========================================

function showCreateWalletForm() {
    // Скрываем боковую панель, пока кошелёк не создан
    sidebar.hidden = true;

    createWalletSection.hidden = false;
    walletSection.hidden = true;
}


// ==========================================
// ОТОБРАЖЕНИЕ КОШЕЛЬКА
// ==========================================

function displayWallet(wallet) {
    // Показываем боковую панель после создания кошелька
    sidebar.hidden = false;

    walletSection.hidden = false;
    createWalletSection.hidden = true;

    const status = getWalletStatus(wallet.status);

    document.getElementById("walletBalance").textContent =
        formatAmount(wallet.amount);

    document.getElementById("accountNumber").textContent =
        wallet.accountNumber || "—";

    const walletStatusElement =
        document.getElementById("walletStatus");

    walletStatusElement.textContent = status[0];
    walletStatusElement.className = `status ${status[1]}`;

    const identityStatusElement =
        document.getElementById("identityStatus");

    identityStatusElement.textContent =
        wallet.isIdentified ? "Подтверждена" : "Не подтверждена";

    identityStatusElement.className = wallet.isIdentified
        ? "status active"
        : "status pending";

    document.getElementById("walletLimit").textContent =
        formatAmount(wallet.limit);

    document.getElementById("detailFullName").textContent =
        wallet.fullName || "—";

    document.getElementById("detailPhone").textContent =
        wallet.phoneNumber || "—";

    document.getElementById("detailAccount").textContent =
        wallet.accountNumber || "—";

    document.getElementById("detailCreated").textContent =
        formatDate(wallet.createdAt);

    document.getElementById("walletOwner").textContent =
        wallet.fullName || "—";

    document.getElementById("pendingNotice").hidden =
        wallet.isIdentified && wallet.status === "Active";

    document.getElementById("activeNotice").hidden =
        !(wallet.isIdentified && wallet.status === "Active");
    
}


// ==========================================
// СОЗДАНИЕ КОШЕЛЬКА
// ==========================================


async function createWallet(event) {
    event.preventDefault();

    const fullName =
        document.getElementById("fullName").value.trim();

    const phoneNumber =
        document.getElementById("phoneNumber").value.trim();

    // Пользователь вводит только имя и номер телефона
    if (!fullName || !phoneNumber) {
        showMessage(
            createMessage,
            "Заполните имя и номер телефона.",
            "error"
        );
        return;
    }

    createWalletButton.disabled = true;
    createWalletButton.textContent = "Создание кошелька...";

    try {
        const wallet = await apiRequest("/Wallet", {
            method: "POST",
            body: JSON.stringify({
                fullName: fullName,
                phoneNumber: phoneNumber
            })
        });

        showMessage(
            createMessage,
            "Кошелёк успешно создан!",
            "success"
        );

        displayWallet(wallet);

    } catch (error) {
        showMessage(
            createMessage,
            error.message || "Не удалось создать кошелёк.",
            "error"
        );

    } finally {
        createWalletButton.disabled = false;
        createWalletButton.textContent = "Создать кошелёк";
    }
}

