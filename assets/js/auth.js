
/* =====================================================
   BANSOS SMART
   AUTHENTICATION SYSTEM - LOCAL DEVELOPMENT
   Status: pending, approved, rejected
===================================================== */

const Auth = (() => {
    const USERS_KEY = "bansos_smart_users_v1";
    const SESSION_KEY = "bansos_smart_session_v1";

    // Akun admin demo untuk pengembangan lokal.
    // Ganti sebelum digunakan. Bukan mekanisme keamanan produksi.
    const ADMIN_EMAIL = "admin@bansossmart.local";
    const ADMIN_PASSWORD = "AdminDemo2026!";

    function getUsers() {
        try {
            return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
        } catch (error) {
            console.error("Gagal membaca data akun:", error);
            return [];
        }
    }

    function saveUsers(users) {
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }

    function getSession() {
        try {
            return JSON.parse(localStorage.getItem(SESSION_KEY));
        } catch (error) {
            return null;
        }
    }

    function setSession(user) {
        const session = {
            email: user.email,
            role: user.role,
            loginAt: new Date().toISOString()
        };

        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }

    function normalizeEmail(email) {
        return email.trim().toLowerCase();
    }

    function register(data) {
        const users = getUsers();

        const name = data.name.trim();
        const email = normalizeEmail(data.email);
        const password = data.password;
        const confirmPassword = data.confirmPassword;

        if (!name || !email || !password || !confirmPassword) {
            return {
                success: false,
                message: "Semua kolom wajib diisi."
            };
        }

        if (password.length < 8) {
            return {
                success: false,
                message: "Password minimal 8 karakter."
            };
        }

        if (password !== confirmPassword) {
            return {
                success: false,
                message: "Konfirmasi password tidak cocok."
            };
        }

        if (
            email === ADMIN_EMAIL ||
            users.some(user => user.email === email)
        ) {
            return {
                success: false,
                message: "Email sudah terdaftar."
            };
        }

        const newUser = {
            id: crypto.randomUUID(),
            name,
            email,
            password,
            role: "petugas",
            status: "pending",
            registeredAt: new Date().toISOString()
        };

        users.push(newUser);
        saveUsers(users);

        return {
            success: true,
            message: "Pendaftaran berhasil. Silakan menunggu persetujuan Admin Utama."
        };
    }

    function login(emailInput, password) {
        const email = normalizeEmail(emailInput);

        // Login Admin Utama demo.
        if (
            email === ADMIN_EMAIL &&
            password === ADMIN_PASSWORD
        ) {
            const admin = {
                email: ADMIN_EMAIL,
                name: "Admin Utama",
                role: "admin",
                status: "approved"
            };

            setSession(admin);

            return {
                success: true,
                role: "admin",
                message: "Login Admin Utama berhasil."
            };
        }

        const users = getUsers();

        const user = users.find(item =>
            item.email === email &&
            item.password === password
        );

        if (!user) {
            return {
                success: false,
                message: "Email atau password tidak sesuai."
            };
        }

        if (user.status === "pending") {
            return {
                success: false,
                message: "Akun kamu masih menunggu persetujuan Admin Utama."
            };
        }

        if (user.status === "rejected") {
            return {
                success: false,
                message: "Pendaftaran akun kamu ditolak. Hubungi Admin Utama."
            };
        }

        if (user.status !== "approved") {
            return {
                success: false,
                message: "Status akun tidak valid."
            };
        }

        setSession(user);

        return {
            success: true,
            role: "petugas",
            message: "Login berhasil."
        };
    }

    function getPendingUsers() {
        return getUsers().filter(user => user.status === "pending");
    }

    function approveUser(userId) {
        const users = getUsers();

        const user = users.find(item => item.id === userId);

        if (!user || user.status !== "pending") {
            return {
                success: false,
                message: "Pendaftar tidak ditemukan atau sudah diproses."
            };
        }

        user.status = "approved";
        user.approvedAt = new Date().toISOString();

        saveUsers(users);

        return {
            success: true,
            message: "Akun petugas berhasil disetujui."
        };
    }

    function rejectUser(userId) {
        const users = getUsers();

        const user = users.find(item => item.id === userId);

        if (!user || user.status !== "pending") {
            return {
                success: false,
                message: "Pendaftar tidak ditemukan atau sudah diproses."
            };
        }

        user.status = "rejected";
        user.rejectedAt = new Date().toISOString();

        saveUsers(users);

        return {
            success: true,
            message: "Pendaftaran petugas ditolak."
        };
    }

   
function logout() {
    const currentPath = window.location.pathname;

    localStorage.removeItem("bansos_smart_session_v1");

    if (currentPath.includes("/pages/")) {
        window.location.href = "../login.html";
    } else {
        window.location.href = "login.html";
    }
}


    function getCurrentUser() {
        return getSession();
    }

    function requireLogin() {
        const session = getSession();

        if (!session) {
            window.location.href = "login.html";
            return false;
        }

        return true;
    }

    function requireAdmin() {
        const session = getSession();

        if (!session || session.role !== "admin") {
            window.location.href = "login.html";
            return false;
        }

        return true;
    }

    return {
        register,
        login,
        logout,
        getCurrentUser,
        getPendingUsers,
        approveUser,
        rejectUser,
        requireLogin,
        requireAdmin
    };
})();


/* =====================================================
   REGISTER PAGE
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    const registerForm = document.getElementById("registerForm");

    if (registerForm) {
        registerForm.addEventListener("submit", event => {
            event.preventDefault();

            const result = Auth.register({
                name: document.getElementById("fullName").value,
                email: document.getElementById("email").value,
                password: document.getElementById("password").value,
                confirmPassword: document.getElementById("confirmPassword").value
            });

            const errorBox = document.getElementById("registerError");

            if (!result.success) {
                showMessage(errorBox, result.message, true);
                return;
            }

            alert(result.message);
            window.location.href = "login.html";
        });
    }


    /* =================================================
       LOGIN PAGE
    ================================================= */

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", event => {
            event.preventDefault();

            const button = document.getElementById("loginButton");
            const errorBox = document.getElementById("loginError");

            const email = document.getElementById("email").value;
            const password = document.getElementById("password").value;

            const result = Auth.login(email, password);

            if (!result.success) {
                showMessage(errorBox, result.message, true);
                return;
            }

            button.disabled = true;
            button.querySelector(".button-text").textContent = "Memproses login...";

            const container = document.querySelector(".login-container");

         setTimeout(() => {
    if (container) {
        container.classList.add("leaving");
    }

    setTimeout(() => {
        if (result.role === "admin") {
            window.location.href = "admin-approval.html";
        } else {
            window.location.href = "dashboard.html";
        }
    }, 650);

}, 500);
        });
    }


    /* =================================================
       SHOW / HIDE PASSWORD
    ================================================= */

    document.querySelectorAll(".toggle-password").forEach(button => {
        button.addEventListener("click", () => {
            const targetId = button.dataset.target ||
                (button.id === "togglePassword" ? "password" : null);

            const input = document.getElementById(targetId);

            if (!input) return;

            const isPassword = input.type === "password";

            input.type = isPassword ? "text" : "password";
            button.textContent = isPassword ? "Sembunyi" : "Lihat";
        });
    });

});


function showMessage(element, message, isError = false) {
    if (!element) return;

    element.textContent = message;
    element.classList.add("show");

    if (!isError) {
        element.classList.remove("error");
    } else {
        element.classList.add("error");
    }
}
