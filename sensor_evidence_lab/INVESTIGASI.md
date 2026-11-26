# Investigasi sensor SUAKA: hipotesis, bukti, status

Dokumen hidup. Update setiap ada sesi rekaman baru (`sessions/`). Tanggal = waktu laptop.

## Pertanyaan dari pemilik proyek (2026-11-18)

1. HR dari MAX30102 terbaca **140-160 bpm** saat istirahat, padahal 2 smartwatch berbeda
   membaca **90-100 bpm**. **Sumber angka: firmware buatan teman** (kode belum ada di repo ini,
   jadi algoritmanya belum bisa diaudit; minta kodenya lalu taruh di `sensor_evidence_lab/external/`).
   H1/E4 di bawah menguji `suaka_flash_check`, bukan firmware teman. Data mentah dari sesi
   `sensor_evidence_lab` tetap menjawab apakah **sensornya** benar: kalau HR rujukan dari raw cocok
   dengan smartwatch, masalahnya ada di algoritma firmware teman, bukan di MAX30102.
2. Suhu SHT31 "janggal".
3. GSR dan sensor lain dicurigai belum benar.
4. INA219 untuk SOC baterai "pembacaannya aneh dan belum bisa bekerja".

## Peta firmware (penting: ada 2 konfigurasi pin berbeda)

| Firmware | SDA/SCL | MOTOR | I2C | Catatan |
|---|---|---|---|---|
| `suaka_hw_logger` (+ GUI) | GPIO5 / GPIO6 | GPIO7 | 100 kHz | Pin **hasil probe PCB**. Hanya kirim data, tanpa HR. |
| `suaka_flash_check` (pipeline AI + RF) | **GPIO8 / GPIO9** | **GPIO4** | **400 kHz** | Satu-satunya firmware yang menghitung HR (`[FEAT] hr=`). `SIM_WHEN_MISSING=1`. |
| `INA219_LiFePO4_SOC.ino` | GPIO8 / GPIO9 | - | default | Sketch SOC terpisah (Adafruit lib, cal 32V/2A). |
| `sensor_evidence_lab` (ini) | GPIO5 / GPIO6 | GPIO7 | 100 kHz | Dump mentah untuk bukti. |

## Hipotesis & status

| ID | Hipotesis | Status | Bukti |
|---|---|---|---|
| H1 | `suaka_flash_check` pakai pin I2C salah (8/9 vs PCB 5/6) → sensor tidak terdeteksi → PPG diganti **simulator** | **Kemungkinan besar benar untuk PCB saat ini**; tapi simulator **tidak** menghasilkan 140-160 (lihat E4) | E2, E4 |
| H2 | Algoritma HR (pipeline AI `find_peaks` tanpa prominence; firmware teman `checkForBeat` SparkFun) menghitung puncak palsu sebagai detak → HR terlalu tinggi | **Diperhalus (E15)**: pipeline AI selalu overestimate (+9 bpm di sinyal bagus). Firmware teman **akurat saat kontak bagus** (79.3 vs rujukan 80.5), detak palsu muncul saat sinyal jelek/artefak (13-16 % ≥140 di log lama) | E4, E5, E8-E10, E15 |
| H10 | Gate jari firmware teman (IR ≥ 50 000) tertipu pantulan permukaan → HR "hantu" tanpa jari | **Terbukti (E15)**: sensor menghadap meja tanpa jari → IR 68k, 36 detak diterima, HR 79-109, 17 % ≥140 bpm | E15 |
| H9 | Sinyal PPG lemah (perfusion index rendah) memperparah H2 | **Dikoreksi (E11)**: PI rendah 0.1-0.2 % justru ada di window paling bersih (DC tinggi). Yang merusak adalah **artefak kontak/tekanan/gerak**: hanya 4-92 % window 10 s yang berkualitas baik per blok | E9, E11 |
| H3 | MAX30102 tidak menghasilkan data (FIFO diam) → IR=0 | **Terbukti di log 21-Okt** (IR=Red=0 selama 126 s); firmware hw_logger sudah ditambah auto re-init, perlu cek ulang | E1 |
| H4 | INA219 VCC tidak tersambung (chip hidup parasit lewat SDA/SCL, reset saat bus idle) | Didukung komentar & uji di `suaka_hw_logger/src/main.cpp` (CONFIG balik ke 0x399F dalam 20 ms idle, NACK ≥1 ms idle). Perlu bukti sesi baru | E6 |
| H5 | INA219 VIN- tidak tersambung ke baterai → bus 0 V → SOC tidak bisa dihitung | **Terbukti di log 21-Okt** (vbus=0.000, shunt=0.00 selama 126 s) | E1 |
| H6 | SHT31 membaca suhu **udara/board**, bukan kulit; ada pemanasan dari PCB | Didukung: 29.4-29.7 °C, RH 50-52 % (ambien) di log 21-Okt; perlu uji fase `skin` + termometer | E1 |
| H7 | GSR belum dikalibrasi: konstanta `GSR_ADC_OPEN=2048` (count) di flash_check ≠ V_open nyata (~1910 mV ≈ 2370 count) | Didukung: GSR log 21-Okt konstan 1898-1924 mV = rangkaian terbuka (elektroda tidak terpasang) → 0 µS | E1, E7 |
| H8 | MPU6050 belum dikalibrasi (bias gyro, offset accel) | Didukung: bias gx ≈ −8 °/s, \|a\|≈1.06-1.08 g saat diam | E1 |

