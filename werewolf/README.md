# 🐺 Werewolf Night

Next.js + Supabase. Semua logika game & keamanan ada di database (`supabase/migrations`), bukan di browser.

## Deploy (± 10 menit, tanpa coding)
**A. Supabase** (supabase.com, free tier)
1. New project. Tunggu selesai.
2. SQL Editor → tempel isi `supabase/migrations/0001_init.sql` → Run. Lalu `0002_ui_support.sql`, `0003_fix_has_acted.sql`, `0004_timer.sql`, `0005_witch_hunter.sql`, `0006_recovery.sql`, `0007_bots.sql`, `0008_tv.sql` (berurutan) → Run masing-masing.
3. Authentication → Sign In / Providers → aktifkan **Allow anonymous sign-ins**. Di Email provider matikan **Confirm email** (agar GM bisa langsung login).
4. Project Settings → API → salin **Project URL** dan **anon public key**.

**B. Vercel** (vercel.com, free tier)
1. Upload folder ini ke GitHub, lalu Vercel → Add New → Project → pilih repo.
2. Environment Variables: `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` (lihat `.env.example`).
3. Deploy. Buka URL-nya → "Aku Game Master" → Daftar → Buat room → bagikan QR.

Jangan pernah memakai *service_role* key di frontend.

## Cara main
GM buat room → pemain scan QR & isi nickname → GM atur komposisi → Acak & Bagikan → pemain tekan "Buka Kartu Saya" → GM: Mulai Malam → Tutup Malam & Proses → Mulai Voting → Tutup Voting → ulangi.

## Tes
`sh supabase/tests/run.sh` (butuh Postgres lokal; superuser) — menguji RLS, RPC, aksi malam, voting, kondisi menang.
Menambah role: tambah ke `check` di `player_roles` + logika di `submit_action`/`resolve_night` (SQL) + `lib/roles.ts`.

## Batasan saat ini
Belum ada: QR pribadi per pemain (kartu dibuka lewat sesi login anonim di HP-nya), Witch/Hunter/Cupid/dll, timer diskusi, audio, cetak QR, mode demo, riwayat antar-game, rate limiting.
Pemain yang ganti HP/hapus data browser kehilangan sesi anonim dan tidak bisa masuk lagi ke player yang sama.

## Pemulihan akses pemain
Tiap pemain punya link/QR pemulihan rahasia (kartu "🔑 Link pemulihan akses" di layar pemain; GM bisa lihat/ganti token per pemain dan cetak semua QR). Membuka `/rejoin/<token>` di perangkat baru memindahkan kursi ke perangkat itu dan menutup akses perangkat lama.

## Suara & efek
Musik latar dan efek suara dibuat langsung di browser (WebAudio, tanpa file audio): angin, jangkrik, burung, lolongan, detak jantung, petir. Suara baru mulai setelah layar disentuh pertama kali (aturan browser). Tombol 🎵 (musik) dan 🔊 (efek) di pojok kanan atas, tersimpan per perangkat. Efek visual otomatis mati bila perangkat memakai "reduce motion".

## Tata letak adaptif
Portrait: satu kolom menurun. Landscape (lebar ≥ 760px): panel GM jadi 3 kolom (aksi & naskah | pemain | log & kontrol; 2 kolom bila lebar < 1100px) dan layar pemain jadi 2 kolom (kartu | aksi), tanpa scroll halaman (tiap kolom bisa digulir sendiri). Berganti otomatis saat perangkat diputar.

## PWA / pasang aplikasi
Aplikasi bisa dipasang (Chrome desktop/Android: ikon pasang di address bar atau tombol "📲 Pasang aplikasi" di beranda; iOS Safari: Bagikan → Tambahkan ke Layar Utama). Ikon dibuat dari `public/icons/*`, `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`. Service worker (`public/sw.js`) hanya memberi halaman offline; data game tidak pernah di-cache. Layar dijaga tetap menyala di halaman game (Wake Lock) bila didukung browser.

## Monitor / TV
Buka `/tv/KODE` (atau tombol "📺 Buka Monitor" di panel GM) di TV/monitor. Menampilkan QR gabung, daftar pemain, malam/pagi/voting/hasil, pengumuman gugur, timer, dan pembukaan semua peran di akhir, lengkap dengan musik & efek suara. Hanya informasi publik (fungsi `tv_state`): peran, aksi malam, dan siapa memilih siapa tidak pernah dikirim ke monitor. Data diambil lewat polling tiap 1,5 detik.

## Narator di monitor
Monitor menampilkan subtitle narasi dan (opsional) membacakannya dengan suara bawaan browser (Web Speech API, bahasa Indonesia bila tersedia di perangkat). Naskah (`lib/tvScript.ts`) sengaja tidak menyebut peran apa pun saat malam/voting/pembagian kartu; peran hanya disebut untuk pemain yang sudah gugur. Musik latar mengecil otomatis saat narator bicara. Pengaturan (suara ON/OFF, subtitle, kecepatan, pilihan suara) ada di tombol "⚙ Narator" pada monitor dan tersimpan di perangkat itu.

### Catatan suara
Jangkrik sintetis (nada murni 4,3 kHz) dihapus karena terdengar "nging"; diganti desau udara rendah. Suara narator dipecah per frasa dengan jeda, nada/tempo bervariasi, gaya "Dramatis" (pelan & dalam) atau "Santai". Kualitas dasarnya tergantung suara Indonesia yang tersedia di perangkat; di Microsoft Edge pilih suara berlabel "Natural".
