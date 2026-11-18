# SUAKA compatibility audit

Tanggal audit: 2026-11-06 (Asia/Jakarta). Existing source files were read-only;
new files are confined to this directory.

## Verdict

**Sebagian kompatibel, belum aman untuk inference produksi.** Urutan fitur dan
window/stride sudah cocok secara deklaratif, dan model header memang terlihat
seperti model 4-fitur/15-tree. Namun runtime memakai EDA 12-bit ADC sedangkan
training memakai `WESAD_raw_signal`, runtime memakai baseline 30 detik sedangkan
training memakai statistik window label-0 per subject, dan SHT31 adalah suhu
udara/board bukan suhu kulit E4. Provenance bahwa `model.h` diekspor dari script
terbaru tidak dapat dibuktikan; file header lebih tua daripada script/spec saat
audit. Dataset ada, tetapi statistik numerik dan parity sklearn-vs-C++ tidak bisa
dijalankan pada host ini karena interpreter Python venv rusak dan `g++` tidak
tersedia.

## 1. Inventaris hardware logger

### Serial dan CSV

- [VERIFIED-CODE] `edge_firmware/suaka_hw_logger/src/main.cpp:13-20`:
  protokol satu baris koma: `H,...`, `D,t_ms,ir,red,ax,ay,az,gx,gy,gz,gsr_mv,temp_c,rh,vbus_v,shunt_mv,i_ma,p_mw,motor`, `S,...`, dan `I,...`; command host adalah `s/m/1/0/r`.
- [VERIFIED-CODE] `edge_firmware/suaka_hw_logger/src/main.cpp:338-340`:
  baris `D` dikirim setiap tick; `t_ms` berasal dari `millis()`. `ir/red` adalah
  18-bit count, accel g, gyro °/s, GSR mV, suhu °C, RH %, INA sesuai nama kolom.
- [VERIFIED-CODE] `edge_firmware/suaka_hw_logger/src/main.cpp:39-44,323-345`:
  target loop 100 Hz; MPU dibaca tiap tick, GSR tiap tick (8x ADC lalu dirata-rata),
  SHT31 4 Hz, INA219 10 Hz, dan status 1 Hz. Sensor lambat mempertahankan nilai
  terakhir pada baris `D`.
- [VERIFIED-CODE] `edge_firmware/suaka_hw_logger/gui/suaka_logger_gui.py:321-327,386-397`:
  CSV direkam sebagai `host_time` + kolom header firmware + `gsr_us`; `host_time`
  adalah waktu host saat chunk serial diproses, bukan timestamp sampel.
- [VERIFIED-RUN] Perintah `Import-Csv edge_firmware/suaka_hw_logger/gui/logs/*.csv`
  dan analisis `t_ms`: `suaka_20261021_005809.csv` = 12,651 baris, 126.5 s,
  seluruh delta 10 ms (100.000 Hz); file kedua = 1,745 baris, 17.44 s, seluruh
  delta 10 ms (100.000 Hz), min=max=10 ms, σ=0 ms. Ini mengukur cadence `D`, bukan
  timestamp PPG FIFO.

### MAX30102 logger

- [VERIFIED-CODE] `edge_firmware/suaka_hw_logger/src/main.cpp:26-42,297-310`:
  SDA GPIO5/D4, SCL GPIO6/D5, `Wire.begin(SDA,SCL,100000)`, timeout 20 ms.
- [VERIFIED-CODE] `.../main.cpp:138-152`: driver register-level; baca PART_ID
  `0xFF==0x15`, reset register `0x09=0x40`, FIFO `0x08=0x1F` (average 1,
  rollover), SpO2 `0x0A=0x27` = 100 sps/411 µs/4096 nA menurut komentar source,
  red/IR `0x0C/0x0D=0x24` (~7 mA), clear pointers, mode SpO2 `0x09=0x03`.
- [VERIFIED-CODE] `.../main.cpp:73-79,159-179`: register pointer memakai
  repeated-start (`endTransmission(false)`), membaca FIFO write/read pointers,
  lalu menguras semua sampel dengan enam byte per sampel; nilai terakhir disimpan.
  Tidak ada timestamp per item FIFO; timestamp `D` menandai waktu setelah drain.
- [VERIFIED-CODE] `.../main.cpp:323-329`: polling dilakukan pada loop 100 Hz,
  bukan timer interrupt; overrun hanya dihitung jika loop terlambat >40 ms.
