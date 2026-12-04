
/* =====================================================
   BANSOS SMART - HASIL PERANKINGAN
   DATA SOURCE: HASIL PERHITUNGAN SAW
===================================================== */

const RESULT_KEY = "bansos_smart_hasil_saw_v1";
const ALTERNATIVE_KEY = "bansos_smart_alternatif_v1";
const ASSESSMENT_KEY = "bansos_smart_penilaian_v1";
const CRITERIA_KEY = "bansos_smart_kriteria_v1";

let resultData = null;
let rankingData = [];
let filteredRanking = [];
let rankingChart = null;
let currentPage = 1;

const rowsPerPage = 8;


/* =====================================================
   1. SAFE HTML
===================================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


/* =====================================================
   2. FORMAT NUMBER
===================================================== */

function formatNumber(value, digits = 6) {
    return Number(value).toLocaleString("id-ID", {
        minimumFractionDigits: 0,
        maximumFractionDigits: digits
    });
}


/* =====================================================
   3. LOAD RESULT SAW
===================================================== */

function loadRankingData() {
    try {
        const rawResult = localStorage.getItem(RESULT_KEY);

        if (!rawResult) {
            resultData = null;
            rankingData = [];
            filteredRanking = [];
            return;
        }

        const parsed = JSON.parse(rawResult);

        if (!parsed || !Array.isArray(parsed.criteria)) {
            throw new Error("Struktur hasil SAW tidak valid.");
        }

        /*
          Hasil SAW BANSOS SMART menggunakan
          properti preferences, bukan ranking.
          Tetap mendukung ranking untuk kompatibilitas.
        */

        const sourceRanking = Array.isArray(parsed.preferences)
            ? parsed.preferences
            : Array.isArray(parsed.ranking)
                ? parsed.ranking
                : [];

        if (sourceRanking.length === 0) {
            throw new Error("Data preferensi tidak ditemukan.");
        }

        resultData = parsed;

        rankingData = sourceRanking
            .map(item => ({
                ...item,
                score: Number(item.score),
                region: item.region || "-",
                details: item.details || {}
            }))
            .filter(item => Number.isFinite(item.score))
            .sort((a, b) => b.score - a.score)
            .map((item, index) => ({
                ...item,
                rank: index + 1
            }));

        filteredRanking = [...rankingData];
        currentPage = 1;

        console.log("Hasil SAW berhasil dibaca:", rankingData);

    } catch (error) {
        console.error("Gagal membaca hasil SAW:", error);

        resultData = null;
        rankingData = [];
        filteredRanking = [];

        showToast("Gagal membaca data hasil perankingan.");
    }
}


/* =====================================================
   4. DATE
===================================================== */

function displayDate() {
    const element = document.getElementById("currentDate");

    if (!element) return;

    element.textContent = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());
}


/* =====================================================
   5. TOAST NOTIFICATION
===================================================== */

let toastTimer;

function showToast(message) {
    const toast = document.getElementById("toast");
    const text = document.getElementById("toastMessage");

    if (!toast || !text) {
        console.log(message);
        return;
    }

    text.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3500);
}


/* =====================================================
   6. CHECK RESULT FRESHNESS
===================================================== */


