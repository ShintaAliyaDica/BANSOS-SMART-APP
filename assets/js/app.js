
// ============================================
// BANSOS SMART - DASHBOARD JAVASCRIPT
// ============================================

const STORAGE = {
    alternatives: "bansos_smart_alternatif_v1",
    criteria: "bansos_smart_kriteria_v1",
    assessment: "bansos_smart_penilaian_v1",
    saw: "bansos_smart_hasil_saw_v1"
};

let distributionChartInstance = null;
let priorityChartInstance = null;
let toastTimeout = null;

// ============================================
// LOCAL STORAGE
// ============================================

function readStorage(key, fallback = null) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch (error) {
        console.error("Gagal membaca:", key, error);
        return fallback;
    }
}

function getDashboardData() {
    const alternatives = readStorage(STORAGE.alternatives, []);
    const criteria = readStorage(STORAGE.criteria, []);
    const assessments = readStorage(STORAGE.assessment, []);
    const saw = readStorage(STORAGE.saw, null);

    return {
        alternatives: Array.isArray(alternatives) ? alternatives : [],
        criteria: Array.isArray(criteria) ? criteria : [],
        assessments: Array.isArray(assessments) ? assessments : [],
        saw: saw && typeof saw === "object" ? saw : null
    };
}

// ============================================
// ICON DAN TANGGAL
// ============================================

function initializeIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

function displayCurrentDate() {
    const dateElement = document.getElementById("currentDate");

    if (!dateElement) return;

    dateElement.textContent = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());
}

// ============================================
// ANIMASI COUNTER
// ============================================