## Bukti yang sudah terkumpul (tanpa hardware)

**E1. Log lama `suaka_hw_logger/gui/logs/suaka_20261021_005809.csv`** (126.5 s, 12 651 baris, dt 10 ms konstan)
- `ir`, `red` = **0** di semua baris → MAX30102 terdeteksi (status OK) tapi FIFO tidak menghasilkan sampel.
- `vbus_v` = 0.000, `shunt_mv` = 0.00, `i_ma` = 0 → INA219 menjawab tapi tidak mengukur apa pun.
- `gsr_mv` mean 1909 mV, std 3.3 mV (rentang 1898-1924) → konstan = V_open, tidak ada kulit.
- `temp_c` 29.46-29.67 °C, `rh` 50.3-51.8 % → nilai ruangan, bukan kulit.
- MPU: `gx` mean −7.97 °/s (bias), `az` mean 1.058 g.
- Events log: status INA `ina_retry` bertambah ~16/detik → chip sering tidak ACK.

**E2. Review kode `suaka_flash_check/src/main.cpp`**
- `#define SDA_PIN 8`, `SCL_PIN 9`, `MOTOR_PIN 4` ≠ PCB (5/6/7). `Wire.setClock(400000)`, padahal
  `suaka_hw_logger` mencatat 400 kHz gagal di rakitan ini.
- `SIM_WHEN_MISSING 1`: sensor yang tak terdeteksi **diam-diam** diganti simulator; satu-satunya tanda
  adalah baris boot `PPG MAX30102 (0x57) : SIM`.
- `readReg()` mengembalikan 0 jika gagal → error I2C jadi data 0 tanpa tanda.
- `readMax30102()` dipanggil 64 Hz, sensor 100 sps: semua sampel dibaca tapi hanya yang **terakhir**
  disimpan → decimasi sample-and-hold, jitter waktu puncak ±10 ms (merusak HRV, HR rata-rata relatif aman).
- `readSht31()` tanpa cek CRC, tanpa RH.

**E4. Replikasi simulator + pipeline (`tools/replicate_flash_check_sim.py`)**

| window akhir (s) | fase sim | HR pipeline | HR simulasi sebenarnya |
|---|---|---|---|
| 60 | tenang | 80.8 | 70.7 |
| 120 | tenang | 86.6 | 70.3 |
| 210 | stres | 100.1 | 100.2 |
| 300 | tenang | 95.0 | 70.8 |
| 360 | tenang | 90.9 | 70.5 |

→ Simulator menghasilkan 80-101 bpm, **bukan** 140-160. Tapi pipeline sudah **overcount 15-35 %**
pada sinyal simulasi yang hampir bersih (noise σ=3 count) karena `find_peaks` hanya memakai
`distance=21` (0.33 s), tanpa `prominence`. Pada PPG asli (AC kecil, noise besar) overcount diperkirakan
lebih parah → mekanisme yang masuk akal untuk 140-160.

**E5. `suaka-ai-core/src/train_baseline_rf.py`** memakai pipeline yang sama
(`butter(3,[0.5,8])`, `find_peaks(distance=fs*60/180)`). Di data WESAD (Empatica E4, sinyal bersih)
ini cukup, tapi tidak robust untuk MAX30102 jari. Kalau pipeline diubah, fitur training juga harus
diubah supaya konsisten.

