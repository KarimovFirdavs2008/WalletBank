
const BANK_CARD_ENDPOINT = "/BankCard";

let cards = [];
let selectedCard = null;
let operationType = null;

// =====================================
// ИНИЦИАЛИЗАЦИЯ
// =====================================

document.addEventListener("DOMContentLoaded", initializeCardsPage);

async function initializeCardsPage() {
    if (!getToken()) {
        window.location.href = "/login.html";
        return;
    }

    const fullName = localStorage.getItem("fullName") || "Пользователь";
    const userNameElement = document.getElementById("userFullName");

    if (userNameElement) {
        userNameElement.textContent = fullName;
    }

    setupEventListeners();

    await loadCards();
}

// =====================================
// ВСПОМОГАТЕЛЬНЫЙ ПОИСК ЭЛЕМЕНТОВ
// =====================================

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value;
    }
}

function setHidden(id, hidden) {
    const element = getElement(id);

    if (element) {
        element.hidden = hidden;
    }
}

// =====================================
// СОБЫТИЯ
// =====================================

function setupEventListeners() {
    getElement("showAddCardBtn")
        ?.addEventListener("click", showAddCardForm);

    getElement("closeAddCardBtn")
        ?.addEventListener("click", hideAddCardForm);

    getElement("addCardForm")
        ?.addEventListener("submit", addCard);

    getElement("closeOperationBtn")
        ?.addEventListener("click", closeOperation);

    getElement("cardOperationForm")
        ?.addEventListener("submit", executeCardOperation);

    const cardNumberInput = getElement("cardNumber");

    cardNumberInput?.addEventListener("input", () => {
        cardNumberInput.value =
            cardNumberInput.value.replace(/\D/g, "").slice(0, 16);
    });
}

// =====================================
// ЗАГРУЗКА КАРТ
// =====================================

async function loadCards() {
    const loading = getElement("cardsLoading");
    const container = getElement("cardsContainer");
    const empty = getElement("emptyCards");

    if (loading) loading.hidden = false;
    if (container) container.innerHTML = "";
    if (empty) empty.hidden = true;

    try {
        const result = await apiRequest(`${BANK_CARD_ENDPOINT}/my`);

        cards = Array.isArray(result)
            ? result
            : result?.cards || [];

        if (loading) loading.hidden = true;

        if (cards.length === 0) {
            if (empty) empty.hidden = false;
            return;
        }

        if (!container) {
            console.error("В HTML отсутствует элемент cardsContainer.");
            return;
        }

        renderCards();

    } catch (error) {
        if (loading) loading.hidden = true;

        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        showMessage(
            "cardsMessage",
            error.message || "Не удалось загрузить карты.",
            "error"
        );
    }
}

// =====================================
// ОТОБРАЖЕНИЕ КАРТ
// =====================================

function renderCards() {
    const container = getElement("cardsContainer");

    if (!container) {
        console.error("Элемент cardsContainer не найден.");
        return;
    }

    container.innerHTML = "";

    cards.forEach(card => {
        const cardNumber =
            `**** **** **** ${card.lastFourDigits || "****"}`;

        const balance = Number(card.balance || 0);

        const cardElement = document.createElement("div");

        cardElement.className = "bank-card";

        cardElement.innerHTML = `
            <div class="bank-card-top">
                <span class="bank-card-brand">VISA</span>
                <span class="bank-card-chip">▦</span>
            </div>

            <div class="bank-card-number">
                ${escapeHtml(cardNumber)}
            </div>

            <div class="bank-card-bottom">
                <div>
                    <small>ВЛАДЕЛЕЦ КАРТЫ</small>
                    <strong>
                        ${escapeHtml(card.cardholderName || "")}
                    </strong>
                </div>

                <div>
                    <small>ДЕЙСТВИТЕЛЬНА ДО</small>
                    <strong>
                        ${String(card.expiryMonth || 0).padStart(2, "0")}/${escapeHtml(card.expiryYear || "")}
                    </strong>
                </div>
            </div>

            <div class="bank-card-balance">
                <small>Баланс карты</small>
                <strong>${formatMoney(balance)} TJS</strong>
            </div>

            <div class="bank-card-actions">
                <button
                    type="button"
                    class="btn btn-primary"
                    data-action="deposit"
                    data-id="${Number(card.id)}">
                    Пополнить кошелёк
                </button>

                <button
                    type="button"
                    class="btn btn-secondary"
                    data-action="withdraw"
                    data-id="${Number(card.id)}">
                    Вывести на карту
                </button>
            </div>
        `;

        container.appendChild(cardElement);
    });

    container.querySelectorAll("button[data-action]")
        .forEach(button => {
            button.addEventListener("click", () => {
                const cardId = Number(button.dataset.id);
                const action = button.dataset.action;

                openOperation(cardId, action);
            });
        });
}

