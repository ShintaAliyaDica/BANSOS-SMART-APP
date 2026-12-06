
const SUPABASE_URL = "https://zslywncuebfnwfjzabxd.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_BMP_rgbJLtq8-UJc-4JQsw_hORwoZhh";

// Pastikan Supabase SDK sudah dimuat
if (!window.supabase) {
    throw new Error("Supabase SDK belum berhasil dimuat.");
}

// Inisialisasi Supabase Client
window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);