- [VERIFIED-RUN] Dua CSV lokal memiliki `ir=0` dan `red=0` pada baris awal maupun
  seluruh rekaman yang diperiksa; tidak ada rekaman jari/PPG yang dapat dipakai
  untuk mengukur 84 sampel/s atau jitter FIFO. Jadi angka 84 dan jitter PPG:
  **tidak bisa dicek** tanpa serial log yang memuat timestamp setiap sampel PPG
  atau counter FIFO.
- [ASSUMPTION] Jika 84/s memang terjadi, kandidat paling masuk akal adalah
  polling/serial/debug/backlog dan cara library mengeluarkan sampel, bukan
  sample-rate register logger; bukti runtime diperlukan sebelum menyimpulkan.

### GSR dan SHT31

- [VERIFIED-CODE] `edge_firmware/suaka_hw_logger/src/main.cpp:238-241,302-303`:
  GSR memakai `analogReadMilliVolts(GPIO1)`, 8-sample mean, ADC 12-bit, 11 dB.
- [VERIFIED-CODE] `edge_firmware/suaka_hw_logger/gui/suaka_logger_gui.py:335-341`:
  `R=(Vcc+2*V)*10000/(Vopen-V)` ohm dan `µS=1e6/R`; default Vcc=3300 mV,
  Vopen=1850 mV, dapat diedit dan Vopen dapat dikalibrasi dari dua detik data.
  Formula valid hanya pada cabang GUI ketika `Vopen-mV>1`, sehingga secara
  operasional `mV < Vopen-1`; karakterisasi sensor di luar rentang ini:
  **tidak bisa dicek** dari source saja.
- [VERIFIED-CODE] Pada 1978 mV, `denom=1850-1978=-128<=1`, maka GUI langsung
  mengembalikan `0.0`; inilah alasan tampilan `0.000 µS`, bukan konduktansi nol
  yang terukur. Arah formula juga menunjukkan ADC naik menuju/di atas Vopen
  berarti konduktansi turun/tidak valid.
- [VERIFIED-CODE] `.../main.cpp:192-216,335`: SHT31 single-shot high-repeatability
  tanpa clock stretching, trigger lalu read pada periode berikutnya (~4 Hz),
  dengan CRC; tidak ada fitur AI di logger. [VERIFIED-CODE] `.../main.cpp:182-216`
  menunjukkan hanya konversi suhu/RH.

## 2. Inventaris model dan provenance

- [VERIFIED-CODE] `edge_firmware/suaka_sensor_ai/src/feature_spec.json:3-26` dan
  `suaka-ai-core/src/train_baseline_rf.py:52-63,265-294`: order
  `[hr, hrv_rmssd, eda_mean, delta_temp]`, 3 z-score + delta temp raw, window 60 s,
  stride 60 s, 15 estimators, depth 8.
- [VERIFIED-CODE] `edge_firmware/suaka_sensor_ai/src/model.h:11-6299`: 15 tree,
  2 class vote, empat indeks `x[0]..x[3]`; parser source menghitung 288/233/314/204
  threshold untuk fitur 0/1/2/3. Rentang threshold: `x0 [-1.66,1.56]`,
  `x1 [-2.32,2.13]`, `x2 [-1.03,2.86]`, `x3 [-0.43,0.29]` (dibulatkan 2 desimal;
  nilai presisi ada di header).
- [VERIFIED-CODE] `suaka-ai-core/src/train_baseline_rf.py:36-50,99-112`:
  training memakai BVP 64 Hz, Butterworth SOS order 3 bandpass 0.5–8 Hz,
  `find_peaks(distance=fs*60/180)`, HR dari mean RR dan RMSSD dari successive RR.
  EDA mean adalah mean raw WESAD; delta temp adalah last-first.
- [VERIFIED-CODE] `suaka-ai-core/src/train_baseline_rf.py:202-218,265-274`:
  normalisasi terbaru memakai baseline label-0 per subject dengan population std,
  dan final export memakai `mask_prob=0.2`, RF random_state 42.
- [VERIFIED-RUN] `Get-Item` menunjukkan `model.h` last-write `2026-10-30 10:37:39`,
  sedangkan `train_baseline_rf.py` `2026-11-06 11:33:11` dan `feature_spec.json`
  `2026-11-06 00:47:50`. [ASSUMPTION] Header mungkin stale; metadata model cocok
  dengan kontrak terbaru, tetapi tanpa dataset+run export tidak dapat dibuktikan
  bahwa header berasal dari script terbaru.

## 3. Akar masalah MAX30102

