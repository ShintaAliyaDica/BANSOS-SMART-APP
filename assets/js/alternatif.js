
/* ==========================================
   BANSOS SMART - ALTERNATIVE MANAGEMENT
   LOCAL STORAGE + INDEXEDDB + ACTIVITY AUDIT
========================================== */

"use strict";

/* ==========================================
   1. KONFIGURASI
========================================== */

const STORAGE_KEY = "bansos_smart_alternatif_v1";

const DOCUMENT_DB_NAME = "bansos_smart_documents_db";
const DOCUMENT_STORE_NAME = "candidate_documents";

let alternatives = [];
let editingId = null;
let deletingId = null;
let currentPage = 1;
let toastTimer = null;

const rowsPerPage = 6;

const DOCUMENT_REQUIREMENTS = {
    income: {
        label: "Bukti Penghasilan Keluarga",
        minimum: 1
    },
    house: {
        label: "Foto Kondisi Rumah",
        minimum: 1
    },
    family: {
        label: "Kartu Keluarga (KK)",
        minimum: 1
    },
    other: {
        label: "Dokumen Pendukung Lainnya",
        minimum: 1
    }
};

/* ==========================================
   1A. KONFIGURASI INDIKATOR SOSIAL C5
========================================== */

const SOCIAL_INDICATORS = {
    disability: "Anggota keluarga penyandang disabilitas yang membutuhkan dukungan",
    chronic: "Anggota keluarga dengan penyakit kronis yang membutuhkan perawatan berkelanjutan",
    elderly: "Lansia hidup sendiri atau tidak memiliki pendamping",
    child: "Anak yatim, piatu, atau anak tanpa pengasuhan yang memadai",
    other: "Kerentanan sosial berat lainnya yang dapat dibuktikan"
};

function calculateSocialScore(indicators) {
    const total = indicators.length;

    if (total === 0) return 1;
    if (total === 1) return 2;
    if (total === 2) return 3;
    if (total === 3) return 4;

    return 5;
}

function getSocialScoreLabel(score) {
    const labels = {
        1: "Sangat baik",
        2: "Baik",
        3: "Cukup",
        4: "Kurang baik",
        5: "Sangat rentan"
    };

    return labels[score] || "Belum dinilai";
}

function getSelectedSocialIndicators() {
    return Array.from(
        document.querySelectorAll(
            'input[name="socialIndicators"]:checked'
        )
    ).map(input => input.value);
}

function updateSocialScorePreview() {
    const indicators = getSelectedSocialIndicators();
    const score = calculateSocialScore(indicators);

    const preview = document.getElementById("socialScorePreview");

    if (preview) {
        preview.textContent =
            `${score} - ${getSocialScoreLabel(score)}`;
    }
}

function setSocialIndicators(indicators = []) {
    const selected = Array.isArray(indicators)
        ? indicators
        : [];

    document.querySelectorAll(
        'input[name="socialIndicators"]'
    ).forEach(input => {
        input.checked = selected.includes(input.value);
    });

    updateSocialScorePreview();
}

/* ==========================================
   2. SAFE HTML
========================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

/* ==========================================
   3. AUDIT LOGGER
========================================== */

function recordAlternativeActivity({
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
        category: "alternatif",
        title,
        description,
        target,
        actor: "Administrator"
    });
}

/* ==========================================
   4. LOCAL STORAGE
========================================== */

function initializeStorage() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        // Tidak membuat data demo otomatis.
        if (saved === null) {
            alternatives = [];
            saveStorage();
            return;
        }

        const parsed = JSON.parse(saved);

        if (!Array.isArray(parsed)) {
            throw new Error("Format penyimpanan tidak valid.");
        }

        alternatives = parsed;

    } catch (error) {
        console.error("Gagal membaca data:", error);

        alternatives = [];

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(alternatives)
        );

        showToast(
            "Penyimpanan diinisialisasi ulang dalam keadaan kosong."
        );
    }
}

function saveStorage() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(alternatives)
        );

        return true;

    } catch (error) {
        console.error("Gagal menyimpan data:", error);
        showToast("Gagal menyimpan data pada browser.");

        return false;
    }
}

/* ==========================================
   5. INDEXEDDB UNTUK DOKUMEN
========================================== */

