document.addEventListener("DOMContentLoaded", () => {

    const role = localStorage.getItem("role");

    const currentPage = window.location.pathname
        .split("/")
        .pop()
        .replace(".html", "");

    // Админ-панель
    const adminLink = document.getElementById("adminLink");

    if (adminLink) {
        adminLink.hidden =
            role !== "Admin" && role !== "SuperAdmin";
    }

    // Управление разрешениями
    const permissionsLink =
        document.getElementById("permissionsLink");

    if (permissionsLink) {
        permissionsLink.hidden = role !== "SuperAdmin";
    }

    // Подсветка текущей страницы
    document.querySelectorAll(".sidebar-menu a[data-page]")
        .forEach(link => {
            link.classList.toggle(
                "active",
                link.dataset.page === currentPage
            );
        });

});