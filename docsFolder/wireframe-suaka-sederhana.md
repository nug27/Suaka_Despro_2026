# WIREFRAME SUAKA — V4 (2 ROLE: NAKES & ADMIN)

---

## 1. AKTOR

- **Penyintas** — pemakai gelang, tidak login, tidak berinteraksi dengan aplikasi.
- **Nakes** — memantau Penyintas: lihat dashboard, detail, riwayat, status alat. **Read-only, dan dibatasi hanya ke Penyintas yang di-assign ke dia** (`survivors.assigned_staff_id`).
- **Admin** — semua hak Nakes tanpa batasan assignment, ditambah kelola akun staf, data Penyintas, data posko, dan pairing perangkat.

Pembeda role disimpan di `posko_staff.role` (`'admin'` / `'nakes'`), login pakai `posko_staff.email` via Supabase Auth.

---

## 2. DAFTAR HALAMAN (8 HALAMAN INTI)

| Kode    | Nama Halaman               | Role         |
| ------- | -------------------------- | ------------ |
| P01     | Login                      | Semua        |
| P02     | Ringkasan (Dashboard)      | Nakes, Admin |
| P03     | Detail Penyintas           | Nakes, Admin |
| P04     | Manajemen Penyintas        | Admin        |
| P05     | Manajemen Perangkat        | Admin        |
| P06     | Manajemen Staf             | Admin        |
| P07     | Profil & Preferensi        | Semua        |
| **P08** | **Manajemen Posko (BARU)** | **Admin**    |

---

## 3. P01 — LOGIN

**Isi:** email (`posko_staff.email`), kata sandi — otentikasi via Supabase Auth.
**Aksi:** masuk.
**Aturan:** field kosong → pesan di bawah field; kredensial salah → pesan netral (tidak membocorkan akun terdaftar); setelah login sukses, sistem resolve `auth.uid()` → `posko_staff` untuk baca `role` dan `posko_id`, menentukan menu yang tampil dan scope data yang bisa diakses.

---

## 4. P02 — RINGKASAN (DASHBOARD)

**Tujuan:** Nakes/Admin langsung tahu siapa yang perlu perhatian.

**Isi:**

- Kartu ringkas jumlah: Total Penyintas, Anomali, Normal, Kalibrasi, Kontak bermasalah, Offline.
  - **Untuk Nakes:** angka ini dihitung hanya dari Penyintas yang di-assign ke dia.
  - **Untuk Admin:** angka ini global (bisa difilter per posko — lihat filter baru di bawah).
- Pencarian nama/lokasi kamp, filter status, **filter posko (BARU, khusus Admin — Nakes otomatis ter-scope ke posko tugasnya)**.
- Daftar Penyintas: nama, **posko**, status badge, baterai, waktu sinkron terakhir.

**Status badge** (dipetakan dari `devices.current_status` + `telemetry_logs.stress_prediction`):

| Badge                                    | Kondisi                                                    |
| ---------------------------------------- | ---------------------------------------------------------- |
| Normal                                   | `current_status='running'` & `stress_prediction=0`         |
| Anomali (indikasi beban kognitif tinggi) | `current_status='running'` & `stress_prediction=1`         |
| Kalibrasi                                | `current_status='calibrating'` (haptic OFF, prediksi NULL) |
| Kontak sensor bermasalah                 | `current_status='error_contact'`                           |
| Offline                                  | `is_online=false` atau `current_status='offline'`          |

**Aksi:** klik baris → buka P03. Baris berstatus Anomali selalu diurutkan paling atas.
**Aturan:** jika data terakhir >3 detik padahal seharusnya `running`, tampilkan label "data tertunda", bukan langsung dianggap offline. Data yang ditampilkan ke Nakes wajib sudah difilter di level query (RLS), bukan difilter di frontend saja.

---

## 5. P03 — DETAIL PENYINTAS

**Tujuan:** Melihat profil, riwayat sinyal, dan kondisi alat satu Penyintas sekaligus.

**Isi dibagi 4 blok:**

