
/* ==========================================
   BANSOS SMART - DATA PENILAIAN
   Temporary storage: localStorage
========================================== */

const ALTERNATIVE_KEY = "bansos_smart_alternatif_v1";
const CRITERIA_KEY = "bansos_smart_kriteria_v1";
const ASSESSMENT_KEY = "bansos_smart_penilaian_v1";

let alternatives = [];
let criteria = [];
let assessments = [];

let currentPage = 1;
let selectedAlternativeId = null;

const rowsPerPage = 6;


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


// 2. LOAD ALL DATA
function loadAllData() {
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
            throw new Error("Format penyimpanan tidak valid.");
        }

        // Hapus penilaian milik alternatif yang sudah dihapus.
        const validIds = new Set(
            alternatives.map(item => item.id)
        );

        const originalLength = assessments.length;

        assessments = assessments.filter(item =>
            validIds.has(item.alternativeId)
        );

        // Simpan hanya jika ada data yang benar-benar terhapus.
        if (assessments.length !== originalLength) {
            saveAssessments();
        }

    } catch (error) {
        console.error("Gagal memuat data:", error);

        alternatives = [];
        criteria = [];
        assessments = [];

        showToast("Gagal membaca data. Periksa penyimpanan browser.");
    }
}


// 3. SAVE ASSESSMENTS
function saveAssessments() {
    try {
        localStorage.setItem(
            ASSESSMENT_KEY,
            JSON.stringify(assessments)
        );

        return true;

    } catch (error) {
        console.error(error);
        showToast("Data penilaian gagal disimpan.");
        return false;
    }
}


// 4. DATE
function displayDate() {
    const element = document.getElementById("currentDate");

    if (!element) return;

    element.textContent = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());
}


// 5. TOAST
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
    }, 3000);
}


// 6. FORMAT RUPIAH
function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}


// 7. GET SOURCE VALUE
function getSourceValue(alternative, criterionId) {
    switch (criterionId) {
        case "C1":
            return Number(alternative.income);

        case "C2":
            return Number(alternative.houseCondition);

        case "C3":
            return null;

        case "C4":
            return Number(alternative.dependents);

        case "C5":
            return Number(alternative.socialCondition);

        default:
            return null;
    }
}


// 8. FIND ASSESSMENT
function findAssessment(alternativeId) {
    return assessments.find(
        item => item.alternativeId === alternativeId
    );
}


// 9. CHECK ASSESSMENT COMPLETENESS
function isAssessmentComplete(alternativeId) {
    const record = findAssessment(alternativeId);

    if (!record || criteria.length === 0) {
        return false;
    }

    return criteria.every(item => {
        const value = record.values?.[item.id];

        return (
            value !== null &&
            value !== undefined &&
            Number.isFinite(Number(value))
        );
    });
}


// 10. COUNT FILLED VALUES
function countFilledValues(alternativeId) {
    const record = findAssessment(alternativeId);

    if (!record) return 0;

    return criteria.filter(item => {
        const value = record.values?.[item.id];

        return (
            value !== null &&
            value !== undefined &&
            Number.isFinite(Number(value))
        );
    }).length;
}


// 11. STATISTICS
function renderStatistics() {
    const total = alternatives.length;

    const complete = alternatives.filter(item =>
        isAssessmentComplete(item.id)
    ).length;

    const incomplete = total - complete;

    const percentage = total === 0
        ? 0
        : (complete / total) * 100;

    document.getElementById("totalAlternatives").textContent = total;

    document.getElementById("assessedCount").textContent = complete;

    document.getElementById("unassessedCount").textContent = incomplete;

    document.getElementById("completionRate").textContent =
        `${percentage.toFixed(0)}%`;

    document.getElementById("progressLabel").textContent =
        `${percentage.toFixed(0)}%`;

    document.getElementById("progressFill").style.width =
        `${percentage}%`;
}


// 12. INITIALIZE ALTERNATIVE SELECT
function renderAlternativeSelect() {
    const select = document.getElementById("alternativeSelect");

    if (!select) return;

    select.innerHTML = `
        <option value="">Pilih calon penerima</option>
        ${alternatives.map(item => `
            <option value="${escapeHTML(item.id)}">
                ${escapeHTML(item.name)} - ${escapeHTML(item.id)}
            </option>
        `).join("")}
    `;
}


