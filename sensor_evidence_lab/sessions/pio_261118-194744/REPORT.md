# Laporan bukti sensor SUAKA - sesi `pio_261118-194744`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: idle_try1 (30s), idle (15s), finger (60s)
- Referensi: `{}`
- Catatan: idle pertama: board terbalik, sensor PPG menghadap meja tanpa jari -> IR ~68000 (cfg teman) idle pertama: board terbalik, sensor PPG menghadap meja tanpa jari -> IR ~68000 (cfg teman) idle pertama: board terbalik, sensor PPG menghadap meja tanpa jari -> IR ~68000 (cfg teman)

## Ringkasan verdict

| Modul | Verdict |
|---|---|
| I2C bus | **NORMAL** |
| Transfer | **NORMAL** |
| Timing | **PERINGATAN** |
| Firmware | **PERINGATAN** |
| MAX30102 | **BERMASALAH** |
| Firmware teman | **TIDAK DIUJI** |
| MPU6050 | **PERINGATAN** |
| SHT31 | **BERMASALAH** |
| INA219 | **BERMASALAH** |
| GSR | **NORMAL** |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| I2C bus | SDA (GPIO5) idle: level=1, dg pulldown=1, 3205 mV | 3205 | HIGH walau pulldown internal, 3.0-3.3 V (ada pull-up eksternal) | NORMAL |  |
| I2C bus | SCL (GPIO6) idle: level=1, dg pulldown=1, 3205 mV | 3205 | HIGH walau pulldown internal, 3.0-3.3 V (ada pull-up eksternal) | NORMAL |  |
| INA219 | ACK I2C 0x40 (100x) | 100 | 100/100 | NORMAL |  |
| SHT31 | ACK I2C 0x44 (100x) | 100 | 100/100 | NORMAL |  |
| MAX30102 | ACK I2C 0x57 (100x) | 100 | 100/100 | NORMAL |  |
| MPU6050 | ACK I2C 0x68 (100x) | 100 | 100/100 | NORMAL |  |
| Transfer | Record diterima / dikirim board [idle] | 4148 / 4148 | sama | NORMAL |  |
| Timing | Laju MAX30102 FIFO [idle_try1] | 100.367 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX30102 FIFO [idle] | 100.467 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [idle_try1] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [idle] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [idle_try1] | 100.000 | 100 Hz ±3%, tanpa gap | PERINGATAN | gap=1, max dt=28.9 ms |
| Timing | Laju MPU6050 [idle] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [idle_try1] | 4.003 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [idle] | 4.004 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [idle_try1] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [idle] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [idle_try1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [idle] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [idle_try1] | 50.040 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [idle] | 50.046 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [idle_try1] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [idle] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Firmware | Loop maks (us) | 28852 | < 10000 us (1 tick) | PERINGATAN | Tick melebihi 10 ms -> sampel telat |
| Firmware | Tick overrun | 0 | 0 | NORMAL |  |
| I2C bus | Total error I2C selama stream | 0 | 0 | NORMAL | Lihat baris E di evidence_long.csv untuk modul & kode |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 31 | 0 | BERMASALAH | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 100.400 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | ALC overflow (cahaya ambien berlebih) | 0 | 0 | NORMAL | Cahaya sekitar masuk sensor -> sinyal rusak |
| MAX30102 | Suhu die MAX30102 (°C) | 35.477 | 25-40 °C | NORMAL |  |
| MAX30102 | [idle_try1] IR DC rata-rata (count, cfg teman) | 67941.347 | jari: 40k-110k; tanpa jari: < 10k | PERINGATAN | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MAX30102 | [idle] IR DC rata-rata (count, cfg teman) | 313.128 | jari: 40k-110k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | WHO_AM_I | 104 | 104 (0x68) | NORMAL |  |
| MPU6050 | [idle] |a| saat diam (g) | 1.067 | 1.000 ± 0.03 g | PERINGATAN | Offset/skala accel belum dikalibrasi |
| MPU6050 | [idle] noise |a| std (g) | 0.005 | < 0.01 g | NORMAL | Besar = board bergetar / tidak diam |
| MPU6050 | [idle] bias gx (°/s) | -8.284 | |bias| < 3 °/s (spek pabrik ±20) | PERINGATAN | Perlu kalibrasi offset gyro (rata-rata saat diam dikurangkan) |
| MPU6050 | [idle] noise gx std (°/s) | 0.530 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gy (°/s) | 0.555 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gy std (°/s) | 1.107 | < 0.3 °/s | PERINGATAN |  |
| MPU6050 | [idle] bias gz (°/s) | 1.895 | |bias| < 3 °/s (spek pabrik ±20) | NORMAL |  |
| MPU6050 | [idle] noise gz std (°/s) | 0.248 | < 0.3 °/s | NORMAL |  |
| MPU6050 | Suhu die MPU (°C) | 31.555 | suhu ruang + 0..10 °C | NORMAL |  |
| SHT31 | Fraksi CRC valid | 0.750 | 1.0 | BERMASALAH | CRC salah = data korup di bus I2C |
| SHT31 | Heater internal aktif (status bit13) | 0 | 0 | NORMAL | Heater ON menaikkan suhu terbaca beberapa °C |
| SHT31 | Reset terdeteksi (status bit4) selama stream | 0 | 0 | NORMAL | Brown-out / suplai sensor turun |
| SHT31 | Command/CRC error (status bit1/0) | 0 | 0 | NORMAL |  |
| SHT31 | [idle_try1] Suhu (°C) mean/std | 31.25 / 0.014 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [idle_try1] Noise sampel-ke-sampel suhu (°C) | 0.014 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [idle_try1] RH (%) mean | 67.599 | 10-90 % | NORMAL |  |
| SHT31 | [idle] Suhu (°C) mean/std | 31.17 / 0.016 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [idle] Noise sampel-ke-sampel suhu (°C) | 0.013 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [idle] RH (%) mean | 67.802 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | -0.052 | |tren| < 0.2 °C/mnt saat lingkungan stabil | NORMAL | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | -0.333 | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Fraksi ACK sebelum baca | 1.000 | 1.0 | NORMAL | NACK = chip mati / kehilangan suplai |
| INA219 | Fraksi baca register gagal | 0.000 | 0 | NORMAL |  |
| INA219 | CONFIG tetap 0x0B9F (yang ditulis) | 0.000 | 1.0 | BERMASALAH | Config balik ke default 0x399F = chip ter-reset (power-on reset berulang) |
| INA219 | Jumlah baca dengan CONFIG = default reset 0x399F | 450 | 0 | BERMASALAH | Bukti chip kehilangan daya -> VCC INA219 tidak tersambung 3V3 |
| INA219 | Register CALIBRATION | 0 | 0 di firmware ini | NORMAL | Cal=0 -> register CURRENT/POWER selalu 0; arus harus dihitung dari shunt (sudah dilakukan) |
| INA219 | Tegangan bus (V) | 0.671 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | 0.000 / 0.029 | ≠0 saat ada beban | PERINGATAN | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| INA219 | Fraksi CNVR=1 (konversi baru) | 0.200 | > 0.5 | PERINGATAN |  |
| INA219 | Uji idle: config hilang/NACK setelah bus diam (ms) | 1,2,5,10,20,50,100 | tidak ada | BERMASALAH | Chip hidup parasit dari SDA/SCL; begitu bus diam ia mati -> VCC INA219 harus disambung 3V3 |
| GSR | [idle_try1] Tegangan output (mV) mean/std | 2061.9 / 4.89 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | [idle] Tegangan output (mV) mean/std | 2060.8 / 5.09 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | V_open dipakai (gsrcal 'open' > fase idle > boot) (mV) | 2060.838 | dipakai sbg konstanta kalibrasi | NORMAL | Firmware lama pakai GSR_ADC_OPEN=2048 (asumsi) / 1850 mV di GUI |

## Diagnosa boot (level pin & register)

| Pin | GPIO | level (no pull) | level (pulldown int.) | mV |
|---|---|---|---|---|
| SDA | 5 | 1 | 1 | 3205 |
| SCL | 6 | 1 | 1 | 3205 |
| MOTOR | 7 | 1 | -1 | -1 |

Scan I2C (alamat ACK / error non-NACK): `[['0x57', '0'], ['0x68', '0'], ['0x40', '0'], ['0x44', '0'], ['0x57', '0'], ['0x68', '0'], ['0x40', '0'], ['0x44', '0'], ['0x57', '0'], ['0x68', '0']]`

| Modul | Register | Nilai |
|---|---|---|
| MPU | 0x19 | 0x0009 (9) |
| MPU | 0x1A | 0x0003 (3) |
| MPU | 0x1B | 0x0000 (0) |
| MPU | 0x1C | 0x0000 (0) |
| MPU | 0x6B | 0x0001 (1) |
| MPU | 0x75 | 0x0068 (104) |
| MAX | 0x02 | 0x0000 (0) |
| MAX | 0x03 | 0x0002 (2) |
| MAX | 0x08 | 0x001F (31) |
| MAX | 0x09 | 0x0003 (3) |
| MAX | 0x0A | 0x0027 (39) |
| MAX | 0x0C | 0x0024 (36) |
| MAX | 0x0D | 0x0024 (36) |
| MAX | 0xFE | 0x0003 (3) |
| MAX | 0xFF | 0x0015 (21) |
| SHT | status | 0x0000 (0) |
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

GSR saat boot (200 sampel): mean ADC 2118.6, std 11.92, min 2087, max 2156, 1861.3 mV

## Kontinuitas / timing stream

| stream | name | phase | n | dur_s | rate_hz | expected_hz | gaps | max_dt_ms | jitter_ms | max_host_gap_ms |
|---|---|---|---|---|---|---|---|---|---|---|
| F | MAX30102 FIFO | idle_try1 | 3011 | 29.99 | 100.37 | 100 | 0 | 28.89 | 1.25 | 60.00 |
| F | MAX30102 FIFO | idle | 1507 | 14.99 | 100.47 | 100 | 0 | 20.01 | 1.27 | 54.00 |
| X | MAX die temp | idle_try1 | 29 | 28.00 | 1.00 | 1 | 0 | 1000.90 | 0.17 | 60.00 |
| X | MAX die temp | idle | 15 | 14.00 | 1.00 | 1 | 0 | 1000.01 | 0.00 | 31.00 |
| M | MPU6050 | idle_try1 | 3000 | 29.99 | 100.00 | 100 | 1 | 28.89 | 0.40 | 60.00 |
| M | MPU6050 | idle | 1500 | 14.99 | 100.00 | 100 | 0 | 18.93 | 0.30 | 54.00 |
| T | SHT31 | idle_try1 | 120 | 29.73 | 4.00 | 4 | 0 | 250.66 | 2.33 | 60.00 |
| T | SHT31 | idle | 60 | 14.74 | 4.00 | 4 | 0 | 250.65 | 1.99 | 31.00 |
| U | SHT31 status | idle_try1 | 30 | 29.00 | 1.00 | 1 | 0 | 1000.91 | 0.23 | 60.00 |
| U | SHT31 status | idle | 15 | 14.00 | 1.00 | 1 | 0 | 1000.01 | 0.00 | 31.00 |
| P | INA219 | idle_try1 | 300 | 29.90 | 10.00 | 10 | 0 | 101.07 | 0.68 | 60.00 |
| P | INA219 | idle | 150 | 14.90 | 10.00 | 10 | 0 | 101.08 | 0.68 | 54.00 |
| G | GSR ADC | idle_try1 | 1500 | 29.96 | 50.04 | 50 | 0 | 20.93 | 0.47 | 60.00 |
| G | GSR ADC | idle | 750 | 14.97 | 50.05 | 50 | 0 | 20.93 | 0.45 | 54.00 |
| Q | health/pin | idle_try1 | 300 | 29.90 | 10.00 | 10 | 0 | 100.01 | 0.00 | 60.00 |
| Q | health/pin | idle | 150 | 14.90 | 10.00 | 10 | 0 | 100.01 | 0.00 | 54.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![sht31](figs/sht31.png)


## Log info dari device

- `[boot] chip ESP32-S3 rev 0, cpu 240 MHz, flash 16777216 B, psram 8386279 B, sdk v4.4.7-dirty`
- `[boot] chip ESP32-S3 rev 0, cpu 240 MHz, flash 16777216 B, psram 8386279 B, sdk v4.4.7-dirty`
- `[boot] chip ESP32-S3 rev 0, cpu 240 MHz, flash 16777216 B, psram 8386279 B, sdk v4.4.7-dirty`
