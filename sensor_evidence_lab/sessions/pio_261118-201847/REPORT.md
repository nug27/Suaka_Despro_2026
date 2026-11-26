# Laporan bukti sensor SUAKA - sesi `pio_261118-201847`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: ledsweep (58s)
- Referensi: `{}`
- Catatan: uji LED ulang (firmware dg verifikasi readback): tanpa jari, board terbalik menghadap meja

## Ringkasan verdict

| Modul | Verdict |
|---|---|
| I2C bus | **BERMASALAH** |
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
| led_0x10 | 16066.89 | 16088.00 | 0.00 | 0.11 | 0.51 | baik | 115.38 |
| led_0x1F | 16066.57 | 16104.00 | 0.00 | 0.13 | 0.58 | baik | 121.21 |
| led_0x24 | 16064.20 | 16087.00 | 0.00 | 0.10 | 0.67 | baik | 115.38 |
| led_0x3F | 16064.85 | 16092.00 | 0.00 | 0.13 | 0.31 | buruk | 115.38 |
| led_0x5F | 16070.55 | 16093.00 | 0.00 | 0.10 | 0.77 | baik | 125.00 |
| led_0x7F | 16078.85 | 16114.00 | 0.00 | 0.12 | 0.58 | baik | 116.50 |
| led_0xBF | 16075.05 | 16098.00 | 0.00 | 0.10 | 0.72 | baik | 120.00 |

## Semua cek

| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |
|---|---|---|---|---|---|
| Transfer | Record diterima / dikirim board [ledsweep] | 15486 / 15486 | sama | NORMAL |  |
| Timing | Laju MAX30102 FIFO [ledsweep] | 99.644 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [ledsweep] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [ledsweep] | 100.002 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [ledsweep] | 4.001 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [ledsweep] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [ledsweep] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [ledsweep] | 50.007 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [ledsweep] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Firmware | Loop maks (us) | 11583 | < 10000 us (1 tick) | PERINGATAN | Tick melebihi 10 ms -> sampel telat |
| Firmware | Tick overrun | 0 | 0 | NORMAL |  |
| I2C bus | Total error I2C selama stream | 36 | 0 | BERMASALAH | Lihat baris E di evidence_long.csv untuk modul & kode |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 31 | 0 | BERMASALAH | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 99.644 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | ALC overflow (cahaya ambien berlebih) | 0 | 0 | NORMAL | Cahaya sekitar masuk sensor -> sinyal rusak |
| MAX30102 | Suhu die MAX30102 (°C) | 34.843 | 25-40 °C | NORMAL |  |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | Cek diam (bias/noise) | tidak ada fase idle | jalankan tes idle | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | 31.809 | suhu ruang + 0..10 °C | NORMAL |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | Heater internal aktif (status bit13) | 0 | 0 | NORMAL | Heater ON menaikkan suhu terbaca beberapa °C |
| SHT31 | Reset terdeteksi (status bit4) selama stream | 0 | 0 | NORMAL | Brown-out / suplai sensor turun |
| SHT31 | Command/CRC error (status bit1/0) | 0 | 0 | NORMAL |  |
| SHT31 | [ledsweep] Suhu (°C) mean/std | 31.20 / 0.024 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [ledsweep] Noise sampel-ke-sampel suhu (°C) | 0.014 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [ledsweep] RH (%) mean | 66.998 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | 0.072 | |tren| < 0.2 °C/mnt saat lingkungan stabil | NORMAL | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | -0.609 | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Fraksi ACK sebelum baca | 1.000 | 1.0 | NORMAL | NACK = chip mati / kehilangan suplai |
| INA219 | Fraksi baca register gagal | 0.000 | 0 | NORMAL |  |
| INA219 | CONFIG tetap 0x0B9F (yang ditulis) | 0.000 | 1.0 | BERMASALAH | Config balik ke default 0x399F = chip ter-reset (power-on reset berulang) |
| INA219 | Jumlah baca dengan CONFIG = default reset 0x399F | 560 | 0 | BERMASALAH | Bukti chip kehilangan daya -> VCC INA219 tidak tersambung 3V3 |
| INA219 | Register CALIBRATION | 0 | 0 di firmware ini | NORMAL | Cal=0 -> register CURRENT/POWER selalu 0; arus harus dihitung dari shunt (sudah dilakukan) |
| INA219 | Tegangan bus (V) | 0.667 | 3.0-4.25 V (1 sel Li-ion) | BERMASALAH | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | -1.072 / 2.143 | ≠0 saat ada beban | NORMAL | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| INA219 | Fraksi CNVR=1 (konversi baru) | 0.200 | > 0.5 | PERINGATAN |  |
| MAX30102 | [ledsweep] Arus LED IR terbaik (r autokorelasi tertinggi, tanpa saturasi) | led_0x5F (r=0.77, DC=16071) | r ≥ 0.50 | NORMAL | Pakai nilai ini di firmware (register 0x0D); kalau semua r rendah -> masalah kontak, bukan LED |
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
| F | MAX30102 FIFO | ledsweep | 5580 | 55.99 | 99.64 | 100 | 0 | 20.02 | 0.91 | 67.00 |
| X | MAX die temp | ledsweep | 55 | 54.00 | 1.00 | 1 | 0 | 1000.01 | 0.00 | 67.00 |
| M | MPU6050 | ledsweep | 5600 | 55.99 | 100.00 | 100 | 0 | 18.84 | 0.33 | 67.00 |
| T | SHT31 | ledsweep | 224 | 55.74 | 4.00 | 4 | 0 | 260.65 | 2.43 | 67.00 |
| U | SHT31 status | ledsweep | 56 | 55.00 | 1.00 | 1 | 0 | 1001.83 | 0.24 | 67.00 |
| P | INA219 | ledsweep | 560 | 55.90 | 10.00 | 10 | 0 | 101.07 | 0.67 | 67.00 |
| G | GSR ADC | ledsweep | 2800 | 55.97 | 50.01 | 50 | 0 | 29.79 | 0.64 | 67.00 |
| Q | health/pin | ledsweep | 560 | 55.90 | 10.00 | 10 | 0 | 100.92 | 0.08 | 67.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![sht31](figs/sht31.png)


## Log info dari device