**E6. `suaka_hw_logger/src/main.cpp` komentar INA219**: "tidak ACK di 0x40 setelah bus idle ≥1 ms
(0/200 ping), CONFIG balik ke default 0x399F dalam 20 ms idle → chip ter-reset. VCC modul tidak dapat
suplai tetap". Firmware itu memakai workaround busy-poll; `sensor_evidence_lab` sengaja **tidak** memakai
workaround supaya gejalanya terekam apa adanya.

**E7. Konstanta GSR**: flash_check `GSR_ADC_OPEN = 2048` (count, asumsi), GUI `gsr_open = 1850 mV`
(asumsi), log nyata V_open ≈ 1910 mV. `analyze_evidence.py` mengambil V_open dari fase `idle`.

**E8. Firmware teman ditemukan** (2026-11-18): branch `origin/masih_error` (`79d0d98`),
`edge_firmware/suaka_sensor_ai/src/main.cpp`. Pin sudah benar (GPIO5/6, 100 kHz). HR dari SparkFun
`checkForBeat()` (PBA zero-crossing), RR 250–2000 ms, HR window = mean bpm. MAX30102 dikonfigurasi
`setup(0x3F, 4, 2, 400, 411, 16384)` → 100 sps efektif (bukan 25 seperti tertulis di `@CFG`).

**E9. Audit pada 5 rekaman PPG asli** (branch yang sama, `edge_firmware/feasibility/logs/`), detail di
[`analyses/2026-11-18_hr_firmware_teman/README.md`](analyses/2026-11-18_hr_firmware_teman/README.md):
- Median bpm per detak ≈ 94–95 → **sensor menangkap pulsa yang benar** (cocok smartwatch 90–100).
- Perfusion index IR median per rekaman 0.08–0.53 % di 4/5 file (1 file 2.4 %). (Lihat koreksi E11: PI
  rendah bukan penyebab; artefak yang penyebab.)
- `checkForBeat` menghasilkan 13–16 % detak ≥ 140 bpm, sebaran 30–240 bpm; HR window 88–123
  (median 101.6) vs rujukan robust median 88.2.
- Window rata-rata tidak mencapai 140–160 di rekaman ini → angka 140–160 kemungkinan dari `@BEAT`
  per detak atau sesi kontak buruk; butuh log serial asli firmware teman + smartwatch.

**E10. Pipeline `suaka_flash_check`/training juga overestimate** pada data asli: median 103.3 bpm;
`live_predict.py` teman di sesi yang sama melaporkan HR 103–124 (`feasibility/sessions/*/live_log.csv`).

**E11. Gate kualitas dikalibrasi pada data asli** (`tools/hr_methods.py`, `signal_quality`): window
"baik" = skor autokorelasi ≥ 0.5 dan PI 0.05-5 %. Di window baik, robust/autokorelasi/Welch sepakat
±2-3 bpm. Window bersih ber-PI 0.1-0.2 %; PI > 5 % selalu artefak.

**E12. Baseline regresi 5 log asli** (`sessions/hwlogger_suaka_*`, median HR window 10 s 'baik'):

| log | blok | window baik | firmware teman | pipeline AI | robust | autocorr |
|---|---|---|---|---|---|---|
| 20261107_121548 | finger | 33/123 | 99.1 | 97.8 | 89.6 | 88.3 |
| 20261107_121548 | finger_b1 / b2 / b3 | 47/106, 9/16, 61/81 | 98.3 / 94.5 / 92.6 | 100.2 / 96.3 / 97.0 | 95.2 / 92.3 / 88.2 | 93.7 / 90.1 / 87.3 |
| 20261107_124841 | finger | 4/110 | 94.1 | 97.5 | 95.2 | 94.0 |
| 20261110_112157 | finger | 10/67 | 103.2 | 114.1 | 82.2 | 81.4 |
| 20261110_112738 | finger | 60/198 | 88.5 | 98.1 | 85.4 | 83.5 |
| 20261110_120724 | finger / b1 / b2 | 50/68, 37/40, 17/31 | 89.6 / 119.3 / 117.0 | 97.3 / 116.6 / 125.3 | 87.0 / 115.4 / 130.4 | 85.6 / 113.7 / 132.1 |