// =====================================
// ДОБАВЛЕНИЕ КАРТЫ
// =====================================

function showAddCardForm() {
    const panel = getElement("addCardPanel");

    if (!panel) {
        console.error("Элемент addCardPanel не найден.");
        return;
    }

    panel.hidden = false;

    panel.scrollIntoView({
        behavior: "smooth"
    });
}

function hideAddCardForm() {
    setHidden("addCardPanel", true);

    getElement("addCardForm")?.reset();

    clearMessage("addCardMessage");
}

async function addCard(event) {
    event.preventDefault();

    const button = getElement("addCardBtn");
    const form = getElement("addCardForm");

    const cardholderName =
        getElement("cardholderName")?.value.trim() || "";

    const cardNumber =
        getElement("cardNumber")?.value.trim() || "";

    const expiryMonth =
        Number(getElement("expiryMonth")?.value);

    const expiryYear =
        Number(getElement("expiryYear")?.value);

    if (!cardholderName) {
        showMessage(
            "addCardMessage",
            "Введите имя владельца карты.",
            "error"
        );
        return;
    }

    if (!/^\d{16}$/.test(cardNumber)) {
        showMessage(
            "addCardMessage",
            "Номер карты должен содержать ровно 16 цифр.",
            "error"
        );
        return;
    }

    if (
        !Number.isInteger(expiryMonth) ||
        expiryMonth < 1 ||
        expiryMonth > 12
    ) {
        showMessage(
            "addCardMessage",
            "Выберите правильный месяц.",
            "error"
        );
        return;
    }

    if (
        !Number.isInteger(expiryYear) ||
        expiryYear < 1
    ) {
        showMessage(
            "addCardMessage",
            "Выберите правильный год.",
            "error"
        );
        return;
    }

    const currentDate = new Date();

    if (
        expiryYear < currentDate.getFullYear() ||
        (
            expiryYear === currentDate.getFullYear() &&
            expiryMonth < currentDate.getMonth() + 1
        )
    ) {
        showMessage(
            "addCardMessage",
            "Срок действия карты истёк.",
            "error"
        );
        return;
    }

    const dto = {
        cardholderName,
        cardNumber,
        expiryMonth,
        expiryYear
    };

    if (button) {
        button.disabled = true;
        button.textContent = "Добавление...";
    }

    try {
        await apiRequest(BANK_CARD_ENDPOINT, {
            method: "POST",
            body: JSON.stringify(dto)
        });

        showMessage(
            "addCardMessage",
            "Банковская карта успешно добавлена!",
            "success"
        );

        form?.reset();

        await loadCards();

        setTimeout(() => {
            hideAddCardForm();
        }, 1200);

    } catch (error) {
        showMessage(
            "addCardMessage",
            error.message || "Ошибка добавления карты.",
            "error"
        );

    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = "Добавить карту";
        }
    }
}

// =====================================
// ОТКРЫТИЕ ОПЕРАЦИИ
// =====================================

