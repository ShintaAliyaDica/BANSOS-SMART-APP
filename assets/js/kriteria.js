
/* ==========================================
   BANSOS SMART - DATA KRITERIA
   LOCAL STORAGE + ACTIVITY AUDIT
========================================== */

"use strict";

// ==========================================
// 1. KONFIGURASI
// ==========================================

const CRITERIA_KEY = "bansos_smart_kriteria_v1";

const defaultCriteria = [
    {
        id: "C1",
        name: "Penghasilan Keluarga",
        type: "Cost",
        weight: 30,
        description: "Penghasilan keluarga setiap bulan."
    },
    {
        id: "C2",
        name: "Kondisi Rumah",
        type: "Benefit",
        weight: 25,
        description: "Tingkat kelayakan kondisi tempat tinggal."
    },
    {
        id: "C3",
        name: "Pekerjaan Kepala Keluarga",
        type: "Benefit",
        weight: 15,
        description: "Kondisi pekerjaan dan sumber penghidupan."
    },
    {
        id: "C4",
        name: "Jumlah Tanggungan",
        type: "Benefit",
        weight: 20,
        description: "Jumlah anggota keluarga yang menjadi tanggungan."
    },
    {
        id: "C5",
        name: "Kondisi Sosial Keluarga",
        type: "Benefit",
        weight: 10,
        description: "Tingkat kebutuhan sosial dan kerentanan keluarga."
    }
];

const weightColors = [
    "#35C5AE",
    "#55A5F0",
    "#F5B94C",
    "#A88BFA",
    "#F28A9B",
    "#78D6E8",
    "#B5D78B"
];

let criteria = [];
let editingCriteriaId = null;
let deletingCriteriaId = null;
let toastTimer;

// ==========================================
// 2. SAFE HTML
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// ==========================================
// 3. AUDIT LOGGER
// ==========================================

function recordCriteriaActivity({
    action,
    title,
    description,
    target
}) {
    if (
        !window.BansosAudit ||
        typeof window.BansosAudit.log !== "function"
    ) {
        console.warn(
            "BansosAudit belum tersedia. Periksa urutan script audit.js."
        );
        return;
    }

    window.BansosAudit.log({
        action,
        category: "kriteria",
        title,
        description,
        target,
        actor: "Administrator"
    });
}

// ==========================================
// 4. LOAD STORAGE
// ==========================================

function loadCriteria() {
    try {
        const saved = localStorage.getItem(CRITERIA_KEY);

        if (saved === null) {
            criteria = defaultCriteria.map(item => ({ ...item }));
            saveCriteria();
            return;
        }

        const parsed = JSON.parse(saved);

        if (!Array.isArray(parsed)) {
            throw new Error("Format data kriteria tidak valid.");
        }

        criteria = parsed;

    } catch (error) {
        console.error("Gagal membaca kriteria:", error);

        criteria = defaultCriteria.map(item => ({ ...item }));

        saveCriteria();

        showToast("Data kriteria demo dipulihkan.");
    }
}

// ==========================================
// 5. SAVE STORAGE
// ==========================================

function saveCriteria() {
    try {
        localStorage.setItem(
            CRITERIA_KEY,
            JSON.stringify(criteria)
        );

        return true;

    } catch (error) {
        console.error("Gagal menyimpan kriteria:", error);

        showToast("Data gagal disimpan.");

        return false;
    }
}

// ==========================================
// 6. TOAST
// ==========================================

function showToast(message) {
    const toast = document.getElementById("toast");
    const messageElement = document.getElementById("toastMessage");

    if (!toast || !messageElement) return;

    messageElement.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

// ==========================================
// 7. DATE
// ==========================================

function displayDate() {
    const element = document.getElementById("currentDate");

    if (!element) return;

    element.textContent = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());
}

// ==========================================
// 8. CALCULATE TOTAL WEIGHT
// ==========================================

function getTotalWeight() {
    return criteria.reduce(
        (total, item) => total + Number(item.weight),
        0
    );
}

// ==========================================
// 9. VALIDATE TOTAL WEIGHT
// ==========================================

function isWeightValid() {
    return Math.abs(getTotalWeight() - 100) < 0.000001;
}

// ==========================================
// 10. RENDER STATISTICS
// ==========================================