function openDocumentDB() {
    return new Promise((resolve, reject) => {
        if (!("indexedDB" in window)) {
            reject(
                new Error("Browser tidak mendukung IndexedDB.")
            );

            return;
        }

        const request = indexedDB.open(
            DOCUMENT_DB_NAME,
            1
        );

        request.onupgradeneeded = event => {
            const db = event.target.result;

            if (!db.objectStoreNames.contains(DOCUMENT_STORE_NAME)) {
                db.createObjectStore(DOCUMENT_STORE_NAME, {
                    keyPath: "candidateId"
                });
            }
        };

        request.onsuccess = event => {
            resolve(event.target.result);
        };

        request.onerror = () => {
            reject(request.error);
        };
    });
}

function getEmptyDocuments() {
    return {
        income: [],
        house: [],
        family: [],
        other: []
    };
}

async function getCandidateDocuments(candidateId) {
    const db = await openDocumentDB();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(
            DOCUMENT_STORE_NAME,
            "readonly"
        );

        const store = transaction.objectStore(
            DOCUMENT_STORE_NAME
        );

        const request = store.get(candidateId);

        request.onsuccess = () => {
            const result = request.result;

            resolve(
                result
                    ? result.documents
                    : getEmptyDocuments()
            );
        };

        request.onerror = () => {
            reject(request.error);
        };

        transaction.oncomplete = () => db.close();

        transaction.onerror = () => {
            db.close();
            reject(transaction.error);
        };
    });
}

async function saveCandidateDocuments(candidateId, selectedFiles) {
    const db = await openDocumentDB();

    try {
        const oldDocuments = await getCandidateDocuments(candidateId);

        const updatedDocuments = {
            ...getEmptyDocuments(),
            ...oldDocuments
        };

        for (const category of Object.keys(DOCUMENT_REQUIREMENTS)) {
            const files = selectedFiles[category];

            // Jika tidak memilih file baru, pertahankan dokumen lama.
            if (!files || files.length === 0) {
                continue;
            }

            updatedDocuments[category] = files.map(file => ({
                name: file.name,
                type: file.type || "application/octet-stream",
                size: file.size,
                lastModified: file.lastModified,
                blob: file
            }));
        }

        await new Promise((resolve, reject) => {
            const transaction = db.transaction(
                DOCUMENT_STORE_NAME,
                "readwrite"
            );

            const store = transaction.objectStore(
                DOCUMENT_STORE_NAME
            );

            store.put({
                candidateId,
                documents: updatedDocuments,
                updatedAt: new Date().toISOString()
            });

            transaction.oncomplete = resolve;

            transaction.onerror = () => {
                reject(transaction.error);
            };

            transaction.onabort = () => {
                reject(transaction.error);
            };
        });

        return updatedDocuments;

    } finally {
        db.close();
    }
}

async function deleteCandidateDocuments(candidateId) {
    const db = await openDocumentDB();

    try {
        await new Promise((resolve, reject) => {
            const transaction = db.transaction(
                DOCUMENT_STORE_NAME,
                "readwrite"
            );

            transaction.objectStore(
                DOCUMENT_STORE_NAME
            ).delete(candidateId);

            transaction.oncomplete = resolve;

            transaction.onerror = () => {
                reject(transaction.error);
            };

            transaction.onabort = () => {
                reject(transaction.error);
            };
        });

    } finally {
        db.close();
    }
}

/* ==========================================
   6. MEMBACA FILE DARI FORM
========================================== */

function getSelectedDocuments() {
    return {
        income: Array.from(
            document.getElementById("incomeDocument")?.files || []
        ),

        house: Array.from(
            document.getElementById("housePhotos")?.files || []
        ),

        family: Array.from(
            document.getElementById("familyCard")?.files || []
        ),

        other: Array.from(
            document.getElementById("otherDocuments")?.files || []
        )
    };
}

async function validateRequiredDocuments(candidateId, selectedFiles) {
    let oldDocuments = getEmptyDocuments();

    // Saat edit, dokumen yang sebelumnya tersimpan tetap dihitung.
    if (candidateId) {
        oldDocuments = await getCandidateDocuments(candidateId);
    }

    const missing = [];

    for (const [category, requirement] of Object.entries(
        DOCUMENT_REQUIREMENTS
    )) {
        const newFiles = selectedFiles[category] || [];
        const oldFiles = oldDocuments[category] || [];

        const totalFiles = newFiles.length > 0
            ? newFiles.length
            : oldFiles.length;

        if (totalFiles < requirement.minimum) {
            missing.push(
                `${requirement.label} minimal ${requirement.minimum} file`
            );
        }
    }

    return {
        valid: missing.length === 0,
        missing
    };
}

