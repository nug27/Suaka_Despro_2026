# Laporan bukti sensor SUAKA - sesi `pio_261118-195945`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: finger (60s), ledsweep (58s), accel6 (180s), motion (60s)
- Referensi: `{"hr_bpm": [70.0, 80.0]}`
- Catatan: finger: HR jam dilaporkan rentang 70-80 bpm (bukan angka persis); sensor menghadap atas; cfg teman finger: HR jam dilaporkan rentang 70-80 bpm (bukan angka persis); sensor menghadap atas; cfg teman motion: HR jam 70-80 bpm; IR turun ke ~13k karena kontak jari berubah saat bergerak; accel6 dibatalkan setelah +Z/-Z finger: HR jam dilaporkan rentang 70-80 bpm (bukan angka persis); sensor menghadap atas; cfg teman motion: HR jam 70-80 bpm; IR turun ke ~13k karena kontak jari berubah saat bergerak; accel6 dibatalkan setelah +Z/-Z finger: HR jam dilaporkan rentang 70-80 bpm (bukan angka persis); sensor menghadap atas; cfg teman motion: HR jam 70-80 bpm; IR turun ke ~13k karena kontak jari berubah saat bergerak; accel6 dibatalkan setelah +Z/-Z

## Ringkasan verdict

| Modul | Verdict |
|---|---|
| I2C bus | **NORMAL** |
| Transfer | **BERMASALAH** |
| Timing | **PERINGATAN** |
| Firmware | **PERINGATAN** |
| MAX30102 | **BERMASALAH** |
| Firmware teman | **TIDAK DIUJI** |
| MPU6050 | **BERMASALAH** |
| SHT31 | **BERMASALAH** |
| INA219 | **BERMASALAH** |
| GSR | **BERMASALAH** |

## Heart rate: perbandingan metode per fase

Rujukan = robust & autocorr. Kualitas dari skor autokorelasi (lihat hr_methods.py). HR fase berkualitas 'buruk' jangan dipakai.