function renderStatistics() {
    const total = getTotalWeight();

    document.getElementById("totalCriteria").textContent =
        criteria.length;

    document.getElementById("totalWeight").textContent =
        `${Number(total.toFixed(2))}%`;

    document.getElementById("benefitCount").textContent =
        criteria.filter(item => item.type === "Benefit").length;

    document.getElementById("costCount").textContent =
        criteria.filter(item => item.type === "Cost").length;

    const status = document.getElementById("weightStatus");

    if (status) {
        status.textContent = isWeightValid()
            ? "Total bobot sudah 100%"
            : "Bobot perlu disesuaikan";
    }
}

// ==========================================
// 11. RENDER WEIGHT DISTRIBUTION
// ==========================================

function renderWeightDistribution() {
    const progress = document.getElementById("weightProgress");
    const legend = document.getElementById("weightLegend");
    const validation = document.getElementById("weightValidation");

    const total = getTotalWeight();

    progress.innerHTML = "";
    legend.innerHTML = "";

    criteria.forEach((item, index) => {
        const color = weightColors[index % weightColors.length];

        const segment = document.createElement("div");

        segment.className = "weight-segment";

        segment.style.width =
            `${Math.max(0, Number(item.weight))}%`;

        segment.style.background = color;

        segment.title = `${item.id}: ${item.weight}%`;

        progress.appendChild(segment);

        legend.innerHTML += `
            <div class="weight-legend-item">
                <span
                    class="legend-dot"
                    style="background:${color}">
                </span>

                <span>
                    ${escapeHTML(item.id)}:
                    ${escapeHTML(item.name)}
                    (${Number(item.weight)}%)
                </span>
            </div>
        `;
    });

    document.getElementById("weightBadge").textContent =
        `${Number(total.toFixed(2))}%`;

    if (isWeightValid()) {
        validation.className = "weight-validation valid";

        validation.textContent =
            "Bobot kriteria sudah berjumlah 100%. Konfigurasi siap digunakan untuk pengujian perhitungan SAW.";
    } else {
        validation.className = "weight-validation invalid";

        validation.textContent =
            `Total bobot saat ini ${Number(total.toFixed(2))}%. Total bobot harus tepat 100% sebelum digunakan dalam perhitungan SAW.`;
    }
}

// ==========================================
// 12. RENDER TABLE
// ==========================================

function renderTable() {
    const tbody = document.getElementById("criteriaTableBody");

    const search = document.getElementById("criteriaSearch")
        .value.trim().toLowerCase();

    const filtered = criteria.filter(item =>
        String(item.id).toLowerCase().includes(search) ||
        String(item.name).toLowerCase().includes(search)
    );

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="criteria-empty">
                    Tidak ada kriteria yang ditemukan.
                </td>
            </tr>
        `;

        return;
    }

    tbody.innerHTML = filtered.map(item => {
        const badgeClass =
            item.type === "Benefit" ? "benefit" : "cost";

        return `
            <tr>
                <td>
                    <span class="criteria-code">
                        ${escapeHTML(item.id)}
                    </span>
                </td>

                <td>
                    <strong class="criteria-name">
                        ${escapeHTML(item.name)}
                    </strong>

                    <small class="criteria-description">
                        ${escapeHTML(item.description)}
                    </small>
                </td>

                <td>
                    <span class="attribute-badge ${badgeClass}">
                        ${escapeHTML(item.type)}
                    </span>
                </td>

                <td>
                    <span class="weight-value">
                        ${Number(item.weight)}%
                    </span>
                </td>

                <td>
                    ${escapeHTML(item.description)}
                </td>

                <td>
                    <div class="criteria-actions">
                        <button
                            class="criteria-action"
                            data-action="edit"
                            data-id="${escapeHTML(item.id)}"
                            title="Edit">
                            <i data-lucide="pencil"></i>
                        </button>

                        <button
                            class="criteria-action delete"
                            data-action="delete"
                            data-id="${escapeHTML(item.id)}"
                            title="Hapus">
                            <i data-lucide="trash-2"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");

    if (window.lucide) {
        lucide.createIcons();
    }
}

// ==========================================
// 13. RENDER ALL
// ==========================================

function renderAll() {
    renderStatistics();
    renderWeightDistribution();
    renderTable();
}

// ==========================================
// 14. MODAL
// ==========================================

function openModal(id) {
    const modal = document.getElementById(id);

    if (modal) {
        modal.classList.add("show");
    }
}

function closeModal(id) {
    const modal = document.getElementById(id);

    if (modal) {
        modal.classList.remove("show");
    }
}

