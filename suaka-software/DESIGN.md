# FRONTEND DESIGN DOCUMENT - SUAKA V4

## 1. KONTEKS & BATASAN DOMAIN (CRITICAL)

- **Sifat Aplikasi:** Dashboard pemantauan perangkat _Cloud-IoT wearable_ pasca-bencana.
- **Terminologi Wajib (DILARANG KERAS MENGGUNAKAN ISTILAH KLINIS):**
  - Gunakan kata **"Penyintas"** (BUKAN pasien/klien/korban).
  - Gunakan frasa **"autonomous haptic grounding cue"** (BUKAN terapi, pengobatan, atau penanganan).
  - Jangan gunakan istilah psikiatri seperti _serangan panik_, _diagnosa_, atau _menyembuhkan_.
- **Luaran Antarmuka:** Dashboard web yang merender data relasional administratif (Supabase) dan data aliran telemetri sensor (via WebSocket).

## 2. ARSITEKTUR TEKNOLOGI

- **Framework:** Next.js (App Router) + React.
- **Styling:** Tailwind CSS (menggunakan komponen modular).
- **Backend/Auth:** Supabase (PostgreSQL + Supabase Auth).
- **Real-time Telemetry:** Eclipse Mosquitto via WebSocket (port 9001).

## 3. SISTEM ROLE & AKSES (Berdasarkan Supabase RLS)

Akses antarmuka harus dirender bersyarat berdasarkan peran pengguna (`posko_staff.role`):

1. **Admin:**
   - Memiliki akses penuh (SELECT/INSERT/UPDATE/DELETE) ke semua halaman master data: Penyintas, Perangkat, Posko, dan Staff.
   - Dapat melihat seluruh data dari semua posko.
2. **Nakes:**
   - Hak akses **SELECT-only** (Hanya baca).
   - UI hanya boleh merender baris data Penyintas yang memiliki `assigned_staff_id` sesuai dengan ID Nakes yang sedang login.
   - Dilarang merender tombol "Tambah", "Edit", atau "Hapus" pada antarmuka pengguna Nakes.

## 4. STANDARISASI KOMPONEN (UI ATOMS)

Berdasarkan referensi desain, elemen antarmuka harus menggunakan komponen _reusable_:

- **Warna Utama:** Hijau (identik dengan logo SUAKA pada halaman Login dan Sidebar).
- **Button (`<Button />`):** Memiliki varian _Solid Green_ (Simpan/Masuk/Tambah), _Outline Green_ (Batal), dan _Ghost_ (navigasi tabel).
- **Status Badge (`<StatusBadge />`):**
  - **Kondisi Alat:** Hijau (Aktif), Abu-abu (Tidak Aktif), Merah (Error Contact).
  - **Status Prediksi:** Hijau (Normal), Merah (Stress).
- **Layout Utama:** Memiliki Sidebar kiri yang persisten dan Topbar berisi indikator email pengguna serta tombol Logout.

## 5. ALUR KERJA HALAMAN

- **`/login`**: Halaman awal, menggunakan Supabase Auth untuk mencocokkan kredensial staff.
- **`/dashboard`**: Menampilkan ringkasan metrik (Total Penyintas, Perangkat aktif, Staff, Posko).
- **`/penyintas/[id]`**: Menampilkan profil lengkap, status perangkat (_running/calibrating/offline/error_contact_), dan 3 grafik sensor (Heart Rate, EDA, Suhu).
- **`/penyintas/form`**: Form pengelolaan data administratif penyintas (termasuk Alamat Tinggal Saat Ini, Kontak Darurat, dan Penugasan Posko).

## 5. DESIGN TOKENS & STYLING GUIDELINES (TAILWIND BASE)

### Typography

- **Font Family:** `Kumbh Sans` (Wajib ditambahkan ke `tailwind.config.ts` dan di-load via `next/font/google`).
- **Table Header:** Ukuran 14px (`text-sm`), ketebalan Semibold 600 (`font-semibold`), warna `#1D2939`.
- **Table Body:** Ukuran 16px (`text-base`), ketebalan Regular 400 (`font-normal`), warna `#1D2939`.

### Color Palette (Hex Codes)

- **Primary / Brand:** `#4CAF4F` (Hijau Utama - digunakan untuk tombol Simpan, Filter, dan _background_ header logo).
- **Text Base / Dark:** `#263238` (Hitam/Abu-abu gelap untuk teks dominan).
- **Error / Stress:** `#E53835` (Merah - digunakan untuk tombol destruktif).
- **Info / Link:** `#2194F3` (Biru).
- **White / Background:** `#FFFFFF` (Putih).
- **Borders:** `#D0D5DD` (Border luar komponen/tabel) dan `#EAECF0` (Border pembatas antar baris tabel).

### Status Badge (Pembaruan: Status Kalibrasi Dihapus)

Komponen `<StatusBadge />` sekarang lebih sederhana dan wajib menggunakan perpaduan warna berikut:

- **Aktif / Normal:** Background `#C8E6C9`, Text `#1D2939`.
- **Stress:** Background `#FF7C79`, Text `#1D2939`.
- **Tidak Aktif:** Background `#F5F7FA`, Text `#1D2939`.