function animateCounter(element, target) {
    if (!element) return;

    const duration = 1300;
    const startTime = performance.now();

    target = Number(target) || 0;

    function update(currentTime) {
        const progress = Math.min(
            (currentTime - startTime) / duration,
            1
        );

        const eased = 1 - Math.pow(1 - progress, 4);
        const value = Math.floor(target * eased);

        element.textContent = value.toLocaleString("id-ID");

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

// ============================================
// STATISTIK DASHBOARD
// ============================================

function updateStatistics() {
    const data = getDashboardData();

    const totalAlternatives = data.alternatives.length;
    const totalCriteria = data.criteria.length;

    const preferences =
        data.saw && Array.isArray(data.saw.preferences)
            ? data.saw.preferences
            : [];

    const totalCalculated = preferences.length;

    const totalProcesses =
        data.saw && data.saw.timestamp ? 1 : 0;

    const statistics = [
        {
            selector: ".stats-grid .stat-card:nth-child(1) .counter",
            value: totalAlternatives
        },
        {
            selector: ".stats-grid .stat-card:nth-child(2) .counter",
            value: totalCalculated
        },
        {
            selector: ".stats-grid .stat-card:nth-child(3) .counter",
            value: totalCriteria
        },
        {
            selector: ".stats-grid .stat-card:nth-child(4) .counter",
            value: totalProcesses
        }
    ];

    statistics.forEach(item => {
        const element = document.querySelector(item.selector);

        if (element) {
            element.dataset.target = item.value;
            animateCounter(element, item.value);
        }
    });

    const status = document.querySelector(".live-status");

    if (status) {
        status.innerHTML = "<span></span> Data Sistem";
    }

    const descriptions = document.querySelectorAll(
        ".stats-grid .stat-card .stat-bottom span"
    );

    if (descriptions.length >= 4) {
        descriptions[0].textContent = "Seluruh data alternatif";
        descriptions[1].textContent = "Alternatif yang sudah dihitung SAW";
        descriptions[2].textContent = "Parameter penilaian aktif";
        descriptions[3].textContent = "Hasil SAW tersimpan";
    }

    console.log("Statistik Dashboard diperbarui:", {
        totalAlternatives,
        totalCalculated,
        totalCriteria,
        totalProcesses
    });
}

// ============================================
// FUNGSI FORMAT DATA
// ============================================

function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

function getInitials(name) {
    return String(name || "")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word.charAt(0))
        .join("")
        .toUpperCase();
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// ============================================
// TABEL ALTERNATIF TERBARU
// ============================================

function renderRecentAlternatives() {
    const data = getDashboardData();

    const tbody = document.querySelector(
        ".table-panel table tbody"
    );

    if (!tbody) return;

    const alternatives = [...data.alternatives]
        .sort((a, b) => {
            return String(b.id || "").localeCompare(
                String(a.id || ""),
                undefined,
                { numeric: true }
            );
        })
        .slice(0, 5);

    if (alternatives.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align:center;padding:30px">
                    Belum ada data calon penerima.
                </td>
            </tr>
        `;
        return;
    }

    const avatarClasses = [
        "avatar-blue",
        "avatar-green",
        "avatar-orange",
        "avatar-purple"
    ];

    tbody.innerHTML = alternatives.map((item, index) => {
        const status = item.status || "Menunggu";

        const statusClass =
            status === "Terverifikasi" ? "verified" : "pending";

        const avatarClass =
            avatarClasses[index % avatarClasses.length];

        return `
            <tr>
                <td>
                    <div class="person-cell">
                        <div class="person-avatar ${avatarClass}">
                            ${escapeHTML(getInitials(item.name))}
                        </div>
                        <div>
                            <strong>${escapeHTML(item.name)}</strong>
                            <span>${escapeHTML(item.id)}</span>
                        </div>
                    </div>
                </td>
                <td>${escapeHTML(item.region)}</td>
                <td>${formatRupiah(item.income)}</td>
                <td>${Number(item.dependents) || 0} Orang</td>
                <td>
                    <span class="status-badge ${statusClass}">
                        ${escapeHTML(status)}
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

// ============================================
// GRAFIK DISTRIBUSI ALTERNATIF
// ============================================

function createDistributionChart() {
    const canvas = document.getElementById("distributionChart");

    if (!canvas || !window.Chart) return;

    const data = getDashboardData();
    const regionCounts = {};

    data.alternatives.forEach(item => {
        const region = item.region || "Tidak diketahui";
        regionCounts[region] = (regionCounts[region] || 0) + 1;
    });

    const labels = Object.keys(regionCounts);
    const values = Object.values(regionCounts);

    if (distributionChartInstance) {
        distributionChartInstance.destroy();
    }

    distributionChartInstance = new Chart(canvas, {
        type: "bar",
        data: {
            labels: labels.length ? labels : ["Belum ada data"],
            datasets: [{
                label: "Calon Penerima",
                data: values.length ? values : [0],
                backgroundColor: labels.map((_, index) =>
                    index % 2 === 0 ? "#16A085" : "#2D8FBC"
                ),
                borderRadius: 7,
                borderSkipped: false,
                maxBarThickness: 36
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 1400,
                easing: "easeOutQuart"
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: "#14243A",
                    padding: 12,
                    cornerRadius: 8
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: "#8290A3",
                        font: {
                            size: 9
                        }
                    },
                    border: {
                        display: false
                    }
                },
                y: {
                    beginAtZero: true,
                    grid: {
                        color: "#EEF1F5"
                    },
                    ticks: {
                        color: "#8290A3",
                        precision: 0,
                        font: {
                            size: 9
                        }
                    },
                    border: {
                        display: false
                    }
                }
            }
        }
    });
}

// ============================================
// GRAFIK PRIORITAS SAW
// ============================================

function createPriorityChart() {
    const canvas = document.getElementById("priorityChart");

    if (!canvas || !window.Chart) return;

    const data = getDashboardData();

    const preferences =
        data.saw && Array.isArray(data.saw.preferences)
            ? data.saw.preferences
            : [];

    const calculated = preferences.length;

    const notCalculated = Math.max(
        data.alternatives.length - calculated,
        0
    );

    if (priorityChartInstance) {
        priorityChartInstance.destroy();
    }

    priorityChartInstance = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: [
                "Sudah Dihitung SAW",
                "Belum Dihitung"
            ],
            datasets: [{
                data: [calculated, notCalculated],
                backgroundColor: ["#16A085", "#F2B35D"],
                borderWidth: 4,
                borderColor: "#FFFFFF",
                hoverOffset: 9
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "70%",
            animation: {
                animateRotate: true,
                duration: 1500
            },
            plugins: {
                legend: {
                    position: "bottom",
                    labels: {
                        usePointStyle: true,
                        pointStyle: "circle",
                        padding: 18,
                        color: "#64758A",
                        font: {
                            size: 10,
                            family: "DM Sans"
                        }
                    }
                },
                tooltip: {
                    backgroundColor: "#14243A",
                    padding: 12
                }
            }
        }
    });

    const chartDescription = canvas.closest(".chart-panel")
        ?.querySelector(".panel-header p");

    if (chartDescription) {
        chartDescription.textContent =
            "Perbandingan alternatif yang sudah dan belum dihitung.";
    }

    const chartLabel = canvas.closest(".chart-panel")
        ?.querySelector(".chart-label");

    if (chartLabel) {
        chartLabel.textContent = "Data Sistem";
    }
}

// ============================================
// NOTIFIKASI TOAST
// ============================================

function showToast(message) {
    const toast = document.getElementById("toast");
    const messageElement = document.getElementById("toastMessage");

    if (!toast || !messageElement) {
        console.log(message);
        return;
    }

    messageElement.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

// ============================================
// SIDEBAR
// ============================================

function initializeSidebar() {
    const sidebar = document.getElementById("sidebar");
    const menuToggle = document.getElementById("menuToggle");
    const closeSidebarButton = document.getElementById("closeSidebar");
    const overlay = document.getElementById("sidebarOverlay");

    if (!sidebar || !menuToggle || !overlay) return;

    function openMenu() {
        sidebar.classList.add("open");
        overlay.classList.add("show");
    }

    function closeMenu() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    menuToggle.addEventListener("click", openMenu);

    if (closeSidebarButton) {
        closeSidebarButton.addEventListener("click", closeMenu);
    }

    overlay.addEventListener("click", closeMenu);

    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", closeMenu);
    });
}

// ============================================
// NOTIFIKASI
// ============================================

function initializeNotifications() {
    const button = document.getElementById("notificationButton");

    if (!button) return;

    button.addEventListener("click", () => {
        showToast("Belum ada notifikasi baru.");
    });
}

// ============================================
// MODAL
// ============================================

function openModal(modalId) {
    const modal = document.getElementById(modalId);

    if (!modal) {
        console.error("Modal tidak ditemukan:", modalId);
        showToast("Jendela belum tersedia. Periksa elemen HTML modal.");
        return;
    }

    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);

    if (!modal) return;

    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");

    if (!document.querySelector(".modal-overlay.show")) {
        document.body.style.overflow = "";
    }
}