Istirahat: rujukan 81-95 bpm (cocok smartwatch 90-100). Firmware teman +2.5..21 bpm, pipeline AI
+4..32 bpm di atas rujukan. Blok ~115-132 bpm di 120724 disepakati semua metode (kemungkinan blok
olahraga; belum ada catatan waktu dari teman).

**E13. Diagnosa hardware pertama dengan firmware evidence** (2026-11-18 18:3x, COM7):
- I2C sehat: SDA/SCL 3205 mV dengan pulldown internal (pull-up eksternal OK); 0x40/0x44/0x57/0x68
  ACK 100/100; MPU WHO_AM_I 0x68; MAX PART_ID 0x15, mode 0x03; SHT31 status 0x0040, heater off.
- **INA219 (H4 terbukti)**: CONFIG saat boot = 0x399F (default reset); tulis 0x0B9F → readback OK;
  setelah bus diam **1 ms**: NACK dan CONFIG kembali 0x399F (semua uji 1-100 ms). Bus 3.296 V
  (≈ rail 3V3, bukan tegangan baterai → cek ke mana VIN- tersambung).
- **GSR**: D0 = 3205 mV, ADC 4095 (mentok rail) di 200 sampel; log lama 1910-1990 mV → modul/kabel
  sinyal GSR berubah/terlepas.
- **MOTOR D8**: level pad tetap 1 saat `off`/`on` (pin INPUT_OUTPUT, gpio_get_level) → pin tertarik
  ke VCC atau short; perlu cek fisik (multimeter D8 saat off, apakah motor bergetar).
- Konfirmasi pemilik (2026-11-18): **motor belum disolder, probe/elektroda GSR belum dipasang,
  baterai belum disambung** saat diag ini. Jadi GSR 3205 mV & bus INA 3.296 V bukan bukti kerusakan;
  hasil INA idle-reset (VCC) tetap berlaku. D8 HIGH saat OFF tetap janggal (pin output yang
  di-LOW-kan seharusnya terbaca 0) → cek ulang setelah motor/driver terpasang.
- Bug firmware evidence yang ditemukan & diperbaiki: `analogReadMilliVolts()` pada SDA/SCL
  memindahkan pin ke mux RTC → scan I2C menggantung (perlu `rtc_gpio_deinit`); boot diag memblok
  250 ms/baris saat monitor belum terbuka. Error esptool `OSError(22 ... 433)` setelah
  "Hash of data verified" = efek reset watchdog (USB re-enumerasi), upload sebenarnya sukses.

**E14. Reboot loop & "Disconnected" di pio monitor** (2026-11-18 18:54): 5 file log baru dalam ±40 s,
masing-masing diawali diag boot. Penyebab: **dua program membuka COM7 bergantian** (GUI
`suaka_logger_gui.py` + `pio device monitor`); tiap open port me-reset board (DTR/RTS), ditambah
pemilik sedang memasang kabel saat board menyala. Setelah GUI ditutup: 60 s stabil, 0 putus,
`Reset terakhir: poweron`. Firmware kini mencetak alasan reset (`B,RESET,...`) di `diag`.
INA219 masih reset tiap bus diam 1 ms, bus 3.18-3.19 V (baterai belum tersambung) → VCC INA belum ke 3V3.

**E15. Sesi hardware 2026-11-18 19:44-20:25** (firmware evidence, `cfg teman`, tanpa baterai/motor/probe GSR;
log `logs/device-monitor-261118-19*.log`, `-20*.log`; laporan `sessions/pio_261118-*`):