function checkResultFreshness() {
    if (!resultData) return;

    const notice = document.getElementById("rankingNotice");

    if (!notice) return;

    try {
        const currentCriteria = JSON.parse(
            localStorage.getItem(CRITERIA_KEY) || "[]"
        );

        const currentAlternatives = JSON.parse(
            localStorage.getItem(ALTERNATIVE_KEY) || "[]"
        );

        const currentAssessments = JSON.parse(
            localStorage.getItem(ASSESSMENT_KEY) || "[]"
        );

        const savedCriteria = resultData.criteria || [];

        // 1. Periksa kesesuaian kriteria dan bobot.
        const criteriaMatch =
            JSON.stringify(savedCriteria) ===
            JSON.stringify(
                currentCriteria.map(item => ({
                    id: item.id,
                    name: item.name,
                    type: item.type,
                    weight: Number(item.weight)
                }))
            );

        // 2. Periksa kelengkapan penilaian setiap alternatif.
        const readyAlternatives = currentAlternatives.filter(alternative => {
            const assessment = currentAssessments.find(
                item => item.alternativeId === alternative.id
            );

            return (
                assessment &&
                currentCriteria.length > 0 &&
                currentCriteria.every(criterion => {
                    const value = assessment.values?.[criterion.id];

                    return (
                        value !== null &&
                        value !== undefined &&
                        String(value).trim() !== "" &&
                        Number.isFinite(Number(value))
                    );
                })
            );
        });

        // 3. Bangun kembali matriks keputusan terkini.
        const currentMatrix = readyAlternatives.map(alternative => {
            const assessment = currentAssessments.find(
                item => item.alternativeId === alternative.id
            );

            const values = {};

            currentCriteria.forEach(criterion => {
                values[criterion.id] = Number(
                    assessment.values[criterion.id]
                );
            });

            return {
                id: alternative.id,
                name: alternative.name,
                region: alternative.region || "-",
                values
            };
        });

        // 4. Bandingkan matriks dengan hasil perhitungan terakhir.
        const savedMatrix = resultData.matrixX || [];

        const sortById = data =>
            [...data].sort((a, b) =>
                String(a.id).localeCompare(String(b.id), "id")
            );

        const matrixMatch =
            JSON.stringify(sortById(currentMatrix)) ===
            JSON.stringify(sortById(savedMatrix));

        // 5. Periksa alternatif yang tidak masuk perhitungan.
        const currentExcluded = currentAlternatives
            .filter(alternative =>
                !readyAlternatives.some(
                    ready => ready.id === alternative.id
                )
            )
            .map(item => ({
                id: item.id,
                name: item.name
            }));

        const savedExcluded = resultData.excluded || [];

        const excludedMatch =
            JSON.stringify(sortById(currentExcluded)) ===
            JSON.stringify(sortById(savedExcluded));

        // 6. Tentukan apakah hasil masih valid.
        const isFresh =
            criteriaMatch &&
            matrixMatch &&
            excludedMatch;

        if (!isFresh) {
            notice.classList.add("stale");

            notice.innerHTML = `
                <i data-lucide="alert-triangle"></i>

                <div>
                    <strong>
                        Perhatian: Hasil perankingan belum diperbarui
                    </strong>

                    <p>
                        Terdapat perubahan pada data alternatif,
                        penilaian, atau kriteria setelah perhitungan
                        terakhir. Jalankan ulang perhitungan SAW
                        sebelum menggunakan hasil ini.
                    </p>
                </div>
            `;
        } else {
            notice.classList.remove("stale");

            notice.innerHTML = `
                <i data-lucide="check-circle"></i>

                <div>
                    <strong>Hasil perhitungan sesuai dengan data terbaru</strong>

                    <p>
                        Data alternatif, penilaian, dan kriteria
                        sesuai dengan hasil perhitungan SAW terakhir.
                    </p>
                </div>
            `;
        }

        if (window.lucide) {
            lucide.createIcons();
        }

    } catch (error) {
        console.error(
            "Gagal memeriksa validitas hasil SAW:",
            error
        );

        notice.classList.add("stale");

        notice.innerHTML = `
            <i data-lucide="alert-triangle"></i>

            <div>
                <strong>Validitas hasil belum dapat diperiksa</strong>

                <p>
                    Periksa kembali data sistem dan jalankan
                    perhitungan SAW ulang.
                </p>
            </div>
        `;

        if (window.lucide) {
            lucide.createIcons();
        }
    }
}



/* =====================================================
   7. EMPTY STATE
===================================================== */

function renderEmptyState() {
    document.getElementById("totalRanked").textContent = "0";
    document.getElementById("highestScore").textContent = "0";
    document.getElementById("firstRankName").textContent = "-";
    document.getElementById("firstRankId").textContent = "Belum tersedia";
    document.getElementById("lastCalculated").textContent = "-";
    document.getElementById("calculationDate").textContent =
        "Belum ada perhitungan";

    document.getElementById("topRankingGrid").innerHTML = `
        <div class="ranking-placeholder">
            Belum ada hasil perankingan.
            Silakan jalankan perhitungan SAW terlebih dahulu.
        </div>
    `;

    document.getElementById("rankingTableBody").innerHTML = `
        <tr>
            <td colspan="7" class="ranking-empty">
                Tidak ada data hasil perankingan.
            </td>
        </tr>
    `;

    document.getElementById("excludedList").innerHTML = `
        <p class="excluded-empty">
            Belum ada data perhitungan.
        </p>
    `;

    document.getElementById("rankingTableInfo").textContent =
        "Menampilkan 0 data";

    document.getElementById("rankingPagination").innerHTML = "";
    document.getElementById("rankingChart").style.display = "none";
}


