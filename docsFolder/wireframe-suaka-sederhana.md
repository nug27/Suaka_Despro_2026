# WIREFRAME SUAKA 
---

## 1. AKTOR

- **Penyintas** — pemakai gelang, tidak login, tidak berinteraksi dengan aplikasi.
- **Nakes** — memantau Penyintas: lihat dashboard, detail, riwayat, status alat. Read-only terhadap data master.
- **Admin** — semua hak Nakes, ditambah kelola akun staf, data Penyintas, dan pairing perangkat.

Pembeda role disimpan di `posko_staff.role` (`'admin'` / `'nakes'`).

---

## 2. DAFTAR HALAMAN (6 HALAMAN INTI)

| Kode | Nama Halaman | Role |
|---|---|---|
| P01 | Login | Semua |
| P02 | Ringkasan (Dashboard) | Nakes, Admin |
| P03 | Detail Penyintas | Nakes, Admin |
| P04 | Manajemen Penyintas | Admin |
| P05 | Manajemen Perangkat | Admin |
| P06 | Manajemen Staf | Admin |
| P07 | Profil & Preferensi | Semua |

---

## 3. P01 — LOGIN

**Isi:** email/ID staf, kata sandi.
**Aksi:** masuk.
**Aturan:** field kosong → pesan di bawah field; kredensial salah → pesan netral (tidak membocorkan akun terdaftar); setelah login sukses, sistem baca `posko_staff.role` untuk menentukan menu yang tampil.

---

## 4. P02 — RINGKASAN (DASHBOARD)

**Tujuan:** Nakes/Admin langsung tahu siapa yang perlu perhatian.

**Isi:**
- Kartu ringkas jumlah: Total Penyintas, Anomali, Normal, Kalibrasi, Kontak bermasalah, Offline.
- Pencarian nama/lokasi kamp, filter status.
- Daftar Penyintas: nama, lokasi kamp, status badge, baterai, waktu sinkron terakhir.

**Status badge** (dipetakan dari `devices.current_status` + `telemetry_logs.stress_prediction`):

| Badge | Kondisi |
|---|---|
| Normal | `current_status='running'` & `stress_prediction=0` |
| Anomali (indikasi beban kognitif tinggi) | `current_status='running'` & `stress_prediction=1` |
| Kalibrasi | `current_status='calibrating'` (haptic OFF, prediksi NULL) |
| Kontak sensor bermasalah | `current_status='error_contact'` |
| Offline | `is_online=false` atau `current_status='offline'` |

**Aksi:** klik baris → buka P03. Baris berstatus Anomali selalu diurutkan paling atas.
**Aturan:** jika data terakhir >3 detik padahal seharusnya `running`, tampilkan label "data tertunda", bukan langsung dianggap offline.

---

## 5. P03 — DETAIL PENYINTAS

**Tujuan:** Melihat profil, riwayat sinyal, dan kondisi alat satu Penyintas sekaligus.

**Isi dibagi 3 blok:**

1. **Profil** — nama (kode/inisial), lokasi kamp, Nakes terkait (`assigned_staff_id`), MAC address device.
2. **Rekaman/Riwayat** (`telemetry_logs`) — grafik `avg_hr_bpm`, `avg_eda_us`, `avg_temp_c`, dan `stress_prediction` per waktu, dengan filter rentang (1 jam/6 jam/24 jam). Tooltip: timestamp (`recorded_at`), nilai mentah, prediksi, `model_version`. Periode `stress_prediction IS NULL` ditandai sebagai "Kalibrasi", bukan digambar sebagai 0.
3. **Kondisi Alat** (`devices`) — status perangkat, persentase baterai, status online, `last_sync`, riwayat jumlah `haptic_events` dalam 24 jam terakhir.

**Aksi:** Admin punya tombol tambahan "Kelola Penyintas Ini" → buka form edit di P04. Nakes read-only penuh.
**Aturan:** selalu tampilkan catatan "indikasi fisiologis, bukan diagnosis — perlu tinjauan langsung Nakes" di blok status.

---

## 6. P04 — MANAJEMEN PENYINTAS (ADMIN)

**Isi:** daftar Penyintas (nama, lokasi kamp, Nakes terkait, device terpasang).
**Aksi:** tambah, edit, hapus Penyintas; assign Nakes terkait (dropdown dari `posko_staff` role='nakes').
**Aturan:** nama disarankan pakai kode/inisial, bukan nama asli, sesuai catatan etika di skema `survivors`.

---

## 7. P05 — MANAJEMEN PERANGKAT (ADMIN)

**Isi:** daftar device (MAC address, Penyintas terpasang, status, baterai, online).
**Aksi:** pasangkan/lepas pasangan device ke Penyintas (update `devices.survivor_id`), lihat log `haptic_events` per device.

---

## 8. P06 — MANAJEMEN STAF (ADMIN)

**Isi:** daftar staf posko (nama, role, kontak).
**Aksi:** tambah, edit, nonaktifkan staf.

---

## 9. P07 — PROFIL & PREFERENSI (SEMUA ROLE)

**Isi:** nama, role, kontak.
**Aksi:** ubah kata sandi, keluar.

---

## 10. USER ACCESS MATRIX

| Fitur | Nakes | Admin |
|---|---|---|
| Lihat profil sendiri | Boleh | Boleh |
| Lihat Ringkasan & Detail Penyintas | Boleh | Boleh |
| Lihat log haptic events | Boleh (read-only) | Boleh |
| Kelola data Penyintas | Tidak | Boleh |
| Kelola Perangkat | Tidak | Boleh |
| Kelola Staf | Tidak | Boleh |

---

## 11. STATE DATA (BERLAKU DI SEMUA HALAMAN)

- **loading** — skeleton, jangan tampilkan 0 sebagai data asli.
- **calibrating** — haptic OFF, prediksi NULL, jangan ditampilkan sebagai Normal.
- **error_contact** — tampilkan pesan "kontak sensor perlu diperiksa".
- **offline** — tampilkan `last_sync`, jangan disamarkan sebagai Normal.
- **stale** — data >3 detik saat seharusnya running → label "data tertunda".
- **error** — pesan gagal memuat + tombol coba lagi.

---

## 12. ACCEPTANCE CRITERIA

1. Nakes & Admin login dan melihat menu sesuai role.
2. Ringkasan menampilkan Anomali paling menonjol di atas daftar.
3. Detail Penyintas menampilkan profil, rekaman, dan kondisi alat dalam satu halaman.
4. Status Kalibrasi/Kontak Bermasalah tidak pernah tampil sebagai Normal.
5. Dashboard update near real-time tanpa refresh manual (WebSocket).
6. Hanya Admin yang bisa ubah data master Penyintas/Perangkat/Staf.
7. Tidak ada istilah diagnostik/klinis di UI mana pun.
8. Haptic grounding cue tetap jalan di edge walau dashboard/cloud offline.
9. Data hasil sinkronisasi ulang tetap terurut waktu di grafik Rekaman.
10. Baterai/koneksi/status kontak sensor terlihat terpisah dari data fisiologis.