// 13. RENDER ASSESSMENT FIELDS
function renderAssessmentFields(alternativeId) {
    const container = document.getElementById("assessmentFields");

    const alternative = alternatives.find(
        item => item.id === alternativeId
    );

    if (!alternative) {
        container.innerHTML = `
            <div class="assessment-empty">
                Pilih calon penerima terlebih dahulu.
            </div>
        `;
        return;
    }

    if (criteria.length === 0) {
        container.innerHTML = `
            <div class="assessment-empty">
                Data kriteria belum tersedia. Buat kriteria terlebih dahulu.
            </div>
        `;
        return;
    }

    const existing = findAssessment(alternativeId);
    const values = existing?.values || {};

    container.innerHTML = criteria.map(item => {
        const code = item.id;
        const savedValue = values[code];
        const sourceValue = getSourceValue(alternative, code);
        const isOccupation = code === "C3";

        let value = savedValue ?? sourceValue;

        if (isOccupation && savedValue == null) {
            value = "";
        }

        const isAuto = sourceValue !== null && !isOccupation;

        return `
            <div class="assessment-field">

                <label for="score_${escapeHTML(code)}">
                    ${escapeHTML(code)} - ${escapeHTML(item.name)}
                </label>

                ${
                    isOccupation
                    ? `
                        <select
                            id="score_${escapeHTML(code)}"
                            name="${escapeHTML(code)}"
                            required
                        >
                            <option value="">Pilih skor pekerjaan</option>

                            ${[1, 2, 3, 4, 5].map(score => `
                                <option
                                    value="${score}"
                                    ${Number(value) === score ? "selected" : ""}
                                >
                                    ${score}
                                </option>
                            `).join("")}

                        </select>

                        <small>
                            Pilih skor sesuai pedoman penilaian pekerjaan
                            yang telah ditetapkan.
                        </small>
                    `
                    : isAuto
                    ? `
                        <input
                            type="number"
                            id="score_${escapeHTML(code)}"
                            name="${escapeHTML(code)}"
                            value="${Number(value)}"
                            readonly
                        >

                        <small>
                            Nilai otomatis dari data alternatif.
                            ${code === "C1" ? "Satuan: rupiah per bulan." : ""}
                            ${code === "C2" || code === "C5" ? "Skala: 1 sampai 5." : ""}
                            ${code === "C4" ? "Satuan: jumlah orang." : ""}
                        </small>
                    `
                    : `
                        <input
                            type="number"
                            id="score_${escapeHTML(code)}"
                            name="${escapeHTML(code)}"
                            value="${value ?? ""}"
                            min="0"
                            step="any"
                            placeholder="Masukkan nilai"
                            required
                        >

                        <small>
                            Belum ada pemetaan otomatis untuk kriteria ini.
                            Masukkan nilai sesuai definisi operasional.
                        </small>
                    `
                }

            </div>
        `;
    }).join("");

    if (window.lucide) lucide.createIcons();
}


// 14. OPEN ADD MODAL
function openAssessmentForm(alternativeId = "") {
    if (alternatives.length === 0) {
        showToast("Tambahkan calon penerima terlebih dahulu.");
        return;
    }

    if (criteria.length === 0) {
        showToast("Tambahkan kriteria terlebih dahulu.");
        return;
    }

    selectedAlternativeId = alternativeId || null;

    renderAlternativeSelect();

    const select = document.getElementById("alternativeSelect");

    select.disabled = false;
    select.value = alternativeId;

    renderAssessmentFields(alternativeId);

    openModal("assessmentModal");
}


// 15. MODAL HELPERS
function openModal(id) {
    document.getElementById(id).classList.add("show");
}

function closeModal(id) {
    document.getElementById(id).classList.remove("show");
}


