
/* ==========================================
   BANSOS SMART - METODE SIMPLE ADDITIVE WEIGHTING
   SAW CALCULATION ENGINE
========================================== */

const ALTERNATIVE_KEY = "bansos_smart_alternatif_v1";
const CRITERIA_KEY = "bansos_smart_kriteria_v1";
const ASSESSMENT_KEY = "bansos_smart_penilaian_v1";
const RESULT_KEY = "bansos_smart_hasil_saw_v1";

let alternatives = [];
let criteria = [];
let assessments = [];
let calculationResult = null;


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


// 2. LOAD DATA
function loadCalculationData() {

    try {

        alternatives = JSON.parse(
            localStorage.getItem(ALTERNATIVE_KEY) || "[]"
        );

        criteria = JSON.parse(
            localStorage.getItem(CRITERIA_KEY) || "[]"
        );

        assessments = JSON.parse(
            localStorage.getItem(ASSESSMENT_KEY) || "[]"
        );

        if (
            !Array.isArray(alternatives) ||
            !Array.isArray(criteria) ||
            !Array.isArray(assessments)
        ) {
            throw new Error("Format data tidak valid.");
        }

        const savedResult = localStorage.getItem(RESULT_KEY);

        calculationResult = savedResult
            ? JSON.parse(savedResult)
            : null;

    } catch (error) {

        console.error("Gagal memuat data:", error);

        alternatives = [];
        criteria = [];
        assessments = [];
        calculationResult = null;

        showToast("Data sistem gagal dibaca.");
    }
}


// 3. DATE
function displayDate() {

    const element = document.getElementById("currentDate");

    if (!element) return;

    element.textContent = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());
}


// 4. TOAST
let toastTimer;

function showToast(message) {

    const toast = document.getElementById("toast");

    const text = document.getElementById("toastMessage");

    if (!toast || !text) return;

    text.textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3500);
}


// 5. FORMAT NUMBER
function formatNumber(value, maximumDigits = 4) {

    return Number(value).toLocaleString("id-ID", {
        minimumFractionDigits: 0,
        maximumFractionDigits: maximumDigits
    });
}


// 6. FORMAT RUPIAH
function formatRupiah(value) {

    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}


// 7. GET ASSESSMENT
function getAssessment(alternativeId) {

    return assessments.find(item =>
        item.alternativeId === alternativeId
    );
}


// 8. CHECK COMPLETE DATA
function isComplete(alternative) {

    const record = getAssessment(alternative.id);

    if (!record || criteria.length === 0) {
        return false;
    }

    return criteria.every(item => {

        const value = record.values?.[item.id];

        return (
            value !== undefined &&
            value !== null &&
            String(value).trim() !== "" &&
            Number.isFinite(Number(value))
        );
    });
}


// 9. GET READY ALTERNATIVES
function getReadyAlternatives() {

    return alternatives.filter(item =>
        item.status === "Terverifikasi" &&
        isComplete(item)
    );

}


// 10. CHECK WEIGHTS
function getTotalWeight() {

    return criteria.reduce(
        (total, item) => total + Number(item.weight),
        0
    );
}


// 11. DATA VALIDATION
function validateCalculation() {

    const errors = [];

    if (alternatives.length === 0) {
        errors.push("Belum ada data calon penerima.");
    }

    if (criteria.length === 0) {
        errors.push("Belum ada data kriteria.");
    }

    if (criteria.some(item =>
        !item.id ||
        !["Benefit", "Cost"].includes(item.type) ||
        !Number.isFinite(Number(item.weight)) ||
        Number(item.weight) <= 0
    )) {
        errors.push(
            "Data kriteria, jenis atribut, atau bobot tidak valid."
        );
    }

    const totalWeight = getTotalWeight();

    if (Math.abs(totalWeight - 100) > 0.000001) {
        errors.push(
            `Total bobot harus 100%. Saat ini ${formatNumber(totalWeight, 2)}%.`
        );
    }

    const ready = getReadyAlternatives();

    if (ready.length === 0) {
        errors.push(
            "Belum ada alternatif dengan penilaian lengkap."
        );
    }

    return {
        valid: errors.length === 0,
        errors,
        ready,
        totalWeight
    };
}


// 12. STATISTICS
function renderStatistics() {

    const ready = getReadyAlternatives();

    document.getElementById("totalAlternative").textContent =
        alternatives.length;

    document.getElementById("totalCriteria").textContent =
        criteria.length;

    document.getElementById("readyAlternative").textContent =
        ready.length;

    document.getElementById("weightTotal").textContent =
        `${formatNumber(getTotalWeight(), 2)}%`;
}


