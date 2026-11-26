# Laporan bukti sensor SUAKA - sesi `pio_261126-002214`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: finger (120s)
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
| INA219 | **PERINGATAN** |
| GSR | **PERINGATAN** |

## Heart rate: perbandingan metode per fase

Rujukan = robust & autocorr. Kualitas dari skor autokorelasi (lihat hr_methods.py). HR fase berkualitas 'buruk' jangan dipakai.

| Fase | Kualitas | Metode | HR (bpm) | Jumlah detak | Smartwatch | Error |
|---|---|---|---|---|---|---|
| finger | baik | firmware_teman (SparkFun PBA) | 75.3 | 20 | - | - |
| finger | baik | suaka_pipeline (firmware AI) | 101.0 | 202 | - | - |
| finger | baik | robust_prominence (rujukan) | 82.2 | 161 | - | - |
| finger | baik | autocorr (rujukan) | 81.2 | - | - | - |
| finger | baik | spectral_welch (info) | 82.5 | - | - | - |
| finger | baik (44/55 window) | firmware_teman (SparkFun PBA) · median window 'baik' | 80.5 | - | - | - |
| finger | baik (44/55 window) | suaka_pipeline (firmware AI) · median window 'baik' | 89.3 | - | - | - |
| finger | baik (44/55 window) | robust_prominence (rujukan) · median window 'baik' | 83.3 | - | - | - |
| finger | baik (44/55 window) | autocorr (rujukan) · median window 'baik' | 82.6 | - | - | - |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| Transfer | Record diterima / dikirim board [finger] | 33099 / 33099 | sama | NORMAL |  |
| Timing | Laju MAX30102 FIFO [finger] | 99.833 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [finger] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [finger] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [finger] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [finger] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [finger] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [finger] | 50.000 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [finger] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Firmware | Loop maks (us) | 8335 | < 10000 us (1 tick) | NORMAL | Tick melebihi 10 ms -> sampel telat |
| Firmware | Tick overrun | 0 | 0 | NORMAL |  |
| I2C bus | Total error I2C selama stream | 0 | 0 | NORMAL | Lihat baris E di evidence_long.csv untuk modul & kode |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 31 | 0 | BERMASALAH | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 99.833 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | ALC overflow (cahaya ambien berlebih) | 0 | 0 | NORMAL | Cahaya sekitar masuk sensor -> sinyal rusak |
| MAX30102 | Suhu die MAX30102 (°C) | 34.511 | 25-40 °C | NORMAL |  |
| MAX30102 | [finger] IR DC rata-rata (count, cfg logger) | 131884.074 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [finger] Fraksi waktu bergerak (||a|-1| > 0.2 g) | 0.000 | ≈0 untuk finger; >0 untuk motion | NORMAL |  |
| MAX30102 | [finger] Kualitas sinyal (autokorelasi / PI) | baik (r=0.57, PI=2.23%) | baik: r ≥ 0.50 & PI 0.05-5 % | NORMAL | PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak |
| MAX30102 | [finger] Firmware teman: detak ≥140 bpm | 0.000 | < 0.02 | NORMAL | Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor |
| MAX30102 | [finger] Rasio puncak pipeline AI / rujukan | 1.255 | ≈ 1.0 | BERMASALAH | > 1 berarti pipeline menghitung puncak palsu sebagai detak |
| MAX30102 | [finger] Perfusion index IR (%) | 2.228 | 0.05-5 % | NORMAL | Sangat kecil = tidak ada pulsa; besar = artefak |
| MAX30102 | [finger] Fraksi window 10 s berkualitas 'baik' | 0.800 | ≥ 0.5 | NORMAL | Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya |
| MAX30102 | [finger] Bias firmware_teman (SparkFun PBA) vs rujukan (window 'baik') | -6.067 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 83.0 bpm |
| MAX30102 | [finger] Bias suaka_pipeline (firmware AI) vs rujukan (window 'baik') | 3.538 | |bias| ≤ 3 bpm | PERINGATAN | rujukan median = 83.0 bpm |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | Cek diam (bias/noise) | tidak ada fase idle | jalankan tes idle | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | 30.353 | suhu ruang + 0..10 °C | NORMAL |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | Heater internal aktif (status bit13) | 0 | 0 | NORMAL | Heater ON menaikkan suhu terbaca beberapa °C |
| SHT31 | Reset terdeteksi (status bit4) selama stream | 0 | 0 | NORMAL | Brown-out / suplai sensor turun |
| SHT31 | Command/CRC error (status bit1/0) | 0 | 0 | NORMAL |  |
| SHT31 | [finger] Suhu (°C) mean/std | 28.10 / 0.170 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [finger] Noise sampel-ke-sampel suhu (°C) | 0.012 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [finger] RH (%) mean | 63.103 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | 0.292 | |tren| < 0.2 °C/mnt saat lingkungan stabil | PERINGATAN | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | -2.257 | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Fraksi ACK sebelum baca | 1.000 | 1.0 | NORMAL | NACK = chip mati / kehilangan suplai |
| INA219 | Fraksi baca register gagal | 0.000 | 0 | NORMAL |  |
| INA219 | CONFIG tetap 0x0B9F (yang ditulis) | 1.000 | 1.0 | NORMAL | Config balik ke default 0x399F = chip ter-reset (power-on reset berulang) |
| INA219 | Jumlah baca dengan CONFIG = default reset 0x399F | 0 | 0 | NORMAL | Bukti chip kehilangan daya -> VCC INA219 tidak tersambung 3V3 |
| INA219 | Register CALIBRATION | 0 | 0 di firmware ini | NORMAL | Cal=0 -> register CURRENT/POWER selalu 0; arus harus dihitung dari shunt (sudah dilakukan) |
| INA219 | Tegangan bus (V) | 4.053 | 3.0-4.25 V (1 sel Li-ion) | NORMAL | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | 0.002 / 0.004 | ≠0 saat ada beban | PERINGATAN | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| INA219 | Fraksi CNVR=1 (konversi baru) | 1.000 | > 0.5 | NORMAL |  |
| GSR | [finger] Tegangan output (mV) mean/std | 2059.8 / 3.43 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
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
| F | MAX30102 FIFO | finger | 11979 | 119.98 | 99.83 | 100 | 0 | 20.06 | 0.56 | 15.00 |
| X | MAX die temp | finger | 119 | 118.00 | 1.00 | 1 | 0 | 1000.07 | 0.01 | 33.00 |
| M | MPU6050 | finger | 12000 | 119.99 | 100.00 | 100 | 0 | 10.02 | 0.00 | 15.00 |
| T | SHT31 | finger | 480 | 119.75 | 4.00 | 4 | 0 | 250.73 | 0.67 | 22.00 |
| U | SHT31 status | finger | 120 | 119.00 | 1.00 | 1 | 0 | 1001.83 | 0.17 | 33.00 |
| P | INA219 | finger | 1200 | 119.90 | 10.00 | 10 | 0 | 101.09 | 0.67 | 18.00 |
| G | GSR ADC | finger | 6000 | 119.98 | 50.00 | 50 | 0 | 20.93 | 0.07 | 15.00 |
| Q | health/pin | finger | 1200 | 119.90 | 10.00 | 10 | 0 | 100.91 | 0.06 | 18.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![ppg_finger](figs/ppg_finger.png)

![sht31](figs/sht31.png)


## Log info dari device