| Tes | Hasil | Sesi |
|---|---|---|
| Idle, board terbalik, sensor PPG **menghadap meja, tanpa jari** | IR **67 941** (100 % sampel ≥ ambang jari 50 000). Port firmware teman tetap "menerima" **36 detak**, HR 79-109 bpm per 10 s, **17 % detak ≥ 140 bpm** | `pio_261118-194744` fase `idle_try1` |
| Idle, sensor menghadap atas (udara) | IR ≈ 313, tidak ada detak | `pio_261118-194744` fase `idle` |
| **Finger** (jari telunjuk, ringan, diam; smartwatch 70-80 bpm, dilaporkan sebagai rentang) | PI 1.24 %, 25/25 window 'baik'. Rujukan robust/autocorr **80.5 / 80.2**, **firmware teman 79.3** (0 % ≥140), pipeline AI **91.4** (+9) | `pio_261118-195945` |
| Uji LED, pantulan meja, LED IR 0x10→0xBF | DC IR linear: 17k / 36k / 43k / 79k / 120k / 164k / 251k (0xBF hampir saturasi 262k) → **LED & ADC sehat** | `pio_261118-202220` |
| Ledsweep dengan jari & motion | **TIDAK VALID**: LED macet di 0x10 (bug firmware evidence, lihat bawah). IR motion 13k karena LED redup, **bukan** kontak jari (koreksi atas pernyataan sesi) | `pio_261118-195945` |
| accel6 (dibatalkan setelah +Z, −Z) | +Z = 1.02 g. −Z tidak valid (bug analyzer, segmen memuat saat board dibalik) | `pio_261118-195945` |
| SHT31 | Sehat. "CRC gagal 25 %" = bug firmware evidence (perintah status menimpa hasil ukur) → sudah diperbaiki, sesi 20:14+ CRC 100 % | semua |
| INA219 | Tetap reset tiap bus diam 1 ms (VCC belum ke 3V3); bus mengambang 0.0-3.3 V | semua |
| Kestabilan | Reboot `poweron` berulang 19:47-19:53 saat board dibalik/jari ditempel (daya USB putus sesaat; pemilik: "tadi ga sengaja"). Setelahnya stabil | `logs/device-monitor-261118-194744.log` |

Bug tool yang ditemukan & diperbaiki di sesi ini (semua di firmware/analyzer evidence, BUKAN sensor):
1. Tulis register MAX30102 (LED 0x0D) dari luar jadwal tick I2C → **NACK alamat (kode 2) & nilai tidak
   tersimpan**, readback tetap nilai lama. Ditulis di tick setelah baca FIFO → selalu OK. Akar masalah
   pasti belum diketahui; sekarang semua tulis LED diverifikasi readback dan tercatat `L,t,tulis,readback`.
2. Status SHT31 dibaca saat hasil ukur belum diambil → 1 dari 4 baca berisi status (CRC "gagal").
3. Segmen manual (accel6/gsrcal) memakai 50-60 % akhir segmen → ikut memuat gerakan; sekarang 3-5 s terakhir.
4. `session_meta.json` lama dipakai ulang → fase baru tidak dianalisis; sekarang fase selalu dibaca dari log.
5. Gate kualitas menilai "baik" saat tanpa jari (IR 313) → ditambah syarat DC ≥ 10 000.
6. Satu blok 100 ms (26 record) hilang di transfer USB saat dump → terdeteksi cek integritas (0.16 %).

**E16. Sesi hardware 2026-11-24/25** (firmware evidence, `cfg logger`, via `tools/serial_bridge.py`):

| Tes | Hasil | Log / sesi |
|---|---|---|
| diag 24 Nov | SDA 147 mV → keempat sensor I2C hilang. Penyebab: kabel SDA MAX30102 putus menyentuh GND | `logs/device-monitor-261124-115510.log` |
| diag 25 Nov setelah kabel diperbaiki | SDA/SCL 3205 mV, 4/4 sensor ACK 100/100, ID register OK, motor D8 LOW saat OFF | `logs/device-monitor-261125-090821.log` |
| INA219 dengan baterai | Bus 3.26 V lalu 4.05 V, shunt +11.65 mV (≈ +117 mA charge). CONFIG kadang tetap, kadang reset ke 0x399F 1 ms setelah ditulis → **VCC INA219 putus-sambung** | `-100036`, `-101036`, `-101810` |
| GSR | V_open 2055 mV (±5); kontak kulit 1550-1760 mV; drift naik pelan; **SCR tidak terlihat** saat tarik napas ×3 (elektroda kering, sensitivitas belum dikalibrasi) | `logs/device-monitor-261125-101036.log` |
| **Finger 90 s** (jari diam; smartwatch **60, 60, 59**) | PI 1.84 %, 34/40 window 'baik'. Rujukan autocorr **61.9**, spectral **60.0**, robust **65.9**; firmware teman **70.9** (+11, 7 % detak ≥140); pipeline AI **84.4** (+24, rasio puncak 1.40) | `sessions/pio_261125-101810` |
| accel6 (jadwal otomatis 20 s/posisi; pemilik tidak mengikuti jadwal) | Hanya ±Z valid: +1.075 / −0.92 g → offset Z **+0.077 g**, skala 1.00. Noise diam 2.4 mg, gyro 0.03 °/s. Bias gyro diam X **−7.96**, Y +0.55, Z +1.85 °/s (dalam spek ±20) | `logs/device-monitor-261125-102350.log` |
| Motor 20 s (USB tercolok) | Getar terdeteksi MPU tepat di ON 5-7 s (std 58-71 mg vs 4-17 mg OFF) dan pulse 12 s; D8 LOW saat OFF. INA219 stabil (CONFIG 100 %, bus 4.05 V), tapi **Δ arus ON-OFF ≈ 0** → arus motor tidak lewat shunt (motor+ ke 5V/3V3, atau VSYS disuplai charger XIAO dari USB) | `sessions/pio_261125-105610` |

