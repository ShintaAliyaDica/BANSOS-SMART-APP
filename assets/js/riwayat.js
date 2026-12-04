
/* =========================================================
   BANSOS SMART - RIWAYAT AKTIVITAS
   Activity History Management
   Statistics + 7 Day Monitoring + Timeline
========================================================= */

(function () {
    "use strict";

    // =====================================================
    // 1. KONFIGURASI
    // =====================================================

    const LOG_KEY = "bansos_smart_activity_v1";
    const ITEMS_PER_PAGE = 8;

    let allActivities = [];
    let filteredActivities = [];
    let currentPage = 1;

    const elements = {
        // Statistik hari ini
        totalActivities: document.getElementById("totalActivities"),
        totalCreate: document.getElementById("totalCreate"),
        totalUpdate: document.getElementById("totalUpdate"),
        totalCalculation: document.getElementById("totalCalculation"),

        // Ringkasan 7 hari
        dailyGrid: document.getElementById("dailyActivityGrid"),
        totalSevenDays: document.getElementById("totalSevenDays"),

        // Timeline
        timeline: document.getElementById("activityTimeline"),
        resultCount: document.getElementById("activityResultCount"),
        paginationInfo: document.getElementById("activityPaginationInfo"),
        pageNumber: document.getElementById("activityPageNumber"),

        // Filter
        search: document.getElementById("activitySearch"),
        category: document.getElementById("activityCategory"),
        action: document.getElementById("activityAction"),
        period: document.getElementById("activityPeriod"),

        // Tombol
        refresh: document.getElementById("refreshActivity"),
        previous: document.getElementById("activityPrev"),
        next: document.getElementById("activityNext")
    };

    // =====================================================
    // 2. MEMBACA DATA AKTIVITAS
    // =====================================================

    function readActivities() {
        try {
            if (
                window.BansosAudit &&
                typeof window.BansosAudit.getAll === "function"
            ) {
                const logs = window.BansosAudit.getAll();

                return Array.isArray(logs) ? logs : [];
            }

            const stored = localStorage.getItem(LOG_KEY);
            const logs = JSON.parse(stored || "[]");

            return Array.isArray(logs) ? logs : [];

        } catch (error) {
            console.error(
                "Gagal membaca riwayat aktivitas:",
                error
            );

            return [];
        }
    }

    // =====================================================
    // 3. NORMALISASI TANGGAL
    // =====================================================

    function getActivityDate(item) {
        if (!item) return null;

        const value =
            item.timestamp ??
            item.createdAt ??
            item.date ??
            null;

        if (value === null || value === "") {
            return null;
        }

        let date;

        // Mendukung timestamp Unix dalam detik
        if (
            typeof value === "number" &&
            value < 100000000000
        ) {
            date = new Date(value * 1000);
        } else {
            date = new Date(value);
        }

        if (Number.isNaN(date.getTime())) {
            return null;
        }

        return date;
    }

    function getDateKey(date) {
        const year = date.getFullYear();
        const month = String(
            date.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
            date.getDate()
        ).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function getStartOfDay(date) {
        const result = new Date(date);

        result.setHours(0, 0, 0, 0);

        return result;
    }

    // =====================================================
    // 4. FORMAT TANGGAL DAN WAKTU
    // =====================================================

    function formatDate(value) {
        const date =
            value instanceof Date
                ? value
                : new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "Tanggal tidak tersedia";
        }

        return date.toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });
    }

    function formatTime(value) {
        const date =
            value instanceof Date
                ? value
                : new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "-";
        }

        return date.toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function formatShortDay(date) {
        return date.toLocaleDateString("id-ID", {
            weekday: "short"
        });
    }

    // =====================================================
    // 5. KEAMANAN OUTPUT HTML
    // =====================================================

    function escapeHTML(value) {
        return String(value ?? "").replace(
            /[&<>"']/g,
            function (char) {
                const entities = {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#039;"
                };

                return entities[char];
            }
        );
    }

    // =====================================================
    // 6. NORMALISASI AKTIVITAS
    // =====================================================

    function getDisplayAction(item) {
        if (item.category === "saw") {
            return "calculate";
        }

        return item.action || "login";
    }

    function getActionLabel(action) {
        const labels = {
            create: "Penambahan",
            update: "Perubahan",
            delete: "Penghapusan",
            calculate: "Perhitungan SAW",
            login: "Login"
        };

        return labels[action] || "Aktivitas Sistem";
    }

    function getCategoryLabel(category) {
        const labels = {
            alternatif: "Data Alternatif",
            kriteria: "Data Kriteria",
            penilaian: "Data Penilaian",
            saw: "Modul SAW",
            sistem: "Aktivitas Sistem"
        };

        return labels[category] || "Aktivitas Sistem";
    }

    function getActionIcon(action) {
        const icons = {
            create: "plus-circle",
            update: "edit",
            delete: "trash-2",
            calculate: "calculator",
            login: "log-in"
        };

        return icons[action] || "activity";
    }

    // =====================================================
    // 7. STATISTIK AKTIVITAS HARI INI
    // =====================================================

    function renderStatistics() {
        const today = getDateKey(new Date());

        const todayActivities = allActivities.filter(item => {
            const date = getActivityDate(item);

            return date && getDateKey(date) === today;
        });

        const created = todayActivities.filter(item => {
            return item.action === "create";
        }).length;

        const updated = todayActivities.filter(item => {
            return (
                item.action === "update" &&
                item.category !== "saw"
            );
        }).length;

        const calculated = todayActivities.filter(item => {
            return (
                item.action === "calculate" ||
                (
                    item.category === "saw" &&
                    item.action !== "delete"
                )
            );
        }).length;

        if (elements.totalActivities) {
            elements.totalActivities.textContent =
                todayActivities.length;
        }

        if (elements.totalCreate) {
            elements.totalCreate.textContent = created;
        }

        if (elements.totalUpdate) {
            elements.totalUpdate.textContent = updated;
        }

        if (elements.totalCalculation) {
            elements.totalCalculation.textContent = calculated;
        }
    }

    // =====================================================
    // 8. RINGKASAN AKTIVITAS 7 HARI
    // =====================================================

    function getLastSevenDays() {
        const dates = [];
        const today = getStartOfDay(new Date());

        for (let i = 6; i >= 0; i--) {
            const date = new Date(today);

            date.setDate(today.getDate() - i);

            dates.push(date);
        }

        return dates;
    }

    function renderDailyActivity() {
        if (!elements.dailyGrid) {
            console.warn(
                "Elemen dailyActivityGrid tidak ditemukan."
            );

            return;
        }

        const sevenDays = getLastSevenDays();

        const dailyData = sevenDays.map(date => {
            const dateKey = getDateKey(date);

            const activities = allActivities.filter(item => {
                const activityDate = getActivityDate(item);

                return (
                    activityDate &&
                    getDateKey(activityDate) === dateKey
                );
            });

            return {
                date: date,
                dateKey: dateKey,
                count: activities.length
            };
        });

        const totalSevenDays = dailyData.reduce(
            (total, day) => total + day.count,
            0
        );

        if (elements.totalSevenDays) {
            elements.totalSevenDays.textContent =
                totalSevenDays;
        }

        const maximum = Math.max(
            ...dailyData.map(day => day.count),
            1
        );

        elements.dailyGrid.innerHTML = dailyData.map(
            (day, index) => {
                const percentage =
                    day.count === 0
                        ? 0
                        : (day.count / maximum) * 100;

                const isToday =
                    index === dailyData.length - 1;

                const dayLabel = isToday
                    ? "Hari ini"
                    : formatShortDay(day.date);

                return `
                    <div
                        class="daily-activity-card"
                        style="animation-delay:${index * 0.07}s"
                    >
                        <div class="daily-card-top">
                            <span class="daily-card-date">
                                ${escapeHTML(dayLabel)}
                            </span>

                            <span>
                                ${isToday ? "Sekarang" : "Aktivitas"}
                            </span>
                        </div>

                        <strong>${day.count}</strong>

                        <div class="daily-progress">
                            <span
                                class="daily-progress-fill"
                                style="--bar-width:${percentage}%"
                            ></span>
                        </div>

                        <small>
                            ${escapeHTML(formatDate(day.date))}
                        </small>
                    </div>
                `;
            }
        ).join("");

    }

    // =====================================================
    // 9. FILTER AKTIVITAS
    // =====================================================

    function applyFilters() {
        const keyword = elements.search
            ? elements.search.value.trim().toLowerCase()
            : "";

        const category = elements.category
            ? elements.category.value
            : "all";

        const action = elements.action
            ? elements.action.value
            : "all";

        const period = elements.period
            ? elements.period.value
            : "all";

        const now = new Date();
        const today = getStartOfDay(now);

        const sevenDaysAgo = new Date(today);
        sevenDaysAgo.setDate(today.getDate() - 6);

        const thirtyDaysAgo = new Date(today);
        thirtyDaysAgo.setDate(today.getDate() - 29);

        filteredActivities = allActivities.filter(item => {
            const displayAction = getDisplayAction(item);

            const searchableText = [
                item.title,
                item.description,
                item.target,
                item.actor,
                item.category,
                displayAction
            ].join(" ").toLowerCase();

            const matchesKeyword =
                !keyword ||
                searchableText.includes(keyword);

            const matchesCategory =
                category === "all" ||
                item.category === category;

            const matchesAction =
                action === "all" ||
                displayAction === action;

            let matchesPeriod = true;

            const activityDate = getActivityDate(item);

            if (period !== "all") {
                if (!activityDate) {
                    matchesPeriod = false;
                } else {
                    if (period === "today") {
                        matchesPeriod =
                            getDateKey(activityDate) ===
                            getDateKey(today);

                    } else if (period === "week") {
                        matchesPeriod =
                            activityDate >= sevenDaysAgo &&
                            activityDate <= now;

                    } else if (period === "month") {
                        matchesPeriod =
                            activityDate >= thirtyDaysAgo &&
                            activityDate <= now;
                    }
                }
            }

            return (
                matchesKeyword &&
                matchesCategory &&
                matchesAction &&
                matchesPeriod
            );
        });

        currentPage = 1;

        renderTimeline();
    }

    // =====================================================
    // 10. RENDER TIMELINE
    // =====================================================

    function renderTimeline() {
        if (!elements.timeline) return;

        const total = filteredActivities.length;

        const totalPages = Math.max(
            1,
            Math.ceil(total / ITEMS_PER_PAGE)
        );

        if (currentPage > totalPages) {
            currentPage = totalPages;
        }

        const startIndex =
            (currentPage - 1) * ITEMS_PER_PAGE;

        const pageItems = filteredActivities.slice(
            startIndex,
            startIndex + ITEMS_PER_PAGE
        );

        // Jumlah hasil
        if (elements.resultCount) {
            elements.resultCount.textContent =
                `${total} aktivitas`;
        }

        // Informasi pagination
        if (elements.paginationInfo) {
            const first =
                total === 0 ? 0 : startIndex + 1;

            const last = Math.min(
                startIndex + ITEMS_PER_PAGE,
                total
            );

            elements.paginationInfo.textContent =
                `Menampilkan ${first}-${last} dari ${total} aktivitas`;
        }

        if (elements.pageNumber) {
            elements.pageNumber.textContent =
                `${currentPage} / ${totalPages}`;
        }

        if (elements.previous) {
            elements.previous.disabled =
                currentPage <= 1;
        }

        if (elements.next) {
            elements.next.disabled =
                currentPage >= totalPages;
        }

        // Tampilan kosong
        if (total === 0) {
            elements.timeline.innerHTML = `
                <div class="activity-empty">
                    <i data-lucide="history"></i>

                    <h3>Belum Ada Aktivitas</h3>

                    <p>
                        Belum ada catatan aktivitas yang sesuai
                        dengan pencarian atau filter.
                    </p>
                </div>
            `;

            refreshIcons();
            return;
        }

        // Membuat timeline
        let previousDate = "";

        const html = pageItems.map((item, index) => {
            const activityDate =
                getActivityDate(item);

            const dateLabel = activityDate
                ? formatDate(activityDate)
                : "Tanggal tidak tersedia";

            const showDate =
                dateLabel !== previousDate;

            previousDate = dateLabel;

            const displayAction =
                getDisplayAction(item);

            const actionClass =
                escapeHTML(displayAction);

            const title = escapeHTML(
                item.title || "Aktivitas Sistem"
            );

            const description = escapeHTML(
                item.description || "-"
            );

            const target = escapeHTML(
                item.target || ""
            );

            const actor = escapeHTML(
                item.actor || "Administrator"
            );

            const category = escapeHTML(
                getCategoryLabel(item.category)
            );

            const actionLabel = escapeHTML(
                getActionLabel(displayAction)
            );

            const icon = getActionIcon(displayAction);

            const time = activityDate
                ? formatTime(activityDate)
                : "-";

            return `
                ${
                    showDate
                        ? `
                            <div class="activity-day-heading">
                                <span>${escapeHTML(dateLabel)}</span>
                            </div>
                        `
                        : ""
                }

                <article
                    class="activity-item"
                    style="animation-delay:${index * 0.07}s"
                >
                    <div class="activity-item-icon ${actionClass}">
                        <i data-lucide="${icon}"></i>
                    </div>

                    <div class="activity-content">

                        <div class="activity-item-header">
                            <h4>${title}</h4>

                            <span class="activity-time">
                                ${escapeHTML(time)}
                            </span>
                        </div>

                        <p>${description}</p>

                        ${
                            target
                                ? `
                                    <small class="activity-target">
                                        Data: ${target}
                                    </small>
                                `
                                : ""
                        }

                        <div class="activity-item-meta">
                            <span>${category}</span>
                            <span>${actionLabel}</span>
                            <span>${actor}</span>
                        </div>

                    </div>
                </article>
            `;
        }).join("");

        elements.timeline.innerHTML = html;

        refreshIcons();
    }

    // =====================================================
    // 11. MEMUAT DAN MEMPERBARUI DATA
    // =====================================================

    function loadActivities() {
        allActivities = readActivities()
            .filter(item => {
                return item && typeof item === "object";
            });

        allActivities.sort((a, b) => {
            const dateA = getActivityDate(a);
            const dateB = getActivityDate(b);

            return (
                (dateB ? dateB.getTime() : 0) -
                (dateA ? dateA.getTime() : 0)
            );
        });

        renderStatistics();
        renderDailyActivity();
        applyFilters();
    }

    // =====================================================
    // 12. ICON LUCIDE
    // =====================================================

    function refreshIcons() {
        if (
            window.lucide &&
            typeof window.lucide.createIcons === "function"
        ) {
            window.lucide.createIcons();
        }
    }

    // =====================================================
    // 13. EVENT LISTENERS
    // =====================================================

    function initializeEvents() {

        if (elements.search) {
            elements.search.addEventListener(
                "input",
                applyFilters
            );
        }

        if (elements.category) {
            elements.category.addEventListener(
                "change",
                applyFilters
            );
        }

        if (elements.action) {
            elements.action.addEventListener(
                "change",
                applyFilters
            );
        }

        if (elements.period) {
            elements.period.addEventListener(
                "change",
                applyFilters
            );
        }

        if (elements.refresh) {
            elements.refresh.addEventListener(
                "click",
                loadActivities
            );
        }

        if (elements.previous) {
            elements.previous.addEventListener(
                "click",
                function () {
                    if (currentPage > 1) {
                        currentPage--;
                        renderTimeline();
                    }
                }
            );
        }

        if (elements.next) {
            elements.next.addEventListener(
                "click",
                function () {
                    const totalPages = Math.max(
                        1,
                        Math.ceil(
                            filteredActivities.length /
                            ITEMS_PER_PAGE
                        )
                    );

                    if (currentPage < totalPages) {
                        currentPage++;
                        renderTimeline();
                    }
                }
            );
        }

        // Memperbarui jika ada aktivitas baru
        window.addEventListener(
            "bansos:activity",
            loadActivities
        );

        // Memperbarui jika localStorage berubah dari tab lain
        window.addEventListener(
            "storage",
            function (event) {
                if (event.key === LOG_KEY) {
                    loadActivities();
                }
            }
        );
    }

    // =====================================================
    // 14. TANGGAL DAN SIDEBAR
    // =====================================================

    function initializePageControls() {
        const dateElement =
            document.getElementById("currentDate");

        if (dateElement) {
            dateElement.textContent =
                new Date().toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric"
                });
        }

        const sidebar =
            document.getElementById("sidebar");

        const overlay =
            document.getElementById("sidebarOverlay");

        const menuToggle =
            document.getElementById("menuToggle");

        const closeSidebar =
            document.getElementById("closeSidebar");

        if (menuToggle && sidebar) {
            menuToggle.addEventListener(
                "click",
                function () {
                    sidebar.classList.add("active");

                    if (overlay) {
                        overlay.classList.add("active");
                    }
                }
            );
        }

        function hideSidebar() {
            if (sidebar) {
                sidebar.classList.remove("active");
            }

            if (overlay) {
                overlay.classList.remove("active");
            }
        }

        if (closeSidebar) {
            closeSidebar.addEventListener(
                "click",
                hideSidebar
            );
        }

        if (overlay) {
            overlay.addEventListener(
                "click",
                hideSidebar
            );
        }

        const helpButton =
            document.getElementById("helpButton");

        if (helpButton) {
            helpButton.addEventListener(
                "click",
                function () {
                    alert(
                        "Riwayat Aktivitas digunakan untuk memantau " +
                        "penambahan, perubahan, penghapusan data, " +
                        "dan proses perhitungan SAW."
                    );
                }
            );
        }
    }

    // =====================================================
    // 15. INISIALISASI
    // =====================================================

    function initialize() {
        initializeEvents();
        initializePageControls();

        loadActivities();
        refreshIcons();

        console.log(
            "BANSOS SMART - Riwayat Aktivitas berhasil dimuat."
        );

        console.log(
            "Jumlah seluruh riwayat:",
            allActivities.length
        );
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initialize
        );
    } else {
        initialize();
    }

})();
