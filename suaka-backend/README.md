# SUAKA Backend Service

## Login dan hak akses

`POST /api/auth/login` mengembalikan token sesi acak. Kirim `Authorization: Bearer <token>` untuk endpoint data `/api/*`. `GET /api/auth/me` mengembalikan profil dan role dari database; `POST /api/auth/logout` mencabut sesi.

Nakes dapat melihat staf dan posko. Penambahan, perubahan, penghapusan staf/posko, endpoint setup, dan semua endpoint transfer hanya untuk admin. Role dan hash kata sandi diperiksa kembali dari database pada setiap request yang memerlukan sesi.

Sesi berlaku 8 jam dan disimpan dalam proses backend, sehingga restart backend mengharuskan login ulang. Gunakan penyimpanan sesi bersama sebelum menjalankan beberapa instance backend.

## Transfer PostgreSQL lokal ke Supabase

Buka menu **Transfer Data** (`/transfer`) pada `suaka-software`. Isi email dan password admin lokal, periksa jumlah data, lalu konfirmasi transfer.

Backend membaca PostgreSQL dari `PG_HOST`, `PG_PORT`, `PG_USER`, `PG_PASSWORD`, dan `PG_DATABASE`. Atur tujuan hanya di `suaka-backend/.env.local`:

```env
SUPABASE_URL=https://hvsijtjpjfwwwlpfoktw.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
```

Restart backend setelah mengubah environment. Anon key tidak diperlukan untuk transfer. Jangan menaruh service key di frontend atau variabel `NEXT_PUBLIC_*`.

Endpoint `POST /api/transfer/preview` dan `POST /api/transfer/run` memerlukan token sesi admin dan JSON `email` serta `password` milik admin yang sedang login. Endpoint run juga memerlukan `confirm: true`. Gunakan HTTPS jika frontend/backend diakses melalui jaringan.

Siapkan enam tabel public pada Supabase sesuai `database.sql`: posko, posko_staff, survivors, devices, telemetry_logs, haptic_events. Fitur ini memindahkan data, tidak membuat schema atau akun Supabase Auth. Kolom lokal `password` dan `auth_user_id` pada staff tidak dikirim; identitas cloud yang sudah ada tetap dipertahankan.

Transfer memakai snapshot lokal dan batch 200 baris, upsert berdasarkan ID, lalu memulihkan relasi koordinator setelah staff tersedia. Baris dengan ID sama diperbarui. Data lokal dan baris cloud lain tidak dihapus. Konflik unique email, MAC, atau telemetry_log_id dengan ID berbeda menghentikan proses dan perlu diselesaikan sebelum mencoba ulang.

Transfer cloud tidak atomik: batch yang berhasil tetap tersimpan jika batch berikutnya gagal. Respons menyertakan jumlah baris yang sudah terkirim per tabel; jumlah ini menghitung baris yang diproses, bukan jumlah insert baru. Jalankan ulang setelah memperbaiki error. Hindari perubahan cloud selama transfer. Pengunci transfer berlaku untuk satu proses backend; jalankan hanya satu instance backend untuk operasi ini.

Validasi logika transfer: `node --test src/services/transfer.test.js`.

Backend REST API service untuk ekosistem **SUAKA**, yang berfungsi melayani kebutuhan data aplikasi dashboard frontend (`suaka-software`) sesuai spesifikasi [wireframe-suaka-sederhana.md](../docsFolder/wireframe-suaka-sederhana.md) dan [database.sql](../database.sql).

> **Catatan Alur Data:**
> Ingest data dari perangkat/gelang ESP32 via MQTT ke Supabase ditangani langsung oleh gateway **Node-RED** ([node-red.json](../node-red.json)). Service ini berfokus murni sebagai REST API layer antara frontend dan Supabase.

---

## 🛠️ Persyaratan & Instalasi

Pastikan Node.js (v18+) telah terpasang.

```bash
cd suaka-backend
npm install
```

---

## ⚙️ Konfigurasi Environment (`.env.local`)

File `.env.local` dikonfigurasikan dengan kredensial Supabase:

```env
PORT=5000

# Supabase Credentials
SUPABASE_URL=https://hvsijtjpjfwwwlpfoktw.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...
```

---

## 🚀 Menjalankan Server

### Mode Development (Auto-reload):
```bash
npm run dev
```

### Mode Produksi:
```bash
npm start
```

Server akan aktif di `http://localhost:5000`.

---

## 📡 Daftar Endpoint API

| Method | Endpoint | Deskripsi | Halaman Terkait |
|---|---|---|---|
| `GET` | `/health` | Cek status server | System |
| `POST` | `/api/auth/login` | Login staf & cek role (`admin` / `nakes`) | **P01 Login** |
| `POST` | `/api/posko` | Tambah posko | Manajemen Posko |
| `GET` | `/api/posko/:id` | Detail posko berdasarkan UUID | Edit Posko |
| `PUT` | `/api/posko/:id` | Perbarui kode, alamat, koordinator, dan hotline posko | Edit Posko |
| `GET` | `/api/dashboard` | Ringkasan statistik & daftar penyintas (dengan anomali diprioritaskan paling atas) | **P02 Ringkasan** |
| `GET` | `/api/survivors` | Daftar semua penyintas | **P04 Manajemen Penyintas** |
| `GET` | `/api/survivors/:id` | Detail penyintas + riwayat telemetri (filter 1h/6h/24h) + log haptic | **P03 Detail Penyintas** |
| `POST` | `/api/survivors` | Tambah penyintas baru (Admin) | **P04 Manajemen Penyintas** |
| `PUT` | `/api/survivors/:id` | Edit data penyintas (Admin) | **P04 Manajemen Penyintas** |
| `DELETE` | `/api/survivors/:id` | Hapus data penyintas (Admin) | **P04 Manajemen Penyintas** |
| `GET` | `/api/devices` | Daftar semua perangkat dan status baterai | **P05 Manajemen Perangkat** |
| `POST` | `/api/devices` | Tambah perangkat berdasarkan MAC address, posko, dan penyintas opsional | **P05 Manajemen Perangkat** |
| `GET` | `/api/devices/:id` | Detail perangkat termasuk baterai dari database | **P05 Manajemen Perangkat** |
| `PUT` | `/api/devices/:id` | Edit MAC address, posko, dan pasangan penyintas; perubahan baterai manual ditolak | **P05 Manajemen Perangkat** |
| `POST` | `/api/devices/:id/pair` | Pasangkan / lepas perangkat ke penyintas | **P05 Manajemen Perangkat** |
| `GET` | `/api/devices/:id/haptic-events` | Riwayat trigger getaran haptic grounding | **P05 Manajemen Perangkat** |
| `GET` | `/api/staff` | Daftar staf posko | **P06 Manajemen Staf** |
| `GET` | `/api/staff/:id` | Detail staf berdasarkan UUID untuk form edit | **P06 Manajemen Staf** |
| `POST` | `/api/staff` | Tambah staf posko baru | **P06 Manajemen Staf** |
| `PUT` | `/api/staff/:id` | Update data staf posko | **P06 Manajemen Staf** |
| `DELETE` | `/api/staff/:id` | Hapus staf posko | **P06 Manajemen Staf** |
