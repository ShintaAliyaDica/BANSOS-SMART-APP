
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
   17. EXPORT EXCEL - SAW OTOMATIS
   7 SHEETS + FORMULA EXCEL MANDIRI
===================================================== */

function exportExcel() {

    try {

        // 1. VALIDASI LIBRARY DAN HASIL
        if (typeof XLSX === "undefined") {
            showToast("Library Excel belum berhasil dimuat.");
            return;
        }

        if (!resultData || rankingData.length === 0) {
            showToast("Belum ada hasil SAW untuk diekspor.");
            return;
        }

        // 2. AMBIL DATA ASLI DARI LOCAL STORAGE
        const alternatives = JSON.parse(
            localStorage.getItem(ALTERNATIVE_KEY) || "[]"
        );

        const assessments = JSON.parse(
            localStorage.getItem(ASSESSMENT_KEY) || "[]"
        );

        const criteria = JSON.parse(
            localStorage.getItem(CRITERIA_KEY) || "[]"
        );

        if (
            !Array.isArray(alternatives) ||
            !Array.isArray(assessments) ||
            !Array.isArray(criteria) ||
            criteria.length === 0
        ) {
            throw new Error("Struktur data sumber tidak valid.");
        }

        // 3. VALIDASI BOBOT
        const totalWeight = criteria.reduce(
            (total, item) => total + Number(item.weight),
            0
        );

        if (Math.abs(totalWeight - 100) > 0.000001) {
            throw new Error("Total bobot kriteria harus 100%.");
        }

        // 4. AMBIL ALTERNATIF YANG SIAP DIHITUNG
        const readyAlternatives = alternatives.filter(alternative => {

            if (alternative.status !== "Terverifikasi") {
                return false;
            }

            const assessment = assessments.find(
                item => item.alternativeId === alternative.id
            );

            if (!assessment) return false;

            return criteria.every(criterion => {

                const value = assessment.values?.[criterion.id];

                return (
                    value !== undefined &&
                    value !== null &&
                    String(value).trim() !== "" &&
                    Number.isFinite(Number(value))
                );

            });

        });

        if (readyAlternatives.length === 0) {
            throw new Error("Tidak ada alternatif siap dihitung.");
        }

        // Pastikan hasil website berasal dari alternatif yang sama.
        const savedIds = (resultData.matrixX || [])
            .map(item => String(item.id))
            .sort();

        const currentIds = readyAlternatives
            .map(item => String(item.id))
            .sort();

        if (JSON.stringify(savedIds) !== JSON.stringify(currentIds)) {
            throw new Error(
                "Data alternatif berubah. Jalankan ulang perhitungan SAW."
            );
        }

        // 5. BUAT WORKBOOK
        const workbook = XLSX.utils.book_new();

        // Helper untuk membuat formula Excel.
        function setFormula(sheet, address, formula) {
            sheet[address] = {
                t: "n",
                f: formula
            };
        }

        function col(index) {
            return XLSX.utils.encode_col(index);
        }

        // =================================================
        // SHEET 1: DATA ALTERNATIF
        // =================================================

        const alternativeRows = [
            ["ID Alternatif", "Nama Calon Penerima", "Wilayah", "Status"]
        ];

        alternatives.forEach(item => {
            alternativeRows.push([
                item.id,
                item.name || "-",
                item.region || "-",
                item.status || "-"
            ]);
        });

        const wsAlternatif = XLSX.utils.aoa_to_sheet(
            alternativeRows
        );

        wsAlternatif["!cols"] = [
            { wch: 18 },
            { wch: 30 },
            { wch: 24 },
            { wch: 18 }
        ];

        XLSX.utils.book_append_sheet(
            workbook,
            wsAlternatif,
            "Data_Alternatif"
        );

        // =================================================
        // SHEET 2: DATA PENILAIAN
        // =================================================

        const assessmentHeaders = [
            "ID Alternatif",
            ...criteria.map(item => item.id)
        ];

        const assessmentRows = [assessmentHeaders];

        const assessmentRowMap = new Map();

        alternatives.forEach((alternative, index) => {

            const assessment = assessments.find(
                item => item.alternativeId === alternative.id
            );

            const row = [
                alternative.id,
                ...criteria.map(criterion => {

                    const value = assessment?.values?.[criterion.id];

                    return value === undefined ||
                        value === null ||
                        String(value).trim() === ""
                        ? ""
                        : Number(value);

                })
            ];

            assessmentRows.push(row);

            assessmentRowMap.set(
                String(alternative.id),
                index + 2
            );

        });

        const wsPenilaian = XLSX.utils.aoa_to_sheet(
            assessmentRows
        );

        wsPenilaian["!cols"] = [
            { wch: 20 },
            ...criteria.map(() => ({ wch: 18 }))
        ];

        XLSX.utils.book_append_sheet(
            workbook,
            wsPenilaian,
            "Data_Penilaian"
        );

        // =================================================
        // SHEET 3: KRITERIA DAN BOBOT
        // =================================================

        const criteriaRows = [
            [
                "ID Kriteria",
                "Nama Kriteria",
                "Jenis Atribut",
                "Bobot (%)",
                "Bobot Desimal"
            ]
        ];

        criteria.forEach(item => {
            criteriaRows.push([
                item.id,
                item.name,
                item.type,
                Number(item.weight),
                Number(item.weight) / 100
            ]);
        });

        const wsKriteria = XLSX.utils.aoa_to_sheet(
            criteriaRows
        );

        wsKriteria["!cols"] = [
            { wch: 16 },
            { wch: 30 },
            { wch: 18 },
            { wch: 15 },
            { wch: 18 }
        ];

        XLSX.utils.book_append_sheet(
            workbook,
            wsKriteria,
            "Kriteria_Bobot"
        );

        // =================================================
        // SHEET 4: MATRIKS KEPUTUSAN X
        // =================================================

        const matrixHeaders = [
            "ID Alternatif",
            "Nama Calon Penerima",
            "Wilayah",
            ...criteria.map(item => item.id)
        ];

        const matrixRows = [matrixHeaders];

        readyAlternatives.forEach(alternative => {

            matrixRows.push([
                alternative.id,
                alternative.name || "-",
                alternative.region || "-",
                ...criteria.map(() => null)
            ]);

        });

        const wsMatrix = XLSX.utils.aoa_to_sheet(matrixRows);

        // Hubungkan nilai Matriks X dengan Data Penilaian.
        readyAlternatives.forEach((alternative, rowIndex) => {

            const excelRow = rowIndex + 2;

            const assessmentRow = assessmentRowMap.get(
                String(alternative.id)
            );

            criteria.forEach((criterion, criterionIndex) => {

                const targetCol = col(3 + criterionIndex);
                const sourceCol = col(1 + criterionIndex);

                setFormula(
                    wsMatrix,
                    `${targetCol}${excelRow}`,
                    `'Data_Penilaian'!${sourceCol}${assessmentRow}`
                );

            });

        });

        wsMatrix["!cols"] = [
            { wch: 18 },
            { wch: 30 },
            { wch: 22 },
            ...criteria.map(() => ({ wch: 18 }))
        ];

        XLSX.utils.book_append_sheet(
            workbook,
            wsMatrix,
            "Matriks_X"
        );

        // =================================================
        // SHEET 5: NORMALISASI R
        // =================================================

        const normalHeaders = [
            "ID Alternatif",
            "Nama Calon Penerima",
            "Wilayah",
            ...criteria.map(item => item.id)
        ];

        const normalRows = [normalHeaders];

        readyAlternatives.forEach(alternative => {

            normalRows.push([
                alternative.id,
                alternative.name || "-",
                alternative.region || "-",
                ...criteria.map(() => null)
            ]);

        });

        const wsNormal = XLSX.utils.aoa_to_sheet(normalRows);

        const lastMatrixRow = readyAlternatives.length + 1;

        readyAlternatives.forEach((alternative, rowIndex) => {

            const excelRow = rowIndex + 2;

            criteria.forEach((criterion, criterionIndex) => {

                const matrixCol = col(3 + criterionIndex);
                const normalCol = col(3 + criterionIndex);

                const matrixRange =
                    `'Matriks_X'!$${matrixCol}$2:$${matrixCol}$${lastMatrixRow}`;

                const originalValue =
                    `'Matriks_X'!${matrixCol}${excelRow}`;

                let formula;

                if (criterion.type === "Benefit") {

                    formula =
                        `${originalValue}/MAX(${matrixRange})`;

                } else if (criterion.type === "Cost") {

                    formula =
                        `MIN(${matrixRange})/${originalValue}`;

                } else {

                    throw new Error(
                        `Jenis kriteria ${criterion.id} tidak valid.`
                    );

                }

                // Validasi sama dengan mesin SAW website.
                const values = readyAlternatives.map(alternative => {

                    const assessment = assessments.find(
                        item => item.alternativeId === alternative.id
                    );

                    return Number(
                        assessment.values[criterion.id]
                    );

                });

                const minimum = Math.min(...values);
                const maximum = Math.max(...values);

                if (
                    criterion.type === "Cost" &&
                    (minimum <= 0 || values[rowIndex] <= 0)
                ) {
                    throw new Error(
                        `Nilai Cost ${criterion.id} harus lebih besar dari 0.`
                    );
                }

                if (
                    criterion.type === "Benefit" &&
                    maximum <= 0
                ) {
                    throw new Error(
                        `Nilai maksimum Benefit ${criterion.id} harus lebih besar dari 0.`
                    );
                }

                setFormula(
                    wsNormal,
                    `${normalCol}${excelRow}`,
                    formula
                );

            });

        });

        wsNormal["!cols"] = [
            { wch: 18 },
            { wch: 30 },
            { wch: 22 },
            ...criteria.map(() => ({ wch: 18 }))
        ];

        XLSX.utils.book_append_sheet(
            workbook,
            wsNormal,
            "Normalisasi_R"
        );

        // =================================================
        // SHEET 6: PERANGKINGAN
        // =================================================

        const rankingHeaders = [
            "ID Alternatif",
            "Nama Calon Penerima",
            "Wilayah",
            ...criteria.map(item => `Nilai Terbobot ${item.id}`),
            "Nilai Preferensi"
        ];

        const rankingRows = [rankingHeaders];

        readyAlternatives.forEach(alternative => {

            rankingRows.push([
                alternative.id,
                alternative.name || "-",
                alternative.region || "-",
                ...criteria.map(() => null),
                null
            ]);

        });

        const wsRanking = XLSX.utils.aoa_to_sheet(rankingRows);

        const scoreColIndex = 3 + criteria.length;
        const scoreCol = col(scoreColIndex);

        readyAlternatives.forEach((alternative, rowIndex) => {

            const excelRow = rowIndex + 2;

            criteria.forEach((criterion, criterionIndex) => {

                const normalCol = col(3 + criterionIndex);
                const weightRow = criterionIndex + 2;
                const targetCol = col(3 + criterionIndex);

                setFormula(
                    wsRanking,
                    `${targetCol}${excelRow}`,
                    `'Normalisasi_R'!${normalCol}${excelRow}*'Kriteria_Bobot'!$E$${weightRow}`
                );

            });

            const firstWeightedCol = col(3);
            const lastWeightedCol = col(2 + criteria.length);

            setFormula(
                wsRanking,
                `${scoreCol}${excelRow}`,
                `SUM(${firstWeightedCol}${excelRow}:${lastWeightedCol}${excelRow})`
            );

        });

        wsRanking["!cols"] = [
            { wch: 18 },
            { wch: 30 },
            { wch: 22 },
            ...criteria.map(() => ({ wch: 22 })),
            { wch: 22 }
        ];

        XLSX.utils.book_append_sheet(
            workbook,
            wsRanking,
            "Perangkingan"
        );

        // =================================================
        // SHEET 7: HASIL AKHIR
        // =================================================

        const finalRows = [[
            "Peringkat",
            "ID Alternatif",
            "Nama Calon Penerima",
            "Wilayah",
            "Nilai Preferensi"
        ]];

        // Urutan awal mengikuti ranking website.
        // Nilai dan peringkat tetap dihitung ulang oleh Excel.
        const rankedAlternatives = [...rankingData];

        const rankingRowMap = new Map();

        readyAlternatives.forEach((alternative, index) => {
            rankingRowMap.set(
                String(alternative.id),
                index + 2
            );
        });

        rankedAlternatives.forEach(item => {
            finalRows.push([
                null,
                item.id,
                item.name || "-",
                item.region || "-",
                null
            ]);
        });

        const wsFinal = XLSX.utils.aoa_to_sheet(finalRows);

        const firstRankingRow = 2;
        const lastRankingRow = readyAlternatives.length + 1;

        rankedAlternatives.forEach((item, index) => {

            const excelRow = index + 2;

            const sourceRow = rankingRowMap.get(
                String(item.id)
            );

            if (!sourceRow) {
                throw new Error(
                    `Data alternatif ${item.id} tidak ditemukan.`
                );
            }

            const sourceScore = `'Perangkingan'!${scoreCol}${sourceRow}`;

            const allScores =
                `'Perangkingan'!$${scoreCol}$${firstRankingRow}:$${scoreCol}$${lastRankingRow}`;

            const allIds =
                `'Perangkingan'!$A$${firstRankingRow}:$A$${lastRankingRow}`;

            const currentId =
                `'Perangkingan'!A${sourceRow}`;

            // Ranking dihitung ulang menggunakan formula Excel.
            const rankFormula =
                `COUNTIF(${allScores},">"&${sourceScore})+` +
                `COUNTIFS(${allScores},${sourceScore},${allIds},"<"&${currentId})+1`;

            setFormula(
                wsFinal,
                `A${excelRow}`,
                rankFormula
            );

            setFormula(
                wsFinal,
                `E${excelRow}`,
                sourceScore
            );

        });

        wsFinal["!cols"] = [
            { wch: 14 },
            { wch: 18 },
            { wch: 30 },
            { wch: 22 },
            { wch: 22 }
        ];

        XLSX.utils.book_append_sheet(
            workbook,
            wsFinal,
            "Hasil_Akhir"
        );

        // =================================================
        // PENGATURAN KALKULASI EXCEL
        // =================================================

        workbook.Workbook = workbook.Workbook || {};

        workbook.Workbook.CalcPr = {
            calcMode: "auto",
            fullCalcOnLoad: true,
            forceFullCalc: true
        };

        // =================================================
        // SIMPAN FILE
        // =================================================

        XLSX.writeFile(
            workbook,
            "BANSOS_SMART_Analisis_SAW.xlsx"
        );

        showToast(
            "Excel berhasil dibuat dengan 7 sheet dan rumus SAW."
        );

    } catch (error) {

        console.error("Export Excel gagal:", error);

        showToast(
            error.message || "Gagal membuat file Excel."
        );

    }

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
