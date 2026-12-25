
"use strict";

// ==========================================
// ПРОВЕРКА АВТОРИЗАЦИИ
// ==========================================

if (!getToken()) {
    window.location.href = "/login.html";
}

// ==========================================
// ЭЛЕМЕНТЫ СТРАНИЦЫ
// ==========================================

const currentBalanceElement =
    document.getElementById("currentBalance");

const currentLimitElement =
    document.getElementById("currentLimit");

// Перевод
const transferForm = document.getElementById("transferForm");

const recipientPhoneInput =
    document.getElementById("recipientPhone");

const recipientLookupMessage =
    document.getElementById("recipientLookupMessage");

const recipientInfo =
    document.getElementById("recipientInfo");

const recipientName =
    document.getElementById("recipientName");

const recipientPhoneDisplay =
    document.getElementById("recipientPhoneDisplay");

const transferAmountInput =
    document.getElementById("transferAmount");

const transferButton =
    document.getElementById("transferButton");

const transferMessage =
    document.getElementById("transferMessage");

// Квитанция
const transferReceiptSection =
    document.getElementById("transferReceiptSection");

const receiptContent =
    document.getElementById("receiptContent");

const downloadReceiptButton =
    document.getElementById("downloadReceiptButton");

// Состояние страницы
let foundRecipient = null;
let lookupTimer = null;
let lookupRequestNumber = 0;


// ==========================================
// СООБЩЕНИЯ
// ==========================================

function showMessage(element, message, type = "error") {
    if (!element) return;

    element.textContent = message;
    element.className = `form-message ${type}`;
}

function clearRecipient() {
    foundRecipient = null;

    if (recipientInfo) {
        recipientInfo.hidden = true;
    }

    if (recipientName) {
        recipientName.textContent = "—";
    }

    if (recipientPhoneDisplay) {
        recipientPhoneDisplay.textContent = "";
    }

    if (transferButton) {
        transferButton.disabled = true;
    }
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
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleString("ru-RU");
}

function normalizePhone(phone) {
    return String(phone || "").replace(/\D/g, "");
}


// ==========================================
// ЗАГРУЗКА КОШЕЛЬКА
// ==========================================

async function loadWallet() {
    try {
        const wallet = await apiRequest("/Wallet/my");

        if (!wallet) {
            throw new Error("Кошелёк не найден.");
        }

        if (currentBalanceElement) {
            currentBalanceElement.textContent =
                formatAmount(wallet.amount) + " TJS";
        }

        if (currentLimitElement) {
            currentLimitElement.textContent =
                formatAmount(wallet.limit) + " TJS";
        }

    } catch (error) {
        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        showMessage(
            transferMessage,
            error.message || "Не удалось загрузить кошелёк.",
            "error"
        );
    }
}


// ==========================================
// ПОИСК ПОЛУЧАТЕЛЯ ПО ТЕЛЕФОНУ
// ==========================================

async function findRecipient(phone) {
    const requestNumber = ++lookupRequestNumber;

    clearRecipient();

    const normalizedPhone = normalizePhone(phone);

    if (!normalizedPhone) {
        showMessage(recipientLookupMessage, "", "error");
        return;
    }

    if (normalizedPhone.length < 7 ||
        normalizedPhone.length > 15) {

        showMessage(
            recipientLookupMessage,
            "Введите корректный номер телефона.",
            "error"
        );

        return;
    }

    showMessage(
        recipientLookupMessage,
        "Поиск получателя...",
        "info"
    );

    try {
        const recipient = await apiRequest(
            `/Wallet/recipient?phoneNumber=${encodeURIComponent(phone)}`
        );

        // Игнорируем устаревший ответ.
        if (requestNumber !== lookupRequestNumber) {
            return;
        }

        if (!recipient || !recipient.fullName) {
            throw new Error("Получатель не найден.");
        }

        foundRecipient = recipient;

        recipientName.textContent =
            recipient.fullName;

        recipientPhoneDisplay.textContent =
            recipient.phoneNumber || phone;

        recipientInfo.hidden = false;

        showMessage(
            recipientLookupMessage,
            "Получатель найден.",
            "success"
        );

        transferButton.disabled = false;

    } catch (error) {
        if (requestNumber !== lookupRequestNumber) {
            return;
        }

        clearRecipient();

        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        showMessage(
            recipientLookupMessage,
            error.message ||
            "Пользователь с таким номером не найден.",
            "error"
        );
    }
}



// ==========================================
// ФОРМАТИРОВАНИЕ И АВТОМАТИЧЕСКИЙ ПОИСК ТЕЛЕФОНА
// ==========================================

recipientPhoneInput?.addEventListener("input", function () {

    // Оставляем только цифры, максимум 9
    const digits = this.value.replace(/\D/g, "").slice(0, 9);

    // Форматируем: 92 761 9498
    let formattedPhone = digits;

    if (digits.length > 2) {
        formattedPhone =
            digits.slice(0, 2) + " " + digits.slice(2);
    }

    if (digits.length > 5) {
        formattedPhone =
            digits.slice(0, 2) + " " +
            digits.slice(2, 5) + " " +
            digits.slice(5);
    }

    this.value = formattedPhone;

    // Отменяем предыдущий поиск
    clearTimeout(lookupTimer);

    lookupRequestNumber++;

    clearRecipient();

    showMessage(recipientLookupMessage, "", "error");

    if (transferReceiptSection) {
        transferReceiptSection.hidden = true;
    }

    // Если введено меньше 9 цифр, не ищем
    if (digits.length !== 9) {
        return;
    }

    // Ищем получателя через 500 мс
    lookupTimer = setTimeout(() => {
        findRecipient(digits);
    }, 500);
});