| Perbedaan | Bukti | Penilaian |
|---|---|---|
| Logger `Wire.begin(...,100k)` sekali; AI begin pins/clock lalu library begin dan re-begin setelahnya | [VERIFIED-CODE] logger `main.cpp:308-310`; AI `main.cpp:700-717` | Paling mungkin: state bus/pin/clock/library side effect |
| Logger driver sendiri; AI SparkFun `particleSensor.begin(Wire,100k,0x57)` | [VERIFIED-CODE] logger `main.cpp:73-79`; AI `main.cpp:4,709` | Paling mungkin: library implementation/compatibility |
| Logger repeated-start untuk pointer+read; AI library internal, tidak tersedia di repo | [VERIFIED-CODE] logger `main.cpp:73-79`; [ASSUMPTION] perilaku internal library | Perlu logic-analyzer/source library untuk membuktikan |
| Logger `0x27`, average 1, 100 sps, LED ~7 mA; AI `setup(0x3F,4,2,400,411,16384)` | [VERIFIED-CODE] logger `main.cpp:144-151`; AI `main.cpp:711-713,200-203` | Perbedaan config besar, tetapi terjadi sesudah probe `begin()` |
| Polling logger 100 Hz; AI `check()` + drain `available()` dan `nextSample()` | [VERIFIED-CODE] logger `main.cpp:323-334`; AI `main.cpp:471-502` | Dapat menjelaskan rate/jitter setelah init, bukan probe -1 |
| Timeout logger 20 ms; AI timeout eksplisit tidak tampak | [VERIFIED-CODE] logger `main.cpp:309`; [VERIFIED-CODE] AI `main.cpp:1-811` tidak menemukan `setTimeOut` | Kandidat sekunder |

Rekomendasi minimal: pakai driver register-level logger sebagai sumber MAX30102
untuk inference, lalu tambahkan adaptor yang memberi stream IR bertimestamp dan
pertahankan `Wire.begin(GPIO5,GPIO6,100000)` sekali. [VERIFIED-CODE] logger sudah
terbukti berhasil pada hardware menurut source/status design; [ASSUMPTION] tetap
perlu satu smoke test board setelah adaptor dibuat.

## 4. Matriks kompatibilitas fitur

| Fitur | Training | Hardware/runtime | Status | Bukti |
|---|---|---|---|---|
| `hr` | BVP 64 Hz, bandpass 0.5–8, positive peaks, mean RR | SparkFun IR; library `checkForBeat`, RR diterima 250–2000 ms; sample output setup 400 sps/avg4 | UNKNOWN/MISMATCH | [VERIFIED-CODE] train `99-112`; AI `471-546`; polarity internal library dan rate aktual **tidak bisa dicek** |
| `hrv_rmssd` | RMSSD dari RR peak interval dalam 60 s | RR dari `millis()` beat timestamps, bukan timestamp FIFO; min 4 beat | MISMATCH | [VERIFIED-CODE] train `109-112`; AI `515-532,609-612` |
| `eda_mean` | mean `WESAD_raw_signal` | mean `analogRead()` ADC 12-bit; GUI µS terpisah dan dapat 0 pada 1978 mV | MISMATCH | [VERIFIED-CODE] train `115-119`; AI `459-469`; spec `21-22` |
| `delta_temp` | E4/WESAD TEMP last-first, 4 Hz | SHT31 air/board, runtime 1 Hz, last-first Celsius | MISMATCH/UNKNOWN | [VERIFIED-CODE] train `122-126`; AI `444-457`; sensor semantics E4 vs SHT31 tidak tersedia di source |
| Window/stride | 60/60 s | calibration 30 s lalu window reset tiap 60 s | OK cadence, normalization gap | [VERIFIED-CODE] train `36-39`; AI `25-26,767-805` |

Hipotesis wajib:

- (a) [VERIFIED-CODE] runtime memang memakai 30 s calibration dan std floor 1 ms
  (`main.cpp:562-574`), sedangkan training memakai std baseline label-0 windows
  (`train_baseline_rf.py:202-210`). Angka `z=-296` tertentu **tidak bisa dicek**
  tanpa data runtime; hipotesis perbedaan statistik valid.
- (b) [VERIFIED-CODE] firmware memakai ADC mentah (`main.cpp:459-469`) dan
  training raw WESAD (`train_baseline_rf.py:115-119`); unit dan arah antar sensor
  tidak sama/terkalibrasi, sehingga hipotesis mismatch EDA diterima.
- (c) [VERIFIED-RUN] mtime menunjukkan risiko stale; exact stale status **tidak bisa
  dicek** tanpa merekonstruksi dataset dan export.

## 5. Normalisasi

`norm_constants.json` disimpan sebagai placeholder eksplisit `status=not_checked`;
tidak ada angka rekaan. [VERIFIED-RUN] Perintah:

```powershell
suaka-ai-core\venv\Scripts\python.exe edge_firmware\compat_check\calculate_norm_constants.py
```