// 13. VALIDATION PANEL
function renderValidation() {

    const validation = validateCalculation();

    const panel = document.getElementById("validationPanel");

    const title = document.getElementById("validationTitle");

    const message = document.getElementById("validationMessage");

    if (validation.valid) {

        panel.className = "calculation-validation valid";

        title.textContent = "Data siap dihitung";

        message.textContent =
            `${validation.ready.length} alternatif memiliki penilaian lengkap. Total bobot kriteria sudah 100%.`;

    } else {

        panel.className = "calculation-validation invalid";

        title.textContent = "Data belum siap dihitung";

        message.textContent =
            validation.errors.join(" ");
    }
}


// 14. RENDER MATRIX HEADER
function renderMatrixHeader(elementId) {

    const element = document.getElementById(elementId);

    element.innerHTML = `
        <tr>
            <th>ALTERNATIF</th>

            ${criteria.map(item => `
                <th>
                    ${escapeHTML(item.id)}
                    <br>
                    <small>${Number(item.weight)}%</small>
                </th>
            `).join("")}

        </tr>
    `;
}


// 15. RENDER EMPTY TABLE
function renderEmptyTable() {

    const empty = `
        <tr>
            <td colspan="${criteria.length + 1}" class="empty-state">
                Belum ada hasil perhitungan. Periksa data dan jalankan SAW.
            </td>
        </tr>
    `;

    document.getElementById("matrixXBody").innerHTML = empty;

    document.getElementById("matrixRBody").innerHTML = empty;

    document.getElementById("preferenceBody").innerHTML = empty;

    document.getElementById("rankingPreview").innerHTML = `
        <div class="ranking-empty">
            Jalankan perhitungan SAW untuk melihat hasil perangkingan.
        </div>
    `;
}


// 16. BUILD DECISION MATRIX X
function buildDecisionMatrix(readyAlternatives) {

    return readyAlternatives.map(alternative => {

        const record = getAssessment(alternative.id);

        const values = {};

        criteria.forEach(item => {

            const value = Number(record.values[item.id]);

            if (!Number.isFinite(value)) {
                throw new Error(
                    `Nilai ${item.id} pada ${alternative.name} tidak valid.`
                );
            }

            values[item.id] = value;
        });

        return {
            id: alternative.id,
            name: alternative.name,
            region: alternative.region || "-",
            values
        };
    });
}


// 17. NORMALIZATION
function normalizeMatrix(matrixX) {

    const matrixR = matrixX.map(alternative => {

        const normalized = {};

        criteria.forEach(item => {

            const values = matrixX.map(row =>
                Number(row.values[item.id])
            );

            const maximum = Math.max(...values);

            const minimum = Math.min(...values);

            const originalValue = Number(
                alternative.values[item.id]
            );

            if (item.type === "Benefit") {

                if (maximum <= 0) {
                    throw new Error(
                        `Nilai maksimum ${item.id} harus lebih besar dari 0.`
                    );
                }

                normalized[item.id] =
                    originalValue / maximum;

            } else if (item.type === "Cost") {

                if (
                    minimum <= 0 ||
                    originalValue <= 0
                ) {
                    throw new Error(
                        `Nilai Cost ${item.id} harus lebih besar dari 0.`
                    );
                }

                normalized[item.id] =
                    minimum / originalValue;

            }

        });

        return {
            id: alternative.id,
            name: alternative.name,
            region: alternative.region,
            values: normalized
        };
    });

    return matrixR;
}


// 18. CALCULATE PREFERENCE
function calculatePreference(matrixR) {

    return matrixR.map(alternative => {

        const details = {};

        let total = 0;

        criteria.forEach(item => {

            const normalizedValue = alternative.values[item.id];

            const weight = Number(item.weight) / 100;

            const weightedValue = normalizedValue * weight;

            details[item.id] = {
                normalized: normalizedValue,
                weight,
                weightedValue
            };

            total += weightedValue;
        });

        return {
            id: alternative.id,
            name: alternative.name,
            region: alternative.region,
            details,
            score: total
        };
    });
}


// 19. RANKING
function buildRanking(preferences) {

    const sorted = [...preferences].sort((a, b) =>
        b.score - a.score ||
        a.id.localeCompare(b.id, "id")
    );

    return sorted.map((item, index) => ({
        ...item,
        rank: index + 1
    }));
}