/* =====================================================
   8. SUMMARY STATISTICS
===================================================== */

function renderStatistics() {
    if (!resultData || rankingData.length === 0) {
        renderEmptyState();
        return;
    }

    const first = rankingData[0];

    document.getElementById("totalRanked").textContent =
        rankingData.length;

    document.getElementById("highestScore").textContent =
        formatNumber(first.score);

    document.getElementById("firstRankName").textContent =
        first.name;

    document.getElementById("firstRankId").textContent =
        first.id;

    const date = new Date(resultData.timestamp);

    document.getElementById("lastCalculated").textContent =
        date.toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit"
        });

    document.getElementById("calculationDate").textContent =
        date.toLocaleDateString("id-ID");
}


/* =====================================================
   9. TOP THREE RANKING
===================================================== */

function renderTopThree() {
    const container = document.getElementById("topRankingGrid");
    const topThree = rankingData.slice(0, 3);

    if (topThree.length === 0) {
        container.innerHTML = `
            <div class="ranking-placeholder">
                Belum ada alternatif yang dapat ditampilkan.
            </div>
        `;
        return;
    }

    const classes = [
        "rank-one",
        "rank-two",
        "rank-three"
    ];

    const medals = [
        "trophy",
        "medal",
        "award"
    ];

    container.innerHTML = topThree.map((item, index) => `
        <article class="top-ranking-card ${classes[index]}">

            <div class="top-rank-header">
                <div class="top-rank-number">
                    ${item.rank}
                </div>

                <div class="top-rank-medal">
                    <i data-lucide="${medals[index]}"></i>
                </div>
            </div>

            <h3>${escapeHTML(item.name)}</h3>

            <p>
                ${escapeHTML(item.id)} ·
                ${escapeHTML(item.region)}
            </p>

            <div class="top-rank-score">
                <strong>${formatNumber(item.score)}</strong>
                <span>Nilai preferensi</span>
            </div>

        </article>
    `).join("");

    if (window.lucide) lucide.createIcons();
}


/* =====================================================
   10. RANKING CHART
===================================================== */

