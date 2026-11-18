# CLAUDE.md: Sensor Evidence Lab (baca ini dulu)

Folder ini berisi **eksperimen investigasi sensor SUAKA**. Folder ini hidup di branch orphan
`experiment/sensor-evidence` yang **tidak berbagi riwayat** dengan `main` atau branch kerja tim.
Tujuannya mengumpulkan bukti empiris (pin → register mentah → satuan fisik → output akhir) untuk
menjawab kenapa pembacaan sensor janggal, lalu memberi saran perbaikan ke tim.

## Aturan (wajib)

1. **Jangan pernah merge branch ini ke `main` / `firmware` / branch tim lain**, dan jangan menyalin
   file dari sini ke sana tanpa diminta pemilik. Branch ini sengaja independen.
2. **Commit hanya ke branch `experiment/sensor-evidence`.** Di laptop pemilik, branch ini di-checkout
   sebagai git worktree terpisah: `C:\Tugas Rafly\SUAKA_experiment_branch`. Repo utama ada di
   `C:\Tugas Rafly\SUAKA` (branch `firmware`, berisi pekerjaan tim). Jangan ubah repo utama untuk
   urusan eksperimen.
3. **GUI Python (`suaka_hw_logger/gui/...`) tidak termasuk dan tidak boleh ditambahkan ke sini.**
   Pemilik tidak mau GUI itu di-push. Alat kerja eksperimen ini adalah menu di `pio device monitor` +
   `tools/*.py`.
4. **Bukti dulu, klaim belakangan.** Setiap kesimpulan harus menunjuk ke data (`sessions/`,
   `analyses/`, `logs/`) atau ke baris kode. Kalau koreksi diri ditemukan (contoh: E11 soal PI),
   tulis koreksinya secara eksplisit di `INVESTIGASI.md`, jangan diam-diam diubah.
5. **Update `INVESTIGASI.md` setiap ada data baru**: tabel hipotesis, bukti (E-nomor berurutan), dan
   tabel "Log sesi".
6. Data besar yang bisa dibuat ulang (`wide/`, `evidence_long.csv`, salinan CSV mentah) **tidak
   di-commit** (lihat `.gitignore`). Simpan laporan, gambar, `table_*.csv`, `findings.json`, dan log
   serial kecil.
7. Jangan commit kredensial. Catatan: branch tim `origin/masih_error` punya
   `edge_firmware/suaka_hw_logger_ai/include/secrets.h` berisi SSID/password WiFi. Sudah dilaporkan ke
   pemilik; jangan disalin ke sini.
8. Bahasa dokumentasi: Indonesia. Pemilik suka jawaban singkat, padat, dan to the point.

## Lingkungan laptop pemilik (Windows)

- Python: **`py -3.13`** (scipy, pandas, matplotlib, pyserial tersedia). `python` di PATH adalah
  Python 3.8 bawaan ETAP dengan matplotlib lama, jangan dipakai.
- PlatformIO: perintah `pio` tersedia lewat shim di `C:\Users\acerr\.local\bin` (`pio.cmd` + skrip sh)
  yang meneruskan ke `%USERPROFILE%\.platformio\penv\Scripts\pio.exe`.
- Board: XIAO ESP32-S3 Plus (PSRAM 8 MB) di **COM7** (USB Serial/JTAG, VID 0x303A).
- **Hanya satu program boleh membuka COM7.** Membuka port bisa me-reset board (DTR/RTS). GUI logger +
  pio monitor bersamaan menyebabkan reboot loop (terbukti 2026-11-18, E13/E14).
- Upload: `pio run -t upload --upload-port COM7`. Error `OSError(22 ... 433)` **setelah**
  `Hash of data verified` = normal (USB re-enumerasi saat reset watchdog), upload sukses.
- **Cabut USB sebelum memasang kabel.** Memasang kabel saat menyala menyebabkan reset.

## Brief proyek & pertanyaan awal (2026-11-18)

SUAKA = wearable biofeedback (PPG MAX30102, MPU6050, SHT31, GSR Grove, INA219 untuk SOC baterai,
motor haptik) di XIAO ESP32-S3, plus model AI deteksi stres. Keluhan pemilik:
1. HR MAX30102 terbaca **140-160 bpm** saat istirahat, padahal 2 smartwatch membaca 90-100. Angka itu
   berasal dari **firmware teman**: `origin/masih_error`, `edge_firmware/suaka_sensor_ai/src/main.cpp`.
2. Suhu SHT31 janggal, GSR dicurigai belum benar.
3. INA219 / SOC baterai belum bekerja.

## Hasil sementara (detail & bukti: INVESTIGASI.md)