/* ==========================================
   7. STATUS DOKUMEN PADA FORM
========================================== */

async function displayDocumentStatus(candidateId) {
    const statusElement = document.getElementById("documentStatus");

    if (!statusElement) return;

    statusElement.innerHTML =
        "<small>Memeriksa dokumen...</small>";

    try {
        const documents = await getCandidateDocuments(candidateId);

        let html = "";

        for (const [category, requirement] of Object.entries(
            DOCUMENT_REQUIREMENTS
        )) {
            const files = documents[category] || [];

            html += `
                <div class="document-status-item">
                    <strong>${escapeHTML(requirement.label)}</strong>

                    <span>
                        ${files.length} file tersimpan
                        ${files.length >= requirement.minimum
                            ? "✓"
                            : "Belum lengkap"}
                    </span>
                </div>
            `;
        }

        statusElement.innerHTML = html;

    } catch (error) {
        console.error("Gagal memeriksa dokumen:", error);

        statusElement.innerHTML =
            "<small>Gagal membaca status dokumen.</small>";
    }
}

function showDocumentError(messages) {
    const errorElement = document.getElementById("documentError");

    const message = messages.join(". ");

    if (errorElement) {
        errorElement.textContent = message;
        errorElement.style.display = "block";
    }

    showToast(message);
}

function clearDocumentError() {
    const errorElement = document.getElementById("documentError");

    if (errorElement) {
        errorElement.textContent = "";
        errorElement.style.display = "none";
    }
}

/* ==========================================
   8. FORMAT RUPIAH
========================================== */

function formatRupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

/* ==========================================
   9. INITIALS
========================================== */

function getInitials(name) {
    return String(name || "")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word[0] || "")
        .join("")
        .toUpperCase();
}

/* ==========================================
   10. TOAST
========================================== */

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

/* ==========================================
   11. DATE
========================================== */

function displayDate() {
    const element = document.getElementById("currentDate");

    if (!element) return;

    element.textContent = new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    }).format(new Date());
}

/* ==========================================
   12. STATISTICS
========================================== */

function renderStatistics() {
    const totalElement = document.getElementById("totalCount");
    const verifiedElement = document.getElementById("verifiedCount");
    const pendingElement = document.getElementById("pendingCount");
    const regionElement = document.getElementById("regionCount");

    if (totalElement) {
        totalElement.textContent = alternatives.length;
    }

    if (verifiedElement) {
        verifiedElement.textContent = alternatives.filter(
            item => item.status === "Terverifikasi"
        ).length;
    }

    if (pendingElement) {
        pendingElement.textContent = alternatives.filter(
            item => item.status === "Menunggu"
        ).length;
    }

    if (regionElement) {
        regionElement.textContent = new Set(
            alternatives.map(item => item.region)
        ).size;
    }
}

/* ==========================================
   13. REGION FILTER
========================================== */

function renderRegionFilter() {
    const filter = document.getElementById("regionFilter");

    if (!filter) return;

    const previousValue = filter.value;

    const regions = [...new Set(
        alternatives.map(item => item.region).filter(Boolean)
    )].sort();

    filter.innerHTML =
        '<option value="">Semua Wilayah</option>' +
        regions.map(region => `
            <option value="${escapeHTML(region)}">
                ${escapeHTML(region)}
            </option>
        `).join("");

    filter.value = regions.includes(previousValue)
        ? previousValue
        : "";
}

/* ==========================================
   14. FILTER DATA
========================================== */

function getFilteredData() {
    const searchElement = document.getElementById("searchInput");
    const regionElement = document.getElementById("regionFilter");
    const statusElement = document.getElementById("statusFilter");

    const search = searchElement
        ? searchElement.value.trim().toLowerCase()
        : "";

    const region = regionElement ? regionElement.value : "";
    const status = statusElement ? statusElement.value : "";

    return alternatives.filter(item => {
        const matchSearch =
            String(item.name || "").toLowerCase().includes(search) ||
            String(item.id || "").toLowerCase().includes(search);

        const matchRegion =
            !region || item.region === region;

        const matchStatus =
            !status || item.status === status;

        return matchSearch && matchRegion && matchStatus;
    });
}

/* ==========================================
   15. RENDER TABLE
========================================== */

