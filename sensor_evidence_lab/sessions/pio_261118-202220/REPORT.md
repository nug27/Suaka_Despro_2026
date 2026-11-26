# Laporan bukti sensor SUAKA - sesi `pio_261118-202220`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: ledsweep (58s)
- Referensi: `{}`
- Catatan: uji LED v3 (tulis LED di tick setelah baca FIFO): tanpa jari, board terbalik menghadap meja uji LED v3 (tulis LED di tick setelah baca FIFO): tanpa jari, board terbalik menghadap meja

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
| led_0x10 | 16988.69 | 17069.00 | 0.00 | 0.13 | 0.38 | ragu | 120.00 |
| led_0x1F | 36059.47 | 36094.00 | 0.00 | 0.09 | 0.29 | buruk | 117.65 |
| led_0x24 | 42972.96 | 43053.00 | 0.00 | 0.07 | 0.45 | ragu | 113.21 |
| led_0x3F | 78627.11 | 78699.00 | 0.00 | 0.06 | 0.29 | buruk | 115.38 |
| led_0x5F | 120249.53 | 120428.00 | 0.00 | 0.11 | 0.35 | buruk | 107.14 |
| led_0x7F | 163824.69 | 163997.00 | 0.00 | 0.03 | 0.32 | buruk | 100.00 |
| led_0xBF | 250559.04 | 250820.00 | 0.00 | 0.04 | 0.21 | buruk | 81.08 |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| Transfer | Record diterima / dikirim board [ledsweep] | 15454 / 15454 | sama | NORMAL |  |
| Timing | Laju MAX30102 FIFO [ledsweep] | 99.714 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [ledsweep] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [ledsweep] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [ledsweep] | 4.001 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [ledsweep] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [ledsweep] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [ledsweep] | 50.010 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [ledsweep] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Firmware | Loop maks (us) | 16109 | < 10000 us (1 tick) | PERINGATAN | Tick melebihi 10 ms -> sampel telat |
| Firmware | Tick overrun | 0 | 0 | NORMAL |  |
| I2C bus | Total error I2C selama stream | 0 | 0 | NORMAL | Lihat baris E di evidence_long.csv untuk modul & kode |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 31 | 0 | BERMASALAH | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 99.714 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | ALC overflow (cahaya ambien berlebih) | 0 | 0 | NORMAL | Cahaya sekitar masuk sensor -> sinyal rusak |
| MAX30102 | Suhu die MAX30102 (°C) | 35.824 | 25-40 °C | NORMAL |  |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | Cek diam (bias/noise) | tidak ada fase idle | jalankan tes idle | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | 32.094 | suhu ruang + 0..10 °C | NORMAL |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | Heater internal aktif (status bit13) | 0 | 0 | NORMAL | Heater ON menaikkan suhu terbaca beberapa °C |
| SHT31 | Reset terdeteksi (status bit4) selama stream | 0 | 0 | NORMAL | Brown-out / suplai sensor turun |
| SHT31 | Command/CRC error (status bit1/0) | 0 | 0 | NORMAL |  |
| SHT31 | [ledsweep] Suhu (°C) mean/std | 31.44 / 0.021 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [ledsweep] Noise sampel-ke-sampel suhu (°C) | 0.012 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [ledsweep] RH (%) mean | 66.750 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | 0.061 | |tren| < 0.2 °C/mnt saat lingkungan stabil | NORMAL | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | -0.656 | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Fraksi ACK sebelum baca | 1.000 | 1.0 | NORMAL | NACK = chip mati / kehilangan suplai |
| INA219 | Fraksi baca register gagal | 0.000 | 0 | NORMAL |  |
| INA219 | CONFIG tetap 0x0B9F (yang ditulis) | 0.000 | 1.0 | BERMASALAH | Config balik ke default 0x399F = chip ter-reset (power-on reset berulang) |
| INA219 | Jumlah baca dengan CONFIG = default reset 0x399F | 560 | 0 | BERMASALAH | Bukti chip kehilangan daya -> VCC INA219 tidak tersambung 3V3 |
| INA219 | Register CALIBRATION | 0 | 0 di firmware ini | NORMAL | Cal=0 -> register CURRENT/POWER selalu 0; arus harus dihitung dari shunt (sudah dilakukan) |
| INA219 | Tegangan bus (V) | 0.667 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | -1.068 / 2.135 | ≠0 saat ada beban | NORMAL | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| INA219 | Fraksi CNVR=1 (konversi baru) | 0.200 | > 0.5 | PERINGATAN |  |
| MAX30102 | [ledsweep] Arus LED IR terbaik (r autokorelasi tertinggi, tanpa saturasi) | led_0x24 (r=0.45, DC=42973) | r ≥ 0.50 | PERINGATAN | Pakai nilai ini di firmware (register 0x0D); kalau semua r rendah -> masalah kontak, bukan LED |
| GSR | [ledsweep] Tegangan output (mV) mean/std | 3205.0 / 0.00 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | BERMASALAH |  |
| GSR | [ledsweep] ADC mentok 0/4095 | 1.000 | 0 | BERMASALAH |  |
| GSR | V_open dipakai (gsrcal 'open' > fase idle > boot) (mV) | - | dipakai sbg konstanta kalibrasi | PERINGATAN | Firmware lama pakai GSR_ADC_OPEN=2048 (asumsi) / 1850 mV di GUI |

## Diagnosa boot (level pin & register)

| Pin | GPIO | level (no pull) | level (pulldown int.) | mV |
|---|---|---|---|---|

Scan I2C (alamat ACK / error non-NACK): `[]`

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

## Kontinuitas / timing stream

| stream | name | phase | n | dur_s | rate_hz | expected_hz | gaps | max_dt_ms | jitter_ms | max_host_gap_ms |
|---|---|---|---|---|---|---|---|---|---|---|
| F | MAX30102 FIFO | ledsweep | 5584 | 55.99 | 99.71 | 100 | 0 | 20.03 | 0.84 | 64.00 |
| X | MAX die temp | ledsweep | 55 | 54.00 | 1.00 | 1 | 0 | 1000.90 | 0.17 | 64.00 |
| M | MPU6050 | ledsweep | 5600 | 55.99 | 100.00 | 100 | 0 | 16.15 | 0.11 | 64.00 |
| T | SHT31 | ledsweep | 224 | 55.74 | 4.00 | 4 | 0 | 251.75 | 1.10 | 64.00 |
| U | SHT31 status | ledsweep | 56 | 55.00 | 1.00 | 1 | 0 | 1001.82 | 0.30 | 64.00 |
| P | INA219 | ledsweep | 560 | 55.90 | 10.00 | 10 | 0 | 101.08 | 0.67 | 64.00 |
| G | GSR ADC | ledsweep | 2800 | 55.97 | 50.01 | 50 | 0 | 20.93 | 0.26 | 64.00 |
| Q | health/pin | ledsweep | 560 | 55.90 | 10.00 | 10 | 0 | 100.91 | 0.05 | 64.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![sht31](figs/sht31.png)


## Log info dari device