// 16. SAVE ASSESSMENT
function handleAssessmentSubmit(event) {
    event.preventDefault();

    const alternativeId =
        document.getElementById("alternativeSelect").value;

    if (!alternativeId) {
        showToast("Pilih calon penerima terlebih dahulu.");
        return;
    }

    const alternative = alternatives.find(
        item => item.id === alternativeId
    );

    if (!alternative) {
        showToast("Data alternatif tidak ditemukan.");
        return;
    }

    const values = {};

    for (const item of criteria) {
        const input = document.getElementById(
            `score_${item.id}`
        );

        if (!input) {
            showToast(`Kolom ${item.id} tidak ditemukan.`);
            return;
        }

        if (input.value.trim() === "") {
            showToast(`Lengkapi penilaian ${item.id}.`);
            input.focus();
            return;
        }

        const value = Number(input.value);

        if (!Number.isFinite(value) || value < 0) {
            showToast(`Nilai ${item.id} tidak valid.`);
            input.focus();
            return;
        }

        if (
            ["C2", "C5", "C3"].includes(item.id) &&
            (value < 1 || value > 5)
        ) {
            showToast(`Nilai ${item.id} harus antara 1 sampai 5.`);
            input.focus();
            return;
        }

        values[item.id] = value;
    }

    const existingIndex = assessments.findIndex(
        item => item.alternativeId === alternativeId
    );

    const isUpdate = existingIndex >= 0;

    const record = {
        alternativeId,
        values,
        updatedAt: new Date().toISOString()
    };

    const previousAssessments = [...assessments];

    if (isUpdate) {
        assessments[existingIndex] = record;
    } else {
        assessments.push(record);
    }

    if (!saveAssessments()) {
        assessments = previousAssessments;
        return;
    }

    // Catat aktivitas setelah penyimpanan berhasil.
    if (window.BansosAudit) {
        BansosAudit.log({
            category: "penilaian",
            action: isUpdate ? "update" : "create",
            title: isUpdate
                ? "Data penilaian diperbarui"
                : "Data penilaian ditambahkan",
            description: `${alternative.name} (${alternativeId})`
        });
    }

    closeModal("assessmentModal");

    renderAll();

    showToast("Data penilaian berhasil disimpan.");
}


// 17. DETAIL ASSESSMENT
function showAssessmentDetail(alternativeId) {
    const alternative = alternatives.find(
        item => item.id === alternativeId
    );

    const record = findAssessment(alternativeId);

    if (!alternative || !record) {
        showToast("Data penilaian belum tersedia.");
        return;
    }

    const content = document.getElementById(
        "assessmentDetailContent"
    );

    content.innerHTML = `
        <div class="assessment-detail-grid">

            <div class="assessment-detail-item full">
                <span>Nama Calon Penerima</span>
                <strong>${escapeHTML(alternative.name)}</strong>
            </div>

            <div class="assessment-detail-item">
                <span>ID Alternatif</span>
                <strong>${escapeHTML(alternative.id)}</strong>
            </div>

            <div class="assessment-detail-item">
                <span>Wilayah</span>
                <strong>${escapeHTML(alternative.region)}</strong>
            </div>

            ${criteria.map(item => `
                <div class="assessment-detail-item">
                    <span>
                        ${escapeHTML(item.id)} - ${escapeHTML(item.name)}
                    </span>
                    <strong>
                        ${Number(record.values[item.id]).toLocaleString("id-ID")}
                    </strong>
                </div>
            `).join("")}

            <div class="assessment-detail-item full">
                <span>Terakhir diperbarui</span>
                <strong>
                    ${new Date(record.updatedAt).toLocaleString("id-ID")}
                </strong>
            </div>

        </div>
    `;

    openModal("assessmentDetailModal");
}


// 18. FILTER DATA
function getFilteredAssessments() {
    const search = document.getElementById("assessmentSearch")
        .value.trim().toLowerCase();

    const filter = document.getElementById("assessmentFilter").value;

    return alternatives.filter(item => {
        const matchSearch =
            item.name.toLowerCase().includes(search) ||
            item.id.toLowerCase().includes(search);

        const complete = isAssessmentComplete(item.id);

        const matchStatus =
            !filter ||
            (filter === "complete" && complete) ||
            (filter === "incomplete" && !complete);

        return matchSearch && matchStatus;
    });
}


// 19. PAGINATION
function renderPagination(totalPages) {
    const container = document.getElementById(
        "assessmentPagination"
    );

    container.innerHTML = "";

    for (let i = 1; i <= totalPages; i++) {
        const button = document.createElement("button");

        button.className =
            `assessment-page-button ${i === currentPage ? "active" : ""}`;

        button.textContent = i;
        button.dataset.page = i;

        container.appendChild(button);
    }
}


