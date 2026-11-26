# Laporan bukti sensor SUAKA - sesi `pio_261118-201422`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: ledsweep (58s)
- Referensi: `{}`
- Catatan: uji LED: tanpa jari, board terbalik, sensor menghadap meja (target pantulan stabil)

## Ringkasan verdict

| Modul | Verdict |
|---|---|
| I2C bus | **NORMAL** |
| Transfer | **NORMAL** |
| Timing | **NORMAL** |
| Firmware | **PERINGATAN** |
| MAX30102 | **BERMASALAH** |
| Firmware teman | **TIDAK DIUJI** |
| MPU6050 | **PERINGATAN** |
| SHT31 | **NORMAL** |
| INA219 | **BERMASALAH** |
| GSR | **BERMASALAH** |

## Sweep arus LED IR [ledsweep]

| segmen | ir_dc | ir_max | saturasi_frac | pi_pct | autocorr_r | kualitas | hr_robust |
|---|---|---|---|---|---|---|---|
| led_0x10 | 16115.80 | 16143.00 | 0.00 | 0.11 | 0.61 | baik | 111.11 |
| led_0x1F | 16114.57 | 16140.00 | 0.00 | 0.14 | 0.50 | ragu | 118.81 |
| led_0x24 | 16117.47 | 16153.00 | 0.00 | 0.14 | 0.62 | baik | 117.65 |
| led_0x3F | 16112.16 | 16160.00 | 0.00 | 0.16 | 0.22 | buruk | 106.19 |
| led_0x5F | 16107.65 | 16137.00 | 0.00 | 0.13 | 0.57 | baik | 112.15 |
| led_0x7F | 16096.51 | 16144.00 | 0.00 | 0.20 | 0.21 | buruk | 109.09 |
| led_0xBF | 16109.63 | 16130.00 | 0.00 | 0.09 | 0.66 | baik | 113.21 |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| I2C bus | SDA (GPIO5) idle: level=1, dg pulldown=1, 3205 mV | 3205 | HIGH walau pulldown internal, 3.0-3.3 V (ada pull-up eksternal) | NORMAL |  |
| I2C bus | SCL (GPIO6) idle: level=1, dg pulldown=1, 3205 mV | 3205 | HIGH walau pulldown internal, 3.0-3.3 V (ada pull-up eksternal) | NORMAL |  |
| INA219 | ACK I2C 0x40 (100x) | 100 | 100/100 | NORMAL |  |
| SHT31 | ACK I2C 0x44 (100x) | 100 | 100/100 | NORMAL |  |
| MAX30102 | ACK I2C 0x57 (100x) | 100 | 100/100 | NORMAL |  |
| MPU6050 | ACK I2C 0x68 (100x) | 100 | 100/100 | NORMAL |  |
| Transfer | Record diterima / dikirim board [ledsweep] | 15453 / 15453 | sama | NORMAL |  |
| Timing | Laju MAX30102 FIFO [ledsweep] | 99.698 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [ledsweep] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [ledsweep] | 100.002 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [ledsweep] | 4.001 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [ledsweep] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [ledsweep] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [ledsweep] | 50.009 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [ledsweep] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Firmware | Loop maks (us) | 14292 | < 10000 us (1 tick) | PERINGATAN | Tick melebihi 10 ms -> sampel telat |
| Firmware | Tick overrun | 0 | 0 | NORMAL |  |
| I2C bus | Total error I2C selama stream | 0 | 0 | NORMAL | Lihat baris E di evidence_long.csv untuk modul & kode |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 31 | 0 | BERMASALAH | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 99.698 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | ALC overflow (cahaya ambien berlebih) | 0 | 0 | NORMAL | Cahaya sekitar masuk sensor -> sinyal rusak |
| MAX30102 | Suhu die MAX30102 (°C) | 34.465 | 25-40 °C | NORMAL |  |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | WHO_AM_I | 104 | 104 (0x68) | NORMAL |  |
| MPU6050 | Cek diam (bias/noise) | tidak ada fase idle | jalankan tes idle | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | 31.072 | suhu ruang + 0..10 °C | NORMAL |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | Heater internal aktif (status bit13) | 0 | 0 | NORMAL | Heater ON menaikkan suhu terbaca beberapa °C |
| SHT31 | Reset terdeteksi (status bit4) selama stream | 0 | 0 | NORMAL | Brown-out / suplai sensor turun |
| SHT31 | Command/CRC error (status bit1/0) | 0 | 0 | NORMAL |  |
| SHT31 | [ledsweep] Suhu (°C) mean/std | 30.85 / 0.052 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [ledsweep] Noise sampel-ke-sampel suhu (°C) | 0.021 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [ledsweep] RH (%) mean | 67.584 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | 0.167 | |tren| < 0.2 °C/mnt saat lingkungan stabil | NORMAL | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | -0.220 | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Fraksi ACK sebelum baca | 1.000 | 1.0 | NORMAL | NACK = chip mati / kehilangan suplai |
| INA219 | Fraksi baca register gagal | 0.000 | 0 | NORMAL |  |
| INA219 | CONFIG tetap 0x0B9F (yang ditulis) | 0.000 | 1.0 | BERMASALAH | Config balik ke default 0x399F = chip ter-reset (power-on reset berulang) |
| INA219 | Jumlah baca dengan CONFIG = default reset 0x399F | 560 | 0 | BERMASALAH | Bukti chip kehilangan daya -> VCC INA219 tidak tersambung 3V3 |
| INA219 | Register CALIBRATION | 0 | 0 di firmware ini | NORMAL | Cal=0 -> register CURRENT/POWER selalu 0; arus harus dihitung dari shunt (sudah dilakukan) |
| INA219 | Tegangan bus (V) | 0.667 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | -1.072 / 2.143 | ≠0 saat ada beban | NORMAL | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| INA219 | Fraksi CNVR=1 (konversi baru) | 0.200 | > 0.5 | PERINGATAN |  |
| INA219 | Uji idle: config hilang/NACK setelah bus diam (ms) | 1,2,5,10,20,50,100 | tidak ada | BERMASALAH | Chip hidup parasit dari SDA/SCL; begitu bus diam ia mati -> VCC INA219 harus disambung 3V3 |
| MAX30102 | [ledsweep] Arus LED IR terbaik (r autokorelasi tertinggi, tanpa saturasi) | led_0xBF (r=0.66, DC=16110) | r ≥ 0.50 | NORMAL | Pakai nilai ini di firmware (register 0x0D); kalau semua r rendah -> masalah kontak, bukan LED |
| GSR | [ledsweep] Tegangan output (mV) mean/std | 3205.0 / 0.00 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | BERMASALAH |  |
| GSR | [ledsweep] ADC mentok 0/4095 | 1.000 | 0 | BERMASALAH |  |
| GSR | V_open dipakai (gsrcal 'open' > fase idle > boot) (mV) | 3205.000 | dipakai sbg konstanta kalibrasi | NORMAL | Firmware lama pakai GSR_ADC_OPEN=2048 (asumsi) / 1850 mV di GUI |

