
/* ======================================
   BANSOS SMART - ACTIVITY MANAGEMENT
====================================== */

const ACTIVITY_STORAGE_KEY = "bansos_smart_activity_v1";

let activityRecords = [];
let filteredActivities = [];
let currentActivityPage = 1;

const ACTIVITY_PAGE_SIZE = 8;


// 1. SAFE HTML
function activityEscape(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


// 2. LOAD ACTIVITY
function loadActivities() {

    try {

        const stored = JSON.parse(
            localStorage.getItem(ACTIVITY_STORAGE_KEY) || "[]"
        );

        activityRecords = Array.isArray(stored)
            ? stored
            : [];

    } catch (error) {

        console.error("Activity loading error:", error);

        activityRecords = [];

        showActivityToast("Gagal membaca riwayat aktivitas.");
    }

    activityRecords.sort((a, b) =>
        new Date(b.timestamp).getTime() -
        new Date(a.timestamp).getTime()
    );
}


// 3. DATE FORMAT
function formatActivityDate(timestamp) {

    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


// 4. TIME FORMAT
function formatActivityTime(timestamp) {

    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit"
    });
}


// 5. RELATIVE TIME
function getActivityRelativeTime(timestamp) {

    const difference = Date.now() - new Date(timestamp).getTime();

    if (!Number.isFinite(difference) || difference < 0) {
        return "Waktu tercatat";
    }

    const minutes = Math.floor(difference / 60000);

    if (minutes < 1) return "Baru saja";

    if (minutes < 60) return `${minutes} menit lalu`;

    const hours = Math.floor(minutes / 60);

    if (hours < 24) return `${hours} jam lalu`;

    const days = Math.floor(hours / 24);

    if (days < 7) return `${days} hari lalu`;

    return formatActivityDate(timestamp);
}


// 6. GROUP DATE
function groupActivitiesByDate(records) {

    const groups = {};

    records.forEach(record => {

        const key = formatActivityDate(record.timestamp);

        if (!groups[key]) groups[key] = [];

        groups[key].push(record);
    });

    return groups;
}


// 7. ICON
function getActivityIcon(action) {

    const icons = {
        create: "user-plus",
        update: "file-pen-line",
        delete: "trash-2",
        calculate: "calculator",
        login: "log-in"
    };

    return icons[action] || "activity";
}


// 8. ACTION LABEL
function getActivityActionLabel(action) {

    const labels = {
        create: "Penambahan",
        update: "Perubahan",
        delete: "Penghapusan",
        calculate: "Perhitungan",
        login: "Login"
    };

    return labels[action] || "Aktivitas";
}


// 9. CATEGORY LABEL
function getActivityCategoryLabel(category) {

    const labels = {
        alternatif: "Data Alternatif",
        kriteria: "Data Kriteria",
        penilaian: "Data Penilaian",
        saw: "Perhitungan SAW",
        sistem: "Sistem"
    };

    return labels[category] || "Sistem";
}


// 10. TOAST
let activityToastTimer;

function showActivityToast(message) {

    const toast = document.getElementById("toast");

    document.getElementById("toastMessage").textContent = message;

    toast.classList.add("show");

    clearTimeout(activityToastTimer);

    activityToastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}


// 11. STATISTICS
function renderActivityStatistics() {

    document.getElementById("totalActivities").textContent =
        activityRecords.length;

    document.getElementById("totalCreate").textContent =
        activityRecords.filter(item => item.action === "create").length;

    document.getElementById("totalUpdate").textContent =
        activityRecords.filter(item => item.action === "update").length;

    document.getElementById("totalCalculation").textContent =
        activityRecords.filter(item => item.action === "calculate").length;
}


// 12. FILTER DATA
function filterActivities() {

    const keyword = document.getElementById("activitySearch")
        .value.trim().toLowerCase();

    const category = document.getElementById("activityCategory").value;

    const action = document.getElementById("activityAction").value;

    const period = document.getElementById("activityPeriod").value;

    const now = new Date();

    filteredActivities = activityRecords.filter(record => {

        const searchableText = [
            record.title,
            record.description,
            record.actor,
            record.category,
            record.action,
            record.target
        ].join(" ").toLowerCase();

        const matchesKeyword =
            !keyword || searchableText.includes(keyword);

        const matchesCategory =
            category === "all" || record.category === category;

        const matchesAction =
            action === "all" || record.action === action;

        const activityDate = new Date(record.timestamp);

        let matchesPeriod = true;

        if (period === "today") {

            matchesPeriod =
                activityDate.toDateString() === now.toDateString();

        } else if (period === "week") {

            const limit = new Date();

            limit.setDate(limit.getDate() - 7);

            matchesPeriod =
                activityDate >= limit && activityDate <= now;

        } else if (period === "month") {

            const limit = new Date();

            limit.setDate(limit.getDate() - 30);

            matchesPeriod =
                activityDate >= limit && activityDate <= now;
        }

        return (
            matchesKeyword &&
            matchesCategory &&
            matchesAction &&
            matchesPeriod
        );
    });

    currentActivityPage = 1;

    renderActivityTimeline();
}


