# Laporan bukti sensor SUAKA - sesi `hwlogger_suaka_20261107_124841`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: finger (229.56s), nocontact_b2 (56.28s), finger_b1 (93.4s)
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
| finger | buruk | firmware_teman (SparkFun PBA) | 99.4 | 257 | - | - |
| finger | buruk | suaka_pipeline (firmware AI) | 105.5 | 403 | - | - |
| finger | buruk | robust_prominence (rujukan) | - | - | - | - |
| finger | buruk | autocorr (rujukan) | 50.9 | - | - | - |
| finger | buruk | spectral_welch (info) | 90.0 | - | - | - |
| finger | baik (4/110 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 94.1 | - | - | - |
| finger | baik (4/110 window) | suaka_pipeline (firmware AI) · median window 'baik' | 97.5 | - | - | - |
| finger | baik (4/110 window) | robust_prominence (rujukan) · median window 'baik' | 95.2 | - | - | - |
| finger | baik (4/110 window) | autocorr (rujukan) · median window 'baik' | 94.0 | - | - | - |
| finger_b1 | buruk | firmware_teman (SparkFun PBA) | 100.8 | 70 | - | - |
| finger_b1 | buruk | suaka_pipeline (firmware AI) | 118.7 | 185 | - | - |
| finger_b1 | buruk | robust_prominence (rujukan) | 61.9 | 10 | - | - |
| finger_b1 | buruk | autocorr (rujukan) | 62.9 | - | - | - |
| finger_b1 | buruk | spectral_welch (info) | 45.0 | - | - | - |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| INA219 | ACK I2C 0x40 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| SHT31 | ACK I2C 0x44 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| MAX30102 | ACK I2C 0x57 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| MPU6050 | ACK I2C 0x68 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| Timing | Laju MAX30102 FIFO [finger] | 99.987 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [nocontact_b2] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger_b1] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger] | 99.987 | 100 Hz ±3%, tanpa gap | PERINGATAN | gap=1, max dt=30.0 ms |
| Timing | Laju MPU6050 [nocontact_b2] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger_b1] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger] | 3.999 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [nocontact_b2] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger_b1] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger] | 9.999 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [nocontact_b2] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger_b1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger] | 49.993 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [nocontact_b2] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger_b1] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger] | 9.999 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [nocontact_b2] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger_b1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 0 | 0 | NORMAL | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 99.992 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | [finger] IR DC rata-rata (count, cfg logger) | 134186.701 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.000 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.07, PI=1.87%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger] Firmware teman: detak ≥140 bpm | 0.144 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger] Perfusion index IR (%) | 1.869 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger] Fraksi window 10 s berkualitas 'baik' | 0.036 | ≥ 0.5 | BERMASALAH | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | -0.554 | |bias| ≤ 3 bpm | NORMAL | rujukan median = 94.6 bpm |
| MAX30102 | [finger] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 3.031 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 94.6 bpm |
| MAX30102 | [nocontact_b2] IR DC rata-rata (count, cfg logger) | 952.123 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b1] IR DC rata-rata (count, cfg logger) | 135868.116 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger_b1] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.001 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger_b1] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.29, PI=6.32%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger_b1] Firmware teman: detak ≥140 bpm | 0.200 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger_b1] Rasio puncak pipeline AI / rujukan | 18.500 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger_b1] Perfusion index IR (%) | 6.320 | 0.05-5 % | PERINGATAN | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger_b1] Fraksi window 10 s berkualitas 'baik' | 0.000 | ≥ 0.5 | BERMASALAH | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | WHO_AM_I | None | 104 (0x68) | PERINGATAN | Chip klon (0x98=MPU6500/0x72) -> skala bisa beda |
| MPU6050 | [idle] |a| saat diam (g) | 0.973 | 1.000 ± 0.03 g | NORMAL |  |
| MPU6050 | [idle] noise |a| std (g) | 0.025 | < 0.01 g | PERINGATAN | Besar = board bergetar / tidak diam |
| MPU6050 | [idle] bias gx (°/s) | -8.439 | |bias| < 3 °/s (spek pabrik ±20) | PERINGATAN | Perlu kalibrasi offset gyro (rata-rata saat diam dikurangkan) |
| MPU6050 | [idle] noise gx std (°/s) | 8.687 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gy (°/s) | 0.627 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gy std (°/s) | 6.496 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gz (°/s) | 1.899 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gz std (°/s) | 4.141 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | - | suhu ruang + 0..10 °C | PERINGATAN |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | [finger] Suhu (°C) mean/std | 33.65 / 0.157 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger] Noise sampel-ke-sampel suhu (°C) | 0.013 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger] RH (%) mean | 59.045 | 10-90 % | NORMAL |  |
| SHT31 | [nocontact_b2] Suhu (°C) mean/std | 33.54 / 0.167 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [nocontact_b2] Noise sampel-ke-sampel suhu (°C) | 0.012 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [nocontact_b2] RH (%) mean | 57.095 | 10-90 % | NORMAL |  |
| SHT31 | [finger_b1] Suhu (°C) mean/std | 33.53 / 0.088 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger_b1] Noise sampel-ke-sampel suhu (°C) | 0.014 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger_b1] RH (%) mean | 57.873 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | 0.003 | |tren| < 0.2 °C/mnt saat lingkungan stabil | NORMAL | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | - | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Cek level register (ACK/CONFIG/CNVR) | tidak tersedia | - | PERINGATAN | Sumber data (CSV hw_logger) tidak merekam register; pakai firmware evidence untuk bukti ini |
| INA219 | Tegangan bus (V) | 0.000 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | 0.000 / 0.000 | ≠0 saat ada beban | PERINGATAN | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| GSR | [finger] Tegangan output (mV) mean/std | 1988.1 / 3.35 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [nocontact_b2] Tegangan output (mV) mean/std | 1962.9 / 39.12 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [finger_b1] Tegangan output (mV) mean/std | 1992.4 / 3.02 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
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
| F | MAX30102 FIFO | finger | 22956 | 229.58 | 99.99 | 100 | 0 | 30.00 | 0.15 | 125.00 |
| F | MAX30102 FIFO | nocontact_b2 | 5628 | 56.27 | 100.00 | 100 | 0 | 10.00 | 0.00 | 135.00 |
| F | MAX30102 FIFO | finger_b1 | 9340 | 93.39 | 100.00 | 100 | 0 | 10.00 | 0.00 | 126.00 |
| M | MPU6050 | finger | 22956 | 229.58 | 99.99 | 100 | 1 | 30.00 | 0.15 | 125.00 |
| M | MPU6050 | nocontact_b2 | 5628 | 56.27 | 100.00 | 100 | 0 | 10.00 | 0.00 | 135.00 |
| M | MPU6050 | finger_b1 | 9340 | 93.39 | 100.00 | 100 | 0 | 10.00 | 0.00 | 126.00 |
| T | SHT31 | finger | 919 | 229.53 | 4.00 | 4 | 0 | 280.00 | 0.99 | 339.00 |
| T | SHT31 | nocontact_b2 | 225 | 56.00 | 4.00 | 4 | 0 | 250.00 | 0.00 | 337.00 |
| T | SHT31 | finger_b1 | 373 | 93.00 | 4.00 | 4 | 0 | 250.00 | 0.00 | 334.00 |
| P | INA219 | finger | 2296 | 229.53 | 10.00 | 10 | 0 | 130.00 | 0.63 | 220.00 |
| P | INA219 | nocontact_b2 | 563 | 56.20 | 10.00 | 10 | 0 | 100.00 | 0.00 | 135.00 |
| P | INA219 | finger_b1 | 934 | 93.30 | 10.00 | 10 | 0 | 100.00 | 0.00 | 126.00 |
| G | GSR ADC | finger | 11478 | 229.57 | 49.99 | 50 | 0 | 40.00 | 0.21 | 125.00 |
| G | GSR ADC | nocontact_b2 | 2814 | 56.26 | 50.00 | 50 | 0 | 20.00 | 0.00 | 135.00 |
| G | GSR ADC | finger_b1 | 4670 | 93.38 | 50.00 | 50 | 0 | 20.00 | 0.00 | 126.00 |
| Q | health/pin | finger | 2296 | 229.53 | 10.00 | 10 | 0 | 130.00 | 0.63 | 220.00 |
| Q | health/pin | nocontact_b2 | 563 | 56.20 | 10.00 | 10 | 0 | 100.00 | 0.00 | 135.00 |
| Q | health/pin | finger_b1 | 934 | 93.30 | 10.00 | 10 | 0 | 100.00 | 0.00 | 126.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![ppg_finger](figs/ppg_finger.png)

![ppg_finger_b1](figs/ppg_finger_b1.png)

![sht31](figs/sht31.png)


## Log info dari device