| Topik | Status | Inti |
|---|---|---|
| Sensor MAX30102 | ✅ sehat | 5 log asli: HR rujukan saat istirahat 81-95 bpm (cocok smartwatch). Jari terdeteksi, FIFO kontinu |
| Algoritma HR firmware teman (SparkFun `checkForBeat`) | ❌ penyebab HR tinggi | Detak palsu dari zero-crossing; 13-16 % detak ≥140 bpm; HR window = mean bpm → bias +2.5..21 bpm vs rujukan. Rata-rata 140-160 **belum** tereproduksi (butuh log `@BEAT/@WIN` asli + smartwatch) |
| Pipeline AI `suaka_flash_check` / `train_baseline_rf.py` | ❌ overestimate | `find_peaks` tanpa prominence; +4..32 bpm. Juga pakai pin salah (8/9 vs PCB 5/6) + simulator diam-diam |
| Kualitas sinyal PPG | ⚠️ artefak | PI rendah (0.1-0.2 %) **bukan** masalah (koreksi E11). Yang merusak: artefak kontak/tekanan/gerak; hanya 4-92 % window 10 s yang "baik" |
| INA219 | ❌ wiring | Terbukti di hardware: chip reset tiap bus I2C diam ≥1 ms → **VCC belum ke 3V3**. Bus 3.18-3.30 V tanpa baterai → VIN- kemungkinan ke rail 3V3. Arus 0 (tidak ada arus lewat shunt) |
| GSR | ⏸ belum bisa diuji | Probe/elektroda belum dipasang (D0 mentok 3205 mV). Log lama: konstan ~1.9 V = rangkaian terbuka |
| SHT31 | ⚠️ posisi | 31.6-34.6 °C, RH 57-89 % = campuran kulit + udara lembap; bukan rusak |
| MPU6050 | ⚠️ kalibrasi | Bias gyro x ≈ −8.4 °/s stabil; offset accel ±5 % |
| Motor D8 | ⏸ belum disolder | Pad terbaca HIGH saat OFF, cek ulang setelah motor terpasang |

## Isi folder

| Path | Isi |
|---|---|
| `INVESTIGASI.md` | Dokumen hidup: hipotesis H1-H9, bukti E1-E14, data yang dibutuhkan, log sesi |
| `README.md` | Cara pakai lengkap (menu firmware, command, format CSV, gate kualitas) |
| `src/main.cpp`, `platformio.ini` | Firmware bukti (menu di serial monitor, data mentah di PSRAM lalu di-dump) |
| `tools/analyze_evidence.py` | Analyzer: log pio / TSV / CSV `suaka_hw_logger` / log `@...` firmware teman → `REPORT.md` dkk |
| `tools/hr_methods.py` | Semua metode HR + gate kualitas (port 1:1 firmware teman & pipeline AI) |
| `tools/compare_hr_methods.py` | Perbandingan metode HR per window pada CSV `suaka_hw_logger` |
| `tools/evidence_logger.py` | Alternatif perekam otomatis (tanpa pio monitor) |
| `tools/replicate_flash_check_sim.py` | Uji hipotesis simulator `suaka_flash_check` (E4) |
| `analyses/2026-11-18_hr_firmware_teman/` | Audit HR firmware teman pada 5 log asli (+ gambar, CSV) |
| `sessions/hwlogger_suaka_*` | Baseline regresi: 5 log asli teman (sumber: `origin/masih_error`, `edge_firmware/feasibility/logs/`) dianalisis ulang |
| `logs/device-monitor-*.log` | Log serial hardware 2026-11-18 (diag pertama, bug scan I2C, reboot loop 2 program) |

## Langkah berikutnya (prioritas)

1. Pemilik: sambungkan **VCC INA219 → 3V3**, cek VIN- tidak nyambung ke 3V3 → `diag` harus
   `INA219 idle : OK`. Lalu baterai: **+bat → VIN-**, **VIN+ → BAT+ XIAO**, **−bat → GND** → `bus=`
   sama dengan multimeter.
2. Sesi hardware penuh (panduan di README): `cfg teman` → `1` idle → `2` finger (ketik HR jam selama tes)
   → `6` ledsweep → `8` accel6 → `9` motion → `4` skin. Setelah motor & probe GSR ada: `3`, `7 100k,1M`.
3. Rekam **firmware teman** (`suaka_sensor_ai`) dengan `pio device monitor -f time -f log2file` +
   smartwatch, analisis dengan `analyze_evidence.py <log>` (bagian "Firmware teman") untuk memastikan
   asal angka 140-160.
4. Usulan perbaikan ke tim (belum dikerjakan, butuh persetujuan pemilik): ganti `checkForBeat` dengan
   BPF 0.7-3.5 Hz + prominence/autokorelasi + median RR + gate kualitas; samakan di training.

## Cara memulai sesi kerja baru (untuk agent)

```powershell
cd "C:\Tugas Rafly\SUAKA_experiment_branch"     # worktree branch eksperimen
git status; git log --oneline -5
cd sensor_evidence_lab
py -3.13 tools\analyze_evidence.py <log>          # analisis data baru
```
Kalau worktree belum ada di mesin lain:
`git fetch origin && git worktree add ..\SUAKA_experiment_branch experiment/sensor-evidence`.
