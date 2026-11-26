# sensor_evidence_lab: investigasi bukti sensor SUAKA

Folder ini adalah **paket investigasi** untuk menjawab pertanyaan "kenapa pembacaan sensor
SUAKA janggal?" (HR MAX30102 140-160 bpm padahal smartwatch 90-100, suhu SHT31 aneh, GSR,
INA219/SOC belum jalan). Semua bukti dikumpulkan dari level **pin → register mentah →
satuan fisik → output akhir**, lalu dianalisis otomatis.

Mulai baca dari **[INVESTIGASI.md](INVESTIGASI.md)**: isinya hipotesis, bukti, status, dan langkah berikutnya.

## Isi

| Path | Fungsi |
|---|---|
| `src/main.cpp` | Firmware bukti (XIAO ESP32S3). Dump mentah semua sensor tanpa filter/retry/simulator, diagnosa pin & I2C saat boot. |
| `platformio.ini` | Build/upload (`pio run -t upload`). Pin = hasil probe PCB (SDA GPIO5, SCL GPIO6, GSR GPIO1, MOTOR GPIO7). |
| `tools/analyze_evidence.py` | Membaca **log `pio device monitor`**, `raw_serial.tsv`, **CSV lama `suaka_hw_logger`**, dan baris **`@S/@BEAT/@WIN/@RAW/@CFG` firmware teman** (bisa dalam satu log). Membangun **`evidence_long.csv`** (1 CSV, semua tahap), `wide/*.csv`, `table_*.csv`, `findings.json`, `REPORT.md`, `figs/*.png`. |
| `tools/hr_methods.py` | Semua metode HR (dipakai bersama): port 1:1 firmware teman (SparkFun `checkForBeat`), pipeline AI `suaka_flash_check`, rujukan robust & autokorelasi, Welch (info), gate kualitas sinyal. |
| `tools/compare_hr_methods.py` | Bandingkan metode HR per window 60 s pada CSV `suaka_hw_logger` (lihat `analyses/`). |
| `tools/evidence_logger.py` | Alternatif tanpa pio monitor: kirim perintah menu otomatis & rekam ke `raw_serial.tsv`. |
| `tools/replicate_flash_check_sim.py` | Port 1:1 simulator + pipeline HR `suaka_flash_check` untuk uji hipotesis. |
| `sessions/<sesi>/` | Satu folder per sesi: `pio_<tgl>-<jam>` (rekaman firmware ini), `hwlogger_<nama>` (CSV lama diimpor = baseline regresi). |
| `analyses/` | Analisis khusus (mis. audit firmware teman). |

## Cara pakai

> Pakai `py -3.13` (atau 3.12). `python` di PATH laptop ini adalah Python 3.8 bawaan ETAP
> dengan matplotlib lama yang gagal plotting.

### Cara utama: menu di serial monitor PlatformIO (PowerShell)

`pio` dipanggil lewat shim `C:\Users\acerr\.local\bin\pio.cmd` (+ skrip `pio` untuk Git Bash),
yang meneruskan ke `%USERPROFILE%\.platformio\penv\Scripts\pio.exe`. Folder `penv\Scripts`
sengaja tidak dimasukkan ke PATH karena berisi `python.exe`/`pip.exe` milik PlatformIO.
Semua command dijalankan **dari folder `sensor_evidence_lab`** (supaya file log tersimpan di folder ini).

```powershell
cd "<folder clone>\sensor_evidence_lab"

# 1. Flash firmware bukti (board dicolok USB). Port terdeteksi otomatis;
#    kalau ada beberapa port tambahkan: --upload-port COM7
pio run -t upload

# 2. Buka serial monitor. Filter `time, log2file` sudah diset di platformio.ini, jadi semua
#    yang tampil ikut tersimpan ke  sensor_evidence_lab\logs\device-monitor-<yymmdd>-<HHMMSS>.log
pio device monitor
#    Di monitor: ketik  5  lalu ENTER (diag -> idle 30 s -> finger 60 s -> motor 20 s),
#    ikuti instruksi, isi HR smartwatch saat diminta, opsional: room 29.5,60 / vbat 3.95.
#    Ketik help untuk menu. Keluar monitor: Ctrl+C.

# 3. Analisis (otomatis memakai log terbaru di sensor_evidence_lab\logs)
py -3.13 tools\analyze_evidence.py
#    atau log tertentu:  py -3.13 tools\analyze_evidence.py logs\device-monitor-261118-101500.log
#    Hasil: sessions\pio_<tgl>-<jam>\REPORT.md, evidence_long.csv, wide\, figs\, findings.json
```

