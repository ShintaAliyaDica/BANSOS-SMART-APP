
/* =====================================================
   GLOBAL SETTINGS & INTERACTIONS - BANSOS SMART
   Digunakan di seluruh halaman
===================================================== */

document.addEventListener("DOMContentLoaded", () => {
    createGlobalStyles();
    createGlobalModals();
    createHeaderPanels();
    initializeGlobalActions();
    initializeHeaderActions();
    updateAdminName();
    refreshLucideIcons();
});


/* =====================================================
   REFRESH LUCIDE ICONS
===================================================== */

function refreshLucideIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}


/* =====================================================
   GLOBAL STYLES
===================================================== */

function createGlobalStyles() {
    if (document.getElementById("bansosGlobalStyles")) return;

    const style = document.createElement("style");
    style.id = "bansosGlobalStyles";

    style.textContent = `
        .global-modal-overlay {
            display: none;
            position: fixed;
            inset: 0;
            z-index: 99999;
            background: rgba(15, 23, 42, .55);
            backdrop-filter: blur(4px);
            align-items: center;
            justify-content: center;
            padding: 20px;
        }

        .global-modal-overlay.show {
            display: flex;
        }

        .global-modal-card {
            width: 100%;
            max-width: 460px;
            background: #fff;
            border-radius: 18px;
            padding: 28px;
            box-shadow: 0 20px 60px rgba(0,0,0,.18);
            animation: globalModalIn .2s ease;
        }

        .global-modal-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 22px;
        }

        .global-modal-header h3 {
            margin: 0;
            color: #14243A;
            font-size: 20px;
        }

        .global-modal-close {
            border: none;
            background: #eef4ff;
            width: 34px;
            height: 34px;
            border-radius: 9px;
            cursor: pointer;
            font-size: 20px;
            color: #245B9B;
            transition: background .2s ease, transform .2s ease;
        }

        .global-modal-close:hover {
            background: #dceaff;
            transform: rotate(90deg);
        }

        .global-modal-card label {
            display: block;
            margin-bottom: 8px;
            color: #334155;
            font-weight: 600;
            font-size: 14px;
        }

        .global-modal-card input {
            width: 100%;
            padding: 12px 14px;
            border: 1px solid #cbd5e1;
            border-radius: 9px;
            outline: none;
            font-size: 14px;
            margin-bottom: 18px;
            box-sizing: border-box;
        }

        .global-modal-card input:focus {
            border-color: #2563eb;
            box-shadow: 0 0 0 3px rgba(37,99,235,.12);
        }

        .global-modal-save {
            width: 100%;
            border: none;
            border-radius: 9px;
            padding: 12px;
            color: white;
            background: #2563eb;
            font-weight: 700;
            cursor: pointer;
            transition: background .2s ease, transform .2s ease;
        }

        .global-modal-save:hover {
            background: #1d4ed8;
            transform: translateY(-1px);
        }

        .global-help-content {
            color: #475569;
            font-size: 14px;
            line-height: 1.7;
        }

        .global-help-content h4 {
            color: #14243A;
            margin-bottom: 5px;
        }

        .global-header-panel {
            position: absolute;
            top: calc(100% + 12px);
            right: 0;
            width: 280px;
            background: #fff;
            border: 1px solid #e2e8f0;
            border-radius: 13px;
            box-shadow: 0 12px 35px rgba(15,23,42,.15);
            padding: 12px;
            z-index: 9998;
            display: none;
            color: #1e293b;
        }

        .global-header-panel.show {
            display: block;
            animation: globalPanelIn .18s ease;
        }

        .global-panel-title {
            font-size: 14px;
            font-weight: 700;
            padding: 8px 10px 12px;
            border-bottom: 1px solid #e2e8f0;
            margin-bottom: 8px;
        }

        .global-panel-message {
            padding: 12px 10px;
            font-size: 13px;
            line-height: 1.5;
            color: #64748b;
        }

        .global-panel-action {
            width: 100%;
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 11px 10px;
            border: none;
            border-radius: 8px;
            background: transparent;
            color: #334155;
            text-align: left;
            font-size: 13px;
            cursor: pointer;
            transition: background .18s ease, color .18s ease;
        }

        .global-panel-action:hover {
            background: #eff6ff;
            color: #1d4ed8;
        }

        /* LOGOUT BUTTON */

        .global-panel-action[data-profile-action="logout"] {
            color: #dc2626;
            font-weight: 600;
        }

        .global-panel-action[data-profile-action="logout"]:hover {
            background: #fef2f2;
            color: #b91c1c;
            transform: translateX(3px);
        }

        .global-panel-action[data-profile-action="logout"] i {
            width: 17px;
            height: 17px;
        }

        .profile {
            cursor: pointer;
            position: relative;
        }

        .profile:focus-visible,
        #notificationButton:focus-visible {
            outline: 3px solid rgba(37,99,235,.3);
            outline-offset: 3px;
        }

        .global-panel-wrapper {
            position: relative;
        }

        @keyframes globalModalIn {
            from {
                opacity: 0;
                transform: translateY(10px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        @keyframes globalPanelIn {
            from {
                opacity: 0;
                transform: translateY(-5px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .global-modal-card,
            .global-header-panel,
            .global-panel-action,
            .global-modal-save,
            .global-modal-close {
                animation: none !important;
                transition: none !important;
            }
        }
    `;

    document.head.appendChild(style);
}


