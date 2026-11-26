# Laporan bukti sensor SUAKA - sesi `hwlogger_suaka_20261107_121548`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: finger_b1 (221.98s), finger_b2 (40.94s), nocontact_b3 (144.63s), finger_b3 (171.04s), nocontact_b5 (22.55s), finger (255.63s)
- Referensi: `{}`

## Ringkasan verdict

| Modul | Verdict |
|---|---|
| I2C bus | **TIDAK DIUJI** |
| Transfer | **TIDAK DIUJI** |
| Timing | **PERINGATAN** |
| Firmware | **TIDAK DIUJI** |
| MAX30102 | **BERMASALAH** |
| Firmware teman | **TIDAK DIUJI** |
| MPU6050 | **BERMASALAH** |
| SHT31 | **BERMASALAH** |
| INA219 | **BERMASALAH** |
| GSR | **PERINGATAN** |

## Heart rate: perbandingan metode per fase

Rujukan = robust & autocorr. Kualitas dari skor autokorelasi (lihat hr_methods.py). HR fase berkualitas 'buruk' jangan dipakai.

| Fase | Kualitas | Metode | HR (bpm) | Jumlah detak | Smartwatch | Error |
|---|---|---|---|---|---|---|
| finger_b1 | buruk | firmware_teman (SparkFun PBA) | 103.7 | 330 | - | - |
| finger_b1 | buruk | suaka_pipeline (firmware AI) | 104.4 | 386 | - | - |
| finger_b1 | buruk | robust_prominence (rujukan) | 71.9 | 19 | - | - |
| finger_b1 | buruk | autocorr (rujukan) | 53.3 | - | - | - |
| finger_b1 | buruk | spectral_welch (info) | 60.0 | - | - | - |
| finger_b1 | baik (47/106 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 98.3 | - | - | - |
| finger_b1 | baik (47/106 window) | suaka_pipeline (firmware AI) · median window 'baik' | 100.2 | - | - | - |
| finger_b1 | baik (47/106 window) | robust_prominence (rujukan) · median window 'baik' | 95.2 | - | - | - |
| finger_b1 | baik (47/106 window) | autocorr (rujukan) · median window 'baik' | 93.7 | - | - | - |
| finger_b2 | buruk | firmware_teman (SparkFun PBA) | 100.7 | 55 | - | - |
| finger_b2 | buruk | suaka_pipeline (firmware AI) | 120.3 | 81 | - | - |
| finger_b2 | buruk | robust_prominence (rujukan) | 14.9 | 5 | - | - |
| finger_b2 | buruk | autocorr (rujukan) | 49.0 | - | - | - |
| finger_b2 | buruk | spectral_welch (info) | 45.0 | - | - | - |
| finger_b2 | baik (9/16 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 94.5 | - | - | - |
| finger_b2 | baik (9/16 window) | suaka_pipeline (firmware AI) · median window 'baik' | 96.3 | - | - | - |
| finger_b2 | baik (9/16 window) | robust_prominence (rujukan) · median window 'baik' | 92.3 | - | - | - |
| finger_b2 | baik (9/16 window) | autocorr (rujukan) · median window 'baik' | 90.1 | - | - | - |
| finger_b3 | buruk | firmware_teman (SparkFun PBA) | 93.5 | 212 | - | - |
| finger_b3 | buruk | suaka_pipeline (firmware AI) | 103.4 | 294 | - | - |
| finger_b3 | buruk | robust_prominence (rujukan) | 63.2 | 18 | - | - |
| finger_b3 | buruk | autocorr (rujukan) | 64.1 | - | - | - |
| finger_b3 | buruk | spectral_welch (info) | 52.5 | - | - | - |
| finger_b3 | baik (61/81 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 92.6 | - | - | - |
| finger_b3 | baik (61/81 window) | suaka_pipeline (firmware AI) · median window 'baik' | 97.0 | - | - | - |
| finger_b3 | baik (61/81 window) | robust_prominence (rujukan) · median window 'baik' | 88.2 | - | - | - |
| finger_b3 | baik (61/81 window) | autocorr (rujukan) · median window 'baik' | 87.3 | - | - | - |
| finger | buruk | firmware_teman (SparkFun PBA) | 99.0 | 237 | - | - |
| finger | buruk | suaka_pipeline (firmware AI) | 118.2 | 503 | - | - |
| finger | buruk | robust_prominence (rujukan) | 72.3 | 47 | - | - |
| finger | buruk | autocorr (rujukan) | 54.0 | - | - | - |
| finger | buruk | spectral_welch (info) | 45.0 | - | - | - |
| finger | baik (33/123 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 99.1 | - | - | - |
| finger | baik (33/123 window) | suaka_pipeline (firmware AI) · median window 'baik' | 97.8 | - | - | - |
| finger | baik (33/123 window) | robust_prominence (rujukan) · median window 'baik' | 89.6 | - | - | - |
| finger | baik (33/123 window) | autocorr (rujukan) · median window 'baik' | 88.3 | - | - | - |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| INA219 | ACK I2C 0x40 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| SHT31 | ACK I2C 0x44 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| MAX30102 | ACK I2C 0x57 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| MPU6050 | ACK I2C 0x68 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| Timing | Laju MAX30102 FIFO [finger_b1] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger_b2] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [nocontact_b3] | 99.972 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger_b3] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [nocontact_b5] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger] | 99.992 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger_b1] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger_b2] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [nocontact_b3] | 99.972 | 100 Hz ±3%, tanpa gap | PERINGATAN | gap=1, max dt=50.0 ms |
| Timing | Laju MPU6050 [finger_b3] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [nocontact_b5] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger] | 99.992 | 100 Hz ±3%, tanpa gap | PERINGATAN | gap=1, max dt=30.0 ms |
| Timing | Laju SHT31 [finger_b1] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger_b2] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [nocontact_b3] | 3.999 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger_b3] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [nocontact_b5] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger_b1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger_b2] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [nocontact_b3] | 9.997 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger_b3] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [nocontact_b5] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger] | 9.999 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger_b1] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger_b2] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [nocontact_b3] | 49.986 | 50 Hz ±3%, tanpa gap | PERINGATAN | gap=1, max dt=60.0 ms |
| Timing | Laju GSR ADC [finger_b3] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [nocontact_b5] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger] | 49.996 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger_b1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger_b2] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [nocontact_b3] | 9.997 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger_b3] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [nocontact_b5] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger] | 9.999 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 0 | 0 | NORMAL | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 71.570 | 100 sps ±2% | PERINGATAN | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | [finger_b1] IR DC rata-rata (count, cfg logger) | 145541.475 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b1] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.000 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger_b1] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.15, PI=1.68%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger_b1] Firmware teman: detak ≥140 bpm | 0.100 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger_b1] Rasio puncak pipeline AI / rujukan | 20.316 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger_b1] Perfusion index IR (%) | 1.681 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger_b1] Fraksi window 10 s berkualitas 'baik' | 0.443 | ≥ 0.5 | PERINGATAN | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger_b1] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | 3.252 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 94.3 bpm |
| MAX30102 | [finger_b1] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 4.061 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 94.3 bpm |
| MAX30102 | [finger_b2] IR DC rata-rata (count, cfg logger) | 142253.093 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b2] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.002 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger_b2] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.05, PI=8.51%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger_b2] Firmware teman: detak ≥140 bpm | 0.073 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger_b2] Rasio puncak pipeline AI / rujukan | 16.200 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger_b2] Perfusion index IR (%) | 8.511 | 0.05-5 % | PERINGATAN | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger_b2] Fraksi window 10 s berkualitas 'baik' | 0.562 | ≥ 0.5 | NORMAL | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger_b2] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | 2.529 | |bias| ≤ 3 bpm | NORMAL | rujukan median = 91.0 bpm |
| MAX30102 | [finger_b2] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 5.564 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 91.0 bpm |
| MAX30102 | [nocontact_b3] IR DC rata-rata (count, cfg logger) | 1386.492 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b3] IR DC rata-rata (count, cfg logger) | 146397.126 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b3] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.001 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger_b3] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.14, PI=5.60%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger_b3] Firmware teman: detak ≥140 bpm | 0.033 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger_b3] Rasio puncak pipeline AI / rujukan | 16.333 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger_b3] Perfusion index IR (%) | 5.599 | 0.05-5 % | PERINGATAN | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger_b3] Fraksi window 10 s berkualitas 'baik' | 0.753 | ≥ 0.5 | NORMAL | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger_b3] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | 4.298 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 87.9 bpm |
| MAX30102 | [finger_b3] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 7.483 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 87.9 bpm |
| MAX30102 | [nocontact_b5] IR DC rata-rata (count, cfg logger) | 5263.121 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger] IR DC rata-rata (count, cfg logger) | 143927.550 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.001 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.09, PI=2.07%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger] Firmware teman: detak ≥140 bpm | 0.143 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger] Rasio puncak pipeline AI / rujukan | 10.702 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger] Perfusion index IR (%) | 2.073 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger] Fraksi window 10 s berkualitas 'baik' | 0.268 | ≥ 0.5 | PERINGATAN | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | 9.993 | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 89.1 bpm |
| MAX30102 | [finger] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 6.629 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 89.1 bpm |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | WHO_AM_I | None | 104 (0x68) | PERINGATAN | Chip klon (0x98=MPU6500/0x72) -> skala bisa beda |
| MPU6050 | [idle] |a| saat diam (g) | 0.983 | 1.000 ± 0.03 g | NORMAL |  |
| MPU6050 | [idle] noise |a| std (g) | 0.040 | < 0.01 g | PERINGATAN | Besar = board bergetar / tidak diam |
| MPU6050 | [idle] bias gx (°/s) | -8.643 | |bias| < 3 °/s (spek pabrik ±20) | PERINGATAN | Perlu kalibrasi offset gyro (rata-rata saat diam dikurangkan) |
| MPU6050 | [idle] noise gx std (°/s) | 14.381 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gy (°/s) | 0.327 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gy std (°/s) | 14.022 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gz (°/s) | 1.910 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gz std (°/s) | 7.899 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | - | suhu ruang + 0..10 °C | PERINGATAN |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | [finger_b1] Suhu (°C) mean/std | 33.34 / 0.238 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger_b1] Noise sampel-ke-sampel suhu (°C) | 0.016 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger_b1] RH (%) mean | 63.907 | 10-90 % | NORMAL |  |
| SHT31 | [finger_b2] Suhu (°C) mean/std | 33.97 / 0.129 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger_b2] Noise sampel-ke-sampel suhu (°C) | 0.022 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger_b2] RH (%) mean | 65.120 | 10-90 % | NORMAL |  |
| SHT31 | [nocontact_b3] Suhu (°C) mean/std | 32.63 / 0.424 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [nocontact_b3] Noise sampel-ke-sampel suhu (°C) | 0.013 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [nocontact_b3] RH (%) mean | 59.222 | 10-90 % | NORMAL |  |
| SHT31 | [finger_b3] Suhu (°C) mean/std | 33.09 / 0.185 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger_b3] Noise sampel-ke-sampel suhu (°C) | 0.016 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger_b3] RH (%) mean | 60.689 | 10-90 % | NORMAL |  |
| SHT31 | [nocontact_b5] Suhu (°C) mean/std | 33.39 / 0.047 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [nocontact_b5] Noise sampel-ke-sampel suhu (°C) | 0.014 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [nocontact_b5] RH (%) mean | 59.793 | 10-90 % | NORMAL |  |
| SHT31 | [finger] Suhu (°C) mean/std | 34.07 / 0.306 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger] Noise sampel-ke-sampel suhu (°C) | 0.015 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger] RH (%) mean | 66.360 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | 0.058 | |tren| < 0.2 °C/mnt saat lingkungan stabil | NORMAL | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | - | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Cek level register (ACK/CONFIG/CNVR) | tidak tersedia | - | PERINGATAN | Sumber data (CSV hw_logger) tidak merekam register; pakai firmware evidence untuk bukti ini |
| INA219 | Tegangan bus (V) | 0.001 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | 0.000 / 0.010 | ≠0 saat ada beban | PERINGATAN | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| GSR | [finger_b1] Tegangan output (mV) mean/std | 1984.6 / 3.03 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [finger_b2] Tegangan output (mV) mean/std | 1985.9 / 2.94 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [nocontact_b3] Tegangan output (mV) mean/std | 1987.0 / 2.97 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [finger_b3] Tegangan output (mV) mean/std | 1988.6 / 2.89 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [nocontact_b5] Tegangan output (mV) mean/std | 1989.8 / 2.98 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [finger] Tegangan output (mV) mean/std | 1991.6 / 3.06 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | V_open dipakai (gsrcal 'open' > fase idle > boot) (mV) | - | dipakai sbg konstanta kalibrasi | PERINGATAN | Firmware lama pakai GSR_ADC_OPEN=2048 (asumsi) / 1850 mV di GUI |

