# Laporan bukti sensor SUAKA - sesi `hwlogger_suaka_20261110_112157`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: finger (142.19s)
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
| finger | buruk | firmware_teman (SparkFun PBA) | 106.5 | 189 | - | - |
| finger | buruk | suaka_pipeline (firmware AI) | 118.7 | 281 | - | - |
| finger | buruk | robust_prominence (rujukan) | 83.3 | 195 | - | - |
| finger | buruk | autocorr (rujukan) | 71.6 | - | - | - |
| finger | buruk | spectral_welch (info) | 75.0 | - | - | - |
| finger | baik (10/67 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 103.2 | - | - | - |
| finger | baik (10/67 window) | suaka_pipeline (firmware AI) · median window 'baik' | 114.1 | - | - | - |
| finger | baik (10/67 window) | robust_prominence (rujukan) · median window 'baik' | 82.2 | - | - | - |
| finger | baik (10/67 window) | autocorr (rujukan) · median window 'baik' | 81.4 | - | - | - |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| INA219 | ACK I2C 0x40 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| SHT31 | ACK I2C 0x44 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| MAX30102 | ACK I2C 0x57 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| MPU6050 | ACK I2C 0x68 (100x) | 0 | 100/100 | BERMASALAH | Alamat tidak stabil/tidak menjawab |
| Timing | Laju MAX30102 FIFO [finger] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 0 | 0 | NORMAL | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 100.000 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | [finger] IR DC rata-rata (count, cfg logger) | 136398.741 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.000 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger] Kualitas sinyal (autokorelasi / PI) | buruk (r=0.22, PI=0.33%) | baik: r ≥ 0.50 & PI 0.05-5 % | BERMASALAH | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger] Firmware teman: detak ≥140 bpm | 0.191 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger] Rasio puncak pipeline AI / rujukan | 1.441 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger] Perfusion index IR (%) | 0.325 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger] Fraksi window 10 s berkualitas 'baik' | 0.149 | ≥ 0.5 | BERMASALAH | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | 20.816 | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 81.8 bpm |
| MAX30102 | [finger] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 32.850 | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 81.8 bpm |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | WHO_AM_I | None | 104 (0x68) | PERINGATAN | Chip klon (0x98=MPU6500/0x72) -> skala bisa beda |
| MPU6050 | [idle] |a| saat diam (g) | 0.978 | 1.000 ± 0.03 g | NORMAL |  |
| MPU6050 | [idle] noise |a| std (g) | 0.007 | < 0.01 g | NORMAL | Besar = board bergetar / tidak diam |
| MPU6050 | [idle] bias gx (°/s) | -8.424 | |bias| < 3 °/s (spek pabrik ±20) | PERINGATAN | Perlu kalibrasi offset gyro (rata-rata saat diam dikurangkan) |
| MPU6050 | [idle] noise gx std (°/s) | 1.340 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gy (°/s) | 0.569 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gy std (°/s) | 2.637 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gz (°/s) | 1.968 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gz std (°/s) | 1.145 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | - | suhu ruang + 0..10 °C | PERINGATAN |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | [finger] Suhu (°C) mean/std | 33.58 / 0.093 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger] Noise sampel-ke-sampel suhu (°C) | 0.013 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger] RH (%) mean | 63.978 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | -0.133 | |tren| < 0.2 °C/mnt saat lingkungan stabil | NORMAL | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | - | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Cek level register (ACK/CONFIG/CNVR) | tidak tersedia | - | PERINGATAN | Sumber data (CSV hw_logger) tidak merekam register; pakai firmware evidence untuk bukti ini |
| INA219 | Tegangan bus (V) | 0.000 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | 0.000 / 0.000 | ≠0 saat ada beban | PERINGATAN | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| GSR | [finger] Tegangan output (mV) mean/std | 1937.5 / 3.13 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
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
| F | MAX30102 FIFO | finger | 14219 | 142.18 | 100.00 | 100 | 0 | 10.00 | 0.00 | 133.00 |
| M | MPU6050 | finger | 14219 | 142.18 | 100.00 | 100 | 0 | 10.00 | 0.00 | 133.00 |
| T | SHT31 | finger | 569 | 142.00 | 4.00 | 4 | 0 | 250.00 | 0.00 | 349.00 |
| P | INA219 | finger | 1422 | 142.10 | 10.00 | 10 | 0 | 100.00 | 0.00 | 133.00 |
| G | GSR ADC | finger | 7110 | 142.18 | 50.00 | 50 | 0 | 20.00 | 0.00 | 133.00 |
| Q | health/pin | finger | 1422 | 142.10 | 10.00 | 10 | 0 | 100.00 | 0.00 | 133.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![ppg_finger](figs/ppg_finger.png)

![sht31](figs/sht31.png)


## Log info dari device