function renderTable() {
    const tbody = document.getElementById("alternativeTableBody");

    if (!tbody) return;

    const data = getFilteredData();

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
                <td colspan="7" class="empty-state">
                    <i data-lucide="search-x"></i>
                    <p>Tidak ada data yang ditemukan.</p>
                </td>
            </tr>
        `;

    } else {
        tbody.innerHTML = pageData.map(item => {
            const statusClass =
                item.status === "Terverifikasi"
                    ? "verified"
                    : "pending";

            return `
                <tr>
                    <td>
                        <strong>${escapeHTML(item.id)}</strong>
                    </td>

                    <td>
                        <div class="alt-name">
                            <div class="alt-avatar">
                                ${escapeHTML(getInitials(item.name))}
                            </div>

                            <div>
                                <strong>${escapeHTML(item.name)}</strong>
                                <small>Calon penerima</small>
                            </div>
                        </div>
                    </td>

                    <td>${escapeHTML(item.region)}</td>

                    <td>${formatRupiah(item.income)}</td>

                    <td>${Number(item.dependents)} Orang</td>

                    <td>
                        <span class="status-badge ${statusClass}">
                            ${escapeHTML(item.status)}
                        </span>
                    </td>

                    <td>
                        <div class="action-group">
                            <button
                                class="action-button"
                                data-action="detail"
                                data-id="${escapeHTML(item.id)}"
                                title="Detail">
                                <i data-lucide="eye"></i>
                            </button>

                            <button
                                class="action-button"
                                data-action="edit"
                                data-id="${escapeHTML(item.id)}"
                                title="Edit">
                                <i data-lucide="pencil"></i>
                            </button>

                            <button
                                class="action-button delete"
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
    }

    const info = document.getElementById("tableInfo");

    if (info) {
        const first = data.length === 0 ? 0 : start + 1;
        const last = Math.min(start + rowsPerPage, data.length);

        info.textContent =
            `Menampilkan ${first}-${last} dari ${data.length} data`;
    }

    renderPagination(totalPages);
    refreshIcons();
}

/* ==========================================
   16. PAGINATION
========================================== */

function renderPagination(totalPages) {
    const container = document.getElementById("pagination");

    if (!container) return;

    let html = `
        <button class="page-button"
            data-page="${currentPage - 1}"
            ${currentPage === 1 ? "disabled" : ""}>
            ‹
        </button>
    `;

    for (let i = 1; i <= totalPages; i++) {
        html += `
            <button class="page-button ${i === currentPage ? "active" : ""}"
                data-page="${i}">
                ${i}
            </button>
        `;
    }

    html += `
        <button class="page-button"
            data-page="${currentPage + 1}"
            ${currentPage === totalPages ? "disabled" : ""}>
            ›
        </button>
    `;

    container.innerHTML = html;
}

/* ==========================================
   17. ICONS
========================================== */

function refreshIcons() {
    if (
        window.lucide &&
        typeof window.lucide.createIcons === "function"
    ) {
        window.lucide.createIcons();
    }
}

/* ==========================================
   18. MODAL HELPERS
========================================== */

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

/* ==========================================
   19. RESET FORM
========================================== */

function resetForm() {
    const form = document.getElementById("alternativeForm");

    if (form) {
        form.reset();
    }

    editingId = null;

    setSocialIndicators([]);

    const title = document.getElementById("modalTitle");

    if (title) {
        title.textContent = "Tambah Calon Penerima";
    }

    const saveButton = document.getElementById("saveButton");

    if (saveButton) {
        saveButton.innerHTML =
            '<i data-lucide="save"></i> Simpan Data';
    }

    const statusElement = document.getElementById("documentStatus");

    if (statusElement) {
        statusElement.innerHTML =
            "<small>Status dokumen yang sudah tersimpan akan ditampilkan di sini.</small>";
    }

    clearDocumentError();
    refreshIcons();
}

/* ==========================================
   20. GENERATE ID
========================================== */

function generateId() {
    const numbers = alternatives.map(item => {
        const match = String(item.id).match(/^ALT-(\d+)$/);

        return match ? Number(match[1]) : 0;
    });

    const nextNumber = Math.max(0, ...numbers) + 1;

    return `ALT-${String(nextNumber).padStart(3, "0")}`;
}

/* ==========================================
   21. OPEN ADD FORM
========================================== */

function openAddForm() {
    resetForm();
    openModal("formModal");
}

/* ==========================================
   22. OPEN EDIT FORM
========================================== */