function openOperation(cardId, action) {
    selectedCard = cards.find(card => Number(card.id) === cardId);

    if (!selectedCard) {
        showMessage(
            "cardsMessage",
            "Банковская карта не найдена.",
            "error"
        );
        return;
    }

    if (action !== "deposit" && action !== "withdraw") {
        return;
    }

    operationType = action;

    const selectedCardId = getElement("selectedCardId");

    if (selectedCardId) {
        selectedCardId.value = cardId;
    }

    setText(
        "selectedCardNumber",
        `Карта **** ${selectedCard.lastFourDigits || "****"}`
    );

    setText(
        "selectedCardBalance",
        `${formatMoney(selectedCard.balance)} TJS`
    );

    const title = getElement("operationTitle");
    const button = getElement("operationSubmitBtn");

    if (action === "deposit") {
        if (title) title.textContent = "Пополнение кошелька";
        if (button) button.textContent = "Пополнить кошелёк";
    } else {
        if (title) title.textContent = "Вывод денег на карту";
        if (button) button.textContent = "Вывести деньги";
    }

    const amountInput = getElement("operationAmount");

    if (amountInput) {
        amountInput.value = "";
    }

    clearMessage("operationMessage");

    const panel = getElement("cardOperationPanel");

    if (!panel) {
        console.error("Элемент cardOperationPanel не найден.");
        return;
    }

    panel.hidden = false;

    panel.scrollIntoView({
        behavior: "smooth"
    });
}

// =====================================
// ВЫПОЛНЕНИЕ ОПЕРАЦИИ
// =====================================

async function executeCardOperation(event) {
    event.preventDefault();

    if (!operationType || !selectedCard) {
        showMessage(
            "operationMessage",
            "Сначала выберите банковскую карту.",
            "error"
        );
        return;
    }

    const cardId =
        Number(getElement("selectedCardId")?.value);

    const amount =
        Number(getElement("operationAmount")?.value);

    const button = getElement("operationSubmitBtn");

    if (
        !Number.isFinite(amount) ||
        amount < 0.01 ||
        amount > 1000000
    ) {
        showMessage(
            "operationMessage",
            "Сумма должна быть от 0,01 до 1 000 000.",
            "error"
        );
        return;
    }

    const currentOperation = operationType;

    const endpoint = currentOperation === "deposit"
        ? `${BANK_CARD_ENDPOINT}/${cardId}/deposit-to-wallet`
        : `${BANK_CARD_ENDPOINT}/${cardId}/withdraw-from-wallet`;

    if (button) {
        button.disabled = true;
        button.textContent = "Выполнение операции...";
    }

    try {
        const result = await apiRequest(endpoint, {
            method: "POST",
            body: JSON.stringify({ amount })
        });

        showMessage(
            "operationMessage",
            result?.message || "Операция успешно выполнена!",
            "success"
        );

        await loadCards();

        const updatedCard = cards.find(
            card => Number(card.id) === cardId
        );

        if (updatedCard) {
            selectedCard = updatedCard;

            setText(
                "selectedCardBalance",
                `${formatMoney(updatedCard.balance)} TJS`
            );
        }

        const amountInput = getElement("operationAmount");

        if (amountInput) {
            amountInput.value = "";
        }

        setTimeout(() => {
            closeOperation();
        }, 1800);

    } catch (error) {
        if (error.status === 401) {
            clearAuth();
            window.location.href = "/login.html";
            return;
        }

        showMessage(
            "operationMessage",
            error.message || "Ошибка выполнения операции.",
            "error"
        );

    } finally {
        if (button) {
            button.disabled = false;

            button.textContent = currentOperation === "deposit"
                ? "Пополнить кошелёк"
                : "Вывести деньги";
        }
    }
}

// =====================================
// ЗАКРЫТИЕ ОПЕРАЦИИ
// =====================================

function closeOperation() {
    setHidden("cardOperationPanel", true);

    getElement("cardOperationForm")?.reset();

    clearMessage("operationMessage");

    selectedCard = null;
    operationType = null;
}

// =====================================
// СООБЩЕНИЯ
// =====================================

function showMessage(elementId, message, type) {
    const element = getElement(elementId);

    if (!element) {
        console.warn(`Элемент ${elementId} не найден.`);
        return;
    }

    element.textContent = message;
    element.className = `form-message ${type}`;
    element.hidden = false;
}

function clearMessage(elementId) {
    const element = getElement(elementId);

    if (!element) {
        return;
    }

    element.textContent = "";
    element.className = "form-message";
    element.hidden = true;
}

// =====================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// =====================================

function formatMoney(value) {
    return Number(value || 0).toLocaleString("ru-RU", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}