gagal: interpreter venv menunjuk ke Windows Store Python yang tidak dapat dibuat.
Script akan menghasilkan pooled label-0 population std serta mean/std dan p5/p50/p95
untuk label 0/1 setelah Python+numpy/pandas/scipy/sklearn tersedia.

## 6. Parity port model

`model_harness.cpp` tersedia dan tidak menimpa `model.h`. [VERIFIED-RUN] Perintah
`g++ edge_firmware\compat_check\model_harness.cpp -std=c++17 -o edge_firmware\compat_check\model_harness.exe`
gagal karena `g++` tidak ditemukan. Reproduksi penuh (>=1000 random + real vectors,
sklearn fit dengan mask_prob=0.2, lalu C++ compare) **tidak bisa dicek** pada host
ini; mismatch count tidak boleh diasumsikan nol. Setelah toolchain tersedia,
tambahkan ekspor prediksi sklearn ke harness dan laporkan `mismatches/total`.

## 7. Replay offline

`replay_features.py` dibuat dengan definisi training: 0.5–8 Hz, `find_peaks`, HR,
RMSSD, EDA mean, delta temp, z-score, dan flag p5–p95. [VERIFIED-CODE] Dua CSV
existing hanya berisi `ir=red=0`, sehingga replay HR/HRV akan `insufficient_ppg`;
tidak ada CSV dengan jari yang dapat memvalidasi pipeline. Rekaman yang dibutuhkan:
3 menit tanpa jari untuk noise/zero-contact, lalu 5 menit jari diam dengan posisi
stabil; simpan juga serial debug AI jika ingin mengukur beat acceptance dan rate.
Uji sintetis kecil belum dijalankan karena interpreter Python tidak bisa dibuat;
hasil sintetis **tidak boleh dianggap hasil hardware**.

## Ketidakcocokan terurut dan perbaikan minimal

1. **P0 — EDA unit/arah mismatch.** [VERIFIED-CODE] ADC runtime vs WESAD raw
   (`feature_spec.json:21-22`). Perbaikan: pilih satu unit, idealnya konversi
   hardware yang tervalidasi lalu retrain/export; 4–8 jam termasuk capture+uji.
2. **P0 — Normalisasi runtime berbeda dari training.** [VERIFIED-CODE] 30 s
   baseline vs label-0 pooled window. Perbaikan: hitung statistik dengan kontrak
   yang sama atau retrain memakai calibration 30 s; 4–8 jam.
3. **P1 — Model provenance stale tidak terbukti.** [VERIFIED-RUN] mtime header lebih
   tua dari script. Perbaikan: reproducible export dan hash model/spec; 1–2 jam
   setelah environment siap.
4. **P1 — PPG hardware rate/timestamp belum terbukti 64 Hz.** [VERIFIED-CODE]
   training 64 Hz, runtime config 400/avg4; rate aktual logger 84 claim tidak
   tersedia. Perbaikan: driver logger + timestamp/counter FIFO dan resampling 64 Hz;
   4–8 jam.
5. **P1 — Suhu bukan modality yang sama.** [VERIFIED-CODE] SHT31 runtime vs E4
   training. Perbaikan minimal: retrain dengan SHT31 atau keluarkan delta_temp dan
   train model 3 fitur; 4–12 jam termasuk evaluasi.
6. **P2 — Replay/port regression belum executable di host.** [VERIFIED-RUN] Python
   dan g++ gagal. Perbaikan: perbaiki venv/install toolchain; 1–2 jam.

## Pertanyaan terbuka untuk manusia

- Apakah target deployment memang GSR Grove dalam ADC count, atau ada kalibrasi
  konduktansi yang harus dijadikan unit training?
- Apakah tim memilih retrain WESAD dengan SHT31, atau menghapus delta_temp?
- Dapatkah disediakan CSV 60 s+ dengan jari stabil dan serial debug `@S/@BEAT`?
- Apa commit/hash resmi yang dianggap sebagai training terbaru?
- Apakah Python environment/toolchain boleh diperbaiki atau harus dijalankan di PC
  lain?

## Lima langkah berikutnya paling berdampak

1. Tetapkan kontrak unit EDA dan ulangi training/export secara reproducible.
2. Samakan normalisasi runtime dengan label-0 baseline atau retrain untuk 30 s.
3. Gunakan driver MAX30102 logger, ukur counter FIFO dan resample ke 64 Hz.
4. Putuskan nasib `delta_temp` berdasarkan modality SHT31 vs E4.
5. Jalankan `calculate_norm_constants.py`, replay CSV jari nyata, dan parity harness
   pada environment Python+C++ yang berfungsi.