// 13. TIMELINE
function renderActivityTimeline() {

    const container = document.getElementById("activityTimeline");

    const total = filteredActivities.length;

    const totalPages = Math.max(
        1,
        Math.ceil(total / ACTIVITY_PAGE_SIZE)
    );

    currentActivityPage = Math.min(
        currentActivityPage,
        totalPages
    );

    const start = (currentActivityPage - 1) * ACTIVITY_PAGE_SIZE;

    const pageRecords = filteredActivities.slice(
        start,
        start + ACTIVITY_PAGE_SIZE
    );

    document.getElementById("activityResultCount").textContent =
        `${total} aktivitas`;

    document.getElementById("activityPaginationInfo").textContent =
        total === 0
            ? "Menampilkan 0 aktivitas"
            : `Menampilkan ${start + 1}-${Math.min(
                start + ACTIVITY_PAGE_SIZE,
                total
            )} dari ${total} aktivitas`;

    document.getElementById("activityPageNumber").textContent =
        `${currentActivityPage} / ${totalPages}`;

    document.getElementById("activityPrev").disabled =
        currentActivityPage <= 1;

    document.getElementById("activityNext").disabled =
        currentActivityPage >= totalPages;


    if (total === 0) {

        container.innerHTML = `
            <div class="activity-empty">
                <i data-lucide="search-x"></i>
                <h3>Tidak Ada Aktivitas</h3>
                <p>
                    Tidak ditemukan catatan yang sesuai
                    dengan pencarian atau filter.
                </p>
            </div>
        `;

        if (window.lucide) lucide.createIcons();

        return;
    }


    const groups = groupActivitiesByDate(pageRecords);

    let html = "";

    Object.entries(groups).forEach(([date, records]) => {

        html += `
            <div class="activity-day-heading">
                ${activityEscape(date)}
            </div>
        `;

        records.forEach(record => {

            const action = record.action || "system";

            const actor = record.actor || "Administrator";

            const category = getActivityCategoryLabel(
                record.category
            );

            html += `
                <article class="activity-item">

                    <div class="activity-item-icon ${activityEscape(action)}">
                        <i data-lucide="${getActivityIcon(action)}"></i>
                    </div>

                    <div class="activity-item-content">

                        <div class="activity-item-top">

                            <div class="activity-item-title">
                                ${activityEscape(record.title || "Aktivitas sistem")}
                            </div>

                            <span class="activity-action-badge ${activityEscape(action)}">
                                ${activityEscape(getActivityActionLabel(action))}
                            </span>

                        </div>

                        <p class="activity-item-description">
                            ${activityEscape(record.description || "-")}
                        </p>

                        <div class="activity-item-meta">

                            <span>
                                <i data-lucide="user"></i>
                                ${activityEscape(actor)}
                            </span>

                            <span>
                                <i data-lucide="folder"></i>
                                ${activityEscape(category)}
                            </span>

                            <span>
                                <i data-lucide="clock"></i>
                                ${formatActivityTime(record.timestamp)}
                            </span>

                        </div>

                    </div>

                </article>
            `;
        });
    });

    container.innerHTML = html;

    if (window.lucide) lucide.createIcons();
}


// 14. REFRESH
function refreshActivities() {

    loadActivities();

    renderActivityStatistics();

    filterActivities();

    showActivityToast("Riwayat aktivitas diperbarui.");
}


// 15. DATE HEADER
function initializeActivityDate() {

    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
}


// 16. SIDEBAR
function initializeActivitySidebar() {

    const sidebar = document.getElementById("sidebar");

    const overlay = document.getElementById("sidebarOverlay");

    function closeSidebar() {

        sidebar.classList.remove("open");

        overlay.classList.remove("show");
    }

    document.getElementById("menuToggle")
        .addEventListener("click", () => {

            sidebar.classList.add("open");

            overlay.classList.add("show");
        });

    document.getElementById("closeSidebar")
        .addEventListener("click", closeSidebar);

    overlay.addEventListener("click", closeSidebar);
}


// 17. EVENTS
function initializeActivityEvents() {

    document.getElementById("activitySearch")
        .addEventListener("input", filterActivities);

    document.getElementById("activityCategory")
        .addEventListener("change", filterActivities);

    document.getElementById("activityAction")
        .addEventListener("change", filterActivities);

    document.getElementById("activityPeriod")
        .addEventListener("change", filterActivities);

    document.getElementById("refreshActivity")
        .addEventListener("click", refreshActivities);

    document.getElementById("activityPrev")
        .addEventListener("click", () => {

            if (currentActivityPage > 1) {

                currentActivityPage--;

                renderActivityTimeline();
            }
        });

    document.getElementById("activityNext")
        .addEventListener("click", () => {

            const totalPages = Math.ceil(
                filteredActivities.length / ACTIVITY_PAGE_SIZE
            );

            if (currentActivityPage < totalPages) {

                currentActivityPage++;

                renderActivityTimeline();
            }
        });

    document.getElementById("notificationButton")
        .addEventListener("click", () => {

            showActivityToast("Belum ada notifikasi baru.");
        });

    document.getElementById("helpButton")
        .addEventListener("click", () => {

            showActivityToast(
                "Riwayat aktivitas digunakan untuk memantau perubahan sistem."
            );
        });

    initializeActivitySidebar();
}


// 18. INITIALIZE
document.addEventListener("DOMContentLoaded", () => {

    loadActivities();

    initializeActivityDate();

    renderActivityStatistics();

    filterActivities();

    initializeActivityEvents();

    if (window.lucide) lucide.createIcons();

    console.log("BANSOS SMART - Activity Management loaded.");

});