// 20. RENDER MATRIX X
function renderMatrixX(matrixX) {

    renderMatrixHeader("matrixXHead");

    document.getElementById("matrixXBody").innerHTML =
        matrixX.map(alternative => `

            <tr>

                <td>
                    <strong>${escapeHTML(alternative.id)}</strong>
                    <br>
                    <small>${escapeHTML(alternative.name)}</small>
                </td>

                ${criteria.map(item => {

                    const value = alternative.values[item.id];

                    return `
                        <td class="highlight-value">
                            ${
                                item.id === "C1"
                                ? formatRupiah(value)
                                : formatNumber(value, 2)
                            }
                        </td>
                    `;

                }).join("")}

            </tr>

        `).join("");
}


// 21. RENDER MATRIX R
function renderMatrixR(matrixR) {

    renderMatrixHeader("matrixRHead");

    document.getElementById("matrixRBody").innerHTML =
        matrixR.map(alternative => `

            <tr>

                <td>
                    <strong>${escapeHTML(alternative.id)}</strong>
                    <br>
                    <small>${escapeHTML(alternative.name)}</small>
                </td>

                ${criteria.map(item => `
                    <td class="highlight-value">
                        ${formatNumber(alternative.values[item.id], 4)}
                    </td>
                `).join("")}

            </tr>

        `).join("");
}


// 22. RENDER PREFERENCE
function renderPreference(preferences) {

    const head = document.getElementById("preferenceHead");

    head.innerHTML = `
        <tr>
            <th>ALTERNATIF</th>
            ${criteria.map(item => `
                <th>${escapeHTML(item.id)} x W</th>
            `).join("")}
            <th>NILAI PREFERENSI</th>
        </tr>
    `;

    document.getElementById("preferenceBody").innerHTML =
        preferences.map(item => `

            <tr>

                <td>
                    <strong>${escapeHTML(item.id)}</strong>
                    <br>
                    <small>${escapeHTML(item.name)}</small>
                </td>

                ${criteria.map(criterion => `
                    <td>
                        ${formatNumber(
                            item.details[criterion.id].weightedValue,
                            5
                        )}
                    </td>
                `).join("")}

                <td>
                    <strong class="highlight-value">
                        ${formatNumber(item.score, 6)}
                    </strong>
                </td>

            </tr>

        `).join("");
}


// 23. RENDER RANKING
function renderRanking(ranking) {

    const container = document.getElementById("rankingPreview");

    if (ranking.length === 0) {

        container.innerHTML = `
            <div class="ranking-empty">
                Tidak ada hasil perangkingan.
            </div>
        `;

        return;
    }

    container.innerHTML = `
        <div class="ranking-list">

            ${ranking.map(item => `

                <div class="ranking-item">

                    <div class="ranking-number">
                        ${item.rank}
                    </div>

                    <div class="ranking-person">
                        <strong>${escapeHTML(item.name)}</strong>
                        <small>
                            ${escapeHTML(item.id)} ·
                            ${escapeHTML(item.region)}
                        </small>
                    </div>

                    <div class="ranking-score">
                        ${formatNumber(item.score, 6)}
                        <small>Nilai preferensi</small>
                    </div>

                </div>

            `).join("")}

        </div>
    `;
}


// 24. SAVE CALCULATION RESULT
function saveCalculationResult(result) {

    try {

        localStorage.setItem(
            RESULT_KEY,
            JSON.stringify(result)
        );

        calculationResult = result;

        return true;

    } catch (error) {

        console.error(error);

        showToast("Hasil perhitungan gagal disimpan.");

        return false;
    }
}