| Fase | Kualitas | Metode | HR (bpm) | Jumlah detak | Smartwatch | Error |
|---|---|---|---|---|---|---|
| finger | baik | firmware_teman (SparkFun PBA) | 80.5 | 70 | 75.0 | 5.5 |
| finger | baik | suaka_pipeline (firmware AI) | 90.8 | 91 | 75.0 | 15.8 |
| finger | baik | robust_prominence (rujukan) | 81.1 | 81 | 75.0 | 6.1 |
| finger | baik | autocorr (rujukan) | 80.7 | - | 75.0 | 5.7 |
| finger | baik | spectral_welch (info) | 82.5 | - | 75.0 | 7.5 |
| finger | baik (25/25 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 79.3 | - | 75.0 | 4.3 |
| finger | baik (25/25 window) | suaka_pipeline (firmware AI) · median window 'baik' | 91.4 | - | 75.0 | 16.4 |
| finger | baik (25/25 window) | robust_prominence (rujukan) · median window 'baik' | 80.5 | - | 75.0 | 5.5 |
| finger | baik (25/25 window) | autocorr (rujukan) · median window 'baik' | 80.2 | - | 75.0 | 5.2 |
| motion | baik | firmware_teman (SparkFun PBA) | - | - | 75.0 | - |
| motion | baik | suaka_pipeline (firmware AI) | 114.6 | 115 | 75.0 | 39.6 |
| motion | baik | robust_prominence (rujukan) | 81.1 | 80 | 75.0 | 6.1 |
| motion | baik | autocorr (rujukan) | 78.1 | - | 75.0 | 3.1 |
| motion | baik | spectral_welch (info) | 82.5 | - | 75.0 | 7.5 |
| motion | baik (24/25 window) | firmware_teman (SparkFun PBA) · median window 'baik' | - | - | 75.0 | - |
| motion | baik (24/25 window) | suaka_pipeline (firmware AI) · median window 'baik' | 106.9 | - | 75.0 | 31.9 |
| motion | baik (24/25 window) | robust_prominence (rujukan) · median window 'baik' | 81.1 | - | 75.0 | 6.1 |
| motion | baik (24/25 window) | autocorr (rujukan) · median window 'baik' | 80.0 | - | 75.0 | 5.0 |

## Sweep arus LED IR [ledsweep]

| segmen | ir_dc | ir_max | saturasi_frac | pi_pct | autocorr_r | kualitas | hr_robust |
|---|---|---|---|---|---|---|---|
| led_0x10 | 13193.74 | 13402.00 | 0.00 | 1.74 | 0.82 | baik | 78.95 |
| led_0x1F | 13364.77 | 13532.00 | 0.00 | 1.43 | 0.65 | baik | 77.92 |
| led_0x24 | 13242.75 | 13455.00 | 0.00 | 1.60 | 0.62 | baik | 85.71 |
| led_0x3F | 13518.38 | 13646.00 | 0.00 | 0.89 | 0.75 | baik | 78.95 |
| led_0x5F | 13406.96 | 13640.00 | 0.00 | 1.42 | 0.76 | baik | 80.00 |
| led_0x7F | 13373.70 | 13559.00 | 0.00 | 1.45 | 0.87 | baik | 81.08 |
| led_0xBF | 13279.55 | 13508.00 | 0.00 | 1.77 | 0.80 | baik | 80.00 |

## Kalibrasi accel 6 posisi [accel6]

| sumbu | baca_+1g | baca_-1g | offset_g | skala | koreksi |
|---|---|---|---|---|---|
| Z | 1.02 | -0.81 | 0.11 | 0.91 | a_z = (raw_g - 0.1081) / 0.9141 |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| I2C bus | SDA (GPIO5) idle: level=1, dg pulldown=1, 3205 mV | 3205 | HIGH walau pulldown internal, 3.0-3.3 V (ada pull-up eksternal) | NORMAL |  |
| I2C bus | SCL (GPIO6) idle: level=1, dg pulldown=1, 3205 mV | 3205 | HIGH walau pulldown internal, 3.0-3.3 V (ada pull-up eksternal) | NORMAL |  |
| INA219 | ACK I2C 0x40 (100x) | 100 | 100/100 | NORMAL |  |
| SHT31 | ACK I2C 0x44 (100x) | 100 | 100/100 | NORMAL |  |
| MAX30102 | ACK I2C 0x57 (100x) | 100 | 100/100 | NORMAL |  |
| MPU6050 | ACK I2C 0x68 (100x) | 100 | 100/100 | NORMAL |  |
| Transfer | Record diterima / dikirim board [finger] | 16529 / 16555 | sama | BERMASALAH | Ada baris hilang/korup antara board dan file log |
| Transfer | Record diterima / dikirim board [ledsweep] | 15452 / 15452 | sama | NORMAL |  |
| Transfer | Record diterima / dikirim board [accel6] | 27494 / 27494 | sama | NORMAL |  |
| Transfer | Record diterima / dikirim board [motion] | 16544 / 16544 | sama | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger] | 99.767 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [ledsweep] | 99.661 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [accel6] | 99.799 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [motion] | 99.717 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [finger] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [ledsweep] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [accel6] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [motion] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger] | 99.817 | 100 Hz ±3%, tanpa gap | PERINGATAN | gap=2, max dt=110.0 ms |
| Timing | Laju MPU6050 [ledsweep] | 100.001 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [accel6] | 100.000 | 100 Hz ±3%, tanpa gap | PERINGATAN | gap=1, max dt=29.8 ms |
| Timing | Laju MPU6050 [motion] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger] | 4.002 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [ledsweep] | 4.001 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [accel6] | 4.001 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [motion] | 4.001 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [finger] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [ledsweep] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [accel6] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [motion] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger] | 9.983 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [ledsweep] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [accel6] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [motion] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger] | 49.952 | 50 Hz ±3%, tanpa gap | PERINGATAN | gap=1, max dt=100.0 ms |
| Timing | Laju GSR ADC [ledsweep] | 50.008 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [accel6] | 50.012 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [motion] | 50.010 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger] | 9.983 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [ledsweep] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [accel6] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [motion] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Firmware | Loop maks (us) | 29813 | < 10000 us (1 tick) | PERINGATAN | Tick melebihi 10 ms -> sampel telat |
| Firmware | Tick overrun | 0 | 0 | NORMAL |  |
| I2C bus | Total error I2C selama stream | 0 | 0 | NORMAL | Lihat baris E di evidence_long.csv untuk modul & kode |
| MAX30102 | Kontinuitas nomor sampel FIFO | 1 | 0 loncatan | BERMASALAH |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 31 | 0 | BERMASALAH | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 99.746 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | ALC overflow (cahaya ambien berlebih) | 0 | 0 | NORMAL | Cahaya sekitar masuk sensor -> sinyal rusak |
| MAX30102 | Suhu die MAX30102 (°C) | 35.234 | 25-40 °C | NORMAL |  |
| MAX30102 | [finger] IR DC rata-rata (count, cfg teman) | 58310.209 | jari: 40k-110k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.000 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger] Kualitas sinyal (autokorelasi / PI) | baik (r=0.81, PI=1.24%) | baik: r ≥ 0.50 & PI 0.05-5 % | NORMAL | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger] Firmware teman: detak ≥140 bpm | 0.000 | < 0.02 | NORMAL | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger] Rasio puncak pipeline AI / rujukan | 1.123 | ≈ 1.0 | NORMAL | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger] Perfusion index IR (%) | 1.240 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger] HR firmware_teman (SparkFun PBA) vs smartwatch | 80.5 vs 75.0 (Δ +5.5) | |Δ| ≤ 5 bpm | PERINGATAN |  |
| MAX30102 | [finger] HR suaka_pipeline (firmware AI) vs smartwatch | 90.8 vs 75.0 (Δ +15.8) | |Δ| ≤ 5 bpm | BERMASALAH |  |
| MAX30102 | [finger] HR robust_prominence (rujukan) vs smartwatch | 81.1 vs 75.0 (Δ +6.1) | |Δ| ≤ 5 bpm | PERINGATAN |  |
| MAX30102 | [finger] HR autocorr (rujukan) vs smartwatch | 80.7 vs 75.0 (Δ +5.7) | |Δ| ≤ 5 bpm | PERINGATAN |  |
| MAX30102 | [finger] Fraksi window 10 s berkualitas 'baik' | 1.000 | ≥ 0.5 | NORMAL | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | -1.235 | |bias| ≤ 3 bpm | NORMAL | rujukan median = 80.3 bpm |
| MAX30102 | [finger] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 9.082 | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 80.3 bpm |
| MAX30102 | [accel6] IR DC rata-rata (count, cfg teman) | 418.126 | jari: 40k-110k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [motion] IR DC rata-rata (count, cfg teman) | 13011.178 | jari: 40k-110k; tanpa jari: < 10k | PERINGATAN | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [motion] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.025 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [motion] Kualitas sinyal (autokorelasi / PI) | baik (r=0.63, PI=1.17%) | baik: r ≥ 0.50 & PI 0.05-5 % | NORMAL | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [motion] Rasio puncak pipeline AI / rujukan | 1.438 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [motion] Perfusion index IR (%) | 1.168 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [motion] HR suaka_pipeline (firmware AI) vs smartwatch | 114.6 vs 75.0 (Δ +39.6) | |Δ| ≤ 5 bpm | BERMASALAH |  |
| MAX30102 | [motion] HR robust_prominence (rujukan) vs smartwatch | 81.1 vs 75.0 (Δ +6.1) | |Δ| ≤ 5 bpm | PERINGATAN |  |
| MAX30102 | [motion] HR autocorr (rujukan) vs smartwatch | 78.1 vs 75.0 (Δ +3.1) | |Δ| ≤ 5 bpm | NORMAL |  |
| MAX30102 | [motion] Fraksi window 10 s berkualitas 'baik' | 0.960 | ≥ 0.5 | NORMAL | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [motion] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | - | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 80.5 bpm |
| MAX30102 | [motion] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 29.114 | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 80.5 bpm |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | WHO_AM_I | 104 | 104 (0x68) | NORMAL |  |
| MPU6050 | Cek diam (bias/noise) | tidak ada fase idle | jalankan tes idle | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | 31.260 | suhu ruang + 0..10 °C | NORMAL |  |
| SHT31 | Fraksi CRC valid | 0.750 | 1.0 | BERMASALAH | CRC salah = data korup di bus I2C |
| SHT31 | Heater internal aktif (status bit13) | 0 | 0 | NORMAL | Heater ON menaikkan suhu terbaca beberapa °C |
| SHT31 | Reset terdeteksi (status bit4) selama stream | 0 | 0 | NORMAL | Brown-out / suplai sensor turun |
| SHT31 | Command/CRC error (status bit1/0) | 0 | 0 | NORMAL |  |
| SHT31 | [finger] Suhu (°C) mean/std | 31.11 / 0.076 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger] Noise sampel-ke-sampel suhu (°C) | 0.015 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger] RH (%) mean | 67.996 | 10-90 % | NORMAL |  |
| SHT31 | [ledsweep] Suhu (°C) mean/std | 31.42 / 0.065 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [ledsweep] Noise sampel-ke-sampel suhu (°C) | 0.014 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [ledsweep] RH (%) mean | 67.316 | 10-90 % | NORMAL |  |
| SHT31 | [accel6] Suhu (°C) mean/std | 30.97 / 0.131 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [accel6] Noise sampel-ke-sampel suhu (°C) | 0.020 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [accel6] RH (%) mean | 67.768 | 10-90 % | NORMAL |  |
| SHT31 | [motion] Suhu (°C) mean/std | 31.30 / 0.136 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [motion] Noise sampel-ke-sampel suhu (°C) | 0.014 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [motion] RH (%) mean | 68.124 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | -0.004 | |tren| < 0.2 °C/mnt saat lingkungan stabil | NORMAL | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | -0.096 | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Fraksi ACK sebelum baca | 1.000 | 1.0 | NORMAL | NACK = chip mati / kehilangan suplai |
| INA219 | Fraksi baca register gagal | 0.000 | 0 | NORMAL |  |
| INA219 | CONFIG tetap 0x0B9F (yang ditulis) | 0.000 | 1.0 | BERMASALAH | Config balik ke default 0x399F = chip ter-reset (power-on reset berulang) |
| INA219 | Jumlah baca dengan CONFIG = default reset 0x399F | 2756 | 0 | BERMASALAH | Bukti chip kehilangan daya -> VCC INA219 tidak tersambung 3V3 |
| INA219 | Register CALIBRATION | 0 | 0 di firmware ini | NORMAL | Cal=0 -> register CURRENT/POWER selalu 0; arus harus dihitung dari shunt (sudah dilakukan) |
| INA219 | Tegangan bus (V) | 0.671 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | 0.002 / 0.031 | ≠0 saat ada beban | PERINGATAN | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| INA219 | Fraksi CNVR=1 (konversi baru) | 0.200 | > 0.5 | PERINGATAN |  |
| INA219 | Uji idle: config hilang/NACK setelah bus diam (ms) | 1,2,5,10,20,50,100 | tidak ada | BERMASALAH | Chip hidup parasit dari SDA/SCL; begitu bus diam ia mati -> VCC INA219 harus disambung 3V3 |
| MAX30102 | [ledsweep] Arus LED IR terbaik (r autokorelasi tertinggi, tanpa saturasi) | led_0x7F (r=0.87, DC=13374) | r ≥ 0.50 | NORMAL | Pakai nilai ini di firmware (register 0x0D); kalau semua r rendah -> masalah kontak, bukan LED |
| MPU6050 | [accel6] Offset accel Z (g) | 0.108 | |offset| ≤ 0.03 g | BERMASALAH | Kurangkan offset ini di firmware |
| MPU6050 | [accel6] Skala accel Z | 0.914 | 1.00 ± 0.03 | PERINGATAN |  |
| MPU6050 | [accel6] Bias gyro rata-rata semua posisi (°/s) | x -8.29, y 0.55, z 1.94 | kurangkan di firmware | PERINGATAN |  |
| GSR | [finger] Tegangan output (mV) mean/std | 2060.8 / 4.85 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | Penurunan tegangan saat elektroda dipakai (mV) | 12.711 | > 20 mV | BERMASALAH | ≈0 = elektroda tidak kontak / kabel putus / sensor tidak merespons kulit |
| GSR | Konduktansi kulit saat dipakai (µS) | 0.171 | 1-20 µS (istirahat) | PERINGATAN | Dihitung dg V_open dari fase idle (kalibrasi empiris) |
| GSR | [ledsweep] Tegangan output (mV) mean/std | 2059.9 / 4.73 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [accel6] Tegangan output (mV) mean/std | 2059.6 / 4.83 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [motion] Tegangan output (mV) mean/std | 2058.8 / 4.81 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | V_open dipakai (gsrcal 'open' > fase idle > boot) (mV) | 2073.500 | dipakai sbg konstanta kalibrasi | NORMAL | Firmware lama pakai GSR_ADC_OPEN=2048 (asumsi) / 1850 mV di GUI |