// ==========================================
// 15. RESET FORM
// ==========================================

function resetCriteriaForm() {
    const form = document.getElementById("criteriaForm");

    if (form) {
        form.reset();
    }

    editingCriteriaId = null;

    const title = document.getElementById("criteriaModalTitle");

    if (title) {
        title.textContent = "Tambah Kriteria";
    }

    const code = document.getElementById("criteriaCode");

    if (code) {
        code.readOnly = false;
    }
}

// ==========================================
// 16. GENERATE CODE
// ==========================================

function generateCriteriaCode() {
    let number = 1;

    while (
        criteria.some(item => item.id === `C${number}`)
    ) {
        number++;
    }

    return `C${number}`;
}

// ==========================================
// 17. OPEN ADD FORM
// ==========================================

function openAddCriteria() {
    resetCriteriaForm();

    document.getElementById("criteriaCode").value =
        generateCriteriaCode();

    openModal("criteriaModal");
}

// ==========================================
// 18. OPEN EDIT FORM
// ==========================================

function editCriteria(id) {
    const item = criteria.find(row => row.id === id);

    if (!item) return;

    editingCriteriaId = id;

    document.getElementById("criteriaModalTitle").textContent =
        "Edit Kriteria";

    document.getElementById("criteriaCode").value = item.id;
    document.getElementById("criteriaName").value = item.name;
    document.getElementById("criteriaWeight").value = item.weight;
    document.getElementById("criteriaType").value = item.type;
    document.getElementById("criteriaDescription").value =
        item.description;

    document.getElementById("criteriaCode").readOnly = true;

    openModal("criteriaModal");
}

// ==========================================
// 19. SAVE CRITERIA + AUDIT
// ==========================================

function handleCriteriaSubmit(event) {
    event.preventDefault();

    const code = document.getElementById("criteriaCode")
        .value.trim().toUpperCase();

    const name = document.getElementById("criteriaName")
        .value.trim();

    const weight = Number(
        document.getElementById("criteriaWeight").value
    );

    const type = document.getElementById("criteriaType").value;

    const description = document.getElementById("criteriaDescription")
        .value.trim();

    if (!code || !name || !description || !type) {
        showToast("Lengkapi seluruh informasi kriteria.");
        return;
    }

    if (
        !Number.isFinite(weight) ||
        weight <= 0 ||
        weight > 100
    ) {
        showToast("Bobot harus lebih dari 0 dan maksimal 100.");
        return;
    }

    if (!/^C\d+$/.test(code)) {
        showToast("Format kode harus menggunakan C diikuti angka.");
        return;
    }

    const duplicate = criteria.some(item =>
        item.id === code && item.id !== editingCriteriaId
    );

    if (duplicate) {
        showToast("Kode kriteria sudah digunakan.");
        return;
    }

    const newItem = {
        id: code,
        name,
        weight,
        type,
        description
    };

    const previousCriteria = criteria.map(item => ({ ...item }));

    let action;
    let title;
    let descriptionLog;
    let target;

    if (editingCriteriaId) {
        const oldItem = criteria.find(
            item => item.id === editingCriteriaId
        );

        if (!oldItem) {
            showToast("Kriteria yang akan diperbarui tidak ditemukan.");
            return;
        }

        criteria = criteria.map(item =>
            item.id === editingCriteriaId
                ? newItem
                : item
        );

        action = "update";
        title = "Kriteria diperbarui";

        descriptionLog =
            `Kriteria ${newItem.name} (${newItem.id}) berhasil diperbarui.`;

        target = newItem.id;

    } else {
        criteria.push(newItem);

        action = "create";
        title = "Kriteria ditambahkan";

        descriptionLog =
            `Kriteria ${newItem.name} (${newItem.id}) berhasil ditambahkan.`;

        target = newItem.id;
    }

    if (!saveCriteria()) {
        criteria = previousCriteria;
        renderAll();
        return;
    }

    recordCriteriaActivity({
        action,
        title,
        description: descriptionLog,
        target
    });

    showToast(
        action === "create"
            ? "Kriteria berhasil ditambahkan."
            : "Kriteria berhasil diperbarui."
    );

    closeModal("criteriaModal");

    resetCriteriaForm();

    renderAll();
}

// ==========================================
// 20. DELETE CRITERIA
// ==========================================

function openDeleteCriteria(id) {
    deletingCriteriaId = id;
    openModal("deleteCriteriaModal");
}

