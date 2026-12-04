
/* ==========================================
   BANSOS SMART - AUDIT LOGGER
   LOCAL FRONTEND ACTIVITY RECORDING
========================================== */

(function () {

    "use strict";

    const LOG_KEY = "bansos_smart_activity_v1";

    const MAX_LOGS = 500;

    const originalSetItem = Storage.prototype.setItem;

    const originalRemoveItem = Storage.prototype.removeItem;


    // 1. GENERATE ID
    function generateID() {

        if (window.crypto && crypto.randomUUID) {
            return crypto.randomUUID();
        }

        return Date.now().toString(36) +
            Math.random().toString(36).slice(2);
    }


    // 2. DETECT MODULE
    function detectModule(key) {

        const value = String(key).toLowerCase();

        if (value.includes("alternatif")) return "alternatif";

        if (value.includes("kriteria")) return "kriteria";

        if (value.includes("penilaian")) return "penilaian";

        if (
            value.includes("hasil") ||
            value.includes("saw") ||
            value.includes("ranking")
        ) {
            return "saw";
        }

        return null;
    }


    // 3. READ LOGS
    function readLogs() {

        try {

            const logs = JSON.parse(
                localStorage.getItem(LOG_KEY) || "[]"
            );

            return Array.isArray(logs) ? logs : [];

        } catch (error) {

            console.error("Audit read error:", error);

            return [];
        }
    }


    // 4. SAVE ACTIVITY
    function saveActivity(activity) {

        try {

            const logs = readLogs();

            const record = {
                id: generateID(),
                timestamp: new Date().toISOString(),
                actor: "Administrator",
                ...activity
            };

            logs.unshift(record);

            const limitedLogs = logs.slice(0, MAX_LOGS);

            originalSetItem.call(
                localStorage,
                LOG_KEY,
                JSON.stringify(limitedLogs)
            );

            window.dispatchEvent(
                new CustomEvent("bansos:activity", {
                    detail: record
                })
            );

            return record;

        } catch (error) {

            console.error("Audit save error:", error);

            return null;
        }
    }


    // 5. PUBLIC LOG FUNCTION
    window.BansosAudit = {

        log: function ({
            action,
            category,
            title,
            description,
            target = "",
            actor = "Administrator"
        }) {

            const allowedActions = [
                "create",
                "update",
                "delete",
                "calculate",
                "login"
            ];

            const allowedCategories = [
                "alternatif",
                "kriteria",
                "penilaian",
                "saw",
                "sistem"
            ];

            if (!allowedActions.includes(action)) {
                console.warn("Jenis aktivitas tidak valid.");
                return null;
            }

            if (!allowedCategories.includes(category)) {
                console.warn("Kategori aktivitas tidak valid.");
                return null;
            }

            return saveActivity({
                action,
                category,
                title: String(title || "Aktivitas sistem").slice(0, 150),
                description: String(description || "").slice(0, 500),
                target: String(target || "").slice(0, 150),
                actor: String(actor || "Administrator").slice(0, 100)
            });
        },

        getAll: function () {
            return readLogs();
        }

    };


    // 6. AUTOMATIC STORAGE MONITOR
    // Only monitors the application's main data modules.



function monitorStorageChange(key, action) {
    if (!key || key === LOG_KEY) return;

    const category = detectModule(key);

    if (!category) return;

    // Alternatif dan kriteria dicatat langsung
    // melalui BansosAudit.log() pada masing-masing modul.
    // Pengecualian ini mencegah aktivitas ganda.
    if (
        category === "alternatif" ||
        category === "kriteria"
    ) {
        return;
    }

    let title = "";
    let description = "";
    let recordedAction = action;

    // Pencatatan hasil perhitungan SAW.
    if (category === "saw" && action !== "delete") {
        recordedAction = "calculate";
        title = "Perhitungan SAW berhasil disimpan";

        description =
            "Sistem berhasil menyimpan hasil perhitungan " +
            "Simple Additive Weighting (SAW).";
    }

    else if (action === "create") {
        title = "Data baru disimpan";
        description =
            `Penyimpanan data baru pada modul ${category} telah dibuat.`;
    }

    else if (action === "update") {
        title = "Data diperbarui";
        description =
            `Penyimpanan data pada modul ${category} mengalami perubahan.`;
    }

    else if (action === "delete") {
        title = "Data dihapus";
        description =
            `Penyimpanan data pada modul ${category} telah dihapus.`;
    }

    saveActivity({
        action: recordedAction,
        category,
        title,
        description,
        target: key,
        actor: "Administrator"
    });
}




    // 7. INTERCEPT SET ITEM
    Storage.prototype.setItem = function (key, value) {

        if (this !== localStorage) {

            return originalSetItem.call(this, key, value);
        }

        const storageKey = String(key);

        const oldValue = this.getItem(storageKey);

        const newValue = String(value);

        originalSetItem.call(this, key, value);

        if (oldValue === newValue) return;

        const action = oldValue === null
            ? "create"
            : "update";

        monitorStorageChange(storageKey, action);
    };


    // 8. INTERCEPT REMOVE ITEM
    Storage.prototype.removeItem = function (key) {

        if (this !== localStorage) {

            return originalRemoveItem.call(this, key);
        }

        const storageKey = String(key);

        const oldValue = this.getItem(storageKey);

        originalRemoveItem.call(this, key);

        if (oldValue === null) return;

        monitorStorageChange(storageKey, "delete");
    };


    console.log(
        "BANSOS SMART - Audit Logger berhasil diaktifkan."
    );

})();
