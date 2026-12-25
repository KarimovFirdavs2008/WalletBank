const transactionDateFrom =
    document.getElementById("transactionDateFrom");

const transactionDateTo =
    document.getElementById("transactionDateTo");

const filterTransactionsButton =
    document.getElementById("filterTransactionsButton");

const resetTransactionFilterButton =
    document.getElementById("resetTransactionFilterButton");


// Все загруженные транзакции
let allTransactions = [];
let visibleTransactions = [];


const downloadTransactionsButton =
    document.getElementById("downloadTransactionsButton");
// ==========================================
// ЭЛЕМЕНТЫ СТРАНИЦЫ
// ==========================================



const transactionsBody =
    document.getElementById("transactionsBody");

const transactionsLoading =
    document.getElementById("transactionsLoading");

const transactionsError =
    document.getElementById("transactionsError");

const refreshTransactionsButton =
    document.getElementById("refreshTransactionsButton");

const downloadExcelButton =
    document.getElementById("downloadExcelButton");

// ==========================================
// ПРОВЕРКА АВТОРИЗАЦИИ
// ==========================================

if (!getToken()) {
    window.location.href = "/login.html";
} else {
    initializeTransactionsPage();
}


// ==========================================
// ИНИЦИАЛИЗАЦИЯ
// ==========================================

async function initializeTransactionsPage() {
    
    const role = localStorage.getItem("role");

    const adminLink = document.getElementById("adminLink");
    const permissionsLink =
        document.getElementById("permissionsLink");

    if (adminLink && (role === "Admin" || role === "SuperAdmin")) {
        adminLink.hidden = false;
    }

    if (permissionsLink && role === "SuperAdmin") {
        permissionsLink.hidden = false;
    }

    document.getElementById("logoutButton")
        ?.addEventListener("click", logout);

    downloadTransactionsButton
        ?.addEventListener("click", downloadTransactionsPdf);

    downloadExcelButton?.addEventListener("click", downloadTransactionsExcel
    );

    refreshTransactionsButton
        ?.addEventListener("click", loadMyTransactions);

    await loadMyTransactions();
}


// ==========================================
// ЗАГРУЗКА ТРАНЗАКЦИЙ
// ==========================================

async function loadMyTransactions() {
    transactionsLoading.hidden = false;
    transactionsError.textContent = "";
    transactionsError.className = "form-message";
    transactionsBody.replaceChildren();

    if (refreshTransactionsButton) {
        refreshTransactionsButton.disabled = true;
    }

    try {
        // Получаем кошелёк текущего пользователя
        const wallet = await apiRequest("/Wallet/my", {
            method: "GET"
        });

        if (!wallet) {
            showTransactionsMessage("У вас пока нет кошелька.");
            return;
        }                                                                                                                                               

        // Получаем историю транзакций
        const transactions = await apiRequest(
            `/Wallet/${wallet.id}/transactions`,
            {
                method: "GET"
            }
        );

        allTransactions = Array.isArray(transactions)
            ? transactions
            : [];

        renderTransactions(allTransactions);

    } catch (error) {
        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        if (error.status === 404) {
            showTransactionsMessage("У вас пока нет кошелька.");
            return;
        }

        showTransactionsMessage(
            error.message || "Не удалось загрузить историю операций."
        );

    } finally {
        transactionsLoading.hidden = true;

        if (refreshTransactionsButton) {
            refreshTransactionsButton.disabled = false;
        }
    }
}


// ==========================================
// СООБЩЕНИЯ
// ==========================================