1. **Profil** — nama (kode/inisial atau nama lengkap sesuai kebijakan tim), gender, tanggal lahir, **alamat tinggal saat ini**, posko, Nakes terkait (`assigned_staff_id`), MAC address device.
2. **Kontak Darurat (BARU)** — nama, hubungan, nomor telepon. Ditampilkan sebagai blok terpisah supaya cepat diakses saat follow-up darurat.
3. **Rekaman/Riwayat** (`telemetry_logs`) — grafik `avg_hr_bpm`, `avg_eda_us`, `avg_temp_c`, dan `stress_prediction` per waktu, dengan filter rentang (1 jam/6 jam/24 jam). Tooltip: timestamp (`recorded_at`), nilai mentah, prediksi, `model_version`. Periode `stress_prediction IS NULL` ditandai sebagai "Kalibrasi", bukan digambar sebagai 0.
4. **Kondisi Alat** (`devices`) — status perangkat, persentase baterai, status online, `last_sync`, riwayat jumlah `haptic_events` dalam 24 jam terakhir.

**Aksi:** Admin punya tombol tambahan "Kelola Penyintas Ini" → buka form edit di P04. Nakes read-only penuh.
**Aturan:** selalu tampilkan catatan "indikasi fisiologis, bukan diagnosis — perlu tinjauan langsung Nakes" di blok status. Nakes hanya bisa membuka halaman ini untuk Penyintas yang di-assign ke dia — akses ke Penyintas lain wajib ditolak di level RLS, bukan cuma disembunyikan di UI.

---

## 6. P04 — MANAJEMEN PENYINTAS (ADMIN)

**Isi:** daftar Penyintas (nama, posko, Nakes terkait, device terpasang).

**Form tambah/edit Penyintas:**

- Nama lengkap
- Gender (dropdown: Laki-laki / Perempuan)
- Tanggal lahir (date picker)
- **Alamat tinggal saat ini** (text area, single field — bukan breakdown wilayah; catatan kecil di UI: "isi lokasi tempat Penyintas tinggal sekarang, update jika berpindah")
- Posko (dropdown dari table `posko`)
- Nakes terkait (dropdown dari `posko_staff` role='nakes', **difilter ke posko yang sama** dengan Penyintas)
- Kontak darurat: nama, hubungan (dropdown: orang tua / saudara kandung / kerabat / teman / lainnya), nomor telepon

**Aksi:** tambah, edit, hapus Penyintas; assign Nakes terkait.
**Aturan:** nama lengkap boleh diisi data real untuk keperluan administratif/case management — tetap dijaga lewat RLS scoping (Nakes hanya lihat yang di-assign ke dia), bukan lewat anonimisasi data.

---

## 7. P05 — MANAJEMEN PERANGKAT (ADMIN)

**Isi:** daftar device (MAC address, **posko**, Penyintas terpasang, status, baterai, online).

**BARU — Indikator Ketersediaan:**

- Badge "Tersedia" untuk device dengan `posko_id` terisi tapi `survivor_id` kosong (inventori nganggur di posko tersebut).
- Ringkasan per posko: total device, terpasang, tersedia — membantu identifikasi posko yang kehabisan alat.

**Aksi:** pasangkan/lepas pasangan device ke Penyintas (update `devices.survivor_id`), pindahkan device antar posko (update `devices.posko_id`), lihat log `haptic_events` per device.

---

## 8. P06 — MANAJEMEN STAF (ADMIN)

**Isi:** daftar staf posko (nama, role, posko tugas, kontak).

**Form tambah/edit Staf:**

- Nama lengkap
- Email (untuk login — akan membuat akun Supabase Auth terkait)
- Role (dropdown fixed: Admin / Nakes)
- Nomor telepon
- Alamat tinggal (text area, single field)
- Posko tugas (dropdown dari table `posko`)

**Aksi:** tambah, edit, nonaktifkan staf.
**Aturan:** perubahan role memengaruhi hak akses secara langsung (di-enforce via RLS, bukan cuma UI) — perlu re-login atau refresh session setelah perubahan role untuk berlaku efektif.

---

## 9. P07 — PROFIL & PREFERENSI (SEMUA ROLE)