**E17. Firmware uji on-battery `battery_ap/`** (2026-11-25): semua sensor dilog 1 Hz ke LittleFS
(`/log.csv`, flush 10 s, tahan baterai habis), HR di board (metode robust), motor 3×300 ms tiap 20 s,
WiFi AP terbuka `SUAKA-TEST-B0CC` → `http://192.168.4.1` (live, unduh CSV, motor ON/OFF, hapus log).
Cek awal via USB (baterai + USB): ok_mask 15 (4/4 sensor), 0 error I2C, 0 reset INA; AP terlihat dari laptop.
Arus +116.7 mA (USB mengisi); detik motor ON turun ke 83.6 mA (motor ±33 mA terlihat di shunt), getar
std 27-32 mg vs 2 mg diam, motor_ms 900 per siklus (3×300) tepat tiap 20 s. Catatan: WiFi AP menambah
konsumsi ±80-120 mA dibanding SUAKA asli (MQTT mati), jadi hasil daya tahan = batas bawah.

**E18. Validasi HR MAX30102 vs smartwatch** (2026-11-26, firmware evidence `cfg logger`, `finger 120`;
sensor = median IBI metode robust di 10 s sebelum tiap angka jam):

| Tes | HR jam | Sensor median | MAE / bias (n) | SDNN / RMSSD | Log |
|---|---|---|---|---|---|
| A istirahat | 63-67 | 65.9 | 2.6 / +1.2 (5) | 107 / 118 ms | `logs/device-monitor-261126-001128.log` |
| B setelah aktivitas | 75-84 | 82.2 | 4.3 / +2.8 (9); +6..+9 di detik 60-92 | 68 / 49 ms | `-261126-002214.log` fase 1 |
| C napas 4/6 s | 66-80 | 73.2 | 2.9 / +0.4 (7)* | 103 / 107 ms | `-261126-002214.log` fase 2 |

\* Koreksi: hitungan awal di chat 2.4 / +1.3; hasil skrip `tools/plot_kalibrasi_261126.py` (yang bisa diulang)
2.9 / +0.4. Angka skrip yang dipakai.

Algoritma pada tes A: firmware teman 76.3 (+11), pipeline AI 90.1 (+25, rasio puncak 1.41). Kesimpulan: sensor
valid untuk HR (MAE 2-4 bpm). **HRV belum tervalidasi**: RMSSD istirahat 118 ms (tinggi) dan tes C tidak
menunjukkan osilasi RSA 0.1 Hz (puncak spektrum 0.05 Hz) → jitter titik puncak PPG / artefak masih dominan;
perlu referensi EKG atau penentuan puncak yang lebih teliti sebelum SDNN/RMSSD dipakai model.
Catatan: angka jam diketik `hr 82` (bukan `82`) di tes A/B sehingga tidak tercatat sebagai `W`; diambil dari
cap waktu ketikan di log.

**E19. Kalibrasi MPU6050 6 posisi** (2026-11-26 00:52, `accel6` manual ENTER, `logs/device-monitor-261126-002214.log`;
3.5 s terakhir tiap segmen):

| Sumbu | +1 g | −1 g | Offset (g / LSB) | Skala |
|---|---|---|---|---|
| X | +1.012 | −0.956 (segmen bergerak, std 85 mg) | +0.028 / +457 | 0.984 (kurang pasti) |
| Y | +0.974 | −1.022 | −0.024 / −392 | 0.998 |
| Z | +1.070 | −0.941 | **+0.064 / +1053** | 1.006 |