### Table Component Constraints

- **Container:** Border radius 12px (`rounded-xl`), border `1px solid #D0D5DD`, background `#FFFFFF`.
- **Header Cell (`<th>`):** Padding vertikal 12px, horizontal 24px (`py-3 px-6`). Border bawah `1px solid #D0D5DD`.
- **Body Cell (`<td>`):** Padding vertikal 16px, horizontal 24px (`py-4 px-6`). Border bawah `1px solid #EAECF0`.
- **Action Button (Mata/Eye):** Ikon menggunakan Lucide Icons, dibungkus dalam _container_ dengan _gap_ 24px (`gap-6`).

## 6. DESIGN TOKENS & COMPONENT SPECS (PIXEL-PERFECT GUIDELINES)

### A. Typography System

Konfigurasi `tailwind.config.ts` wajib memuat dua jenis font:

- **Font Utama (Form, Tabel, Detail, Grafik):** `Kumbh Sans`[cite: 1, 3, 9].
- **Font Angka/Statistik (Dashboard Cards):** `Inter`[cite: 2].

### B. Color Palette (Hex Codes)

- **Primary / Brand:** `#4CAF4F` (Digunakan untuk Button, Active Filter, Baterai)
- **Secondary Blue / Info:** `#2194F3` (Digunakan untuk teks "Lihat Semua")
- **Chart Line:** `#4975BC` (Garis grafik sensor)[cite: 3]
- **Battery Fill:** `#34C759` (Warna indikator isi baterai)[cite: 3]
- **Text Main / Headings:** `#1D2939` atau `#000000`
- **Text Muted / Subtitle:** `#7A7A7A` atau `#98A2B3`
- **Borders & Dividers:** `#D0D5DD` (Luar komponen), `#EAECF0` (Dalam komponen/tabel), `#D0D5DC` (Card Detail)
- **Backgrounds:** `#FFFFFF` (Base), `#F2F2F2` (Mini card border)

### C. Komponen StatCard Dashboard (Total Penyintas, Perangkat, Staff)

- **Container Utama:** Padding 28px (`p-7`), Gap 36px/12px, Background `#FFFFFF`, Border radius 12px (`rounded-xl`), Border `1px solid #D0D5DD`[cite: 2].
- **Header Card:** Teks judul berukuran 14px, `Inter Semibold (600)`, warna `#7A7A7A`, letter-spacing `-0.5px`. Teks "Lihat Semua" berwarna `#2194F3`.
- **Angka Utama:** Ukuran raksasa 48px (`text-5xl`), `Inter Medium (500)`, warna `#242424`, letter-spacing `-2px`[cite: 2].
- **Mini-Card/Badge Status:** Border radius 8px (`rounded-lg`), Border `1px solid #F2F2F2`, padding 12px. Indikator dot berukuran 6x6px (Merah `#E53835` / Hijau `#4CAF4F`). Angka dalam mini card berukuran 24px (`text-2xl`), `Inter Medium (500)`.

### D. Komponen Form Input (Tambah/Edit)

- **Container Form:** Padding 24px (`p-6`), Background `#FFFFFF`, Border radius 12px (`rounded-xl`), Border `1px solid #EAECF0`[cite: 1].
- **Judul Label Form:** Ukuran 14px, `Kumbh Sans Semibold (600)`, warna `#1D2939`.
- **Input Field:** Tinggi pasti 48px (`h-12`), Padding dalam `12px 16px` (`py-3 px-4`), Border radius 8px (`rounded-lg`), Border `1px solid #D0D5DD`[cite: 1]. Teks _placeholder_ berukuran 14px, `Regular (400)`, warna `#98A2B3`.

### E. Komponen Card Detail Penyintas (Profil & Kondisi Alat)

- **Container Detail:** Padding 24px (`p-6`), Gap 16px, Border radius 12px (`rounded-xl`), Border `1px solid #D0D5DC`[cite: 3].
- **Label Field (Cth: "Nama Lengkap", "Status Perangkat"):** Ukuran 12px (`text-xs`), `Kumbh Sans Semibold (600)`, _Uppercase_, letter-spacing `0.4px`, warna `#7A7A7A`[cite: 3].
- **Value Field:** Ukuran 16px (`text-base`), `Kumbh Sans Regular (400)`, warna `#1D293D`[cite: 3].
- **Progress Bar Baterai:** Tinggi 8px (`h-2`), rounded 4px, background dasar `#EAECF0`, isi bar hijau `#34C759`[cite: 3].

### F. Komponen Grafik Sensor (SensorChart)

- **Warna Garis Chart (Line):** `#4975BC`.
- **Warna Grid Chart:** `#CCCCCC`.
- **Teks Sumbu (Axis X/Y):** Ukuran 12px (`text-xs`), `Inter Regular (400)`.
- **Tombol Filter Waktu (1 Jam, 6 Jam, 24 Jam):**
  - **Inaktif:** Padding `8px 12px`, border radius 8px, border `1px solid #D0D5DC`, teks warna `#7A7A7A`[cite: 3].
  - **Aktif:** Background `#4CAF4F`, teks warna `#FFFFFF`, tanpa border[cite: 3].