## Diagnosa boot (level pin & register)

| Pin | GPIO | level (no pull) | level (pulldown int.) | mV |
|---|---|---|---|---|

Scan I2C (alamat ACK / error non-NACK): `[]`

| Modul | Register | Nilai |
|---|---|---|

## Kontinuitas / timing stream

| stream | name | phase | n | dur_s | rate_hz | expected_hz | gaps | max_dt_ms | jitter_ms | max_host_gap_ms |
|---|---|---|---|---|---|---|---|---|---|---|
| F | MAX30102 FIFO | finger_b1 | 22198 | 221.97 | 100.00 | 100 | 0 | 10.00 | 0.00 | 133.00 |
| F | MAX30102 FIFO | finger_b2 | 4094 | 40.93 | 100.00 | 100 | 0 | 10.00 | 0.00 | 122.00 |
| F | MAX30102 FIFO | nocontact_b3 | 14463 | 144.66 | 99.97 | 100 | 0 | 50.00 | 0.33 | 127.00 |
| F | MAX30102 FIFO | finger_b3 | 17104 | 171.03 | 100.00 | 100 | 0 | 10.00 | 0.00 | 123.00 |
| F | MAX30102 FIFO | nocontact_b5 | 2255 | 22.54 | 100.00 | 100 | 0 | 10.00 | 0.00 | 115.00 |
| F | MAX30102 FIFO | finger | 25563 | 255.64 | 99.99 | 100 | 0 | 30.00 | 0.13 | 132.00 |
| M | MPU6050 | finger_b1 | 22198 | 221.97 | 100.00 | 100 | 0 | 10.00 | 0.00 | 133.00 |
| M | MPU6050 | finger_b2 | 4094 | 40.93 | 100.00 | 100 | 0 | 10.00 | 0.00 | 122.00 |
| M | MPU6050 | nocontact_b3 | 14463 | 144.66 | 99.97 | 100 | 1 | 50.00 | 0.33 | 127.00 |
| M | MPU6050 | finger_b3 | 17104 | 171.03 | 100.00 | 100 | 0 | 10.00 | 0.00 | 123.00 |
| M | MPU6050 | nocontact_b5 | 2255 | 22.54 | 100.00 | 100 | 0 | 10.00 | 0.00 | 115.00 |
| M | MPU6050 | finger | 25563 | 255.64 | 99.99 | 100 | 1 | 30.00 | 0.13 | 132.00 |
| T | SHT31 | finger_b1 | 888 | 221.75 | 4.00 | 4 | 0 | 250.00 | 0.00 | 352.00 |
| T | SHT31 | finger_b2 | 164 | 40.75 | 4.00 | 4 | 0 | 250.00 | 0.00 | 336.00 |
| T | SHT31 | nocontact_b3 | 578 | 144.29 | 4.00 | 4 | 0 | 290.00 | 1.66 | 340.00 |
| T | SHT31 | finger_b3 | 685 | 171.00 | 4.00 | 4 | 0 | 250.00 | 0.00 | 342.00 |
| T | SHT31 | nocontact_b5 | 90 | 22.25 | 4.00 | 4 | 0 | 250.00 | 0.00 | 332.00 |
| T | SHT31 | finger | 1023 | 255.52 | 4.00 | 4 | 0 | 270.00 | 0.63 | 346.00 |
| P | INA219 | finger_b1 | 2220 | 221.90 | 10.00 | 10 | 0 | 100.00 | 0.00 | 217.00 |
| P | INA219 | finger_b2 | 409 | 40.80 | 10.00 | 10 | 0 | 100.00 | 0.00 | 122.00 |
| P | INA219 | nocontact_b3 | 1447 | 144.64 | 10.00 | 10 | 0 | 140.00 | 1.05 | 220.00 |
| P | INA219 | finger_b3 | 1711 | 171.00 | 10.00 | 10 | 0 | 100.00 | 0.00 | 216.00 |
| P | INA219 | nocontact_b5 | 225 | 22.40 | 10.00 | 10 | 0 | 100.00 | 0.00 | 115.00 |
| P | INA219 | finger | 2557 | 255.62 | 10.00 | 10 | 0 | 120.00 | 0.40 | 132.00 |
| G | GSR ADC | finger_b1 | 11099 | 221.96 | 50.00 | 50 | 0 | 20.00 | 0.00 | 133.00 |
| G | GSR ADC | finger_b2 | 2047 | 40.92 | 50.00 | 50 | 0 | 20.00 | 0.00 | 122.00 |
| G | GSR ADC | nocontact_b3 | 7232 | 144.66 | 49.99 | 50 | 1 | 60.00 | 0.47 | 127.00 |
| G | GSR ADC | finger_b3 | 8552 | 171.02 | 50.00 | 50 | 0 | 20.00 | 0.00 | 123.00 |
| G | GSR ADC | nocontact_b5 | 1128 | 22.54 | 50.00 | 50 | 0 | 20.00 | 0.00 | 115.00 |
| G | GSR ADC | finger | 12782 | 255.64 | 50.00 | 50 | 0 | 40.00 | 0.18 | 132.00 |
| Q | health/pin | finger_b1 | 2220 | 221.90 | 10.00 | 10 | 0 | 100.00 | 0.00 | 217.00 |
| Q | health/pin | finger_b2 | 409 | 40.80 | 10.00 | 10 | 0 | 100.00 | 0.00 | 122.00 |
| Q | health/pin | nocontact_b3 | 1447 | 144.64 | 10.00 | 10 | 0 | 140.00 | 1.05 | 220.00 |
| Q | health/pin | finger_b3 | 1711 | 171.00 | 10.00 | 10 | 0 | 100.00 | 0.00 | 216.00 |
| Q | health/pin | nocontact_b5 | 225 | 22.40 | 10.00 | 10 | 0 | 100.00 | 0.00 | 115.00 |
| Q | health/pin | finger | 2557 | 255.62 | 10.00 | 10 | 0 | 120.00 | 0.40 | 132.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![ppg_finger](figs/ppg_finger.png)

![ppg_finger_b1](figs/ppg_finger_b1.png)

![ppg_finger_b2](figs/ppg_finger_b2.png)

![ppg_finger_b3](figs/ppg_finger_b3.png)

![sht31](figs/sht31.png)


## Log info dari device