## Diagnosa boot (level pin & register)

| Pin | GPIO | level (no pull) | level (pulldown int.) | mV |
|---|---|---|---|---|
| SDA | 5 | 1 | 1 | 3205 |
| SCL | 6 | 1 | 1 | 3205 |
| MOTOR | 7 | 1 | -1 | -1 |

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

GSR saat boot (200 sampel): mean ADC 4095.0, std 0.00, min 4095, max 4095, 3205.0 mV

## Kontinuitas / timing stream

| stream | name | phase | n | dur_s | rate_hz | expected_hz | gaps | max_dt_ms | jitter_ms | max_host_gap_ms |
|---|---|---|---|---|---|---|---|---|---|---|
| F | MAX30102 FIFO | ledsweep | 5583 | 55.99 | 99.70 | 100 | 0 | 20.06 | 0.85 | 57.00 |
| X | MAX die temp | ledsweep | 55 | 54.00 | 1.00 | 1 | 0 | 1000.92 | 0.18 | 31.00 |
| M | MPU6050 | ledsweep | 5600 | 55.99 | 100.00 | 100 | 0 | 14.33 | 0.09 | 57.00 |
| T | SHT31 | ledsweep | 224 | 55.74 | 4.00 | 4 | 0 | 251.17 | 0.99 | 31.00 |
| U | SHT31 status | ledsweep | 56 | 55.00 | 1.00 | 1 | 0 | 1001.80 | 0.30 | 31.00 |
| P | INA219 | ledsweep | 560 | 55.90 | 10.00 | 10 | 0 | 101.07 | 0.67 | 57.00 |
| G | GSR ADC | ledsweep | 2800 | 55.97 | 50.01 | 50 | 0 | 20.94 | 0.24 | 57.00 |
| Q | health/pin | ledsweep | 560 | 55.90 | 10.00 | 10 | 0 | 100.01 | 0.00 | 57.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![sht31](figs/sht31.png)


## Log info dari device

- `[boot] chip ESP32-S3 rev 0, cpu 240 MHz, flash 16777216 B, psram 8386279 B, sdk v4.4.7-dirty`
