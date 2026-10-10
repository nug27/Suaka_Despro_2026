# SUAKA Backend Service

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
| `GET` | `/api/dashboard` | Ringkasan statistik & daftar penyintas (dengan anomali diprioritaskan paling atas) | **P02 Ringkasan** |
| `GET` | `/api/survivors` | Daftar semua penyintas | **P04 Manajemen Penyintas** |
| `GET` | `/api/survivors/:id` | Detail penyintas + riwayat telemetri (filter 1h/6h/24h) + log haptic | **P03 Detail Penyintas** |
| `POST` | `/api/survivors` | Tambah penyintas baru (Admin) | **P04 Manajemen Penyintas** |
| `PUT` | `/api/survivors/:id` | Edit data penyintas (Admin) | **P04 Manajemen Penyintas** |
| `DELETE` | `/api/survivors/:id` | Hapus data penyintas (Admin) | **P04 Manajemen Penyintas** |
| `GET` | `/api/devices` | Daftar semua perangkat dan status baterai | **P05 Manajemen Perangkat** |
| `POST` | `/api/devices/:id/pair` | Pasangkan / lepas perangkat ke penyintas | **P05 Manajemen Perangkat** |
| `GET` | `/api/devices/:id/haptic-events` | Riwayat trigger getaran haptic grounding | **P05 Manajemen Perangkat** |
| `GET` | `/api/staff` | Daftar staf posko | **P06 Manajemen Staf** |
| `POST` | `/api/staff` | Tambah staf posko baru | **P06 Manajemen Staf** |
| `PUT` | `/api/staff/:id` | Update data staf posko | **P06 Manajemen Staf** |
| `DELETE` | `/api/staff/:id` | Hapus staf posko | **P06 Manajemen Staf** |