// 25. RUN SAW
function runSAW() {

    const validation = validateCalculation();

    renderValidation();

    if (!validation.valid) {

        showToast(
            "Periksa kelengkapan alternatif dan total bobot."
        );

        return;
    }

    try {

        const matrixX = buildDecisionMatrix(
            validation.ready
        );

        const matrixR = normalizeMatrix(matrixX);

        const preferences = calculatePreference(matrixR);

        const ranking = buildRanking(preferences);

        const includedIds = new Set(
    validation.ready.map(item => item.id)
);

const excluded = alternatives
    .filter(item => !includedIds.has(item.id))
    .map(item => ({
        id: item.id,
        name: item.name,
        reason: item.status !== "Terverifikasi"
            ? "Belum terverifikasi"
            : "Penilaian belum lengkap"
    }));

        const result = {
            method: "Simple Additive Weighting",
            methodCode: "SAW",
            timestamp: new Date().toISOString(),

            criteria: criteria.map(item => ({
                id: item.id,
                name: item.name,
                type: item.type,
                weight: Number(item.weight)
            })),

            totalWeight: getTotalWeight(),

            matrixX,
            matrixR,
            preferences,
            ranking,
            excluded
        };

        if (!saveCalculationResult(result)) {
            return;
        }

        renderMatrixX(matrixX);

        renderMatrixR(matrixR);

        renderPreference(preferences);

        renderRanking(ranking);

        document.getElementById("calculationTimestamp").textContent =
            "Terakhir dihitung: " +
            new Date(result.timestamp).toLocaleString("id-ID");

        showToast(
            `Perhitungan SAW berhasil. ${ranking.length} alternatif diproses.`
        );

    } catch (error) {

        console.error("Perhitungan SAW gagal:", error);

        showToast(error.message);

        renderEmptyTable();
    }
}


// 26. LOAD SAVED RESULT

function loadSavedResult() {
    if (!calculationResult) {
        renderEmptyTable();
        return;
    }

    const currentCriteria = criteria.map(item => ({
        id: item.id,
        name: item.name,
        type: item.type,
        weight: Number(item.weight)
    }));

    const criteriaMatch =
        JSON.stringify(calculationResult.criteria) ===
        JSON.stringify(currentCriteria);

    const currentReady = getReadyAlternatives();

    const currentAlternativeIds = currentReady
        .map(item => item.id)
        .sort();

    const savedAlternativeIds = (calculationResult.matrixX || [])
        .map(item => item.id)
        .sort();

    const alternativesMatch =
        JSON.stringify(currentAlternativeIds) ===
        JSON.stringify(savedAlternativeIds);

    let assessmentsMatch = false;

    if (alternativesMatch) {
        const currentMatrix = buildDecisionMatrix(currentReady);

        assessmentsMatch =
            JSON.stringify(currentMatrix) ===
            JSON.stringify(calculationResult.matrixX);
    }

    const isResultValid =
        criteriaMatch &&
        alternativesMatch &&
        assessmentsMatch;

    const timestamp = calculationResult.timestamp
        ? new Date(calculationResult.timestamp).toLocaleString("id-ID")
        : "-";

    document.getElementById("calculationTimestamp").textContent =
        `Terakhir dihitung: ${timestamp}`;

    if (!isResultValid) {
        renderEmptyTable();

        document.getElementById("rankingPreview").innerHTML = `
            <div class="ranking-empty">
                Data alternatif, penilaian, atau kriteria telah berubah.
                Jalankan ulang perhitungan SAW untuk memperbarui hasil.
            </div>
        `;

        return;
    }

    renderMatrixX(calculationResult.matrixX);
    renderMatrixR(calculationResult.matrixR);
    renderPreference(calculationResult.preferences);
    renderRanking(calculationResult.ranking);
}


// 27. SIDEBAR
function initializeSidebar() {

    const sidebar = document.getElementById("sidebar");

    const overlay = document.getElementById("sidebarOverlay");

    document.getElementById("menuToggle")
        .addEventListener("click", () => {

            sidebar.classList.add("open");

            overlay.classList.add("show");

        });

    function closeSidebar() {

        sidebar.classList.remove("open");

        overlay.classList.remove("show");
    }

    document.getElementById("closeSidebar")
        .addEventListener("click", closeSidebar);

    overlay.addEventListener("click", closeSidebar);
}


// 28. EVENTS
function initializeEvents() {

    document.getElementById("calculateButton")
        .addEventListener("click", runSAW);

    document.getElementById("notificationButton")
        .addEventListener("click", () => {
            showToast("Belum ada notifikasi baru.");
        });

    document.getElementById("helpButton")
        .addEventListener("click", () => {
            showToast(
                "SAW menghitung nilai preferensi dari bobot dan normalisasi."
            );
        });

    initializeSidebar();
}


// 29. INITIALIZE
document.addEventListener("DOMContentLoaded", () => {

    loadCalculationData();

    displayDate();

    initializeEvents();

    renderStatistics();

    renderValidation();

    loadSavedResult();

    if (window.lucide) {
        lucide.createIcons();
    }

    console.log(
        "BANSOS SMART - Mesin perhitungan SAW berhasil dimuat."
    );

});