function renderChart() {
    const canvas = document.getElementById("rankingChart");

    if (!resultData || rankingData.length === 0) {
        canvas.style.display = "none";
        return;
    }

    canvas.style.display = "block";

    if (typeof Chart === "undefined") {
        showToast("Chart.js tidak berhasil dimuat.");
        return;
    }

    if (rankingChart) {
        rankingChart.destroy();
    }

    const chartData = rankingData.slice(0, 10);

    rankingChart = new Chart(canvas, {
        type: "bar",

        data: {
            labels: chartData.map(item => item.name),

            datasets: [{
                label: "Nilai Preferensi",

                data: chartData.map(item => Number(item.score)),

                backgroundColor: chartData.map((item, index) =>
                    index === 0 ? "#16A58D" : "#3979B9"
                ),

                borderRadius: 7,
                borderSkipped: false,
                maxBarThickness: 42
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            animation: {
                duration: 1000,
                easing: "easeOutQuart"
            },

            plugins: {
                legend: {
                    display: false
                },

                tooltip: {
                    callbacks: {
                        label: context =>
                            " Nilai: " + formatNumber(context.raw)
                    }
                }
            },

            scales: {
                y: {
                    beginAtZero: true,

                    grid: {
                        color: "rgba(50,90,130,.12)"
                    },

                    ticks: {
                        color: "#42678D"
                    }
                },

                x: {
                    grid: {
                        display: false
                    },

                    ticks: {
                        color: "#42678D",
                        maxRotation: 35,
                        minRotation: 0
                    }
                }
            }
        }
    });
}


/* =====================================================
   11. FILTER RANKING
===================================================== */

function filterRanking() {
    const search = document.getElementById("rankingSearch")
        .value.trim().toLowerCase();

    const filter = document.getElementById("rankingFilter").value;

    filteredRanking = rankingData.filter(item => {
        const matchSearch =
            String(item.name).toLowerCase().includes(search) ||
            String(item.id).toLowerCase().includes(search);

        const rank = Number(item.rank);

        const matchFilter =
            filter === "all" ||
            (filter === "top3" && rank <= 3) ||
            (filter === "others" && rank > 3);

        return matchSearch && matchFilter;
    });

    currentPage = 1;
    renderTable();
}


/* =====================================================
   12. RANKING TABLE
===================================================== */

function renderTable() {
    const tbody = document.getElementById("rankingTableBody");

    const totalPages = Math.max(
        1,
        Math.ceil(filteredRanking.length / rowsPerPage)
    );

    currentPage = Math.min(currentPage, totalPages);

    const start = (currentPage - 1) * rowsPerPage;

    const pageData = filteredRanking.slice(
        start,
        start + rowsPerPage
    );

    if (pageData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="ranking-empty">
                    Data yang dicari tidak ditemukan.
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = pageData.map(item => {
            const rank = Number(item.rank);

            const rankClass =
                rank === 1 ? "first" :
                rank === 2 ? "second" :
                rank === 3 ? "third" : "";

            const category =
                rank <= 3 ? "Top 3 Prioritas" : "Peringkat";

            return `
                <tr>

                    <td>
                        <span class="ranking-position ${rankClass}">
                            ${rank}
                        </span>
                    </td>

                    <td>
                        <strong>${escapeHTML(item.id)}</strong>
                    </td>

                    <td>
                        <div class="ranking-person-cell">
                            <strong>${escapeHTML(item.name)}</strong>
                            <small>Calon penerima</small>
                        </div>
                    </td>

                    <td>
                        ${escapeHTML(item.region)}
                    </td>

                    <td>
                        <span class="preference-value">
                            ${formatNumber(item.score)}
                        </span>
                    </td>

                    <td>
                        <span class="ranking-category ${rank > 3 ? "other" : ""}">
                            ${category}
                        </span>
                    </td>

                    <td>
                        <button
                            class="ranking-action"
                            data-action="detail"
                            data-id="${escapeHTML(item.id)}"
                            title="Lihat detail">

                            <i data-lucide="eye"></i>

                        </button>
                    </td>

                </tr>
            `;
        }).join("");
    }

    const firstNumber = filteredRanking.length === 0
        ? 0
        : start + 1;

    const lastNumber = Math.min(
        start + rowsPerPage,
        filteredRanking.length
    );

    document.getElementById("rankingTableInfo").textContent =
        `Menampilkan ${firstNumber}-${lastNumber} dari ${filteredRanking.length} data`;

    renderPagination(totalPages);

    if (window.lucide) lucide.createIcons();
}


/* =====================================================
   13. PAGINATION
===================================================== */

function renderPagination(totalPages) {
    const container = document.getElementById("rankingPagination");

    container.innerHTML = "";

    for (let i = 1; i <= totalPages; i++) {
        const button = document.createElement("button");

        button.className =
            `ranking-page-button ${i === currentPage ? "active" : ""}`;

        button.textContent = i;
        button.dataset.page = i;

        container.appendChild(button);
    }
}


/* =====================================================
   14. EXCLUDED ALTERNATIVES
===================================================== */

function renderExcluded() {
    const container = document.getElementById("excludedList");
    const excluded = resultData?.excluded || [];

    if (excluded.length === 0) {
        container.innerHTML = `
            <p class="excluded-empty">
                Tidak ada alternatif yang dikecualikan dalam perhitungan ini.
            </p>
        `;
        return;
    }

    container.innerHTML = `
        <div class="excluded-list">

            ${excluded.map(item => `
                <div class="excluded-item">
                    <strong>${escapeHTML(item.id)}</strong>
                    · ${escapeHTML(item.name)}
                </div>
            `).join("")}

        </div>
    `;
}


/* =====================================================
   15. DETAIL MODAL
===================================================== */

function showRankingDetail(id) {
    const item = rankingData.find(row => row.id === id);

    if (!item) {
        showToast("Detail hasil tidak ditemukan.");
        return;
    }

    const criteria = resultData.criteria || [];
    const content = document.getElementById("rankingDetailContent");

    content.innerHTML = `
        <div class="ranking-detail-grid">

            <div class="ranking-detail-item full">
                <span>Nama Calon Penerima</span>
                <strong>${escapeHTML(item.name)}</strong>
            </div>

            <div class="ranking-detail-item">
                <span>ID Alternatif</span>
                <strong>${escapeHTML(item.id)}</strong>
            </div>

            <div class="ranking-detail-item">
                <span>Peringkat</span>
                <strong>Ke-${item.rank}</strong>
            </div>

            <div class="ranking-detail-item">
                <span>Wilayah</span>
                <strong>${escapeHTML(item.region)}</strong>
            </div>

            <div class="ranking-detail-item">
                <span>Nilai Preferensi</span>
                <strong>${formatNumber(item.score)}</strong>
            </div>

            ${criteria.map(criterion => {
                const detail = item.details?.[criterion.id];

                if (!detail) return "";

                return `
                    <div class="ranking-detail-item">

                        <span>
                            ${escapeHTML(criterion.id)} -
                            ${escapeHTML(criterion.name)}
                        </span>

                        <strong>
                            Normalisasi:
                            ${formatNumber(detail.normalized, 5)}
                        </strong>

                        <span style="margin-top:7px">
                            Bobot:
                            ${formatNumber(Number(criterion.weight), 2)}%
                        </span>

                        <strong>
                            Nilai terbobot:
                            ${formatNumber(detail.weightedValue, 6)}
                        </strong>

                    </div>
                `;
            }).join("")}

        </div>
    `;

    document.getElementById("rankingDetailModal")
        .classList.add("show");

    if (window.lucide) lucide.createIcons();
}


/* =====================================================
   16. CLOSE MODAL
===================================================== */

function closeRankingModal() {
    document.getElementById("rankingDetailModal")
        .classList.remove("show");
}


/* =====================================================
   17. EXPORT EXCEL
===================================================== */

function exportExcel() {
    if (!resultData || rankingData.length === 0) {
        showToast("Belum ada hasil untuk diekspor.");
        return;
    }

    if (typeof XLSX === "undefined") {
        showToast("Library Excel belum berhasil dimuat.");
        return;
    }

    const rows = rankingData.map(item => {
        const row = {
            "Peringkat": item.rank,
            "ID Alternatif": item.id,
            "Nama Calon Penerima": item.name,
            "Wilayah": item.region || "-"
        };

        resultData.criteria.forEach(criterion => {
            const detail = item.details?.[criterion.id];

            row[`Normalisasi ${criterion.id}`] =
                detail ? detail.normalized : "";

            row[`Bobot ${criterion.id}`] =
                Number(criterion.weight);

            row[`Nilai Terbobot ${criterion.id}`] =
                detail ? detail.weightedValue : "";
        });

        row["Nilai Preferensi"] = item.score;

        return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);

    worksheet["!cols"] = [
        { wch: 12 },
        { wch: 17 },
        { wch: 28 },
        { wch: 22 },

        ...resultData.criteria.flatMap(() => [
            { wch: 18 },
            { wch: 14 },
            { wch: 20 }
        ]),

        { wch: 20 }
    ];

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Hasil Perankingan"
    );

    XLSX.writeFile(
        workbook,
        "BANSOS_SMART_Hasil_Perankingan.xlsx"
    );

    showToast("File Excel berhasil dibuat.");
}


/* =====================================================
   18. EXPORT PDF
===================================================== */

function exportPDF() {
    if (!resultData || rankingData.length === 0) {
        showToast("Belum ada hasil untuk diekspor.");
        return;
    }

    if (!window.jspdf) {
        showToast("Library PDF belum berhasil dimuat.");
        return;
    }

    const { jsPDF } = window.jspdf;

    const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4"
    });

    doc.setFont("times", "bold");
    doc.setFontSize(18);
    doc.text("BANSOS SMART", 14, 17);

    doc.setFontSize(13);
    doc.text("HASIL PERANKINGAN METODE SAW", 14, 26);

    doc.setFont("times", "normal");
    doc.setFontSize(10);

    doc.text(
        "Tanggal perhitungan: " +
        new Date(resultData.timestamp).toLocaleString("id-ID"),
        14,
        34
    );

    doc.text(
        "Total alternatif dihitung: " + rankingData.length,
        14,
        40
    );

    const headers = [
        "Peringkat",
        "ID Alternatif",
        "Nama Calon Penerima",
        "Wilayah",
        "Nilai Preferensi"
    ];

    const body = rankingData.map(item => [
        item.rank,
        item.id,
        item.name,
        item.region || "-",
        formatNumber(item.score)
    ]);

    doc.autoTable({
        startY: 47,
        head: [headers],
        body: body,
        theme: "grid",

        styles: {
            font: "times",
            fontSize: 9,
            cellPadding: 3
        },

        headStyles: {
            fillColor: [23, 63, 105],
            textColor: [255, 255, 255],
            fontStyle: "bold"
        },

        alternateRowStyles: {
            fillColor: [225, 237, 248]
        }
    });

    const finalY = doc.lastAutoTable.finalY + 10;

    doc.setFontSize(9);

    doc.text(
        "Catatan: Hasil perankingan menunjukkan prioritas relatif berdasarkan model SAW.",
        14,
        finalY
    );

    doc.text(
        "Hasil ini bukan penetapan otomatis penerima bantuan sosial.",
        14,
        finalY + 6
    );

    doc.save("BANSOS_SMART_Hasil_Perankingan.pdf");

    showToast("File PDF berhasil dibuat.");
}