Bias gyro diam (median 6 segmen): X **−7.91**, Y +0.51, Z +1.87 °/s (LSB −1036, +67, +245); sama dengan
25 Nov (−7.96, +0.55, +1.85) → stabil. Koreksi: `a = (raw − offset) / skala`, `g = raw − bias`.
Catatan: 23 error I2C (kode 99, MPU/MAX) + 13 overrun semuanya saat segmen terbalik (−Z) → curiga kabel
I2C tertekan/longgar saat board dibalik.

**E20. Kalibrasi GSR (Grove GSR v1.2)** (2026-11-26 01:25-01:40, `logs/device-monitor-261126-012505.log`):
trimpot belum pernah disetel (open 2050 mV, H7). Disetel saat `idle` → open **1645 mV** (±6), ≈ Vcc/2.
`gsrcal 10k,1k,100`: open 1646; 10k → **0 mV**; 100 Ω → **0 mV**; 1k campur 0 mV dan open (resistor terlepas
saat ganti). Cocok rumus Seeed: output 0 untuk R ≤ 20 kΩ. Konversi (tanpa perlu Vcc, pakai V_open):
`v = mV/(2·V_open)`, `R = 20k·(1+2v)/(1−2v)`, `G = 1/R`. Kulit (`finger 60`): 842→1087 mV = **15.2→10.9 µS**
(66-92 kΩ), wajar. Sensitivitas ±43 mV/µS di 12 µS; noise open ±5 mV → resolusi ±0.1 µS.
Rentang tengah (100k-1M) belum diverifikasi resistor. Konstanta firmware tim `GSR_ADC_OPEN=2048` count ≠
1645 mV (ADC ESP32 tidak linear) → pakai `analogReadMilliVolts` + V_open. INA219 kembali reset (cfg 0x399F,
bus 0) sepanjang sesi → VCC INA219 masih putus-sambung.

**E21. SHT31 vs termometer** (2026-11-26, `logs/device-monitor-261126-020424.log`):
- Ruang (`idle 180`, menit terakhir): SHT31 **27.51 °C** (±0.02), RH 46.8 % vs pembanding **25.5 °C** → **+2.0 °C**.
  Spek SHT31 ±0.3 °C → kemungkinan besar panas board (ESP32/regulator/LED) di sekitar sensor.
- Kulit (`skin 180`): SHT31 naik 28.56 → **29.77 °C** (masih naik ~0.1 °C/menit) vs termometer kulit **30.9 °C**
  → **−1.1 °C** walau di udara terbaca +2 °C → sensor mengukur udara di celah, bukan kulit (kontak termal
  lemah, konstanta waktu menit). RH turun 50.7 → 44.6 % (tidak tertutup kulit).
Implikasi: suhu kulit absolut tidak valid; ΔT hanya bisa untuk tren lambat (menit) dan rentan panas board.

### Grafik ringkasan validasi & kalibrasi 25-26 Nov (E16-E21)

Dibuat ulang dengan `py -3.13 tools/plot_kalibrasi_261126.py` (dari log di `logs/`).

**HR MAX30102 vs smartwatch** (E18): garis = HR sensor (median IBI 10 s, metode robust), titik = angka jam.
![HR vs smartwatch](analyses/2026-11-26_kalibrasi/hr_vs_smartwatch.png)

**Algoritma HR vs smartwatch** (E16, E18): sensor benar, selisih besar datang dari algoritma tim.
![HR per algoritma](analyses/2026-11-26_kalibrasi/hr_algoritma.png)

**MPU6050** (E19): offset accel terbesar di Z, bias gyro terbesar di X.
![Kalibrasi MPU6050](analyses/2026-11-26_kalibrasi/mpu6050_kalibrasi.png)

**GSR Grove v1.2** (E20): titik terukur jatuh di kurva rumus Seeed; kulit jari 10.9-15.3 µS.
![Kalibrasi GSR](analyses/2026-11-26_kalibrasi/gsr_kalibrasi.png)

**SHT31** (E21): di udara +2.0 °C, di kulit −1.2 °C (rata-rata 30 s terakhir) dan belum stabil setelah 3 menit.
![SHT31 vs termometer](analyses/2026-11-26_kalibrasi/sht31_vs_termometer.png)