function showTransactionsMessage(message) {
    transactionsError.textContent = message;
    transactionsError.className = "form-message error";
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

function formatPhoneNumber(value) {
    return value || "—";
}


// ==========================================
// ОТОБРАЖЕНИЕ ТРАНЗАКЦИЙ
// ==========================================


function renderTransactions(transactions) {
    visibleTransactions = [...(transactions || [])];

    if (!transactionsBody) return;

    transactionsBody.innerHTML = "";

    if (!transactions || transactions.length === 0) {
        transactionsBody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-transactions">
                    История операций пока пуста.
                </td>
            </tr>
        `;
        return;
    }

    // Сортировка: сначала новые транзакции
    const sortedTransactions = [...transactions].sort(
        (a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
    );

    let currentDay = "";

    sortedTransactions.forEach(transaction => {

        const date = new Date(transaction.createdAt);

        if (Number.isNaN(date.getTime())) return;

        // Формируем дату YYYY-MM-DD по местному времени
        const dayKey = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

        // Заголовок нового дня
        if (dayKey !== currentDay) {

            currentDay = dayKey;

            const dayHeader = document.createElement("tr");
            dayHeader.className = "transaction-day-header";

            const dayCell = document.createElement("td");
            dayCell.colSpan = 7;

            dayCell.textContent = date.toLocaleDateString(
                "ru-RU",
                {
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                }
            );

            dayHeader.appendChild(dayCell);
            transactionsBody.appendChild(dayHeader);
        }

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${formatDate(transaction.createdAt)}</td>
            <td>${getTransactionType(transaction.type)}</td>
            <td>${formatAmount(transaction.amount)} TJS</td>
            <td>${formatPhoneNumber(transaction.senderPhoneNumber)}</td>
            <td>${formatPhoneNumber(transaction.recipientPhoneNumber)}</td>
            <td>${formatAmount(transaction.balanceBefore)} TJS</td>
            <td>${formatAmount(transaction.balanceAfter)} TJS</td>
        `;

        transactionsBody.appendChild(row);
    });
}


// ==========================================
// СКАЧИВАНИЕ ИСТОРИИ ТРАНЗАКЦИЙ В PDF
// ==========================================

async function downloadTransactionsPdf() {
    if (typeof html2pdf === "undefined") {
        showTransactionsMessage(
            "Не удалось загрузить библиотеку PDF."
        );
        return;
    }

    if (!transactionsBody || transactionsBody.children.length === 0) {
        showTransactionsMessage(
            "Нет транзакций для скачивания."
        );
        return;
    }

    const rows = transactionsBody.querySelectorAll("tr");

    // Проверяем, есть ли реальные транзакции
    if (
        rows.length === 0 ||
        rows[0].querySelector(".empty-transactions")
    ) {
        showTransactionsMessage(
            "История операций пока пуста."
        );
        return;
    }

    const buttonText = downloadTransactionsButton.textContent;

    downloadTransactionsButton.disabled = true;
    downloadTransactionsButton.textContent = "Создание PDF...";

    try {
        const report = document.createElement("div");

        report.style.padding = "20px";
        report.style.background = "#ffffff";
        report.style.color = "#222222";
        report.style.fontFamily = "Arial, sans-serif";

        const title = document.createElement("h1");
        title.textContent = "WalletBank — История транзакций";

        title.style.textAlign = "center";
        title.style.fontSize = "22px";
        title.style.marginBottom = "10px";

        const userInfo = document.createElement("p");
        userInfo.textContent =
            "Владелец кошелька: " +
            (localStorage.getItem("fullName") || "Пользователь");

        const dateInfo = document.createElement("p");
        dateInfo.textContent =
            "Дата формирования: " +
            new Date().toLocaleString("ru-RU");

        const table = document.createElement("table");

        table.style.width = "100%";
        table.style.borderCollapse = "collapse";
        table.style.fontSize = "10px";

        // Копируем заголовки и строки таблицы
        const originalTable =
            transactionsBody.closest("table");

        const clonedTable = originalTable.cloneNode(true);

        clonedTable.style.width = "100%";
        clonedTable.style.borderCollapse = "collapse";

        clonedTable.querySelectorAll("th, td").forEach(cell => {
            cell.style.border = "1px solid #cccccc";
            cell.style.padding = "7px";
            cell.style.textAlign = "center";
            cell.style.color = "#222222";
        });

        clonedTable.querySelectorAll("th").forEach(cell => {
            cell.style.backgroundColor = "#eeeeee";
            cell.style.fontWeight = "bold";
        });

        // Не переносим строки, если история пуста
        table.appendChild(clonedTable.querySelector("thead").cloneNode(true));
        table.appendChild(clonedTable.querySelector("tbody").cloneNode(true));

        report.append(title, userInfo, dateInfo, table);

        const options = {
            margin: 8,
            filename: `WalletBank_Transactions_${new Date().toISOString().slice(0, 10)}.pdf`,
            image: {
                type: "jpeg",
                quality: 0.98
            },
            html2canvas: {
                scale: 2,
                useCORS: true
            },
            jsPDF: {
                unit: "mm",
                format: "a4",
                orientation: "landscape"
            },
            pagebreak: {
                mode: ["css", "legacy"]
            }
        };

        await html2pdf()
            .set(options)
            .from(report)
            .save();

    } catch (error) {
        console.error("PDF error:", error);

        showTransactionsMessage(
            "Не удалось создать PDF-файл."
        );

    } finally {
        downloadTransactionsButton.disabled = false;
        downloadTransactionsButton.textContent = buttonText;
    }
}