/* =====================================================
   19. SIDEBAR
===================================================== */

function initializeSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const menuToggle = document.getElementById("menuToggle");
    const closeSidebarButton = document.getElementById("closeSidebar");

    if (!sidebar || !overlay || !menuToggle || !closeSidebarButton) {
        return;
    }

    menuToggle.addEventListener("click", () => {
        sidebar.classList.add("open");
        overlay.classList.add("show");
    });

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    closeSidebarButton.addEventListener("click", closeSidebar);
    overlay.addEventListener("click", closeSidebar);
}


/* =====================================================
   20. EVENT LISTENERS
===================================================== */

function initializeEvents() {
    document.getElementById("rankingSearch")
        .addEventListener("input", filterRanking);

    document.getElementById("rankingFilter")
        .addEventListener("change", filterRanking);

    document.getElementById("refreshRanking")
        .addEventListener("click", () => {
            loadRankingData();
            renderAll();
            showToast("Data perankingan diperbarui.");
        });

    document.getElementById("exportExcel")
        .addEventListener("click", exportExcel);

    document.getElementById("exportPDF")
        .addEventListener("click", exportPDF);

    document.getElementById("closeRankingModal")
        .addEventListener("click", closeRankingModal);

    document.getElementById("rankingDetailModal")
        .addEventListener("click", event => {
            if (event.target.id === "rankingDetailModal") {
                closeRankingModal();
            }
        });

    document.getElementById("rankingTableBody")
        .addEventListener("click", event => {
            const button = event.target.closest("[data-action]");

            if (!button) return;

            if (button.dataset.action === "detail") {
                showRankingDetail(button.dataset.id);
            }
        });

    document.getElementById("rankingPagination")
        .addEventListener("click", event => {
            const button = event.target.closest("[data-page]");

            if (!button) return;

            currentPage = Number(button.dataset.page);

            renderTable();
        });

    const notificationButton =
        document.getElementById("notificationButton");

    if (notificationButton) {
        notificationButton.addEventListener("click", () => {
            showToast("Belum ada notifikasi baru.");
        });
    }

    const helpButton = document.getElementById("helpButton");

    if (helpButton) {
        helpButton.addEventListener("click", () => {
            showToast(
                "Hasil ranking diambil dari perhitungan SAW terakhir."
            );
        });
    }

    initializeSidebar();
}


/* =====================================================
   21. RENDER ALL
===================================================== */

function renderAll() {
    renderStatistics();

    if (!resultData || rankingData.length === 0) {
        renderEmptyState();
        return;
    }

    checkResultFreshness();
    renderTopThree();
    renderChart();
    renderExcluded();
    filterRanking();
}


/* =====================================================
   22. INITIALIZE APPLICATION
===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    loadRankingData();

    displayDate();

    initializeEvents();

    renderAll();

    if (window.lucide) {
        lucide.createIcons();
    }

    console.log(
        "BANSOS SMART - Halaman Hasil Perankingan berhasil dimuat."
    );
});
