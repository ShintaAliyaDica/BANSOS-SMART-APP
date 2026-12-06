/* =====================================================
   BANSOS SMART
   AUTHENTICATION SYSTEM - SUPABASE
   Login tanpa pemeriksaan profiles, role, dan status
===================================================== /

const supabaseClient = window.supabaseClient;

if (!supabaseClient) {
    throw new Error("Supabase Client belum tersedia. Periksa config.js.");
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

        return message;
    }

    async function login(emailInput, password) {
        const email = normalizeEmail(emailInput);

        if (!email || !password) {
            return {
                success: false,
                message: "Email dan password wajib diisi."
            };
        }

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            return {
                success: false,
                message: getErrorMessage(error)
            };
        }

        if (!data.user) {
            return {
                success: false,
                message: "Data akun tidak ditemukan."
            };
        }

        return {
            success: true,
            role: email === ADMIN_EMAIL ? "admin" : "petugas",
            user: data.user,
            message: "Login berhasil."
        };
    }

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
            email,
            password,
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

        if (result.session) {
            await supabaseClient.auth.signOut();
        }

        return {
            success: true,
            message: "Pendaftaran berhasil. Silakan masuk menggunakan akun kamu."
        };
    }

    async function getCurrentUser() {
        const { data, error } = await supabaseClient.auth.getUser();

        if (error || !data.user) {
            return null;
        }

        return data.user;
    }

    async function requireLogin() {
        const user = await getCurrentUser();

        if (!user) {
            window.location.replace(
                window.location.pathname.includes("/pages/")
                    ? "../login.html"
                    : "login.html"
            );
            return false;
        }

        return true;
    }

    async function requireAdmin() {
        const user = await getCurrentUser();

        if (!user || normalizeEmail(user.email) !== ADMIN_EMAIL) {
            alert("Akses ditolak. Halaman ini khusus Admin Utama.");

            window.location.replace(
                window.location.pathname.includes("/pages/")
                    ? "../login.html"
                    : "login.html"
            );

            return false;
        }

        return true;
    }

    async function logout() {
        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            alert("Gagal keluar dari sistem: " + error.message);
            return;
        }

        window.location.replace(
            window.location.pathname.includes("/pages/")
                ? "../login.html"
                : "login.html"
        );
    }

    return {
        login,
        register,
        logout,
        getCurrentUser,
        requireLogin,
        requireAdmin
    };

})();


/ =====================================================
   FORM LOGIN DAN REGISTER
===================================================== /

document.addEventListener("DOMContentLoaded", function () {

    const registerForm = document.getElementById("registerForm");

    if (registerForm) {
        registerForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const button = document.getElementById("registerButton");
            const errorBox = document.getElementById("registerError");
            const buttonText = button?.querySelector(".button-text");

            if (button) button.disabled = true;

            try {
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

                alert(result.message);
                window.location.replace("login.html");

            } catch (error) {
                showMessage(errorBox, error.message, true);
            } finally {
                if (button) button.disabled = false;
                if (buttonText) buttonText.textContent = "Ajukan Pendaftaran";
            }
        });
    }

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
            if (buttonText) buttonText.textContent = "Memproses login...";

            try {
                const result = await Auth.login(email, password);

                if (!result.success) {
                    showMessage(errorBox, result.message, true);
                    return;
                }

                if (buttonText) buttonText.textContent = "Login berhasil...";

                const container = document.querySelector(".login-container");

                setTimeout(function () {
                    if (container) container.classList.add("leaving");

                    setTimeout(function () {
                        window.location.replace(
                            result.role === "admin"
                                ? "admin-approval.html"
                                : "dashboard.html"
                        );
                    }, 400);

                }, 200);

            } catch (error) {
                console.error("Kesalahan login:", error);
                showMessage(errorBox, error.message || "Terjadi kesalahan saat login.", true);

                if (button) button.disabled = false;
                if (buttonText) buttonText.textContent = "Masuk ke Dashboard";
            }
        });
    }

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


/ =====================================================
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