/* =====================================================
   GLOBAL MODALS
===================================================== */

function createGlobalModals() {
    if (!document.getElementById("settingsModal")) {
        document.body.insertAdjacentHTML("beforeend", `
            <div class="global-modal-overlay"
                 id="settingsModal"
                 aria-hidden="true">

                <div class="global-modal-card">
                    <div class="global-modal-header">
                        <h3>Pengaturan Administrator</h3>

                        <button type="button"
                                class="global-modal-close"
                                data-global-close="settingsModal">
                            ×
                        </button>
                    </div>

                    <form id="settingsForm">
                        <label for="adminName">
                            Nama Administrator
                        </label>

                        <input
                            type="text"
                            id="adminName"
                            placeholder="Masukkan nama administrator"
                            required
                        >

                        <button type="submit" class="global-modal-save">
                            Simpan Pengaturan
                        </button>
                    </form>
                </div>
            </div>
        `);
    }

    if (!document.getElementById("helpModal")) {
        document.body.insertAdjacentHTML("beforeend", `
            <div class="global-modal-overlay"
                 id="helpModal"
                 aria-hidden="true">

                <div class="global-modal-card">
                    <div class="global-modal-header">
                        <h3>Pusat Bantuan</h3>

                        <button type="button"
                                class="global-modal-close"
                                data-global-close="helpModal">
                            ×
                        </button>
                    </div>

                    <div class="global-help-content">
                        <h4>Selamat Datang di BANSOS SMART</h4>

                        <p>
                            BANSOS SMART merupakan Sistem Pendukung
                            Keputusan untuk membantu proses penentuan
                            penerima bantuan sosial menggunakan metode
                            Simple Additive Weighting (SAW).
                        </p>

                        <h4>Panduan Penggunaan</h4>

                        <ol>
                            <li>Masukkan data alternatif penerima bantuan.</li>
                            <li>Atur kriteria dan bobot penilaian.</li>
                            <li>Masukkan nilai setiap alternatif.</li>
                            <li>Lakukan proses perhitungan metode SAW.</li>
                            <li>Lihat hasil perangkingan penerima bantuan.</li>
                        </ol>
                    </div>
                </div>
            </div>
        `);
    }
}


/* =====================================================
   HEADER PANELS
===================================================== */

function createHeaderPanels() {
    const notificationButton =
        document.getElementById("notificationButton");

    if (
        notificationButton &&
        !document.getElementById("notificationPanel")
    ) {
        const wrapper = document.createElement("div");
        wrapper.className = "global-panel-wrapper";
        wrapper.id = "notificationPanelWrapper";

        notificationButton.parentNode.insertBefore(
            wrapper,
            notificationButton
        );

        wrapper.appendChild(notificationButton);

        wrapper.insertAdjacentHTML("beforeend", `
            <div class="global-header-panel"
                 id="notificationPanel"
                 role="dialog"
                 aria-label="Notifikasi">

                <div class="global-panel-title">
                    Notifikasi
                </div>

                <div class="global-panel-message">
                    Belum ada notifikasi baru.
                </div>
            </div>
        `);

        notificationButton.setAttribute("aria-expanded", "false");
    }

    const profile = document.querySelector(".profile");

    if (profile && !document.getElementById("profilePanel")) {
        profile.setAttribute("role", "button");
        profile.setAttribute("tabindex", "0");
        profile.setAttribute("aria-haspopup", "true");
        profile.setAttribute("aria-expanded", "false");

        profile.insertAdjacentHTML("beforeend", `
            <div class="global-header-panel"
                 id="profilePanel"
                 role="menu">

                <div class="global-panel-title">
                    Menu Administrator
                </div>

                <button type="button"
                        class="global-panel-action"
                        data-profile-action="logout"
                        role="menuitem">

                    <i data-lucide="log-out"></i>
                    <span>Keluar dari Sistem</span>

                </button>
            </div>
        `);
    }

    refreshLucideIcons();
}


/* =====================================================
   OPEN AND CLOSE MODALS
===================================================== */

function openGlobalModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;

    closeHeaderPanels();

    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (id === "settingsModal") {
        const input = document.getElementById("adminName");

        if (input) {
            input.value =
                localStorage.getItem("bansos_admin_name") ||
                "Administrator";
        }
    }
}


function closeGlobalModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;

    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");

    if (
        !document.querySelector(".global-modal-overlay.show") &&
        !document.querySelector(".modal-overlay.show")
    ) {
        document.body.style.overflow = "";
    }
}


/* =====================================================
   CLOSE HEADER PANELS
===================================================== */