function confirmDeleteCriteria() {
    if (!deletingCriteriaId) return;

    const deletedItem = criteria.find(
        item => item.id === deletingCriteriaId
    );

    if (!deletedItem) return;

    const previousCriteria = criteria.map(item => ({ ...item }));

    criteria = criteria.filter(
        item => item.id !== deletingCriteriaId
    );

    if (!saveCriteria()) {
        criteria = previousCriteria;
        renderAll();
        return;
    }

    recordCriteriaActivity({
        action: "delete",
        title: "Kriteria dihapus",
        description:
            `Kriteria ${deletedItem.name} (${deletedItem.id}) berhasil dihapus.`,
        target: deletedItem.id
    });

    deletingCriteriaId = null;

    closeModal("deleteCriteriaModal");

    renderAll();

    showToast("Kriteria berhasil dihapus.");
}

// ==========================================
// 21. RESET DEFAULT
// ==========================================

function resetDefaultCriteria() {
    const confirmed = confirm(
        "Kembalikan seluruh kriteria ke konfigurasi awal? Perubahan kriteria saat ini akan diganti."
    );

    if (!confirmed) return;

    const previousCriteria = criteria.map(item => ({ ...item }));

    criteria = defaultCriteria.map(item => ({ ...item }));

    if (!saveCriteria()) {
        criteria = previousCriteria;
        renderAll();
        return;
    }

    recordCriteriaActivity({
        action: "update",
        title: "Kriteria dikembalikan ke konfigurasi awal",
        description:
            "Administrator memulihkan seluruh konfigurasi kriteria ke pengaturan awal.",
        target: "Seluruh kriteria"
    });

    renderAll();

    showToast("Kriteria awal berhasil dipulihkan.");
}

// ==========================================
// 22. SIDEBAR
// ==========================================

function initializeSidebar() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");

    const menuToggle = document.getElementById("menuToggle");
    const closeButton = document.getElementById("closeSidebar");

    if (!sidebar || !overlay || !menuToggle || !closeButton) {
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

    closeButton.addEventListener("click", closeSidebar);
    overlay.addEventListener("click", closeSidebar);
}

// ==========================================
// 23. INITIALIZE EVENTS
// ==========================================

function initializeEvents() {
    document.getElementById("addCriteriaButton")
        .addEventListener("click", openAddCriteria);

    document.getElementById("closeCriteriaModal")
        .addEventListener("click", () => {
            closeModal("criteriaModal");
            resetCriteriaForm();
        });

    document.getElementById("cancelCriteriaButton")
        .addEventListener("click", () => {
            closeModal("criteriaModal");
            resetCriteriaForm();
        });

    document.getElementById("criteriaForm")
        .addEventListener("submit", handleCriteriaSubmit);

    document.getElementById("criteriaSearch")
        .addEventListener("input", renderTable);

    document.getElementById("resetCriteriaButton")
        .addEventListener("click", resetDefaultCriteria);

    document.getElementById("cancelCriteriaDelete")
        .addEventListener("click", () => {
            deletingCriteriaId = null;
            closeModal("deleteCriteriaModal");
        });

    document.getElementById("confirmCriteriaDelete")
        .addEventListener("click", confirmDeleteCriteria);

    document.getElementById("criteriaTableBody")
        .addEventListener("click", event => {
            const button = event.target.closest("[data-action]");

            if (!button) return;

            const id = button.dataset.id;

            if (button.dataset.action === "edit") {
                editCriteria(id);
            }

            if (button.dataset.action === "delete") {
                openDeleteCriteria(id);
            }
        });

    document.querySelectorAll(".modal-overlay")
        .forEach(modal => {
            modal.addEventListener("click", event => {
                if (event.target === modal) {
                    closeModal(modal.id);

                    if (modal.id === "criteriaModal") {
                        resetCriteriaForm();
                    }

                    if (modal.id === "deleteCriteriaModal") {
                        deletingCriteriaId = null;
                    }
                }
            });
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
            showToast("Pusat bantuan sedang disiapkan.");
        });
    }

    initializeSidebar();
}

// ==========================================
// 24. START APPLICATION
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    loadCriteria();

    displayDate();

    initializeEvents();

    renderAll();

    if (window.lucide) {
        lucide.createIcons();
    }

    console.log(
        "BANSOS SMART - Data Kriteria berhasil dijalankan."
    );
});
