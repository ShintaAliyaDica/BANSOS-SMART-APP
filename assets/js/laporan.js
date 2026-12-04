/* ==========================================
   BANSOS SMART - REPORT MANAGEMENT
   DATA SOURCE: LOCAL STORAGE
========================================== */

const REPORT_KEYS = {
    alternatives: "bansos_smart_alternatif_v1",
    criteria: "bansos_smart_kriteria_v1",
    assessments: "bansos_smart_penilaian_v1",
    result: "bansos_smart_hasil_saw_v1"
};

let reportData = {
    alternatives: [],
    criteria: [],
    assessments: [],
    result: null
};

// 1. SAFE HTML
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// 2. FORMAT NUMBER
function reportNumber(value, digits = 4) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "-";

    return number.toLocaleString("id-ID", {
        maximumFractionDigits: digits
    });
}

// 3. FORMAT RUPIAH
function reportCurrency(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

// 4. LOAD DATA
function loadReportData() {
    try {
        reportData.alternatives = JSON.parse(
            localStorage.getItem(REPORT_KEYS.alternatives) || "[]"
        );

        reportData.criteria = JSON.parse(
            localStorage.getItem(REPORT_KEYS.criteria) || "[]"
        );

        reportData.assessments = JSON.parse(
            localStorage.getItem(REPORT_KEYS.assessments) || "[]"
        );

        const savedResult = localStorage.getItem(REPORT_KEYS.result);

        reportData.result = savedResult
            ? JSON.parse(savedResult)
            : null;

        if (
            !Array.isArray(reportData.alternatives) ||
            !Array.isArray(reportData.criteria) ||
            !Array.isArray(reportData.assessments)
        ) {
            throw new Error("Format data laporan tidak valid.");
        }

    } catch (error) {
        console.error(error);

        reportData = {
            alternatives: [],
            criteria: [],
            assessments: [],
            result: null
        };

        showReportToast("Gagal membaca data sistem.");
    }
}

// 5. DATE
function initializeReportDate() {
    const now = new Date();

    const currentDate = document.getElementById("currentDate");
    const documentDate = document.getElementById("documentDate");
    const reportPeriod = document.getElementById("reportPeriod");

    if (currentDate) {
        currentDate.textContent = now.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    if (documentDate) {
        documentDate.textContent = now.toLocaleDateString("id-ID");
    }

    if (reportPeriod) {
        reportPeriod.value =
            `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    }
}

// 6. TOAST
let reportToastTimer;

function showReportToast(message) {
    const toast = document.getElementById("toast");
    const text = document.getElementById("toastMessage");

    if (!toast || !text) {
        console.info(message);
        return;
    }

    text.textContent = message;
    toast.classList.add("show");

    clearTimeout(reportToastTimer);

    reportToastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3500);
}

// 7. GET RANKING
function getReportRanking() {
    if (!reportData.result) return [];

    const source = Array.isArray(reportData.result.preferences)
        ? reportData.result.preferences
        : Array.isArray(reportData.result.ranking)
            ? reportData.result.ranking
            : [];

    return source.map((item, index) => {
        const alternative = item.alternative ?? item.alternatif ?? {};

        const id = item.id ??
            item.alternativeId ??
            item.alternative_id ??
            item.code ??
            alternative.id ?? "-";

        const name = item.name ??
            item.alternativeName ??
            item.nama ??
            item.alternative_name ??
            alternative.name ?? "-";

        const region = item.region ??
            item.wilayah ??
            item.address ??
            alternative.region ??
            alternative.wilayah ?? "-";

        const score = Number(
            item.score ??
            item.preference ??
            item.preferenceValue ??
            item.preference_value ??
            item.nilaiPreferensi ??
            item.value ?? 0
        );

        return {
            ...item,
            id: String(id),
            name: String(name),
            region: String(region),
            score: Number.isFinite(score) ? score : 0,
            rank: Number(item.rank) || index + 1
        };
    })
    .sort((a, b) => b.score - a.score)
    .map((item, index) => ({
        ...item,
        rank: index + 1
    }));
}

// 8. GET ALTERNATIVE VALUE
function getAlternativeValue(alternative, keys, fallback = "-") {
    for (const key of keys) {
        const value = alternative?.[key];

        if (
            value !== undefined &&
            value !== null &&
            String(value).trim() !== ""
        ) {
            return value;
        }
    }

    return fallback;
}

// 9. CHECK RESULT FRESHNESS
function reportResultIsFresh() {
    if (!reportData.result) return false;

    const ranking = getReportRanking();
    if (!ranking.length) return false;

    const normalizeCriteria = list => (Array.isArray(list) ? list : [])
        .map(item => ({
            id: String(item.id ?? ""),
            name: String(item.name ?? ""),
            type: String(item.type ?? "").toLowerCase(),
            weight: Number(item.weight)
        }))
        .sort((a, b) => a.id.localeCompare(b.id));

    const savedCriteria = reportData.result.criteria ||
        reportData.result.criteriaSnapshot || [];

    const criteriaMatch =
        JSON.stringify(normalizeCriteria(savedCriteria)) ===
        JSON.stringify(normalizeCriteria(reportData.criteria));

    if (!criteriaMatch) return false;

    const getAssessment = alternativeId =>
        reportData.assessments.find(item =>
            String(
                item.alternativeId ??
                item.alternative_id ??
                item.idAlternatif ?? ""
            ) === String(alternativeId)
        );

    const readyIds = reportData.alternatives
        .filter(alternative => {
            const assessment = getAssessment(alternative.id);

            if (
                !assessment ||
                !assessment.values ||
                !reportData.criteria.length
            ) {
                return false;
            }

            return reportData.criteria.every(criterion => {
                const value = assessment.values[criterion.id];

                return (
                    value !== undefined &&
                    value !== null &&
                    String(value).trim() !== "" &&
                    Number.isFinite(Number(value))
                );
            });
        })
        .map(item => String(item.id))
        .sort();

    const rankedIds = ranking
        .map(item => String(item.id))
        .sort();

    if (JSON.stringify(readyIds) !== JSON.stringify(rankedIds)) {
        return false;
    }

    const resultTimestamp =
        reportData.result.timestamp ??
        reportData.result.calculatedAt ??
        reportData.result.createdAt ??
        null;

    if (!resultTimestamp) return false;

    const resultTime = typeof resultTimestamp === "number"
        ? resultTimestamp
        : new Date(resultTimestamp).getTime();

    if (!Number.isFinite(resultTime)) return false;

    const assessmentChanged = reportData.assessments.some(item => {
        const updatedAt = item.updatedAt ??
            item.updated_at ?? null;

        if (!updatedAt) return false;

        const updatedTime = typeof updatedAt === "number"
            ? updatedAt
            : new Date(updatedAt).getTime();

        return Number.isFinite(updatedTime) &&
            updatedTime > resultTime;
    });

    return !assessmentChanged;
}

// 10. RENDER STATISTICS
function renderReportStatistics() {
    const ranking = getReportRanking();

    const totalAlternatives =
        document.getElementById("reportTotalAlternatives");

    const totalCriteria =
        document.getElementById("reportTotalCriteria");

    const totalRanked =
        document.getElementById("reportTotalRanked");

    const lastCalculation =
        document.getElementById("reportLastCalculation");

    const calculationDate =
        document.getElementById("reportCalculationDate");

    if (totalAlternatives) {
        totalAlternatives.textContent = reportData.alternatives.length;
    }

    if (totalCriteria) {
        totalCriteria.textContent = reportData.criteria.length;
    }

    if (totalRanked) {
        totalRanked.textContent = ranking.length;
    }

    const timestamp = reportData.result?.timestamp ??
        reportData.result?.calculatedAt ??
        null;

    if (timestamp) {
        const date = new Date(timestamp);

        if (lastCalculation) {
            lastCalculation.textContent =
                date.toLocaleTimeString("id-ID", {
                    hour: "2-digit",
                    minute: "2-digit"
                });
        }

        if (calculationDate) {
            calculationDate.textContent =
                date.toLocaleDateString("id-ID");
        }
    } else {
        if (lastCalculation) lastCalculation.textContent = "-";
        if (calculationDate) {
            calculationDate.textContent = "Belum tersedia";
        }
    }
}

// 11. GET REPORT TITLE
function getReportTitle() {
    const element = document.getElementById("reportTitle");
    const title = element ? element.value.trim() : "";

    return title || "Laporan BANSOS SMART";
}

// 12. GET REPORT TYPE
function getReportType() {
    const element = document.getElementById("reportType");
    return element ? element.value : "lengkap";
}

// 13. GET REPORT PERIOD
function getReportPeriod() {
    const element = document.getElementById("reportPeriod");
    const value = element ? element.value : "";

    if (!value) return "Semua Periode";

    const [year, month] = value.split("-");

    return new Date(Number(year), Number(month) - 1, 1)
        .toLocaleDateString("id-ID", {
            month: "long",
            year: "numeric"
        });
}

// 14. BUILD ALTERNATIVE TABLE
function buildAlternativeTable() {
    if (reportData.alternatives.length === 0) {
        return `
            <div class="document-empty">
                Belum ada data alternatif.
            </div>
        `;
    }

    const rows = reportData.alternatives.map(item => {
        const income = getAlternativeValue(
            item,
            ["income", "penghasilan", "monthlyIncome"],
            null
        );

        const dependents = getAlternativeValue(
            item,
            ["dependents", "tanggungan", "jumlahTanggungan"]
        );

        const status = getAlternativeValue(
            item,
            ["status", "verificationStatus"],
            "Belum diketahui"
        );

        return `
            <tr>
                <td>${escapeHTML(item.id)}</td>
                <td>${escapeHTML(item.name)}</td>
                <td>${escapeHTML(item.region || item.wilayah || "-")}</td>
                <td>${income === null ? "-" : reportCurrency(income)}</td>
                <td>${escapeHTML(dependents)}</td>
                <td>${escapeHTML(status)}</td>
            </tr>
        `;
    }).join("");

    return `
        <div class="document-table-wrap">
            <table class="document-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Nama</th>
                        <th>Wilayah</th>
                        <th>Penghasilan</th>
                        <th>Tanggungan</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}
// 15. BUILD CRITERIA TABLE
function buildCriteriaTable() {
    if (reportData.criteria.length === 0) {
        return `
            <div class="document-empty">
                Belum ada data kriteria.
            </div>
        `;
    }

    const rows = reportData.criteria.map(item => `
        <tr>
            <td>${escapeHTML(item.id)}</td>
            <td>${escapeHTML(item.name)}</td>
            <td>${escapeHTML(item.type)}</td>
            <td>${reportNumber(item.weight, 2)}%</td>
        </tr>
    `).join("");

    const totalWeight = reportData.criteria.reduce(
        (total, item) => total + (Number(item.weight) || 0),
        0
    );

    return `
        <div class="document-table-wrap">
            <table class="document-table">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Nama Kriteria</th>
                        <th>Atribut</th>
                        <th>Bobot</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>

        <p>
            Total bobot kriteria:
            <strong>${reportNumber(totalWeight, 2)}%</strong>
        </p>
    `;
}


// 16. BUILD RANKING TABLE
function buildRankingTable() {
    const ranking = getReportRanking();

    if (ranking.length === 0) {
        return `
            <div class="document-empty">
                Belum ada hasil perhitungan SAW.
                Jalankan perhitungan terlebih dahulu.
            </div>
        `;
    }

    const rows = ranking.map(item => `
        <tr>
            <td>${item.rank}</td>
            <td>${escapeHTML(item.id)}</td>
            <td>${escapeHTML(item.name)}</td>
            <td>${escapeHTML(item.region)}</td>
            <td>
                <strong>${reportNumber(item.score, 6)}</strong>
            </td>
        </tr>
    `).join("");

    return `
        <div class="document-table-wrap">
            <table class="document-table">
                <thead>
                    <tr>
                        <th>Ranking</th>
                        <th>ID</th>
                        <th>Nama Calon Penerima</th>
                        <th>Wilayah</th>
                        <th>Nilai Preferensi</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}


// 17. BUILD REPORT BODY
function buildReportBody(type) {
    const sections = [];
    const ranking = getReportRanking();

    if (type === "lengkap" || type === "alternatif") {
        sections.push(`
            <section class="document-section">
                <h3>1. Data Alternatif</h3>

                <p>
                    Bagian ini memuat data calon penerima yang
                    terdaftar dalam sistem BANSOS SMART.
                </p>

                ${buildAlternativeTable()}
            </section>
        `);
    }

    if (type === "lengkap" || type === "kriteria") {
        sections.push(`
            <section class="document-section">
                <h3>${type === "lengkap" ? "2" : "1"}. Data Kriteria</h3>

                <p>
                    Kriteria merupakan parameter yang digunakan
                    untuk menilai setiap alternatif dalam metode SAW.
                </p>

                ${buildCriteriaTable()}
            </section>
        `);
    }

    if (type === "lengkap" || type === "ranking") {
        sections.push(`
            <section class="document-section">
                <h3>${type === "lengkap" ? "3" : "1"}. Hasil Perankingan</h3>

                <p>
                    Hasil perankingan disusun berdasarkan nilai
                    preferensi dari perhitungan Simple Additive Weighting.
                </p>

                ${buildRankingTable()}
            </section>
        `);
    }

    if (type === "lengkap") {
        sections.unshift(`
            <section class="document-section">
                <h3>Ringkasan Sistem</h3>

                <p>
                    Sistem BANSOS SMART merupakan sistem pendukung
                    keputusan untuk membantu proses pengelolaan data
                    dan analisis prioritas calon penerima bantuan sosial.
                </p>

                <p>
                    Total alternatif terdaftar:
                    <strong>${reportData.alternatives.length}</strong>.
                    Total kriteria:
                    <strong>${reportData.criteria.length}</strong>.
                    Alternatif yang berhasil dihitung:
                    <strong>${ranking.length}</strong>.
                </p>
            </section>
        `);

        const timestamp = reportData.result?.timestamp ??
            reportData.result?.calculatedAt ??
            null;

        sections.push(`
            <section class="document-section">
                <h3>4. Informasi Perhitungan</h3>

                <p>
                    Metode:
                    <strong>Simple Additive Weighting (SAW)</strong>
                </p>

                <p>
                    Waktu perhitungan:
                    <strong>
                        ${
                            timestamp
                                ? new Date(timestamp).toLocaleString("id-ID")
                                : "Belum tersedia"
                        }
                    </strong>
                </p>

                <p>
                    Status hasil:
                    <strong>
                        ${
                            reportResultIsFresh()
                                ? "Hasil perhitungan sesuai dengan data saat ini."
                                : "Hasil perhitungan perlu diperbarui. Jalankan ulang perhitungan SAW sebelum menggunakan laporan."
                        }
                    </strong>
                </p>

                <p>
                    Catatan: Hasil perankingan merupakan urutan prioritas
                    relatif berdasarkan nilai preferensi SAW dan bukan
                    penetapan otomatis penerima bantuan sosial.
                </p>
            </section>
        `);
    }

    return sections.join("");
}


// 18. UPDATE PREVIEW
function renderReportPreview() {
    const type = getReportType();

    const typeNames = {
        lengkap: "Laporan Lengkap",
        alternatif: "Data Alternatif",
        kriteria: "Data Kriteria",
        ranking: "Hasil Perankingan SAW"
    };

    const title = document.getElementById("documentTitle");
    const typeElement = document.getElementById("documentType");
    const period = document.getElementById("documentPeriod");
    const date = document.getElementById("documentDate");
    const body = document.getElementById("documentBody");

    if (title) {
        title.textContent = getReportTitle().toUpperCase();
    }

    if (typeElement) {
        typeElement.textContent = typeNames[type] || "Laporan";
    }

    if (period) {
        period.textContent = getReportPeriod();
    }

    if (date) {
        date.textContent = new Date().toLocaleDateString("id-ID");
    }

    if (body) {
        body.innerHTML = buildReportBody(type);
    }
}


// 19. EXCEL EXPORT
function exportReportExcel(type = getReportType()) {
    if (typeof XLSX === "undefined") {
        showReportToast("Library Excel belum tersedia.");
        return;
    }

    const workbook = XLSX.utils.book_new();

    function addSheet(name, rows) {
        const data = rows.length
            ? rows
            : [{ Informasi: "Tidak ada data" }];

        const worksheet = XLSX.utils.json_to_sheet(data);

        XLSX.utils.book_append_sheet(workbook, worksheet, name);
    }

    // DATA ALTERNATIF
    if (type === "lengkap" || type === "alternatif") {
        addSheet(
            "Alternatif",
            reportData.alternatives.map(item => ({
                "ID Alternatif": item.id,
                "Nama": item.name,
                "Wilayah": item.region || item.wilayah || "-",
                "Penghasilan": getAlternativeValue(
                    item,
                    ["income", "penghasilan", "monthlyIncome"],
                    "-"
                ),
                "Tanggungan": getAlternativeValue(
                    item,
                    ["dependents", "tanggungan", "jumlahTanggungan"]
                ),
                "Status": getAlternativeValue(
                    item,
                    ["status", "verificationStatus"],
                    "Belum diketahui"
                )
            }))
        );
    }

    // DATA KRITERIA
    if (type === "lengkap" || type === "kriteria") {
        addSheet(
            "Kriteria",
            reportData.criteria.map(item => ({
                "ID": item.id,
                "Nama Kriteria": item.name,
                "Jenis Atribut": item.type,
                "Bobot (%)": Number(item.weight)
            }))
        );
    }

    // HASIL PERANKINGAN
    if (type === "lengkap" || type === "ranking") {
        addSheet(
            "Perankingan",
            getReportRanking().map(item => {
                const row = {
                    "Peringkat": item.rank,
                    "ID Alternatif": item.id,
                    "Nama": item.name,
                    "Wilayah": item.region,
                    "Nilai Preferensi": item.score
                };

                (reportData.result?.criteria || []).forEach(criterion => {
                    const detail = item.details?.[criterion.id];

                    row[`Normalisasi ${criterion.id}`] =
                        detail?.normalized ?? "";

                    row[`Bobot ${criterion.id}`] =
                        Number(criterion.weight);

                    row[`Nilai Terbobot ${criterion.id}`] =
                        detail?.weightedValue ?? "";
                });

                return row;
            })
        );
    }

    XLSX.writeFile(
        workbook,
        `BANSOS_SMART_Laporan_${type}.xlsx`
    );

    showReportToast("Laporan Excel berhasil dibuat.");
}
// 20. PDF EXPORT
function exportReportPDF() {
    if (typeof window.jspdf === "undefined") {
        showReportToast("Library PDF belum tersedia.");
        return;
    }

    const type = getReportType();
    const ranking = getReportRanking();

    if (
        (type === "ranking" || type === "lengkap") &&
        ranking.length === 0
    ) {
        showReportToast(
            "Belum ada hasil SAW. Jalankan perhitungan terlebih dahulu."
        );
        return;
    }

    const { jsPDF } = window.jspdf;

    const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4"
    });

    const NAVY = [16, 43, 78];
    const BLUE = [31, 91, 145];
    const TEAL = [20, 168, 143];
    const LIGHT = [232, 241, 249];
    const TEXT = [45, 65, 88];
    const MUTED = [105, 125, 147];

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const typeNames = {
        lengkap: "LAPORAN LENGKAP",
        alternatif: "LAPORAN DATA ALTERNATIF",
        kriteria: "LAPORAN DATA KRITERIA",
        ranking: "LAPORAN HASIL PERANKINGAN SAW"
    };

    let y = 0;

    // HEADER DOCUMENT
    function drawHeader() {
        doc.setFillColor(...NAVY);
        doc.rect(0, 0, pageWidth, 33, "F");

        doc.setFillColor(...TEAL);
        doc.rect(0, 33, pageWidth, 2, "F");

        doc.setTextColor(255, 255, 255);
        doc.setFont("times", "bold");
        doc.setFontSize(21);
        doc.text("BANSOS SMART", 15, 16);

        doc.setFont("times", "normal");
        doc.setFontSize(9);
        doc.setTextColor(207, 225, 242);
        doc.text("DECISION SUPPORT SYSTEM", 15, 23);

        doc.setFont("times", "bold");
        doc.setFontSize(10);
        doc.setTextColor(255, 255, 255);

        doc.text(
            "DOKUMEN LAPORAN",
            pageWidth - 15,
            16,
            { align: "right" }
        );

        doc.setFont("times", "normal");
        doc.setFontSize(8);

        doc.text(
            "ADMINISTRASI BANTUAN SOSIAL",
            pageWidth - 15,
            23,
            { align: "right" }
        );
    }

    // FOOTER DOCUMENT
    function drawFooter() {
        const pageCount = doc.internal.getNumberOfPages();

        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);

            doc.setDrawColor(190, 208, 225);
            doc.line(
                15,
                pageHeight - 14,
                pageWidth - 15,
                pageHeight - 14
            );

            doc.setFont("times", "normal");
            doc.setFontSize(8);
            doc.setTextColor(...MUTED);

            doc.text(
                "BANSOS SMART | Decision Support System",
                15,
                pageHeight - 8
            );

            doc.text(
                `Halaman ${i} dari ${pageCount}`,
                pageWidth - 15,
                pageHeight - 8,
                { align: "right" }
            );
        }
    }

    // SECTION HEADING
    function sectionHeading(title) {
        if (y > pageHeight - 35) {
            doc.addPage();
            y = 20;
        }

        doc.setFillColor(...BLUE);

        doc.roundedRect(
            15,
            y,
            pageWidth - 30,
            9,
            1.5,
            1.5,
            "F"
        );

        doc.setFont("times", "bold");
        doc.setFontSize(11);
        doc.setTextColor(255, 255, 255);
        doc.text(title, 19, y + 6);

        y += 13;
    }

    // TABLE CONFIGURATION
    function tableOptions(head, body) {
        return {
            startY: y,
            head: [head],
            body: body,

            theme: "grid",

            margin: {
                left: 15,
                right: 15,
                top: 17,
                bottom: 20
            },

            styles: {
                font: "times",
                fontSize: 9,
                textColor: TEXT,
                cellPadding: 3.5,
                lineColor: [210, 222, 233],
                lineWidth: 0.2,
                overflow: "linebreak",
                valign: "middle"
            },

            headStyles: {
                fillColor: NAVY,
                textColor: [255, 255, 255],
                fontStyle: "bold",
                fontSize: 9,
                halign: "center"
            },

            alternateRowStyles: {
                fillColor: LIGHT
            },

            didDrawPage: function() {
                doc.setDrawColor(...TEAL);
                doc.setLineWidth(0.7);

                doc.line(
                    15,
                    36,
                    pageWidth - 15,
                    36
                );
            }
        };
    }

    // FIRST PAGE HEADER
    drawHeader();

    y = 46;

    doc.setFont("times", "bold");
    doc.setFontSize(17);
    doc.setTextColor(...NAVY);

    doc.text(
        typeNames[type] || "LAPORAN BANSOS SMART",
        15,
        y
    );

    y += 8;

    doc.setFont("times", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...MUTED);

    doc.text(getReportTitle(), 15, y);

    y += 12;

    // DOCUMENT METADATA
    const metadata = [
        {
            label: "PERIODE LAPORAN",
            value: getReportPeriod()
        },
        {
            label: "TANGGAL DIBUAT",
            value: new Date().toLocaleDateString("id-ID")
        },
        {
            label: "TOTAL ALTERNATIF",
            value: String(reportData.alternatives.length)
        }
    ];

    const boxGap = 5;
    const boxWidth = (pageWidth - 30 - boxGap * 2) / 3;

    metadata.forEach((item, index) => {
        const x = 15 + index * (boxWidth + boxGap);

        doc.setFillColor(...LIGHT);
        doc.setDrawColor(195, 214, 231);

        doc.roundedRect(
            x,
            y,
            boxWidth,
            19,
            2,
            2,
            "FD"
        );

        doc.setFont("times", "normal");
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(item.label, x + 5, y + 7);

        doc.setFont("times", "bold");
        doc.setFontSize(11);
        doc.setTextColor(...NAVY);
        doc.text(item.value, x + 5, y + 14);
    });

    y += 29;

    // ALTERNATIVE REPORT
    if (type === "lengkap" || type === "alternatif") {
        sectionHeading("01. DATA ALTERNATIF");

        const rows = reportData.alternatives.map(item => {
            const income = getAlternativeValue(
                item,
                ["income", "penghasilan", "monthlyIncome"],
                null
            );

            return [
                item.id || "-",
                item.name || "-",
                item.region || item.wilayah || "-",
                income === null ? "-" : reportCurrency(income),
                getAlternativeValue(
                    item,
                    ["dependents", "tanggungan", "jumlahTanggungan"]
                ),
                getAlternativeValue(
                    item,
                    ["status", "verificationStatus"],
                    "Belum diketahui"
                )
            ];
        });

        doc.autoTable(
            tableOptions(
                [
                    "ID ALTERNATIF",
                    "NAMA CALON PENERIMA",
                    "WILAYAH",
                    "PENGHASILAN",
                    "TANGGUNGAN",
                    "STATUS VERIFIKASI"
                ],
                rows.length ? rows : [["-", "Tidak ada data", "-", "-", "-", "-"]]
            )
        );

        y = doc.lastAutoTable.finalY + 12;
    }

    // CRITERIA REPORT
    if (type === "lengkap" || type === "kriteria") {
        sectionHeading("02. DATA KRITERIA");

        const rows = reportData.criteria.map(item => [
            item.id || "-",
            item.name || "-",
            item.type || "-",
            `${reportNumber(item.weight, 2)}%`
        ]);

        doc.autoTable(
            tableOptions(
                [
                    "ID KRITERIA",
                    "NAMA KRITERIA",
                    "ATRIBUT",
                    "BOBOT"
                ],
                rows.length ? rows : [["-", "Tidak ada data", "-", "-"]]
            )
        );

        y = doc.lastAutoTable.finalY + 5;

        const totalWeight = reportData.criteria.reduce(
            (total, item) => total + (Number(item.weight) || 0),
            0
        );

        doc.setFont("times", "bold");
        doc.setFontSize(10);
        doc.setTextColor(...NAVY);

        doc.text(
            `Total bobot kriteria: ${reportNumber(totalWeight, 2)}%`,
            15,
            y
        );

        y += 12;
    }

    // RANKING REPORT
    if (type === "lengkap" || type === "ranking") {
        sectionHeading("03. HASIL PERANKINGAN SAW");

        const rows = ranking.map(item => [
            item.rank,
            item.id,
            item.name,
            item.region,
            reportNumber(item.score, 6)
        ]);

        doc.autoTable(
            tableOptions(
                [
                    "PERINGKAT",
                    "ID ALTERNATIF",
                    "NAMA CALON PENERIMA",
                    "WILAYAH",
                    "NILAI PREFERENSI"
                ],
                rows
            )
        );

        y = doc.lastAutoTable.finalY + 10;

        if (y > pageHeight - 30) {
            doc.addPage();
            y = 20;
        }

        doc.setFont("times", "bold");
        doc.setFontSize(10);
        doc.setTextColor(...NAVY);

        doc.text("CATATAN HASIL ANALISIS", 15, y);

        y += 6;

        doc.setFont("times", "normal");
        doc.setFontSize(9);
        doc.setTextColor(...TEXT);

        const note =
            "Hasil perankingan merupakan urutan prioritas relatif berdasarkan nilai preferensi metode Simple Additive Weighting (SAW). Hasil ini merupakan bahan pertimbangan pengambilan keputusan dan bukan penetapan otomatis penerima bantuan sosial.";

        const lines = doc.splitTextToSize(
            note,
            pageWidth - 30
        );

        doc.text(lines, 15, y);
    }

    // FINALIZE DOCUMENT
    drawFooter();

    doc.save(
        `BANSOS_SMART_${type}_${new Date().toISOString().slice(0, 10)}.pdf`
    );

    showReportToast("PDF profesional berhasil dibuat.");
}
// ======================================================
//  PRINT LAPORAN
// ======================================================

function printReport() {
    renderReportPreview();

    setTimeout(() => {
        window.print();
    }, 300);
}


// ======================================================
//  SIDEBAR
// ======================================================

function initializeReportSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const menuToggle = document.getElementById("menuToggle");
    const closeButton = document.getElementById("closeSidebar");

    if (!sidebar || !overlay) return;

    function openSidebar() {
        sidebar.classList.add("open");
        overlay.classList.add("show");
    }

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("show");
    }

    if (menuToggle) {
        menuToggle.addEventListener("click", openSidebar);
    }

    if (closeButton) {
        closeButton.addEventListener("click", closeSidebar);
    }

    overlay.addEventListener("click", closeSidebar);

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeSidebar();
        }
    });
}


// ======================================================
//  EVENT LISTENERS
// ======================================================

function initializeReportEvents() {
    const previewButton = document.getElementById("previewReport");
    const reportType = document.getElementById("reportType");
    const reportTitle = document.getElementById("reportTitle");
    const reportPeriod = document.getElementById("reportPeriod");

    const downloadPDFButton = document.getElementById("downloadMainPDF");
    const exportExcelButton = document.getElementById("exportReportExcel");
    const printButton = document.getElementById("printReport");

    const notificationButton = document.getElementById("notificationButton");
    const helpButton = document.getElementById("helpButton");

    // Perbarui pratinjau laporan
    if (previewButton) {
        previewButton.addEventListener("click", () => {
            renderReportPreview();
            showReportToast("Pratinjau laporan berhasil diperbarui.");
        });
    }

    // Perubahan jenis laporan
    if (reportType) {
        reportType.addEventListener("change", renderReportPreview);
    }

    // Perubahan judul laporan
    if (reportTitle) {
        reportTitle.addEventListener("input", renderReportPreview);
    }

    // Perubahan periode laporan
    if (reportPeriod) {
        reportPeriod.addEventListener("change", renderReportPreview);
    }

    // Unduh PDF
    if (downloadPDFButton) {
        downloadPDFButton.addEventListener("click", exportReportPDF);
    }

    // Ekspor Excel
    if (exportExcelButton) {
        exportExcelButton.addEventListener("click", () => {
            exportReportExcel();
        });
    }

    // Cetak laporan
    if (printButton) {
        printButton.addEventListener("click", printReport);
    }

    // Tombol ekspor berdasarkan kategori
    document.querySelectorAll("[data-export]").forEach(button => {
        button.addEventListener("click", () => {
            const exportType = button.dataset.export;
            exportReportExcel(exportType);
        });
    });

    // Notifikasi
    if (notificationButton) {
        notificationButton.addEventListener("click", () => {
            showReportToast("Belum ada notifikasi baru.");
        });
    }

    // Bantuan
    if (helpButton) {
        helpButton.addEventListener("click", () => {
            showReportToast(
                "Pilih jenis laporan, tentukan periode, periksa pratinjau, lalu unduh laporan."
            );
        });
    }

    initializeReportSidebar();
}


// ======================================================
//  INISIALISASI HALAMAN LAPORAN
// ======================================================

document.addEventListener("DOMContentLoaded", () => {
    try {
        // Memuat data dari Local Storage
        loadReportData();

        // Mengatur tanggal laporan
        initializeReportDate();

        // Menampilkan statistik laporan
        renderReportStatistics();

        // Mengaktifkan seluruh event
        initializeReportEvents();

        // Menampilkan pratinjau awal
        renderReportPreview();

        // Mengaktifkan ikon Lucide
        if (window.lucide) {
            window.lucide.createIcons();
        }

        console.log(
            "BANSOS SMART - Halaman Manajemen Laporan berhasil dimuat."
        );

    } catch (error) {
        console.error("Terjadi kesalahan pada halaman laporan:", error);

        showReportToast(
            "Halaman laporan gagal dimuat. Periksa data dan struktur HTML."
        );
    }
});