async function openEditForm(id) {
    const item = alternatives.find(row => row.id === id);

    if (!item) return;

    editingId = id;

    document.getElementById("modalTitle").textContent =
        "Edit Calon Penerima";

    document.getElementById("name").value = item.name || "";
    document.getElementById("region").value = item.region || "";
    document.getElementById("income").value = item.income ?? "";
    document.getElementById("dependents").value = item.dependents ?? "";
    document.getElementById("occupation").value = item.occupation || "";

    document.getElementById("houseCondition").value =
        item.houseCondition ?? "";

    document.getElementById("status").value =
        item.status || "Menunggu";

    document.getElementById("address").value = item.address || "";

    setSocialIndicators(item.socialIndicators || []);

    document.getElementById("saveButton").innerHTML =
        '<i data-lucide="save"></i> Perbarui Data';

    clearDocumentError();

    openModal("formModal");

    await displayDocumentStatus(id);

    refreshIcons();

    if (!Array.isArray(item.socialIndicators)) {
        showToast(
            "Data C5 lama perlu diperiksa. Pilih kembali indikator sosial sebelum menyimpan."
        );
    }
}

/* ==========================================
   23. VALIDASI DATA FORM
========================================== */

function getFormData() {
    const socialIndicators = getSelectedSocialIndicators();

    const existingItem = editingId
        ? alternatives.find(item => item.id === editingId)
        : null;

    return {
        name: document.getElementById("name").value.trim(),

        region: document.getElementById("region").value,

        income: Number(
            document.getElementById("income").value
        ),

        dependents: Number(
            document.getElementById("dependents").value
        ),

        occupation: document.getElementById("occupation").value,

        houseCondition: Number(
            document.getElementById("houseCondition").value
        ),

        socialIndicators,

        socialCondition: calculateSocialScore(
            socialIndicators
        ),

        // Status baru selalu Menunggu.
        // Status lama dipertahankan saat data diedit.
        status: document.getElementById("status").value || "Menunggu",

        address: document.getElementById("address").value.trim()
    };
}

function validateFormData(formData) {
    if (
        !formData.name ||
        !formData.region ||
        !formData.occupation ||
        !formData.address
    ) {
        showToast("Lengkapi seluruh data calon penerima.");
        return false;
    }

    // Validasi penghasilan dan jumlah tanggungan.
    if (
        !Number.isFinite(formData.income) ||
        !Number.isFinite(formData.dependents) ||
        formData.income < 0 ||
        formData.dependents < 0 ||
        !Number.isInteger(formData.dependents)
    ) {
        showToast(
            "Penghasilan tidak boleh negatif dan jumlah tanggungan harus berupa bilangan bulat."
        );

        return false;
    }

    // Validasi skor kondisi rumah.
    if (
        !Number.isInteger(formData.houseCondition) ||
        formData.houseCondition < 1 ||
        formData.houseCondition > 5
    ) {
        showToast(
            "Skor kondisi rumah harus berupa bilangan bulat antara 1 sampai 5."
        );

        return false;
    }

    // Validasi indikator sosial.
    const validIndicators = Object.keys(SOCIAL_INDICATORS);

    const indicatorsAreValid =
        Array.isArray(formData.socialIndicators) &&
        formData.socialIndicators.every(
            indicator => validIndicators.includes(indicator)
        ) &&
        new Set(formData.socialIndicators).size ===
            formData.socialIndicators.length;

    if (!indicatorsAreValid) {
        showToast("Indikator kondisi sosial tidak valid.");
        return false;
    }

    // Pastikan skor C5 sesuai dengan jumlah indikator.
    const expectedScore = calculateSocialScore(
        formData.socialIndicators
    );

    if (formData.socialCondition !== expectedScore) {
        showToast(
            "Skor kondisi sosial tidak sesuai dengan indikator."
        );

        return false;
    }

    return true;
}

/* ==========================================
   24. SAVE FORM + DOKUMEN + AUDIT
========================================== */