## Diagnosa boot (level pin & register)

| Pin | GPIO | level (no pull) | level (pulldown int.) | mV |
|---|---|---|---|---|
| SDA | 5 | 1 | 1 | 3205 |
| SCL | 6 | 1 | 1 | 3205 |
| MOTOR | 7 | 0 | -1 | -1 |

Scan I2C (alamat ACK / error non-NACK): `[['0x40', '0'], ['0x44', '0'], ['0x57', '0'], ['0x68', '0']]`

| Modul | Register | Nilai |
|---|---|---|
| MAX | 0x02 | 0x0000 (0) |
| MAX | 0x03 | 0x0002 (2) |
| MAX | 0x08 | 0x005F (95) |
| MAX | 0x09 | 0x0003 (3) |
| MAX | 0x0A | 0x006F (111) |
| MAX | 0x0C | 0x000A (10) |
| MAX | 0x0D | 0x003F (63) |
| MAX | 0xFE | 0x0003 (3) |
| MAX | 0xFF | 0x0015 (21) |
| MPU | 0x19 | 0x0009 (9) |
| MPU | 0x1A | 0x0003 (3) |
| MPU | 0x1B | 0x0000 (0) |
| MPU | 0x1C | 0x0000 (0) |
| MPU | 0x6B | 0x0001 (1) |
| MPU | 0x75 | 0x0068 (104) |
| SHT | status | 0x0040 (64) |
| INA | 0x00_before | 0x399F (14751) |
| INA | 0x00_after | 0x0B9F (2975) |
| INA | 0x01 | 0x0000 (0) |
| INA | 0x02 | 0x0000 (0) |
| INA | 0x03 | 0x0000 (0) |
| INA | 0x04 | 0x0000 (0) |
| INA | 0x05 | 0x0000 (0) |

