
/* =====================================================
   BANSOS SMART
   AUTHENTICATION SYSTEM - SUPABASE
   Status: pending, approved, rejected
===================================================== */

// Mengambil Supabase Client dari config.js
const supabaseClient = window.supabaseClient;

if (!supabaseClient) {
    throw new Error(
        "Supabase Client belum tersedia. Periksa config.js."
    );
}

const Auth = (() => {

    const ADMIN_EMAIL = "admin@bansossmart.local";

    function normalizeEmail(email) {
        return String(email || "").trim().toLowerCase();
    }

    function getErrorMessage(error) {
        const message = error?.message || "Terjadi kesalahan. Silakan coba kembali.";

        if (message.toLowerCase().includes("invalid login credentials")) {
            return "Email atau password tidak sesuai.";
        }

        if (message.toLowerCase().includes("email not confirmed")) {
            return "Email belum dikonfirmasi. Periksa kotak masuk email kamu.";
        }

        if (message.toLowerCase().includes("user already registered")) {
            return "Email sudah terdaftar.";
        }

        return message;
    }

    async function getProfile(userId) {
        const { data, error } = await supabaseClient
            .from("profiles")
            .select("id, full_name, email, role, status, created_at")
            .eq("id", userId)
            .single();

        if (error) {
            console.error("Gagal mengambil profil:", error);

            return {
                success: false,
                message: "Profil akun tidak ditemukan atau tidak dapat diakses."
            };
        }

        return {
            success: true,
            profile: data
        };
    }

    /* =================================================
       REGISTER PETUGAS
    ================================================= */

    async function register(data) {

        const name = String(data.name || "").trim();
        const email = normalizeEmail(data.email);
        const password = data.password || "";
        const confirmPassword = data.confirmPassword || "";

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

        if (email === ADMIN_EMAIL) {
            return {
                success: false,
                message: "Email tersebut khusus digunakan oleh Admin Utama."
            };
        }

        const { data: result, error } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    full_name: name
                }
            }
        });

        if (error) {
            return {
                success: false,
                message: getErrorMessage(error)
            };
        }

        /*
          Profil petugas dibuat otomatis oleh trigger
          on_auth_user_created di Supabase.

          Role: petugas
          Status: pending
        */

        if (result.session) {
            await supabaseClient.auth.signOut();
        }

        return {
            success: true,
            message: "Pendaftaran berhasil. Akun kamu menunggu persetujuan Admin Utama."
        };
    }

    /* =================================================
       LOGIN
    ================================================= */

    async function login(emailInput, password) {

        const email = normalizeEmail(emailInput);

        if (!email || !password) {
            return {
                success: false,
                message: "Email dan password wajib diisi."
            };
        }

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) {
            return {
                success: false,
                message: getErrorMessage(error)
            };
        }

        const user = data.user;

        if (!user) {
            await supabaseClient.auth.signOut();

            return {
                success: false,
                message: "Data akun tidak ditemukan."
            };
        }

        const profileResult = await getProfile(user.id);

        if (!profileResult.success) {
            await supabaseClient.auth.signOut();

            return {
                success: false,
                message: profileResult.message
            };
        }

        const profile = profileResult.profile;

        if (profile.status === "pending") {
            await supabaseClient.auth.signOut();

            return {
                success: false,
                message: "Akun kamu masih menunggu persetujuan Admin Utama."
            };
        }

        if (profile.status === "rejected") {
            await supabaseClient.auth.signOut();

            return {
                success: false,
                message: "Pendaftaran akun kamu ditolak. Hubungi Admin Utama."
            };
        }

        if (profile.status !== "approved") {
            await supabaseClient.auth.signOut();

            return {
                success: false,
                message: "Status akun tidak valid."
            };
        }

        if (
            email === ADMIN_EMAIL &&
            profile.role !== "admin"
        ) {
            await supabaseClient.auth.signOut();

            return {
                success: false,
                message: "Akun admin belum memiliki hak akses administrator."
            };
        }

        if (
            email !== ADMIN_EMAIL &&
            profile.role !== "petugas"
        ) {
            await supabaseClient.auth.signOut();

            return {
                success: false,
                message: "Akun tidak memiliki hak akses yang sesuai."
            };
        }

        return {
            success: true,
            role: profile.role,
            user: profile,
            message: profile.role === "admin"
                ? "Login Admin Utama berhasil."
                : "Login petugas berhasil."
        };
    }

    /* =================================================
       SESSION DAN PROFIL
    ================================================= */

    async function getCurrentUser() {

        const {
            data: { user },
            error
        } = await supabaseClient.auth.getUser();

        if (error || !user) {
            return null;
        }

        const result = await getProfile(user.id);

        return result.success ? result.profile : null;
    }

    async function requireLogin() {

        const {
            data: { user },
            error
        } = await supabaseClient.auth.getUser();

        if (error || !user) {
            window.location.href = "login.html";
            return false;
        }

        const result = await getProfile(user.id);

        if (
            !result.success ||
            result.profile.status !== "approved"
        ) {
            await supabaseClient.auth.signOut();
            window.location.href = "login.html";
            return false;
        }

        return true;
    }

    async function requireAdmin() {

        const {
            data: { user },
            error
        } = await supabaseClient.auth.getUser();

        if (error || !user) {
            window.location.href = "login.html";
            return false;
        }

        const result = await getProfile(user.id);

        if (
            !result.success ||
            result.profile.role !== "admin" ||
            result.profile.status !== "approved"
        ) {
            alert("Akses ditolak. Halaman ini khusus Admin Utama.");

            await supabaseClient.auth.signOut();

            window.location.href = "login.html";
            return false;
        }

        return true;
    }

    /* =================================================
       DAFTAR PETUGAS PENDING
    ================================================= */

    async function getPendingUsers() {

        const { data, error } = await supabaseClient
            .from("profiles")
            .select("id, full_name, email, created_at, status")
            .eq("role", "petugas")
            .eq("status", "pending")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Gagal mengambil pendaftar:", error);

            return {
                success: false,
                message: error.message,
                users: []
            };
        }

        return {
            success: true,
            users: data || []
        };
    }

    /* =================================================
       PERSETUJUAN PETUGAS
    ================================================= */

    async function approveUser(userId) {

        const { error } = await supabaseClient.rpc("approve_user", {
            target_user_id: userId
        });

        if (error) {
            return {
                success: false,
                message: error.message
            };
        }

        return {
            success: true,
            message: "Akun petugas berhasil disetujui."
        };
    }

    /* =================================================
       PENOLAKAN PETUGAS
    ================================================= */

    async function rejectUser(userId) {

        const { error } = await supabaseClient.rpc("reject_user", {
            target_user_id: userId
        });

        if (error) {
            return {
                success: false,
                message: error.message
            };
        }

        return {
            success: true,
            message: "Pendaftaran petugas berhasil ditolak."
        };
    }

    /* =================================================
       LOGOUT
    ================================================= */

    async function logout() {

        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            alert("Gagal keluar dari sistem: " + error.message);
            return;
        }

        const currentPath = window.location.pathname;

        if (currentPath.includes("/pages/")) {
            window.location.href = "../login.html";
        } else {
            window.location.href = "login.html";
        }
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
   REGISTER DAN LOGIN PAGE