**Isi:** nama, role, posko tugas, kontak, alamat, preferensi (zona waktu, notifikasi, bahasa).
**Aksi:** ubah kata sandi, keluar.

---

## 10. P08 — MANAJEMEN POSKO (ADMIN) — BARU

**Tujuan:** Kelola data lokasi pengungsian sebagai basis scoping Nakes dan tracking inventori perangkat.

**Isi:** daftar posko (nama, alamat, koordinator, hotline), dengan ringkasan per baris: jumlah Nakes bertugas, jumlah Penyintas terdaftar, jumlah device (total/terpasang/tersedia).

**Form tambah/edit Posko:**

- Nama posko
- Alamat (text area, single field)
- Koordinator (dropdown dari `posko_staff`)
- Hotline/nomor telepon

**Aksi:** tambah, edit, hapus posko.
**Aturan:** posko yang masih punya Penyintas/Staff/Device terkait tidak bisa dihapus langsung — tampilkan pesan "pindahkan data terkait terlebih dahulu" (konsisten dengan `ON DELETE SET NULL` di schema, supaya tidak ada data master yang tiba-tiba kehilangan referensi lokasi tanpa sepengetahuan Admin).

---

## 11. USER ACCESS MATRIX

| Fitur                              | Nakes                                  | Admin         |
| ---------------------------------- | -------------------------------------- | ------------- |
| Lihat profil sendiri               | Boleh                                  | Boleh         |
| Lihat Ringkasan & Detail Penyintas | **Boleh, hanya yang di-assign ke dia** | Boleh (semua) |
| Lihat log haptic events            | Boleh (read-only, scoped)              | Boleh         |
| Kelola data Penyintas              | Tidak                                  | Boleh         |
| Kelola Perangkat                   | Tidak                                  | Boleh         |
| Kelola Staf                        | Tidak                                  | Boleh         |
| Kelola Posko                       | Tidak                                  | Boleh         |

---

## 12. STATE DATA (BERLAKU DI SEMUA HALAMAN)

- **loading** — skeleton, jangan tampilkan 0 sebagai data asli.
- **calibrating** — haptic OFF, prediksi NULL, jangan ditampilkan sebagai Normal.
- **error_contact** — tampilkan pesan "kontak sensor perlu diperiksa".
- **offline** — tampilkan `last_sync`, jangan disamarkan sebagai Normal.
- **stale** — data >3 detik saat seharusnya running → label "data tertunda".
- **error** — pesan gagal memuat + tombol coba lagi.
- **unauthorized (BARU)** — kalau Nakes mencoba akses data di luar assignment-nya (misal lewat URL langsung), tampilkan pesan akses ditolak, bukan data kosong yang membingungkan.

---

## 13. ACCEPTANCE CRITERIA

1. Nakes & Admin login (email + password) dan melihat menu sesuai role.
2. Ringkasan menampilkan Anomali paling menonjol di atas daftar.
3. Detail Penyintas menampilkan profil, kontak darurat, rekaman, dan kondisi alat dalam satu halaman.
4. Status Kalibrasi/Kontak Bermasalah tidak pernah tampil sebagai Normal.
5. Dashboard update near real-time tanpa refresh manual (WebSocket).
6. Hanya Admin yang bisa ubah data master Penyintas/Perangkat/Staf/Posko.
7. Tidak ada istilah diagnostik/klinis di UI mana pun.
8. Haptic grounding cue tetap jalan di edge walau dashboard/cloud offline.
9. Data hasil sinkronisasi ulang tetap terurut waktu di grafik Rekaman.
10. Baterai/koneksi/status kontak sensor terlihat terpisah dari data fisiologis.
11. **(BARU)** Nakes tidak bisa melihat atau mengakses data Penyintas yang bukan tanggung jawabnya, baik lewat UI normal maupun akses langsung ke URL/API — divalidasi lewat RLS, bukan hanya UI hiding.
12. **(BARU)** Admin bisa melihat ringkasan jumlah Nakes/Penyintas/Device per posko dari halaman Manajemen Posko.