Upload gagal "Failed to connect"? Tahan tombol **BOOT**, tekan/lepas **RESET**, lepas BOOT,
lalu upload lagi (board masuk bootloader). Setelah upload board di-reset via watchdog.

Muncul `OSError(22, 'A device which does not exist was specified.' ... 433)` + `[FAILED]`
**setelah** `Hash of data verified`? Itu normal: upload sudah sukses, error muncul karena USB board
menghilang sebentar saat reset. Kalau port tidak ketemu, pakai `pio run -t upload --upload-port COM7`.
Pastikan tidak ada serial monitor/GUI lain yang membuka port saat upload (`port is busy`).

Menu firmware (ketik lalu ENTER):

| Perintah | Isi |
|---|---|
| `0` / `diag` | level pin SDA/SCL (pull-up), scan I2C, ID & readback register, uji idle INA219, statistik GSR |
| `1` / `idle [s]` | tanpa kontak (default 30 s) - baseline noise, offset, V_open GSR |
| `2` / `finger [s]` | jari di MAX30102 + elektroda GSR (60 s). **Ketik angka HR smartwatch + ENTER kapan saja selama tes** (mis. `93`) -> tersimpan ber-timestamp |
| `9` / `motion [s]` | seperti finger + gerakan pelan (uji gate gerak) |
| `3` / `motor [s]` | motor ON 5-7 s + pulse 12 s, uji apakah INA219 melihat arus |
| `4` / `skin [s]` | SHT31 ditempel kulit (catat `skint 34.2` dari termometer) |
| `5` / `all` | diag -> idle -> finger -> motor |
| `6` / `ledsweep` | arus LED IR 0x10..0xBF otomatis tiap 8 s, jari diam -> analyzer pilih LED terbaik |
| `7` / `gsrcal 100k,470k,1M` | segmen open + tiap resistor di antara 2 elektroda, ENTER per segmen -> verifikasi rumus GSR |
| `8` / `accel6` | 6 posisi (+Z,-Z,+X,-X,+Y,-Y), ENTER per posisi -> offset & skala accel + bias gyro |
| `cfg logger` / `cfg teman` | konfigurasi MAX30102: logger (`0x27`, LED 7 mA, avg 1) atau **persis firmware teman** (`setup(0x3F,4,2,400,411,16384)`) |
| `led <0-255>` | set arus LED IR manual |
| `hr 95,97` / `src` / `room 29.5,60` / `vbat 3.95` / `skint 34.2` / `note ...` | referensi (di luar tes) |
| `m` / `on` / `off` | motor |

Saat tes: `x` = batal. Tes boleh diulang; analyzer memakai run terakhir, run sebelumnya jadi
`<fase>_try<n>`. Config MAX30102 tiap fase tercatat di penanda `#BEGIN` dan dipakai analyzer
(skala count, rentang DC jari, skala port firmware teman).

### Analisis data yang sudah ada

```powershell
# CSV lama suaka_hw_logger (mis. dari branch origin/masih_error edge_firmware/feasibility/logs/)
git show origin/masih_error:edge_firmware/feasibility/logs/suaka_20261110_112738.csv > C:\temp\a.csv
py -3.13 tools\analyze_evidence.py C:\temp\a.csv          # -> sessions\hwlogger_a\  (tambah --long untuk evidence_long.csv)

# Log serial firmware teman (suaka_sensor_ai, SUAKA_SERIAL_MONITOR=1) yang direkam dengan pio monitor
py -3.13 tools\analyze_evidence.py logs\device-monitor-<tgl>-<jam>.log   # bagian "Firmware teman" di REPORT
```