| Sensor | Status | Angka kunci |
|---|---|---|
| MAX30102 | HR valid; HRV belum | MAE 2.6 / 4.3 / 2.9 bpm (A/B/C); teman +11, pipeline AI +24..25 |
| MPU6050 | Terkalibrasi | offset X/Y/Z +28 / −24 / +64 mg; gyro X/Y/Z −7.91 / +0.51 / +1.87 °/s |
| GSR | Terkalibrasi | V_open 1645 mV; 43 mV/µS; kulit 10.9-15.3 µS |
| SHT31 | Terbatas | udara +2.0 °C; kulit −1.2 °C; τ > 3 menit |
| INA219 | Benar, kabel VCC putus-sambung | arus motor ±33 mA (E17) |
| Motor | OK | 3×300 ms, getar 27-71 mg |

## Fitur tool yang ditambahkan 2026-11-18 (lihat README)

`cfg teman` (paritas config MAX30102 firmware teman), HR smartwatch ber-timestamp saat tes, fase
`ledsweep` / `gsrcal` / `accel6` / `motion`, importer CSV `suaka_hw_logger`, parser log firmware teman
(`@S/@BEAT/@WIN/@RAW/@CFG`), metode autokorelasi + gate kualitas, ringkasan HR dari window baik,
`table_*.csv` per sesi. Semua diuji pada data sintetis + 5 log asli; **belum diuji di hardware**.

## Data yang masih dibutuhkan (sesi hardware)

Urutan yang disarankan di `pio device monitor`: `cfg teman` → `5` (all, ketik HR jam selama finger)
→ `6` ledsweep → `7 100k,1M` (butuh 2 resistor) → `8` accel6 → `9` motion → `4` skin. Lalu rekam juga
firmware teman (`suaka_sensor_ai`) + smartwatch dengan `pio device monitor` dan analisis log-nya.



Protokol default `evidence_logger.py`: `idle:30, finger:60, motor:20` (+ opsional `skin:60`).
Referensi yang perlu dicatat: HR 2 smartwatch selama fase finger, suhu/RH ruangan, tegangan
baterai multimeter, (opsional) suhu kulit termometer.

Yang akan menjawab:
- H2/H3: `figs/ppg.png` + tabel "Heart rate: perbandingan metode" + rasio jumlah puncak.
- H4/H5: cek INA219 (CONFIG persist, uji idle, bus V, Δ arus saat motor ON).
- H6: SHT31 idle vs skin vs termometer, tren pemanasan, status heater.
- H7: penurunan mV GSR saat elektroda dipakai, µS terkalibrasi.
- H8: bias gyro & |a| di fase idle.

## Log sesi

| Sesi | Kondisi | Ringkasan |
|---|---|---|
| `analyses/2026-11-18_hr_firmware_teman` | Data lama teman (5 log, 7 & 10 Nov), tanpa smartwatch | Sensor OK (median ≈94-95 bpm/detak); algoritma HR teman + artefak kontak → detak palsu |
| `logs/device-monitor-261118-18*.log` | Hardware asli, firmware evidence, tanpa baterai/motor/probe GSR | E13 (INA VCC, bug scan I2C) & E14 (reboot loop 2 program) |
| `sessions/pio_261118-194744` | Idle menghadap meja vs menghadap atas (cfg teman) | H10 terbukti: pantulan meja lolos gate jari teman |
| `sessions/pio_261118-195945` | Finger (kontak bagus) + ledsweep/motion (LED macet, tidak valid) + accel6 parsial | Firmware teman 79.3 vs rujukan 80.5 vs jam 70-80; pipeline AI +9 |
| `sessions/pio_261118-201422`, `-201847` | Uji LED v1/v2 (bukti bug tulis LED: readback macet 0x10, NACK kode 2) | Bug tool #1 |
| `sessions/pio_261118-202220` | Uji LED v3 (tulis di tick) pantulan meja | LED & ADC linear, sehat |
| `logs/device-monitor-261118-194438.log` | Board ternyata menjalankan firmware `suaka_hw_logger` (baris D) sebelum di-flash ulang | Arsip |
| `sessions/hwlogger_suaka_*` (5) | Log teman diimpor ulang dengan analyzer baru (gate kualitas) | Baseline regresi, lihat E12 |
| `logs/device-monitor-261124-*.log`, `-261125-*.log` | Perbaikan kabel MAX30102, baterai terpasang, uji GSR | E16 |
| `sessions/pio_261125-101810` | Finger 90 s, smartwatch 60/60/59 | Rujukan 60-62 OK; teman +11; pipeline AI +24 |
| `sessions/pio_261125-105610` | Motor 20 s, baterai + USB | Motor & driver OK; arus motor tidak lewat shunt INA219 |
