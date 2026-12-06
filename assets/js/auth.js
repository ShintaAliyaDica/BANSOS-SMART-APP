/* =====================================================
   BANSOS SMART
   AUTHENTICATION SYSTEM - SUPABASE
   Login tanpa pemeriksaan profiles, role, dan status
===================================================== */

const supabaseClient = window.supabaseClient;

if (!supabaseClient) {
    throw new Error(
        "Supabase Client belum tersedia. Periksa config.js."
    );
}

const Auth = (() => {

    const ADMIN_EMAIL = "admin@bansossmart.local";

    // Normalisasi email
    function normalizeEmail(email) {
        return String(email || "").trim().toLowerCase();
    }

    // Pesan error
    function getErrorMessage(error) {
        const message = error?.message ||
            "Terjadi kesalahan. Silakan coba kembali.";

        const lowerMessage = message.toLowerCase();

        if (lowerMessage.includes("invalid login credentials")) {
            return "Email atau password tidak sesuai.";
        }

        if (lowerMessage.includes("email not confirmed")) {
            return "Email belum dikonfirmasi.";
        }

        if (lowerMessage.includes("user already registered")) {
            return "Email sudah terdaftar. Silakan login.";
        }

        return message;
    }

    // LOGIN
    async function login(emailInput, password) {
        const email = normalizeEmail(emailInput);

        if (!email || !password) {
            return {
                success: false,
                message: "Email dan password wajib diisi."
            };
        }

        try {
            const { data, error } =
                await supabaseClient.auth.signInWithPassword({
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

        } catch (error) {
            console.error("Login error:", error);

            return {
                success: false,
                message: getErrorMessage(error)
            };
        }
    }

    // REGISTER
    async function register(formData) {
        const name = String(formData.name || "").trim();
        const email = normalizeEmail(formData.email);
        const password = formData.password || "";
        const confirmPassword = formData.confirmPassword || "";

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
                message: "Email tersebut khusus digunakan Admin Utama."
            };
        }

        try {
            const { data, error } =
                await supabaseClient.auth.signUp({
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

            // Jika pendaftaran langsung membuat sesi,
            // keluarkan sesi agar pengguna kembali ke halaman login.
            if (data.session) {
                await supabaseClient.auth.signOut();
            }

            return {
                success: true,
                message: data.session
                    ? "Pendaftaran berhasil. Silakan login."
                    : "Pendaftaran berhasil. Jika konfirmasi email aktif, konfirmasikan email terlebih dahulu."
            };

        } catch (error) {
            console.error("Register error:", error);

            return {
                success: false,
                message: getErrorMessage(error)
            };
        }
    }

    // AMBIL PENGGUNA AKTIF
    async function getCurrentUser() {
        try {
            const { data, error } =
                await supabaseClient.auth.getUser();

            if (error || !data.user) {
                return null;
            }

            return data.user;

        } catch (error) {
            console.error("Get user error:", error);
            return null;
        }
    }

    // WAJIB LOGIN
    async function requireLogin() {
        const user = await getCurrentUser();

        if (!user) {
            redirectToLogin();
            return false;
        }

        return true;
    }

    // WAJIB ADMIN
    async function requireAdmin() {
        const user = await getCurrentUser();

        if (
            !user ||
            normalizeEmail(user.email) !== ADMIN_EMAIL
        ) {
            alert("Akses ditolak. Halaman ini khusus Admin Utama.");
            redirectToLogin();
            return false;
        }

        return true;
    }

    // LOGOUT
    async function logout() {
        try {
            const { error } =
                await supabaseClient.auth.signOut();

            if (error) {
                alert("Gagal keluar: " + error.message);
                return;
            }

            redirectToLogin();

        } catch (error) {
            console.error("Logout error:", error);
            alert("Terjadi kesalahan saat keluar dari sistem.");
        }
    }

    // REDIRECT LOGIN
    function redirectToLogin() {
        const path = window.location.pathname;

        window.location.replace(
            path.includes("/pages/")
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


/* =====================================================
   MESSAGE HELPER
===================================================== */

function showMessage(element, message, isError = false) {
    if (!element) return;

    element.textContent = message;
    element.classList.add("show");

    element.classList.toggle("error", isError);
}


/* =====================================================
   FORM LOGIN, REGISTER, DAN LIHAT PASSWORD
===================================================== */

document.addEventListener("DOMContentLoaded", function () {

    // FORM REGISTER
    const registerForm = document.getElementById("registerForm");

    if (registerForm) {
        registerForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const button =
                document.getElementById("registerButton");

            const errorBox =
                document.getElementById("registerError");

            const buttonText =
                button?.querySelector(".button-text");

            if (button) button.disabled = true;

            if (buttonText) {
                buttonText.textContent = "Memproses...";
            }

            try {
                const result = await Auth.register({
                    name: document.getElementById("fullName")?.value,
                    email: document.getElementById("email")?.value,
                    password: document.getElementById("password")?.value,
                    confirmPassword:
                        document.getElementById("confirmPassword")?.value
                });

                if (!result.success) {
                    showMessage(errorBox, result.message, true);
                    return;
                }

                alert(result.message);
                window.location.replace("login.html");

            } catch (error) {
                console.error("Register form error:", error);

                showMessage(
                    errorBox,
                    error.message || "Pendaftaran gagal.",
                    true
                );

            } finally {
                if (button) button.disabled = false;

                if (buttonText) {
                    buttonText.textContent = "Ajukan Pendaftaran";
                }
            }
        });
    }


    // FORM LOGIN
    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const button =
                document.getElementById("loginButton");

            const errorBox =
                document.getElementById("loginError");

            const buttonText =
                button?.querySelector(".button-text");

            const email =
                document.getElementById("email")?.value;

            const password =
                document.getElementById("password")?.value;

            if (button) button.disabled = true;

            if (buttonText) {
                buttonText.textContent = "Memproses login...";
            }

            if (errorBox) {
                errorBox.textContent = "";
                errorBox.classList.remove("show", "error");
            }

            try {
                const result = await Auth.login(email, password);

                if (!result.success) {
                    showMessage(errorBox, result.message, true);
                    return;
                }

                if (buttonText) {
                    buttonText.textContent = "Login berhasil...";
                }

                const container =
                    document.querySelector(".login-container");

                setTimeout(function () {
                    if (container) {
                        container.classList.add("leaving");
                    }

                    setTimeout(function () {
                        window.location.replace(
                            result.role === "admin"
                                ? "admin-approval.html"
                                : "dashboard.html"
                        );
                    }, 400);

                }, 200);

            } catch (error) {
                console.error("Login form error:", error);

                showMessage(
                    errorBox,
                    error.message || "Terjadi kesalahan saat login.",
                    true
                );

            } finally {
                // Tombol kembali aktif jika login gagal.
                // Jika login berhasil, halaman akan diarahkan.
                if (button && errorBox?.classList.contains("error")) {
                    button.disabled = false;
                }

                if (
                    buttonText &&
                    errorBox?.classList.contains("error")
                ) {
                    buttonText.textContent = "Masuk ke Dashboard";
                }
            }
        });
    }


    // TOMBOL LIHAT / SEMBUNYIKAN PASSWORD
    const toggleButtons = document.querySelectorAll(
        ".toggle-password, #togglePassword"
    );

    toggleButtons.forEach(function (button) {

        button.addEventListener("click", function (event) {
            event.preventDefault();

            // Ambil target input password
            const targetId =
                button.dataset.target || "password";

            const passwordInput =
                document.getElementById(targetId);

            if (!passwordInput) {
                console.warn(
                    "Input password tidak ditemukan:",
                    targetId
                );
                return;
            }

            const isHidden =
                passwordInput.type === "password";

            passwordInput.type =
                isHidden ? "text" : "password";

            // Ubah tulisan tombol
            button.textContent =
                isHidden ? "Sembunyi" : "Lihat";

            // Aksesibilitas
            button.setAttribute(
                "aria-label",
                isHidden ? "Sembunyikan password" : "Lihat password"
            );

            button.setAttribute(
                "aria-pressed",
                String(isHidden)
            );
        });

    });

});