===================================================== */

document.addEventListener("DOMContentLoaded", function () {

    /* ================================================
       REGISTER PAGE
    ================================================ */

    const registerForm = document.getElementById("registerForm");

    if (registerForm) {

        registerForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const button = document.getElementById("registerButton");
            const errorBox = document.getElementById("registerError");

            const buttonText = button?.querySelector(".button-text");

            const originalText = buttonText
                ? buttonText.textContent
                : "Ajukan Pendaftaran";

            const result = await Auth.register({
                name: document.getElementById("fullName").value,
                email: document.getElementById("email").value,
                password: document.getElementById("password").value,
                confirmPassword: document.getElementById("confirmPassword").value
            });

            if (!result.success) {
                showMessage(errorBox, result.message, true);
                return;
            }

            if (button) button.disabled = true;

            if (buttonText) {
                buttonText.textContent = "Pendaftaran berhasil";
            }

            alert(result.message);

            window.location.href = "login.html";
        });
    }


    /* ================================================
       LOGIN PAGE
    ================================================ */

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {

        loginForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const button = document.getElementById("loginButton");
            const errorBox = document.getElementById("loginError");

            const buttonText = button?.querySelector(".button-text");

            const email = document.getElementById("email").value;
            const password = document.getElementById("password").value;

            if (button) button.disabled = true;

            if (buttonText) {
                buttonText.textContent = "Memproses login...";
            }

            let result;

            try {
                result = await Auth.login(email, password);
            } catch (error) {
                console.error("Kesalahan proses login:", error);

                result = {
                    success: false,
                    message: error?.message ||
                        "Terjadi kesalahan saat memproses login."
                };
            }

            if (!result.success) {

                showMessage(errorBox, result.message, true);

                if (button) button.disabled = false;

                if (buttonText) {
                    buttonText.textContent = "Masuk ke Dashboard";
                }

                return;
            }

            const container = document.querySelector(".login-container");

            setTimeout(function () {

                if (container) {
                    container.classList.add("leaving");
                }

                setTimeout(function () {

                    if (result.role === "admin") {
                        window.location.href = "admin-approval.html";
                    } else {
                        window.location.href = "dashboard.html";
                    }

                }, 650);

            }, 300);
        });
    }


    /* ================================================
       SHOW / HIDE PASSWORD
    ================================================ */

    document.querySelectorAll(".toggle-password").forEach(function (button) {

        button.addEventListener("click", function () {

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


/* =====================================================
   MESSAGE HELPER
===================================================== */

function showMessage(element, message, isError = false) {

    if (!element) return;

    element.textContent = message;
    element.classList.add("show");

    if (isError) {
        element.classList.add("error");
    } else {
        element.classList.remove("error");
    }
}