function initializeModals() {
    document.querySelectorAll("[data-close-modal]").forEach(button => {
        button.addEventListener("click", () => {
            closeModal(button.dataset.closeModal);
        });
    });

    document.querySelectorAll(".modal-overlay").forEach(modal => {
        modal.addEventListener("click", event => {
            if (event.target === modal) {
                closeModal(modal.id);
            }
        });
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            document.querySelectorAll(".modal-overlay.show").forEach(modal => {
                closeModal(modal.id);
            });
        }
    });
}

/* =========================================
   PENGATURAN ADMINISTRATOR
========================================= */

function initializeSettings() {
    const adminNameInput = document.getElementById("adminName");
    const settingsForm = document.getElementById("settingsForm");
    const profileName = document.querySelector(".profile-info strong");

    const savedName =
        localStorage.getItem("bansos_admin_name") || "Administrator";

    if (adminNameInput) {
        adminNameInput.value = savedName;
    }

    if (profileName) {
        profileName.textContent = savedName;
    }

    if (settingsForm) {
        settingsForm.addEventListener("submit", function(event) {
            event.preventDefault();

            const name = adminNameInput.value.trim();

            if (!name) {
                alert("Nama administrator wajib diisi.");
                return;
            }

            localStorage.setItem("bansos_admin_name", name);

            if (profileName) {
                profileName.textContent = name;
            }

            closeModal("settingsModal");
            showToast("Pengaturan berhasil disimpan.");
        });
    }
}

/* =========================================
   PUSAT BANTUAN
========================================= */

function initializeHelp() {
    console.log("Pusat bantuan siap digunakan.");
}

/* =========================================
   KLIK PENGATURAN DAN BANTUAN
========================================= */

function initializeModalButtons() {
    const settingsLink = document.getElementById("settingsLink");
    const helpButton = document.getElementById("helpButton");

    if (settingsLink) {
        settingsLink.onclick = function(event) {
            event.preventDefault();
            event.stopPropagation();
            openModal("settingsModal");
        };
    }

    if (helpButton) {
        helpButton.onclick = function(event) {
            event.preventDefault();
            event.stopPropagation();
            openModal("helpModal");
        };
    }
}
// ============================================
// TOMBOL INFORMASI
// ============================================

function initializeInformationButtons() {
    const distributionInfo =
        document.getElementById("distributionInfo");

    if (distributionInfo) {
        distributionInfo.addEventListener("click", () => {
            showToast("Grafik menggunakan data alternatif tersimpan.");
        });
    }
}

/* =========================================
   INITIALIZE APPLICATION
========================================= */

function initializeApplication() {
    console.log("BANSOS SMART: Memulai aplikasi...");

    // Setiap fungsi dijalankan secara terpisah.
    // Jika satu fungsi error, fungsi lainnya tetap berjalan.
    const tasks = [
    displayCurrentDate,
    initializeIcons,
    updateStatistics,
    renderRecentAlternatives,
    createDistributionChart,
    createPriorityChart,
    initializeSidebar,
    initializeNotifications,
    initializeModals,
    initializeSettings,
    initializeHelp,
    initializeModalButtons,
    initializeInformationButtons
];

    tasks.forEach(function(task) {
        try {
            task();
            console.log("Berhasil:", task.name);
        } catch (error) {
            console.error("Error pada " + task.name + ":", error);
        }
    });

    console.log("BANSOS SMART: Inisialisasi selesai.");
}

/* =========================================
   EVENT KLIK UTAMA
========================================= */

// Gunakan event delegation agar tombol tetap
// bisa ditangani meskipun elemen di dalamnya diklik.

document.addEventListener("click", function(event) {

    const settings = event.target.closest("#settingsLink");

    if (settings) {
        event.preventDefault();
        openModal("settingsModal");
        return;
    }

    const help = event.target.closest("#helpButton");

    if (help) {
        event.preventDefault();
        openModal("helpModal");
        return;
    }

    const closeButton = event.target.closest("[data-close-modal]");

    if (closeButton) {
        event.preventDefault();
        closeModal(closeButton.dataset.closeModal);
        return;
    }

    const modalOverlay = event.target.closest(".modal-overlay");

    if (modalOverlay && event.target === modalOverlay) {
        closeModal(modalOverlay.id);
    }
});

// Tombol Escape untuk menutup popup
document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") {
        document.querySelectorAll(".modal-overlay.show").forEach(function(modal) {
            closeModal(modal.id);
        });
    }
});

// Jalankan setelah halaman selesai dimuat
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeApplication);
} else {
    initializeApplication();
}