// 20. RENDER TABLE
function renderTable() {
    const tbody = document.getElementById(
        "assessmentTableBody"
    );

    const data = getFilteredAssessments();

    const totalPages = Math.max(
        1,
        Math.ceil(data.length / rowsPerPage)
    );

    currentPage = Math.min(currentPage, totalPages);

    const start = (currentPage - 1) * rowsPerPage;

    const pageData = data.slice(
        start,
        start + rowsPerPage
    );

    if (pageData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Tidak ada data alternatif yang ditemukan.
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = pageData.map(item => {
            const complete = isAssessmentComplete(item.id);
            const count = countFilledValues(item.id);

            return `
                <tr>

                    <td>
                        <strong>${escapeHTML(item.id)}</strong>
                    </td>

                    <td>
                        <div class="assessment-person">

                            <div class="assessment-avatar">
                                ${escapeHTML(
                                    item.name.split(/\s+/)
                                        .slice(0, 2)
                                        .map(word => word[0] || "")
                                        .join("")
                                        .toUpperCase()
                                )}
                            </div>

                            <div>
                                <strong>${escapeHTML(item.name)}</strong>
                                <small>${escapeHTML(item.region)}</small>
                            </div>

                        </div>
                    </td>

                    <td>
                        <span class="assessment-count">
                            ${count}/${criteria.length}
                        </span>
                    </td>

                    <td>
                        <span>
                            ${criteria.length === 0 ? 0 :
                                Math.round(count / criteria.length * 100)}%
                        </span>
                    </td>

                    <td>
                        <span class="assessment-status ${
                            complete ? "complete" : "incomplete"
                        }">
                            ${complete ? "Lengkap" : "Belum Lengkap"}
                        </span>
                    </td>

                    <td>
                        <div class="assessment-actions">

                            <button
                                class="assessment-action"
                                data-action="edit"
                                data-id="${escapeHTML(item.id)}"
                                title="Input atau Edit">
                                <i data-lucide="pencil"></i>
                            </button>

                            <button
                                class="assessment-action"
                                data-action="detail"
                                data-id="${escapeHTML(item.id)}"
                                title="Detail">
                                <i data-lucide="eye"></i>
                            </button>

                        </div>
                    </td>

                </tr>
            `;
        }).join("");
    }

    document.getElementById("assessmentTableInfo").textContent =
        `Menampilkan ${
            data.length === 0 ? 0 : start + 1
        }-${Math.min(start + rowsPerPage, data.length)} dari ${data.length} data`;

    renderPagination(totalPages);

    if (window.lucide) lucide.createIcons();
}


// 21. RENDER ALL
function renderAll() {
    renderStatistics();
    renderTable();
    renderAlternativeSelect();
}


// 22. SIDEBAR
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


// 23. INITIALIZE EVENTS
function initializeEvents() {
    document.getElementById("addAssessmentButton")
        .addEventListener("click", () => {
            openAssessmentForm();
        });

    document.getElementById("closeAssessmentModal")
        .addEventListener("click", () => {
            closeModal("assessmentModal");
        });

    document.getElementById("cancelAssessment")
        .addEventListener("click", () => {
            closeModal("assessmentModal");
        });

    document.getElementById("closeAssessmentDetail")
        .addEventListener("click", () => {
            closeModal("assessmentDetailModal");
        });

    document.getElementById("assessmentForm")
        .addEventListener("submit", handleAssessmentSubmit);

    document.getElementById("alternativeSelect")
        .addEventListener("change", event => {
            selectedAlternativeId = event.target.value;
            renderAssessmentFields(selectedAlternativeId);
        });

    document.getElementById("assessmentSearch")
        .addEventListener("input", () => {
            currentPage = 1;
            renderTable();
        });

    document.getElementById("assessmentFilter")
        .addEventListener("change", () => {
            currentPage = 1;
            renderTable();
        });

    document.getElementById("refreshAssessment")
        .addEventListener("click", () => {
            loadAllData();
            renderAll();
            showToast("Data penilaian berhasil diperbarui.");
        });

    document.getElementById("assessmentTableBody")
        .addEventListener("click", event => {
            const button = event.target.closest("[data-action]");

            if (!button) return;

            const id = button.dataset.id;

            if (button.dataset.action === "edit") {
                openAssessmentForm(id);
            }

            if (button.dataset.action === "detail") {
                showAssessmentDetail(id);
            }
        });

    document.getElementById("assessmentPagination")
        .addEventListener("click", event => {
            const button = event.target.closest("[data-page]");

            if (!button) return;

            currentPage = Number(button.dataset.page);

            renderTable();
        });

    document.querySelectorAll(".modal-overlay")
        .forEach(modal => {
            modal.addEventListener("click", event => {
                if (event.target === modal) {
                    closeModal(modal.id);
                }
            });
        });

    document.getElementById("notificationButton")
        .addEventListener("click", () => {
            showToast("Belum ada notifikasi baru.");
        });

    document.getElementById("helpButton")
        .addEventListener("click", () => {
            showToast("Pusat bantuan sedang disiapkan.");
        });

    initializeSidebar();
}


// 24. START APPLICATION
document.addEventListener("DOMContentLoaded", () => {
    loadAllData();

    displayDate();

    initializeEvents();

    renderAll();

    if (window.lucide) {
        lucide.createIcons();
    }

    console.log(
        "BANSOS SMART - Data Penilaian berhasil dijalankan."
    );
});
