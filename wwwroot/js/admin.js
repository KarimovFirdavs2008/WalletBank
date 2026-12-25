
// ==========================================
// СОСТОЯНИЕ И ЭЛЕМЕНТЫ СТРАНИЦЫ
// ==========================================

let selectedWalletId = null;

const walletsBody = document.getElementById("walletsBody");
const pageMessage = document.getElementById("pageMessage");
const managementSection = document.getElementById("managementSection");
const adminTransactionsBody =
    document.getElementById("adminTransactionsBody");

const role = localStorage.getItem("role");


// ==========================================
// ПРОВЕРКА АВТОРИЗАЦИИ И РОЛИ
// ==========================================

if (!getToken()) {
    window.location.href = "/login.html";
} else if (role !== "Admin" && role !== "SuperAdmin") {
    alert("У вас нет доступа к админ-панели.");
    window.location.href = "/dashboard.html";
} else {
    initializeAdmin();
}


// ==========================================
// ИНИЦИАЛИЗАЦИЯ
// ==========================================

async function initializeAdmin() {

    const adminName = document.getElementById("adminName");

    if (adminName) {
        adminName.textContent =
            localStorage.getItem("fullName") || "Администратор";
    }

    // Обновление списка кошельков
    const refreshWalletsButton =
        document.getElementById("refreshWalletsButton");

    if (refreshWalletsButton) {
        refreshWalletsButton.addEventListener("click", loadWallets);
    }

    // Редактирование кошелька
    const editWalletForm =
        document.getElementById("editWalletForm");

    if (editWalletForm) {
        editWalletForm.addEventListener("submit", editWallet);
    }

    // Пополнение
    const adminDepositForm =
        document.getElementById("adminDepositForm");

    if (adminDepositForm) {
        adminDepositForm.addEventListener("submit", event => {
            event.preventDefault();
            makeAdminTransaction("deposit");
        });
    }

    // Снятие
    const adminWithdrawForm =
        document.getElementById("adminWithdrawForm");

    if (adminWithdrawForm) {
        adminWithdrawForm.addEventListener("submit", event => {
            event.preventDefault();
            makeAdminTransaction("withdraw");
        });
    }

    // Идентификация
    const verifyWalletButton =
        document.getElementById("verifyWalletButton");

    if (verifyWalletButton) {
        verifyWalletButton.addEventListener("click", verifyWallet);
    }

    // История
    const refreshHistoryButton =
        document.getElementById("refreshHistoryButton");

    if (refreshHistoryButton) {
        refreshHistoryButton.addEventListener("click", () => {
            if (selectedWalletId !== null) {
                loadHistory(selectedWalletId);
            }
        });
    }

    // Изменение лимита только для SuperAdmin
    const limitSection =
        document.getElementById("limitManagementSection");

    const changeLimitButton =
        document.getElementById("changeLimitButton");

    if (role === "SuperAdmin") {

        if (limitSection) {
            limitSection.hidden = false;
        }

        if (changeLimitButton) {
            changeLimitButton.addEventListener(
                "click",
                changeWalletLimit
            );
        }

    } else {

        if (limitSection) {
            limitSection.hidden = true;
        }
    }

    await loadWallets();
}

// ==========================================
// СООБЩЕНИЯ
// ==========================================

function showMessage(element, message, type = "error") {
    if (!element) return;

    element.textContent = message;
    element.className = `form-message ${type}`;
}

function clearMessage(element) {
    if (!element) return;

    element.textContent = "";
    element.className = "form-message";
}

function clearAllMessages() {
    [
        "editMessage",
        "limitMessage",
        "adminDepositMessage",
        "adminWithdrawMessage",
        "verifyMessage"
    ].forEach(id => {
        clearMessage(document.getElementById(id));
    });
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

    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleString("ru-RU");
}

function getStatus(status) {
    const statuses = {
        Active: "Активен",
        Pending: "Ожидает проверки",
        Blocked: "Заблокирован",
        Closed: "Закрыт",
        Rejected: "Отклонён"
    };

    return statuses[status] || status || "Неизвестен";
}

function getTransactionType(type) {
    const types = {
        Deposit: "Пополнение",
        Withdraw: "Снятие",
        TransferOut: "Перевод отправлен",
        TransferIn: "Перевод получен"
    };

    return types[type] || type || "Неизвестная операция";
}



// ==========================================
// ЗАГРУЗКА ВСЕХ КОШЕЛЬКОВ
// ==========================================