async function handleFormSubmit(event) {
    event.preventDefault();

    const form = event.currentTarget;

    if (!form.reportValidity()) return;

    clearDocumentError();

    const formData = getFormData();

    if (!validateFormData(formData)) return;

    const wasEditing = Boolean(editingId);

    const candidateId = editingId || generateId();

    const selectedFiles = getSelectedDocuments();

    let documentValidation;

    try {
        documentValidation = await validateRequiredDocuments(
            editingId,
            selectedFiles
        );

    } catch (error) {
        console.error("Gagal memeriksa dokumen:", error);

        showToast(
            "Dokumen tidak dapat diperiksa. Coba kembali."
        );

        return;
    }

    if (!documentValidation.valid) {
        showDocumentError([
            "Data belum dapat disimpan. Lengkapi dokumen berikut: " +
            documentValidation.missing.join(", ")
        ]);

        return;
    }

    const existingItem = alternatives.find(
        item => item.id === candidateId
    );

    if (wasEditing && !existingItem) {
        showToast(
            "Data yang akan diperbarui tidak ditemukan."
        );

        return;
    }

    // Simpan dokumen terlebih dahulu.
    try {
        await saveCandidateDocuments(
            candidateId,
            selectedFiles
        );

    } catch (error) {
        console.error("Gagal menyimpan dokumen:", error);

        showToast(
            "Dokumen gagal disimpan. Data calon penerima tidak disimpan."
        );

        return;
    }

    const previousAlternatives = [...alternatives];

    if (wasEditing) {
        alternatives = alternatives.map(item =>
            item.id === candidateId
                ? { ...item, ...formData }
                : item
        );

    } else {
        alternatives.push({
            id: candidateId,
            ...formData
        });
    }

    if (!saveStorage()) {
        alternatives = previousAlternatives;
        return;
    }

    const action = wasEditing
        ? "update"
        : "create";

    const title = wasEditing
        ? "Data alternatif diperbarui"
        : "Data alternatif ditambahkan";

    const description = wasEditing
        ? `Data calon penerima ${formData.name} berhasil diperbarui.`
        : `Calon penerima ${formData.name} berhasil ditambahkan.`;

    recordAlternativeActivity({
        action,
        title,
        description,
        target: candidateId
    });

    currentPage = 1;

    renderAll();

    closeModal("formModal");

    resetForm();

    showToast(
        wasEditing
            ? "Data calon penerima berhasil diperbarui."
            : "Data calon penerima berhasil ditambahkan."
    );
}

/* ==========================================
   25. DETAIL DOKUMEN
========================================== */