// ==========================================
// ОТОБРАЖЕНИЕ КВИТАНЦИИ
// ==========================================

function showTransferReceipt(result) {
    const sender = result.sender;
    const recipient = result.recipient;

    document.getElementById("receiptAmount").textContent =
        `${formatAmount(result.amount)} TJS`;

    document.getElementById("receiptNumber").textContent =
        result.receiptNumber || "—";

    document.getElementById("receiptDate").textContent =
        formatDate(result.transferDate);

    // Отправитель
    document.getElementById("receiptSenderName").textContent =
        sender.fullName || "—";

    document.getElementById("receiptSenderPhone").textContent =
        sender.phoneNumber || "—";

    document.getElementById("receiptSenderAccount").textContent =
        sender.accountNumber || "—";

    // Получатель
    document.getElementById("receiptRecipientName").textContent =
        recipient.fullName || "—";

    document.getElementById("receiptRecipientPhone").textContent =
        recipient.phoneNumber || "—";

    document.getElementById("receiptRecipientAccount").textContent =
        recipient.accountNumber || "—";

    transferReceiptSection.hidden = false;

    transferReceiptSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


// ==========================================
// СКАЧИВАНИЕ PDF
// ==========================================

downloadReceiptButton.addEventListener("click", async function () {
    if (typeof html2pdf === "undefined") {
        alert(
            "Библиотека PDF не загружена. Проверьте интернет-соединение."
        );
        return;
    }

    if (!receiptContent ||
        !receiptContent.textContent.trim()) {

        alert("Содержимое квитанции пустое.");
        return;
    }

    if (transferReceiptSection.hidden) {
        alert("Сначала выполните перевод.");
        return;
    }

    try {
        downloadReceiptButton.disabled = true;
        downloadReceiptButton.textContent = "Создание PDF...";

        await new Promise(resolve => {
            requestAnimationFrame(() => {
                requestAnimationFrame(resolve);
            });
        });

        const receiptNumber =
            document.getElementById("receiptNumber")
                .textContent.trim();

        const options = {
            margin: [10, 10, 10, 10],

            filename:
                `WalletBank-Receipt-${receiptNumber}.pdf`,

            image: {
                type: "jpeg",
                quality: 1
            },

            html2canvas: {
                scale: 2,
                useCORS: true,
                backgroundColor: "#ffffff",
                logging: true,
                scrollY: 0
            },

            jsPDF: {
                unit: "mm",
                format: "a4",
                orientation: "portrait"
            },

            pagebreak: {
                mode: ["css", "legacy"]
            }
        };

        await html2pdf()
            .set(options)
            .from(receiptContent)
            .save();

    } catch (error) {
        console.error("Ошибка создания PDF:", error);

        alert(
            "Ошибка при создании PDF. Откройте Console для подробностей."
        );

    } finally {
        downloadReceiptButton.disabled = false;

        downloadReceiptButton.textContent =
            "↓ Скачать квитанцию PDF";
    }
});


// ==========================================
// ПЕРЕВОД ДЕНЕГ ПО НОМЕРУ ТЕЛЕФОНА
// ==========================================

transferForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const phone = recipientPhoneInput.value.trim();
    const amount = Number(transferAmountInput.value);

    if (!foundRecipient ||
        normalizePhone(foundRecipient.phoneNumber) !==
        normalizePhone(phone)) {

        showMessage(
            transferMessage,
            "Сначала найдите получателя по номеру телефона.",
            "error"
        );

        return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        showMessage(
            transferMessage,
            "Введите корректную сумму перевода.",
            "error"
        );

        return;
    }

    transferButton.disabled = true;
    transferButton.textContent = "Выполняется перевод...";

    if (transferReceiptSection) {
        transferReceiptSection.hidden = true;
    }

    try {
        const result = await apiRequest("/Wallet/transfer", {
            method: "POST",

            body: JSON.stringify({
                recipientPhoneNumber: normalizePhone(phone),
                amount: amount
            })
        });

        if (!result.sender || !result.recipient) {
            throw new Error(
                "Сервер не вернул данные квитанции."
            );
        }

        showMessage(
            transferMessage,
            `${result.message} Новый баланс: ${formatAmount(result.sender.balance)} TJS`,
            "success"
        );

        currentBalanceElement.textContent =
            formatAmount(result.sender.balance) + " TJS";

        transferForm.reset();

        clearRecipient();

        await loadWallet();

        showTransferReceipt(result);

    } catch (error) {
        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        showMessage(
            transferMessage,
            error.message || "Не удалось выполнить перевод.",
            "error"
        );

    } finally {
        transferButton.disabled = !foundRecipient;

        transferButton.textContent =
            "Перевести деньги";
    }
});


// ==========================================
// ЗАПУСК СТРАНИЦЫ
// ==========================================

document.addEventListener("DOMContentLoaded", async function () {
    await loadWallet();
});