async function loadWallets() {
    walletsBody.replaceChildren();

    const loadingRow = document.createElement("tr");
    const loadingCell = document.createElement("td");

    loadingCell.colSpan = 9;
    loadingCell.textContent = "Загрузка кошельков...";

    loadingRow.appendChild(loadingCell);
    walletsBody.appendChild(loadingRow);

    clearMessage(pageMessage);

    try {
        const wallets = await apiRequest("/Wallet", {
            method: "GET"
        });

        renderWallets(wallets);

    } catch (error) {
        walletsBody.replaceChildren();

        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        if (error.status === 403) {
            showMessage(
                pageMessage,
                "Доступ запрещён. У вас недостаточно прав."
            );
            return;
        }

        showMessage(
            pageMessage,
            error.message || "Не удалось загрузить кошельки."
        );
    }
}


// ==========================================
// ОТОБРАЖЕНИЕ СПИСКА КОШЕЛЬКОВ
// ==========================================

function renderWallets(wallets) {
    walletsBody.replaceChildren();

    if (!Array.isArray(wallets) || wallets.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 9;
        cell.textContent = "Кошельки не найдены.";

        row.appendChild(cell);
        walletsBody.appendChild(row);

        return;
    }

    wallets.forEach(wallet => {
        const row = document.createElement("tr");

        const values = [
            wallet.id,
            wallet.fullName || wallet.user?.fullName || "—",
            wallet.user?.email || "—",
            wallet.phoneNumber || "—",
            wallet.accountNumber || "—",
            formatAmount(wallet.amount),
            formatAmount(wallet.limit),
            getStatus(wallet.status)
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const actionsCell = document.createElement("td");
        const actions = document.createElement("div");

        actions.className = "admin-actions";

        const selectButton = document.createElement("button");

        selectButton.type = "button";
        selectButton.textContent = "Управлять";
        selectButton.className = "btn btn-primary";

        selectButton.addEventListener("click", () => {
            selectWallet(wallet);
        });

        actions.appendChild(selectButton);
        actionsCell.appendChild(actions);
        row.appendChild(actionsCell);

        walletsBody.appendChild(row);
    });
}


// ==========================================
// ВЫБОР КОШЕЛЬКА
// ==========================================

function selectWallet(wallet) {
    selectedWalletId = wallet.id;

    document.getElementById("selectedWalletId").value =
        wallet.id;

    document.getElementById("selectedOwner").textContent =
        wallet.user?.fullName || wallet.fullName || "—";

    document.getElementById("selectedAccount").textContent =
        wallet.accountNumber || "—";

    document.getElementById("editFullName").value =
        wallet.fullName || "";

    document.getElementById("editPhoneNumber").value =
        wallet.phoneNumber || "";

    const limitInput = document.getElementById("editLimit");

    if (limitInput) {
        limitInput.value = wallet.limit ?? "";
    }

    managementSection.hidden = false;

    clearAllMessages();

    loadHistory(wallet.id);

    managementSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


// ==========================================
// РЕДАКТИРОВАНИЕ ФИО И ТЕЛЕФОНА
// ==========================================

async function editWallet(event) {
    event.preventDefault();

    if (selectedWalletId === null) return;

    const message = document.getElementById("editMessage");

    const fullName =
        document.getElementById("editFullName").value.trim();

    const phoneNumber =
        document.getElementById("editPhoneNumber").value.trim();

    if (!fullName || !phoneNumber) {
        showMessage(message, "Заполните все поля.");
        return;
    }

    try {
        await apiRequest(`/Wallet/${selectedWalletId}`, {
            method: "PUT",
            body: JSON.stringify({
                fullName,
                phoneNumber
            })
        });

        showMessage(
            message,
            "Данные кошелька успешно изменены.",
            "success"
        );

        await loadWallets();

    } catch (error) {
        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        if (error.status === 403) {
            showMessage(
                pageMessage,
                "Доступ запрещён. У вас недостаточно прав."
            );
            return;
        }

        showMessage(message, error.message);
    }
}


// ==========================================
// ИЗМЕНЕНИЕ ЛИМИТА — SUPERADMIN
// ==========================================

async function changeWalletLimit() {
    if (selectedWalletId === null) return;

    if (role !== "SuperAdmin") {
        showMessage(
            document.getElementById("limitMessage"),
            "Изменять лимит может только SuperAdmin."
        );

        return;
    }

    const input = document.getElementById("editLimit");
    const message = document.getElementById("limitMessage");
    const button = document.getElementById("changeLimitButton");

    const limit = Number(input.value);

    clearMessage(message);

    if (!Number.isFinite(limit) || limit <= 0) {
        showMessage(message, "Введите корректный лимит.");
        return;
    }

    button.disabled = true;

    try {
        await apiRequest(
            `/Wallet/${selectedWalletId}/limit`,
            {
                method: "PUT",
                body: JSON.stringify({ limit })
            }
        );

        showMessage(
            message,
            "Лимит кошелька успешно изменён.",
            "success"
        );

        await loadWallets();

    } catch (error) {
        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        if (error.status === 403) {
            showMessage(
                pageMessage,
                "Доступ запрещён. У вас недостаточно прав."
            );
            return;
        }

        showMessage(message, error.message);
    } finally {
        button.disabled = false;
    }
}


// ==========================================
// ПОПОЛНЕНИЕ И СНЯТИЕ ДЕНЕГ
// ==========================================

async function makeAdminTransaction(type) {
    if (selectedWalletId === null) return;
    

    const isDeposit = type === "deposit";

    const input = document.getElementById(
        isDeposit
            ? "adminDepositAmount"
            : "adminWithdrawAmount"
    );

    const message = document.getElementById(
        isDeposit
            ? "adminDepositMessage"
            : "adminWithdrawMessage"
    );

    const amount = Number(input.value);

    clearMessage(message);

    if (!Number.isFinite(amount) || amount <= 0) {
        showMessage(message, "Введите сумму больше нуля.");
        return;
    }
    

    const button = input.form.querySelector(
        "button[type='submit']"
    );

    button.disabled = true;

    const originalText = button.textContent;

    button.textContent = isDeposit
        ? "Пополнение..."
        : "Снятие...";

    try {
        const endpoint = isDeposit
            ? `/Wallet/${selectedWalletId}/deposit`
            : `/Wallet/${selectedWalletId}/withdraw`;

        await apiRequest(endpoint, {
            method: "POST",
            body: JSON.stringify(amount)
        });

        showMessage(
            message,
            isDeposit
                ? "Баланс успешно пополнен."
                : "Деньги успешно сняты.",
            "success"
        );

        input.value = "";

        await loadWallets();
        await loadHistory(selectedWalletId);

    } catch (error) {
        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        if (error.status === 403) {
            showMessage(
                pageMessage,
                "Доступ запрещён. У вас недостаточно прав."
            );
            return;
        }

        showMessage(message, error.message);
    } finally {
        button.disabled = false;
        button.textContent = originalText;
    }
    
}


// ==========================================
// ПОДТВЕРЖДЕНИЕ ИДЕНТИФИКАЦИИ
// ==========================================

async function verifyWallet() {
    if (selectedWalletId === null) return;

    const message = document.getElementById("verifyMessage");
    const button = document.getElementById("verifyWalletButton");

    button.disabled = true;

    try {
        await apiRequest(
            `/Wallet/${selectedWalletId}/verify`,
            {
                method: "POST"
            }
        );

        showMessage(
            message,
            "Идентификация успешно подтверждена.",
            "success"
        );

        await loadWallets();

    } catch (error) {
        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        if (error.status === 403) {
            showMessage(
                pageMessage,
                "Доступ запрещён. У вас недостаточно прав."
            );
            return;
        }

        showMessage(message, error.message);
    } finally {
        button.disabled = false;
    }
}


// ==========================================
// ЗАГРУЗКА ИСТОРИИ ОПЕРАЦИЙ
// ==========================================

async function loadHistory(walletId) {
    adminTransactionsBody.replaceChildren();

    const loadingRow = document.createElement("tr");
    const loadingCell = document.createElement("td");

    loadingCell.colSpan = 6;
    loadingCell.textContent = "Загрузка истории...";

    loadingRow.appendChild(loadingCell);
    adminTransactionsBody.appendChild(loadingRow);

    try {
        const transactions = await apiRequest(
            `/Wallet/${walletId}/transactions`,
            {
                method: "GET"
            }
        );

        renderHistory(transactions);

    } catch (error) {
        adminTransactionsBody.replaceChildren();

        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        if (error.status === 403) {
            showMessage(
                pageMessage,
                "Доступ запрещён. У вас недостаточно прав."
            );
            return;
        }

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.textContent =
            error.message || "Не удалось загрузить историю.";

        row.appendChild(cell);
        adminTransactionsBody.appendChild(row);
    }
}


// ==========================================
// ОТОБРАЖЕНИЕ ИСТОРИИ
// ==========================================

function renderHistory(transactions) {
    adminTransactionsBody.replaceChildren();

    if (!Array.isArray(transactions) || transactions.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.textContent = "История операций пока пуста.";

        row.appendChild(cell);
        adminTransactionsBody.appendChild(row);

        return;
    }

    transactions.forEach(transaction => {
        const row = document.createElement("tr");

        const values = [
            transaction.id,
            formatDate(transaction.createdAt),
            getTransactionType(transaction.type),
            formatAmount(transaction.amount),
            formatAmount(transaction.balanceBefore),
            formatAmount(transaction.balanceAfter)
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        adminTransactionsBody.appendChild(row);
    });
}
