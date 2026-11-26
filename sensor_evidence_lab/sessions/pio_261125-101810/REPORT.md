# Laporan bukti sensor SUAKA - sesi `pio_261125-101810`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: finger (90s)
- Referensi: `{}`

## Ringkasan verdict

| Modul | Verdict |
|---|---|
| I2C bus | **NORMAL** |
| Transfer | **NORMAL** |
| Timing | **NORMAL** |
| Firmware | **NORMAL** |
| MAX30102 | **BERMASALAH** |
| Firmware teman | **TIDAK DIUJI** |
| MPU6050 | **PERINGATAN** |
| SHT31 | **PERINGATAN** |
| INA219 | **BERMASALAH** |
| GSR | **PERINGATAN** |

## Heart rate: perbandingan metode per fase

Rujukan = robust & autocorr. Kualitas dari skor autokorelasi (lihat hr_methods.py). HR fase berkualitas 'buruk' jangan dipakai.

| Fase | Kualitas | Metode | HR (bpm) | Jumlah detak | Smartwatch | Error |
|---|---|---|---|---|---|---|
| finger | ragu | firmware_teman (SparkFun PBA) | 74.5 | 75 | - | - |
| finger | ragu | suaka_pipeline (firmware AI) | 90.5 | 136 | - | - |
| finger | ragu | robust_prominence (rujukan) | 65.2 | 97 | - | - |
| finger | ragu | autocorr (rujukan) | 60.7 | - | - | - |
| finger | ragu | spectral_welch (info) | 60.0 | - | - | - |
| finger | baik (34/40 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 70.9 | - | - | - |
| finger | baik (34/40 window) | suaka_pipeline (firmware AI) · median window 'baik' | 84.4 | - | - | - |
| finger | baik (34/40 window) | robust_prominence (rujukan) · median window 'baik' | 65.9 | - | - | - |
| finger | baik (34/40 window) | autocorr (rujukan) · median window 'baik' | 61.9 | - | - | - |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| Transfer | Record diterima / dikirim board [finger] | 24830 / 24830 | sama | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger] | 99.889 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [finger] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [finger] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger] | 50.002 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Firmware | Loop maks (us) | 9722 | < 10000 us (1 tick) | NORMAL | Tick melebihi 10 ms -> sampel telat |
| Firmware | Tick overrun | 0 | 0 | NORMAL |  |
| I2C bus | Total error I2C selama stream | 0 | 0 | NORMAL | Lihat baris E di evidence_long.csv untuk modul & kode |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 31 | 0 | BERMASALAH | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 99.889 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | ALC overflow (cahaya ambien berlebih) | 0 | 0 | NORMAL | Cahaya sekitar masuk sensor -> sinyal rusak |
| MAX30102 | Suhu die MAX30102 (°C) | 33.598 | 25-40 °C | NORMAL |  |
| MAX30102 | [finger] IR DC rata-rata (count, cfg logger) | 130609.854 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.000 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger] Kualitas sinyal (autokorelasi / PI) | ragu (r=0.49, PI=1.84%) | baik: r ≥ 0.50 & PI 0.05-5 % | PERINGATAN | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger] Firmware teman: detak ≥140 bpm | 0.067 | < 0.02 | BERMASALAH | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger] Rasio puncak pipeline AI / rujukan | 1.402 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger] Perfusion index IR (%) | 1.844 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger] Fraksi window 10 s berkualitas 'baik' | 0.850 | ≥ 0.5 | NORMAL | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | 5.500 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 63.6 bpm |
| MAX30102 | [finger] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 18.298 | |bias| ≤ 3 bpm | BERMASALAH | rujukan median = 63.6 bpm |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | Cek diam (bias/noise) | tidak ada fase idle | jalankan tes idle | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | 29.808 | suhu ruang + 0..10 °C | NORMAL |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | Heater internal aktif (status bit13) | 0 | 0 | NORMAL | Heater ON menaikkan suhu terbaca beberapa °C |
| SHT31 | Reset terdeteksi (status bit4) selama stream | 0 | 0 | NORMAL | Brown-out / suplai sensor turun |
| SHT31 | Command/CRC error (status bit1/0) | 0 | 0 | NORMAL |  |
| SHT31 | [finger] Suhu (°C) mean/std | 28.85 / 0.100 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger] Noise sampel-ke-sampel suhu (°C) | 0.013 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger] RH (%) mean | 50.824 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | 0.217 | |tren| < 0.2 °C/mnt saat lingkungan stabil | PERINGATAN | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | -0.956 | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Fraksi ACK sebelum baca | 1.000 | 1.0 | NORMAL | NACK = chip mati / kehilangan suplai |
| INA219 | Fraksi baca register gagal | 0.000 | 0 | NORMAL |  |
| INA219 | CONFIG tetap 0x0B9F (yang ditulis) | 0.000 | 1.0 | BERMASALAH | Config balik ke default 0x399F = chip ter-reset (power-on reset berulang) |
| INA219 | Jumlah baca dengan CONFIG = default reset 0x399F | 900 | 0 | BERMASALAH | Bukti chip kehilangan daya -> VCC INA219 tidak tersambung 3V3 |
| INA219 | Register CALIBRATION | 0 | 0 di firmware ini | NORMAL | Cal=0 -> register CURRENT/POWER selalu 0; arus harus dihitung dari shunt (sudah dilakukan) |
| INA219 | Tegangan bus (V) | 0.677 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | -0.004 / 0.012 | ≠0 saat ada beban | PERINGATAN | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| INA219 | Fraksi CNVR=1 (konversi baru) | 0.201 | > 0.5 | PERINGATAN |  |
| GSR | [finger] Tegangan output (mV) mean/std | 2061.5 / 3.66 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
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
| F | MAX30102 FIFO | finger | 8990 | 89.99 | 99.89 | 100 | 0 | 20.07 | 0.63 | 61.00 |
| X | MAX die temp | finger | 89 | 88.00 | 1.00 | 1 | 0 | 1000.01 | 0.00 | 33.00 |
| M | MPU6050 | finger | 9000 | 89.99 | 100.00 | 100 | 0 | 10.01 | 0.00 | 61.00 |
| T | SHT31 | finger | 360 | 89.74 | 4.00 | 4 | 0 | 250.68 | 0.72 | 33.00 |
| U | SHT31 status | finger | 90 | 89.00 | 1.00 | 1 | 0 | 1001.81 | 0.19 | 33.00 |
| P | INA219 | finger | 900 | 89.90 | 10.00 | 10 | 0 | 101.07 | 0.67 | 61.00 |
| G | GSR ADC | finger | 4500 | 89.98 | 50.00 | 50 | 0 | 20.93 | 0.10 | 61.00 |
| Q | health/pin | finger | 900 | 89.90 | 10.00 | 10 | 0 | 100.91 | 0.04 | 61.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![ppg_finger](figs/ppg_finger.png)

![sht31](figs/sht31.png)


## Log info dari device