function getTransactionType(type) {

    const types = {
        Deposit: "Пополнение",
        Withdraw: "Снятие",
        TransferIn: "Входящий перевод",
        TransferOut: "Исходящий перевод",
        CardDeposit: "Пополнение с карты",
        CardWithdraw: "Вывод на карту"
    };

    return types[type] || type || "—";
}


// ==========================================
// СКАЧИВАНИЕ ИСТОРИИ ТРАНЗАКЦИЙ В EXCEL
// ==========================================

function downloadTransactionsExcel() {

    if (typeof XLSX === "undefined") {
        showTransactionsMessage(
            "Библиотека Excel не загружена. Проверьте интернет."
        );
        return;
    }

    if (!visibleTransactions.length) {
        showTransactionsMessage(
            "Нет транзакций для скачивания."
        );
        return;
    }

    const buttonText = downloadExcelButton.textContent;

    downloadExcelButton.disabled = true;
    downloadExcelButton.textContent = "Создание Excel...";

    try {

        // Сортируем транзакции: новые сначала
        const sortedTransactions = [...visibleTransactions].sort(
            (a, b) =>
                new Date(b.createdAt) - new Date(a.createdAt)
        );

        // Подготавливаем данные Excel
        const rows = sortedTransactions.map(transaction => ({

            "Дата": formatDate(transaction.createdAt),

            "Тип операции": getTransactionType(transaction.type),

            "Сумма (TJS)": Number(transaction.amount),

            "Отправитель": formatPhoneNumber(
                transaction.senderPhoneNumber
            ),

            "Получатель": formatPhoneNumber(
                transaction.recipientPhoneNumber
            ),

            "Баланс до операции (TJS)": Number(
                transaction.balanceBefore
            ),

            "Баланс после операции (TJS)": Number(
                transaction.balanceAfter
            )

        }));

        // Создаём лист
        const worksheet = XLSX.utils.json_to_sheet(rows);

        // Ширина столбцов
        worksheet["!cols"] = [
            { wch: 23 },
            { wch: 25 },
            { wch: 18 },
            { wch: 20 },
            { wch: 20 },
            { wch: 27 },
            { wch: 27 }
        ];

        // Закрепляем первую строку
        worksheet["!freeze"] = {
            xSplit: 0,
            ySplit: 1
        };

        // Создаём книгу Excel
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "История транзакций"
        );

        // Дата формирования файла
        const now = new Date();

        const today = [
            now.getFullYear(),
            String(now.getMonth() + 1).padStart(2, "0"),
            String(now.getDate()).padStart(2, "0")
        ].join("-");

        // Скачиваем файл
        XLSX.writeFile(
            workbook,
            `WalletBank_Transactions_${today}.xlsx`
        );

    } catch (error) {

        console.error("Ошибка создания Excel:", error);

        showTransactionsMessage(
            "Не удалось создать Excel-файл."
        );

    } finally {

        downloadExcelButton.disabled = false;
        downloadExcelButton.textContent = buttonText;
    }
}


// Применить фильтр по дате

filterTransactionsButton?.addEventListener("click", function () {

    const dateFrom = transactionDateFrom.value;
    const dateTo = transactionDateTo.value;

    // Проверяем даты
    if (dateFrom && dateTo && dateFrom > dateTo) {

        showTransactionsMessage(
            "Начальная дата не может быть позже конечной."
        );

        return;
    }

    const filteredTransactions = allTransactions.filter(transaction => {

        const date = new Date(transaction.createdAt);

        if (Number.isNaN(date.getTime())) {
            return false;
        }

        const transactionDay = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

        // Проверка начальной даты
        if (dateFrom && transactionDay < dateFrom) {
            return false;
        }

        // Проверка конечной даты
        if (dateTo && transactionDay > dateTo) {
            return false;
        }

        return true;
    });

    transactionsError.textContent = "";
    transactionsError.className = "form-message";

    renderTransactions(filteredTransactions);
});


// Сброс фильтра
resetTransactionFilterButton?.addEventListener("click", function () {

    transactionDateFrom.value = "";
    transactionDateTo.value = "";

    transactionsError.textContent = "";
    transactionsError.className = "form-message";

    renderTransactions(allTransactions);
});

window.addEventListener("pageshow", () => {
    initializeTransactionsPage();
});