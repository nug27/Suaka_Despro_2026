# Laporan bukti sensor SUAKA - sesi `hwlogger_suaka_20261110_120724`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: nocontact_b1 (50.27s), finger (144.48s), nocontact_b3 (96.03s), finger_b1 (88.44s), finger_b2 (71.48s), nocontact_b6 (49.41s), finger_b3 (112.16s)
- Referensi: `{}`

## Ringkasan verdict

| Modul | Verdict |
|---|---|
| I2C bus | **TIDAK DIUJI** |
| Transfer | **TIDAK DIUJI** |
| Timing | **NORMAL** |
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
| finger | buruk | firmware_teman (SparkFun PBA) | 93.3 | 184 | - | - |
| finger | buruk | suaka_pipeline (firmware AI) | 111.0 | 266 | - | - |
| finger | buruk | robust_prominence (rujukan) | 57.7 | 18 | - | - |
| finger | buruk | autocorr (rujukan) | 59.3 | - | - | - |
| finger | buruk | spectral_welch (info) | 45.0 | - | - | - |
| finger | baik (50/68 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 89.6 | - | - | - |
| finger | baik (50/68 window) | suaka_pipeline (firmware AI) · median window 'baik' | 97.3 | - | - | - |
| finger | baik (50/68 window) | robust_prominence (rujukan) · median window 'baik' | 87.0 | - | - | - |
| finger | baik (50/68 window) | autocorr (rujukan) · median window 'baik' | 85.6 | - | - | - |
| finger_b1 | buruk | firmware_teman (SparkFun PBA) | 122.5 | 168 | - | - |
| finger_b1 | buruk | suaka_pipeline (firmware AI) | 113.3 | 166 | - | - |
| finger_b1 | buruk | robust_prominence (rujukan) | 1.4 | 3 | - | - |
| finger_b1 | buruk | autocorr (rujukan) | 51.8 | - | - | - |
| finger_b1 | buruk | spectral_welch (info) | 112.5 | - | - | - |
| finger_b1 | baik (37/40 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 119.3 | - | - | - |
| finger_b1 | baik (37/40 window) | suaka_pipeline (firmware AI) · median window 'baik' | 116.6 | - | - | - |
| finger_b1 | baik (37/40 window) | robust_prominence (rujukan) · median window 'baik' | 115.4 | - | - | - |
| finger_b1 | baik (37/40 window) | autocorr (rujukan) · median window 'baik' | 113.7 | - | - | - |
| finger_b2 | buruk | firmware_teman (SparkFun PBA) | 120.7 | 60 | - | - |
| finger_b2 | buruk | suaka_pipeline (firmware AI) | 119.4 | 143 | - | - |
| finger_b2 | buruk | robust_prominence (rujukan) | 125.0 | 58 | - | - |
| finger_b2 | buruk | autocorr (rujukan) | 44.4 | - | - | - |
| finger_b2 | buruk | spectral_welch (info) | 135.0 | - | - | - |
| finger_b2 | baik (17/31 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 117.0 | - | - | - |
| finger_b2 | baik (17/31 window) | suaka_pipeline (firmware AI) · median window 'baik' | 125.3 | - | - | - |
| finger_b2 | baik (17/31 window) | robust_prominence (rujukan) · median window 'baik' | 130.4 | - | - | - |
| finger_b2 | baik (17/31 window) | autocorr (rujukan) · median window 'baik' | 132.1 | - | - | - |
| finger_b3 | buruk | firmware_teman (SparkFun PBA) | 113.8 | 106 | - | - |
| finger_b3 | buruk | suaka_pipeline (firmware AI) | 121.8 | 228 | - | - |
| finger_b3 | buruk | robust_prominence (rujukan) | 103.4 | 66 | - | - |
| finger_b3 | buruk | autocorr (rujukan) | 65.0 | - | - | - |
| finger_b3 | buruk | spectral_welch (info) | 45.0 | - | - | - |
| finger_b3 | baik (1/52 window) | firmware_teman (SparkFun PBA) · median window 'baik' | - | - | - | - |
| finger_b3 | baik (1/52 window) | suaka_pipeline (firmware AI) · median window 'baik' | 129.6 | - | - | - |
| finger_b3 | baik (1/52 window) | robust_prominence (rujukan) · median window 'baik' | 131.9 | - | - | - |
| finger_b3 | baik (1/52 window) | autocorr (rujukan) · median window 'baik' | 131.3 | - | - | - |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| INA219 | ACK I2C 0x40 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| SHT31 | ACK I2C 0x44 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| MAX30102 | ACK I2C 0x57 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| MPU6050 | ACK I2C 0x68 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| Timing | Laju MAX30102 FIFO [nocontact_b1] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [nocontact_b3] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger_b1] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger_b2] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [nocontact_b6] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger_b3] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [nocontact_b1] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [nocontact_b3] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger_b1] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger_b2] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [nocontact_b6] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger_b3] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [nocontact_b1] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [nocontact_b3] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger_b1] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger_b2] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [nocontact_b6] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger_b3] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [nocontact_b1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [nocontact_b3] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger_b1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger_b2] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [nocontact_b6] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger_b3] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [nocontact_b1] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [nocontact_b3] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger_b1] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger_b2] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [nocontact_b6] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger_b3] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [nocontact_b1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [nocontact_b3] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger_b1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger_b2] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [nocontact_b6] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger_b3] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 0 | 0 | NORMAL | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 74.340 | 100 sps ±2% | PERINGATAN | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | [nocontact_b1] IR DC rata-rata (count, cfg logger) | 5551.329 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger] IR DC rata-rata (count, cfg logger) | 139942.058 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.001 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.09, PI=10.15%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger] Firmware teman: detak ≥140 bpm | 0.060 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger] Rasio puncak pipeline AI / rujukan | 14.778 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger] Perfusion index IR (%) | 10.149 | 0.05-5 % | PERINGATAN | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger] Fraksi window 10 s berkualitas 'baik' | 0.735 | ≥ 0.5 | NORMAL | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | 3.205 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 86.7 bpm |
| MAX30102 | [finger] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 8.172 | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 86.7 bpm |
| MAX30102 | [nocontact_b3] IR DC rata-rata (count, cfg logger) | 17264.032 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b1] IR DC rata-rata (count, cfg logger) | 157434.111 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b1] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.001 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger_b1] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.02, PI=4.82%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger_b1] Firmware teman: detak ≥140 bpm | 0.167 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger_b1] Rasio puncak pipeline AI / rujukan | 55.333 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger_b1] Perfusion index IR (%) | 4.816 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger_b1] Fraksi window 10 s berkualitas 'baik' | 0.925 | ≥ 0.5 | NORMAL | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger_b1] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | 1.325 | |bias| ≤ 3 bpm | NORMAL | rujukan median = 114.4 bpm |
| MAX30102 | [finger_b1] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 0.702 | |bias| ≤ 3 bpm | NORMAL | rujukan median = 114.4 bpm |
| MAX30102 | [finger_b2] IR DC rata-rata (count, cfg logger) | 159095.444 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b2] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.369 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger_b2] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.05, PI=3.74%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger_b2] Firmware teman: detak ≥140 bpm | 0.250 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger_b2] Rasio puncak pipeline AI / rujukan | 2.466 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger_b2] Perfusion index IR (%) | 3.740 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger_b2] Fraksi window 10 s berkualitas 'baik' | 0.548 | ≥ 0.5 | NORMAL | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger_b2] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | -13.697 | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 131.0 bpm |
| MAX30102 | [finger_b2] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | -6.985 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 131.0 bpm |
| MAX30102 | [nocontact_b6] IR DC rata-rata (count, cfg logger) | 1342.834 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b3] IR DC rata-rata (count, cfg logger) | 138869.219 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b3] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.215 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger_b3] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.06, PI=5.28%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger_b3] Firmware teman: detak ≥140 bpm | 0.292 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger_b3] Rasio puncak pipeline AI / rujukan | 3.454 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger_b3] Perfusion index IR (%) | 5.285 | 0.05-5 % | PERINGATAN | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger_b3] Fraksi window 10 s berkualitas 'baik' | 0.019 | ≥ 0.5 | BERMASALAH | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger_b3] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | - | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 131.6 bpm |
| MAX30102 | [finger_b3] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | -1.927 | |bias| ≤ 3 bpm | NORMAL | rujukan median = 131.6 bpm |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | WHO_AM_I | None | 104 (0x68) | PERINGATAN | Chip klon (0x98=MPU6500/0x72) -> skala bisa beda |
| MPU6050 | [idle] |a| saat diam (g) | 0.973 | 1.000 ± 0.03 g | NORMAL |  |
| MPU6050 | [idle] noise |a| std (g) | 0.217 | < 0.01 g | PERINGATAN | Besar = board bergetar / tidak diam |
| MPU6050 | [idle] bias gx (°/s) | -8.000 | |bias| < 3 °/s (spek pabrik ±20) | PERINGATAN | Perlu kalibrasi offset gyro (rata-rata saat diam dikurangkan) |
| MPU6050 | [idle] noise gx std (°/s) | 20.211 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gy (°/s) | -0.083 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gy std (°/s) | 24.608 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gz (°/s) | 1.755 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gz std (°/s) | 17.388 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | - | suhu ruang + 0..10 °C | PERINGATAN |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | [nocontact_b1] Suhu (°C) mean/std | 31.66 / 0.036 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [nocontact_b1] Noise sampel-ke-sampel suhu (°C) | 0.012 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [nocontact_b1] RH (%) mean | 68.403 | 10-90 % | NORMAL |  |
| SHT31 | [finger] Suhu (°C) mean/std | 32.36 / 0.356 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger] Noise sampel-ke-sampel suhu (°C) | 0.013 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger] RH (%) mean | 68.044 | 10-90 % | NORMAL |  |
| SHT31 | [nocontact_b3] Suhu (°C) mean/std | 32.51 / 0.063 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [nocontact_b3] Noise sampel-ke-sampel suhu (°C) | 0.014 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [nocontact_b3] RH (%) mean | 65.596 | 10-90 % | NORMAL |  |
| SHT31 | [finger_b1] Suhu (°C) mean/std | 32.42 / 0.047 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger_b1] Noise sampel-ke-sampel suhu (°C) | 0.013 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger_b1] RH (%) mean | 68.198 | 10-90 % | NORMAL |  |
| SHT31 | [finger_b2] Suhu (°C) mean/std | 32.68 / 0.099 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger_b2] Noise sampel-ke-sampel suhu (°C) | 0.012 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger_b2] RH (%) mean | 71.294 | 10-90 % | NORMAL |  |
| SHT31 | [nocontact_b6] Suhu (°C) mean/std | 32.77 / 0.041 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [nocontact_b6] Noise sampel-ke-sampel suhu (°C) | 0.012 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [nocontact_b6] RH (%) mean | 65.676 | 10-90 % | NORMAL |  |
| SHT31 | [finger_b3] Suhu (°C) mean/std | 33.37 / 0.251 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger_b3] Noise sampel-ke-sampel suhu (°C) | 0.015 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger_b3] RH (%) mean | 77.036 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | 0.126 | |tren| < 0.2 °C/mnt saat lingkungan stabil | NORMAL | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | - | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Cek level register (ACK/CONFIG/CNVR) | tidak tersedia | - | PERINGATAN | Sumber data (CSV hw_logger) tidak merekam register; pakai firmware evidence untuk bukti ini |
| INA219 | Tegangan bus (V) | 0.000 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | 0.000 / 0.000 | ≠0 saat ada beban | PERINGATAN | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| GSR | [nocontact_b1] Tegangan output (mV) mean/std | 1943.2 / 3.76 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [finger] Tegangan output (mV) mean/std | 1949.9 / 3.76 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [nocontact_b3] Tegangan output (mV) mean/std | 1943.6 / 64.43 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [finger_b1] Tegangan output (mV) mean/std | 1957.5 / 3.32 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [finger_b2] Tegangan output (mV) mean/std | 1958.8 / 3.28 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [nocontact_b6] Tegangan output (mV) mean/std | 1960.3 / 11.49 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [finger_b3] Tegangan output (mV) mean/std | 1961.8 / 7.37 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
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
| F | MAX30102 FIFO | nocontact_b1 | 5027 | 50.26 | 100.00 | 100 | 0 | 10.00 | 0.00 | 126.00 |
| F | MAX30102 FIFO | finger | 14448 | 144.47 | 100.00 | 100 | 0 | 10.00 | 0.00 | 137.00 |
| F | MAX30102 FIFO | nocontact_b3 | 9603 | 96.02 | 100.00 | 100 | 0 | 10.00 | 0.00 | 164.00 |
| F | MAX30102 FIFO | finger_b1 | 8844 | 88.43 | 100.00 | 100 | 0 | 10.00 | 0.00 | 157.00 |
| F | MAX30102 FIFO | finger_b2 | 7148 | 71.47 | 100.00 | 100 | 0 | 10.00 | 0.00 | 146.00 |
| F | MAX30102 FIFO | nocontact_b6 | 4941 | 49.40 | 100.00 | 100 | 0 | 10.00 | 0.00 | 203.00 |
| F | MAX30102 FIFO | finger_b3 | 11216 | 112.15 | 100.00 | 100 | 0 | 10.00 | 0.00 | 156.00 |
| M | MPU6050 | nocontact_b1 | 5027 | 50.26 | 100.00 | 100 | 0 | 10.00 | 0.00 | 126.00 |
| M | MPU6050 | finger | 14448 | 144.47 | 100.00 | 100 | 0 | 10.00 | 0.00 | 137.00 |
| M | MPU6050 | nocontact_b3 | 9603 | 96.02 | 100.00 | 100 | 0 | 10.00 | 0.00 | 164.00 |
| M | MPU6050 | finger_b1 | 8844 | 88.43 | 100.00 | 100 | 0 | 10.00 | 0.00 | 157.00 |
| M | MPU6050 | finger_b2 | 7148 | 71.47 | 100.00 | 100 | 0 | 10.00 | 0.00 | 146.00 |
| M | MPU6050 | nocontact_b6 | 4941 | 49.40 | 100.00 | 100 | 0 | 10.00 | 0.00 | 203.00 |
| M | MPU6050 | finger_b3 | 11216 | 112.15 | 100.00 | 100 | 0 | 10.00 | 0.00 | 156.00 |
| T | SHT31 | nocontact_b1 | 202 | 50.25 | 4.00 | 4 | 0 | 250.00 | 0.00 | 341.00 |
| T | SHT31 | finger | 577 | 144.00 | 4.00 | 4 | 0 | 250.00 | 0.00 | 351.00 |
| T | SHT31 | nocontact_b3 | 385 | 96.00 | 4.00 | 4 | 0 | 250.00 | 0.00 | 365.00 |
| T | SHT31 | finger_b1 | 353 | 88.00 | 4.00 | 4 | 0 | 250.00 | 0.00 | 360.00 |
| T | SHT31 | finger_b2 | 286 | 71.25 | 4.00 | 4 | 0 | 250.00 | 0.00 | 356.00 |
| T | SHT31 | nocontact_b6 | 197 | 49.00 | 4.00 | 4 | 0 | 250.00 | 0.00 | 369.00 |
| T | SHT31 | finger_b3 | 448 | 111.75 | 4.00 | 4 | 0 | 250.00 | 0.00 | 359.00 |
| P | INA219 | nocontact_b1 | 503 | 50.20 | 10.00 | 10 | 0 | 100.00 | 0.00 | 218.00 |
| P | INA219 | finger | 1445 | 144.40 | 10.00 | 10 | 0 | 100.00 | 0.00 | 222.00 |
| P | INA219 | nocontact_b3 | 960 | 95.90 | 10.00 | 10 | 0 | 100.00 | 0.00 | 220.00 |
| P | INA219 | finger_b1 | 885 | 88.40 | 10.00 | 10 | 0 | 100.00 | 0.00 | 157.00 |
| P | INA219 | finger_b2 | 715 | 71.40 | 10.00 | 10 | 0 | 100.00 | 0.00 | 218.00 |
| P | INA219 | nocontact_b6 | 494 | 49.30 | 10.00 | 10 | 0 | 100.00 | 0.00 | 221.00 |
| P | INA219 | finger_b3 | 1122 | 112.10 | 10.00 | 10 | 0 | 100.00 | 0.00 | 233.00 |
| G | GSR ADC | nocontact_b1 | 2514 | 50.26 | 50.00 | 50 | 0 | 20.00 | 0.00 | 126.00 |
| G | GSR ADC | finger | 7224 | 144.46 | 50.00 | 50 | 0 | 20.00 | 0.00 | 137.00 |
| G | GSR ADC | nocontact_b3 | 4801 | 96.00 | 50.00 | 50 | 0 | 20.00 | 0.00 | 164.00 |
| G | GSR ADC | finger_b1 | 4422 | 88.42 | 50.00 | 50 | 0 | 20.00 | 0.00 | 157.00 |
| G | GSR ADC | finger_b2 | 3574 | 71.46 | 50.00 | 50 | 0 | 20.00 | 0.00 | 146.00 |
| G | GSR ADC | nocontact_b6 | 2470 | 49.38 | 50.00 | 50 | 0 | 20.00 | 0.00 | 203.00 |
| G | GSR ADC | finger_b3 | 5608 | 112.14 | 50.00 | 50 | 0 | 20.00 | 0.00 | 156.00 |
| Q | health/pin | nocontact_b1 | 503 | 50.20 | 10.00 | 10 | 0 | 100.00 | 0.00 | 218.00 |
| Q | health/pin | finger | 1445 | 144.40 | 10.00 | 10 | 0 | 100.00 | 0.00 | 222.00 |
| Q | health/pin | nocontact_b3 | 960 | 95.90 | 10.00 | 10 | 0 | 100.00 | 0.00 | 220.00 |
| Q | health/pin | finger_b1 | 885 | 88.40 | 10.00 | 10 | 0 | 100.00 | 0.00 | 157.00 |
| Q | health/pin | finger_b2 | 715 | 71.40 | 10.00 | 10 | 0 | 100.00 | 0.00 | 218.00 |
| Q | health/pin | nocontact_b6 | 494 | 49.30 | 10.00 | 10 | 0 | 100.00 | 0.00 | 221.00 |
| Q | health/pin | finger_b3 | 1122 | 112.10 | 10.00 | 10 | 0 | 100.00 | 0.00 | 233.00 |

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