### Gate kualitas sinyal PPG (`tools/hr_methods.py`)

HR hanya dipercaya pada window berlabel **baik**: skor autokorelasi ≥ 0.5 dan PI 0.05-5 %.
Dikalibrasi pada 28 window PPG asli: window bersih punya r 0.6-0.7 dengan PI cuma 0.1-0.2 %
(DC IR tinggi), sedangkan PI > 5 % selalu artefak. REPORT menampilkan HR per fase dan
**median window 10 s 'baik'** (dipakai untuk kesimpulan), plus fraksi window baik.

### Untuk agent: jembatan serial (`tools/serial_bridge.py`)

Membuka-tutup port me-reset board (setelan `cfg` hilang). Agent menjalankan jembatan sekali di background,
lalu mengirim perintah lewat file:

```bash
py -3.13 tools/serial_bridge.py --port COM7 &          # log -> logs/device-monitor-<tgl>-<jam>.log
echo "cfg teman" > logs/ctl/001.cmd                   # kirim perintah (baris kosong = ENTER)
echo 2 > logs/ctl/002.cmd
py -3.13 tools/serial_bridge.py --wait-end finger      # tunggu #END,finger
touch logs/ctl/STOP                                     # hentikan jembatan
```

### Alternatif: logger Python otomatis

```powershell
py -3.13 tools\evidence_logger.py --label uji1          # interaktif, ENTER per fase
py -3.13 tools\evidence_logger.py --no-prompt --gap 10 --phases idle:30,finger:60,motor:20 `
    --ref-hr 95,97 --ref-src "jam A" --room 29.5,60 --vbat 3.95 --label uji1
```
(Jangan jalankan bersamaan dengan `pio device monitor`: port hanya bisa dibuka satu program.)

## Format `evidence_long.csv`

Satu baris = satu nilai. Kolom:

| Kolom | Arti |
|---|---|
| `host_time` | epoch detik laptop saat baris diterima |
| `dev_t_s` | detik sejak sampel pertama, dari `micros()` di board (jam sampling sebenarnya) |
| `phase` | `boot`, `idle`, `finger`, `motion`, `skin`, `motor`, `ledsweep`, `gsrcal`, `accel6`, `between`, `ref`; impor CSV: `finger`, `finger_b<n>`, `nocontact_b<n>`, `transisi` |
| `module` | `MAX30102`, `MPU6050`, `SHT31`, `INA219`, `GSR`, `ESP32S3`, `BOOT`, `INFO`, `LOGGER`, `REFERENCE` |
| `stage` | `pin` (level/tegangan pin) · `raw` (register/count mentah) · `converted` (satuan fisik) · `output` (nilai akhir: HR, SpO2, suhu, µS, SOC, \|a\|) · `diag` · `timing` · `ref` |
| `channel`, `value`, `unit`, `note` | nama sinyal, nilai, satuan, keterangan |

Contoh filter di pandas: `df[(df.module=="MAX30102") & (df.stage=="output")]`.

## Protokol rekaman (stream firmware)

Lihat header `src/main.cpp`. Ringkas: `F` sampel FIFO MAX30102 (100 sps, nomor urut + pointer
FIFO), `M` MPU6050 int16 mentah 100 Hz, `T` 6 byte SHT31 + CRC 4 Hz, `U` status SHT31 1 Hz,
`P` 6 register INA219 + ACK 10 Hz, `G` ADC GSR (count & mV) 50 Hz, `Q` level pin SDA/SCL/MOTOR,
heap, suhu chip, error I2C 10 Hz, `X` suhu die + interrupt MAX30102 1 Hz, `B` diagnosa boot,
`L` arus LED (awal tes & tiap langkah ledsweep), `K` penanda segmen, `W` HR smartwatch ber-timestamp,
`R` referensi, `#BEGIN,<fase>,<s>,<t_us>,<cfg>` / `#DUMP,<fase>,<n>` / `#END,<fase>`.