function formatFileSize(bytes) {
    if (!bytes) return "0 KB";

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function createDocumentLink(file, index, candidateId, category) {
    const fileName = escapeHTML(
        file.name || `Dokumen ${index + 1}`
    );

    const blob = file.blob;

    if (!(blob instanceof Blob)) {
        return `
            <div class="document-file">
                <span>${fileName}</span>
                <small>File tidak dapat dibaca.</small>
            </div>
        `;
    }

    const url = URL.createObjectURL(blob);

    const isImage = String(file.type || "").startsWith("image/");

    return `
        <div class="document-file">
            <div>
                <strong>${fileName}</strong>
                <small>${formatFileSize(file.size)}</small>
            </div>

            <div class="document-file-actions">
                ${isImage ? `
                    <a href="${url}" target="_blank" rel="noopener">
                        Lihat
                    </a>
                ` : ""}

                <a
                    href="${url}"
                    download="${fileName}">
                    Unduh
                </a>
            </div>
        </div>
    `;
}

/* ==========================================
   26. DETAIL CALON PENERIMA
========================================== */

async function showDetail(id) {
    const item = alternatives.find(row => row.id === id);

    if (!item) return;

    const detailContent = document.getElementById("detailContent");

    if (!detailContent) return;

    const fields = [
        ["ID Alternatif", item.id],
        ["Nama Lengkap", item.name],
        ["Wilayah", item.region],
        ["Penghasilan", formatRupiah(item.income)],
        ["Jumlah Tanggungan", `${item.dependents} orang`],
        ["Pekerjaan", item.occupation],
        ["Kondisi Rumah", `${item.houseCondition} / 5`],
        [
            "Kondisi Sosial",
            `${item.socialCondition} - ${getSocialScoreLabel(item.socialCondition)}`
        ],
        ["Status", item.status],
        ["Alamat", item.address]
    ];

    const selectedSocialLabels = (item.socialIndicators || [])
        .map(key => SOCIAL_INDICATORS[key])
        .filter(Boolean);

    detailContent.innerHTML = `
        <div class="detail-grid">
            ${fields.map(([label, value], index) => `
                <div class="detail-item ${index === 9 ? "full" : ""}">
                    <span>${escapeHTML(label)}</span>
                    <strong>${escapeHTML(value)}</strong>
                </div>
            `).join("")}
        </div>

        <div class="detail-documents">
            <h3>Indikator Kondisi Sosial</h3>

            ${
                selectedSocialLabels.length > 0
                    ? `
                        <ul>
                            ${selectedSocialLabels.map(label => `
                                <li>${escapeHTML(label)}</li>
                            `).join("")}
                        </ul>
                    `
                    : "<p>Tidak ada indikator sosial yang dipilih atau data C5 lama belum diperbarui.</p>"
            }
        </div>

        <div class="detail-documents">
            <h3>Dokumen Persyaratan</h3>

            <p>
                Dokumen yang telah diunggah untuk calon penerima ini.
            </p>

            <div id="detailDocumentList">
                Memuat dokumen...
            </div>
        </div>
    `;

    openModal("detailModal");

    try {
        const documents = await getCandidateDocuments(id);

        const documentList = document.getElementById(
            "detailDocumentList"
        );

        if (!documentList) return;

        let html = "";

        for (const [category, requirement] of Object.entries(
            DOCUMENT_REQUIREMENTS
        )) {
            const files = documents[category] || [];

            html += `
                <section class="detail-document-group">
                    <h4>${escapeHTML(requirement.label)}</h4>
            `;

            if (files.length === 0) {
                html += "<p>Belum ada dokumen.</p>";

            } else {
                html += files.map((file, index) =>
                    createDocumentLink(
                        file,
                        index,
                        id,
                        category
                    )
                ).join("");
            }

            html += "</section>";
        }

        documentList.innerHTML = html;

    } catch (error) {
        console.error("Gagal memuat dokumen:", error);

        const documentList = document.getElementById(
            "detailDocumentList"
        );

        if (documentList) {
            documentList.innerHTML =
                "<p>Dokumen gagal dimuat.</p>";
        }
    }
}

/* ==========================================
   27. DELETE CONFIRMATION
========================================== */

function openDeleteConfirmation(id) {
    deletingId = id;
    openModal("deleteModal");
}

/* ==========================================
   28. DELETE DATA + DOKUMEN
========================================== */

async function confirmDelete() {
    if (!deletingId) return;

    const deletedItem = alternatives.find(
        item => item.id === deletingId
    );

    if (!deletedItem) return;

    const previousAlternatives = [...alternatives];

    alternatives = alternatives.filter(
        item => item.id !== deletingId
    );

    if (!saveStorage()) {
        alternatives = previousAlternatives;
        return;
    }

    try {
        await deleteCandidateDocuments(deletingId);

    } catch (error) {
        console.error("Gagal menghapus dokumen:", error);

        showToast(
            "Data dihapus, tetapi dokumen gagal dihapus dari IndexedDB."
        );
    }

    recordAlternativeActivity({
        action: "delete",
        title: "Data alternatif dihapus",
        description:
            `Data calon penerima ${deletedItem.name} berhasil dihapus.`,
        target: deletedItem.id
    });

    deletingId = null;

    renderAll();

    closeModal("deleteModal");

    showToast("Data calon penerima berhasil dihapus.");
}

/* ==========================================
   29. EXPORT CSV
========================================== */

function exportCSV() {
    const data = getFilteredData();

    if (data.length === 0) {
        showToast("Tidak ada data untuk diekspor.");
        return;
    }

    const headers = [
        "ID",
        "Nama",
        "Wilayah",
        "Penghasilan",
        "Tanggungan",
        "Pekerjaan",
        "Kondisi Rumah",
        "Indikator Sosial",
        "Skor Kondisi Sosial",
        "Status",
        "Alamat"
    ];

    const escapeCSV = value =>
        `"${String(value ?? "").replace(/"/g, '""')}"`;

    const rows = data.map(item => [
        item.id,
        item.name,
        item.region,
        item.income,
        item.dependents,
        item.occupation,
        item.houseCondition,

        (item.socialIndicators || [])
            .map(key => SOCIAL_INDICATORS[key] || key)
            .join(", "),

        item.socialCondition,
        item.status,
        item.address
    ]);

    const csv = "\uFEFF" + [
        headers,
        ...rows
    ].map(row =>
        row.map(escapeCSV).join(";")
    ).join("\r\n");

    const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "data-alternatif-bansos-smart.csv";

    document.body.appendChild(link);

    link.click();

    link.remove();

    URL.revokeObjectURL(url);

    showToast("File CSV berhasil diekspor.");
}

/* ==========================================
   30. REFRESH
========================================== */

function refreshData() {
    renderAll();

    showToast("Tampilan data berhasil diperbarui.");
}

/* ==========================================
   31. RENDER ALL
========================================== */

function renderAll() {
    renderStatistics();
    renderRegionFilter();
    renderTable();
}

/* ==========================================
   32. EVENT LISTENERS
========================================== */

function initializeEvents() {
    const addButton = document.getElementById("addButton");

    if (addButton) {
        addButton.addEventListener("click", openAddForm);
    }

    const closeFormButton = document.getElementById("closeModal");

    if (closeFormButton) {
        closeFormButton.addEventListener("click", () => {
            closeModal("formModal");
            resetForm();
        });
    }

    const cancelButton = document.getElementById("cancelButton");

    if (cancelButton) {
        cancelButton.addEventListener("click", () => {
            closeModal("formModal");
            resetForm();
        });
    }

    const closeDetailButton = document.getElementById("closeDetail");

    if (closeDetailButton) {
        closeDetailButton.addEventListener("click", () => {
            closeModal("detailModal");
        });
    }

    const cancelDeleteButton = document.getElementById("cancelDelete");

    if (cancelDeleteButton) {
        cancelDeleteButton.addEventListener("click", () => {
            closeModal("deleteModal");
        });
    }

    const confirmDeleteButton = document.getElementById("confirmDelete");

    if (confirmDeleteButton) {
        confirmDeleteButton.addEventListener("click", confirmDelete);
    }

    const alternativeForm = document.getElementById("alternativeForm");

    if (alternativeForm) {
        alternativeForm.addEventListener(
            "submit",
            handleFormSubmit
        );
    }

    // Perbarui skor C5 setiap checkbox berubah.
    document.querySelectorAll(
        'input[name="socialIndicators"]'
    ).forEach(input => {
        input.addEventListener(
            "change",
            updateSocialScorePreview
        );
    });

    const searchInput = document.getElementById("searchInput");

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            currentPage = 1;
            renderTable();
        });
    }

    const regionFilter = document.getElementById("regionFilter");

    if (regionFilter) {
        regionFilter.addEventListener("change", () => {
            currentPage = 1;
            renderTable();
        });
    }

    const statusFilter = document.getElementById("statusFilter");

    if (statusFilter) {
        statusFilter.addEventListener("change", () => {
            currentPage = 1;
            renderTable();
        });
    }

    const pagination = document.getElementById("pagination");

    if (pagination) {
        pagination.addEventListener("click", event => {
            const button = event.target.closest("[data-page]");

            if (!button || button.disabled) return;

            currentPage = Number(button.dataset.page);

            renderTable();
        });
    }

    const tableBody = document.getElementById(
        "alternativeTableBody"
    );

    if (tableBody) {
        tableBody.addEventListener("click", event => {
            const button = event.target.closest("[data-action]");

            if (!button) return;

            const id = button.dataset.id;
            const action = button.dataset.action;

            if (action === "detail") {
                showDetail(id);
            }

            if (action === "edit") {
                openEditForm(id);
            }

            if (action === "delete") {
                openDeleteConfirmation(id);
            }
        });
    }

    const exportButton = document.getElementById("exportButton");

    if (exportButton) {
        exportButton.addEventListener("click", exportCSV);
    }

    const refreshButton = document.getElementById("refreshButton");

    if (refreshButton) {
        refreshButton.addEventListener("click", refreshData);
    }

    const notificationButton = document.getElementById(
        "notificationButton"
    );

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

    // Tutup modal jika area luar diklik.
    document.querySelectorAll(".modal-overlay").forEach(modal => {
        modal.addEventListener("click", event => {
            if (event.target === modal) {
                closeModal(modal.id);

                if (modal.id === "formModal") {
                    resetForm();
                }
            }
        });
    });

    // Mobile sidebar.
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");
    const menuToggle = document.getElementById("menuToggle");
    const closeSidebarButton = document.getElementById("closeSidebar");

    function closeSidebar() {
        if (sidebar) {
            sidebar.classList.remove("open");
        }

        if (overlay) {
            overlay.classList.remove("show");
        }
    }

    if (menuToggle) {
        menuToggle.addEventListener("click", () => {
            if (sidebar) {
                sidebar.classList.add("open");
            }

            if (overlay) {
                overlay.classList.add("show");
            }
        });
    }

    if (closeSidebarButton) {
        closeSidebarButton.addEventListener(
            "click",
            closeSidebar
        );
    }

    if (overlay) {
        overlay.addEventListener("click", closeSidebar);
    }
}

/* ==========================================
   33. START APPLICATION
========================================== */

document.addEventListener("DOMContentLoaded", () => {
    initializeStorage();

    displayDate();

    initializeEvents();

    renderAll();

    updateSocialScorePreview();

    refreshIcons();

    console.log(
        "BANSOS SMART - Data Alternatif berhasil dijalankan."
    );
});