function closeHeaderPanels() {
    document.querySelectorAll(".global-header-panel.show")
        .forEach(panel => panel.classList.remove("show"));

    const notificationButton =
        document.getElementById("notificationButton");

    const profile = document.querySelector(".profile");

    if (notificationButton) {
        notificationButton.setAttribute("aria-expanded", "false");
    }

    if (profile) {
        profile.setAttribute("aria-expanded", "false");
    }
}


/* =====================================================
   HEADER INTERACTIONS
===================================================== */

function initializeHeaderActions() {
    const notificationButton =
        document.getElementById("notificationButton");

    const notificationPanel =
        document.getElementById("notificationPanel");

    const profile = document.querySelector(".profile");
    const profilePanel = document.getElementById("profilePanel");

    /* NOTIFICATION BUTTON */

    if (notificationButton && notificationPanel) {
        notificationButton.addEventListener("click", event => {
            event.stopPropagation();

            const isOpen =
                notificationPanel.classList.contains("show");

            closeHeaderPanels();

            if (!isOpen) {
                notificationPanel.classList.add("show");

                notificationButton.setAttribute(
                    "aria-expanded",
                    "true"
                );
            }
        });
    }

    /* ADMIN PROFILE DROPDOWN */

    if (profile && profilePanel) {
        const toggleProfile = event => {
            event.stopPropagation();

            const isOpen =
                profilePanel.classList.contains("show");

            closeHeaderPanels();

            if (!isOpen) {
                profilePanel.classList.add("show");

                profile.setAttribute("aria-expanded", "true");
            }
        };

        profile.addEventListener("click", toggleProfile);

        profile.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggleProfile(event);
            }
        });
    }

    /* CLOSE PANEL WHEN CLICKING OUTSIDE */

    document.addEventListener("click", event => {
        const notificationWrapper =
            document.getElementById("notificationPanelWrapper");

        if (
            notificationWrapper &&
            notificationWrapper.contains(event.target)
        ) {
            return;
        }

        if (profile && profile.contains(event.target)) {
            return;
        }

        closeHeaderPanels();
    });

    /* PROFILE MENU ACTIONS */

    document.addEventListener("click", event => {
        const actionButton = event.target.closest(
            "[data-profile-action]"
        );

        if (!actionButton) return;

        const action = actionButton.dataset.profileAction;

        closeHeaderPanels();

        /* LOGOUT */

        if (action === "logout") {
            const confirmLogout = window.confirm(
                "Apakah Anda yakin ingin keluar dari BANSOS SMART?"
            );

            if (!confirmLogout) return;

            if (
                typeof Auth !== "undefined" &&
                typeof Auth.logout === "function"
            ) {
                Auth.logout();
            } else {
                alert(
                    "Fungsi logout tidak ditemukan. Periksa pemuatan auth.js."
                );
            }
        }
    });
}


/* =====================================================
   GLOBAL BUTTON ACTIONS
===================================================== */

function initializeGlobalActions() {
    document.addEventListener("click", event => {
        const settingsButton =
            event.target.closest("#settingsLink");

        const helpButton =
            event.target.closest("#helpButton");

        const closeButton = event.target.closest(
            "[data-global-close], [data-close-modal]"
        );

        const modalBackdrop =
            event.target.classList.contains("global-modal-overlay")
                ? event.target
                : null;

        if (settingsButton) {
            event.preventDefault();
            openGlobalModal("settingsModal");
            return;
        }

        if (helpButton) {
            event.preventDefault();
            openGlobalModal("helpModal");
            return;
        }

        if (closeButton) {
            const modalId =
                closeButton.dataset.globalClose ||
                closeButton.dataset.closeModal;

            closeGlobalModal(modalId);
            return;
        }

        if (modalBackdrop) {
            closeGlobalModal(modalBackdrop.id);
        }
    });

    /* SAVE ADMIN SETTINGS */

    document.addEventListener("submit", event => {
        if (event.target.id !== "settingsForm") return;

        event.preventDefault();

        const input = document.getElementById("adminName");
        if (!input) return;

        const name = input.value.trim();

        if (!name) {
            alert("Nama administrator tidak boleh kosong.");
            input.focus();
            return;
        }

        localStorage.setItem("bansos_admin_name", name);

        updateAdminName();
        closeGlobalModal("settingsModal");

        alert("Pengaturan berhasil disimpan.");
    });

    /* ESCAPE KEY */

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            document.querySelectorAll(
                ".global-modal-overlay.show, .modal-overlay.show"
            ).forEach(modal => {
                modal.classList.remove("show");
                modal.setAttribute("aria-hidden", "true");
            });

            closeHeaderPanels();
            document.body.style.overflow = "";
        }
    });
}


/* =====================================================
   UPDATE ADMIN NAME
===================================================== */

function updateAdminName() {
    const savedName =
        localStorage.getItem("bansos_admin_name") ||
        "Administrator";

    document.querySelectorAll(".profile-info strong")
        .forEach(element => {
            element.textContent = savedName;
        });

    const avatar = document.querySelector(".profile .avatar");

    if (avatar) {
        avatar.textContent = savedName.charAt(0).toUpperCase();
    }

    const input = document.getElementById("adminName");

    if (input) {
        input.value = savedName;
    }
}