Uji idle INA219 (tulis CONFIG 0x0B9F, diam N ms, cek ACK & CONFIG):

| idle ms | write ok | ACK | CONFIG |
|---|---|---|---|
| 0 | 1 | 1 | 0x0B9F |
| 1 | 1 | 0 | 0x399F |
| 2 | 1 | 0 | 0x399F |
| 5 | 1 | 0 | 0x399F |
| 10 | 1 | 0 | 0x399F |
| 20 | 1 | 0 | 0x399F |
| 50 | 1 | 0 | 0x399F |
| 100 | 1 | 0 | 0x399F |

GSR saat boot (200 sampel): mean ADC 2364.2, std 11.46, min 2340, max 2407, 2073.5 mV

## Kontinuitas / timing stream

| stream | name | phase | n | dur_s | rate_hz | expected_hz | gaps | max_dt_ms | jitter_ms | max_host_gap_ms |
|---|---|---|---|---|---|---|---|---|---|---|
| F | MAX30102 FIFO | finger | 5986 | 59.99 | 99.77 | 100 | 0 | 100.00 | 1.54 | 52.00 |
| F | MAX30102 FIFO | ledsweep | 5581 | 55.99 | 99.66 | 100 | 0 | 20.01 | 0.83 | 57.00 |
| F | MAX30102 FIFO | accel6 | 9947 | 99.66 | 99.80 | 100 | 0 | 29.80 | 0.91 | 65.00 |
| F | MAX30102 FIFO | motion | 5983 | 59.99 | 99.72 | 100 | 0 | 20.02 | 0.86 | 62.00 |
| X | MAX die temp | finger | 59 | 58.00 | 1.00 | 1 | 0 | 1000.01 | 0.00 | 52.00 |
| X | MAX die temp | ledsweep | 56 | 55.00 | 1.00 | 1 | 0 | 1000.01 | 0.01 | 32.00 |
| X | MAX die temp | accel6 | 100 | 99.00 | 1.00 | 1 | 0 | 1000.01 | 0.00 | 65.00 |
| X | MAX die temp | motion | 60 | 59.00 | 1.00 | 1 | 0 | 1000.01 | 0.00 | 62.00 |
| M | MPU6050 | finger | 5989 | 59.99 | 99.82 | 100 | 2 | 110.01 | 1.33 | 52.00 |
| M | MPU6050 | ledsweep | 5600 | 55.99 | 100.00 | 100 | 0 | 13.48 | 0.07 | 57.00 |
| M | MPU6050 | accel6 | 9967 | 99.66 | 100.00 | 100 | 1 | 29.85 | 0.23 | 65.00 |
| M | MPU6050 | motion | 6000 | 59.99 | 100.00 | 100 | 0 | 17.11 | 0.12 | 62.00 |
| T | SHT31 | finger | 240 | 59.73 | 4.00 | 4 | 0 | 250.65 | 1.65 | 52.00 |
| T | SHT31 | ledsweep | 224 | 55.74 | 4.00 | 4 | 0 | 251.06 | 0.92 | 32.00 |
| T | SHT31 | accel6 | 399 | 99.48 | 4.00 | 4 | 0 | 250.66 | 1.43 | 65.00 |
| T | SHT31 | motion | 240 | 59.74 | 4.00 | 4 | 0 | 250.66 | 1.05 | 62.00 |
| U | SHT31 status | finger | 60 | 59.00 | 1.00 | 1 | 0 | 1001.82 | 0.24 | 52.00 |
| U | SHT31 status | ledsweep | 56 | 55.00 | 1.00 | 1 | 0 | 1000.01 | 0.01 | 32.00 |
| U | SHT31 status | accel6 | 100 | 99.00 | 1.00 | 1 | 0 | 1000.01 | 0.00 | 65.00 |
| U | SHT31 status | motion | 60 | 59.00 | 1.00 | 1 | 0 | 1000.01 | 0.00 | 62.00 |
| P | INA219 | finger | 599 | 59.90 | 9.98 | 10 | 0 | 200.00 | 4.14 | 52.00 |
| P | INA219 | ledsweep | 560 | 55.90 | 10.00 | 10 | 0 | 101.08 | 0.68 | 57.00 |
| P | INA219 | accel6 | 997 | 99.60 | 10.00 | 10 | 0 | 101.08 | 0.68 | 65.00 |
| P | INA219 | motion | 600 | 59.90 | 10.00 | 10 | 0 | 101.08 | 0.68 | 62.00 |
| G | GSR ADC | finger | 2996 | 59.96 | 49.95 | 50 | 1 | 100.00 | 1.50 | 52.00 |
| G | GSR ADC | ledsweep | 2800 | 55.97 | 50.01 | 50 | 0 | 20.93 | 0.22 | 57.00 |
| G | GSR ADC | accel6 | 4984 | 99.64 | 50.01 | 50 | 0 | 20.93 | 0.28 | 65.00 |
| G | GSR ADC | motion | 3000 | 59.97 | 50.01 | 50 | 0 | 20.93 | 0.24 | 62.00 |
| Q | health/pin | finger | 599 | 59.90 | 9.98 | 10 | 0 | 200.01 | 4.09 | 52.00 |
| Q | health/pin | ledsweep | 560 | 55.90 | 10.00 | 10 | 0 | 100.01 | 0.00 | 57.00 |
| Q | health/pin | accel6 | 996 | 99.50 | 10.00 | 10 | 0 | 100.01 | 0.00 | 65.00 |
| Q | health/pin | motion | 600 | 59.90 | 10.00 | 10 | 0 | 100.91 | 0.07 | 62.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![ppg_finger](figs/ppg_finger.png)

![ppg_motion](figs/ppg_motion.png)

![sht31](figs/sht31.png)


## Log info dari device

- `[boot] chip ESP32-S3 rev 0, cpu 240 MHz, flash 16777216 B, psram 8386279 B, sdk v4.4.7-dirty`
