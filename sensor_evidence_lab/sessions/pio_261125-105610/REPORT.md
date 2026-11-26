# Laporan bukti sensor SUAKA - sesi `pio_261125-105610`

Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.

- Mulai: ?, port ?
- Fase: motor (20s)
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
| Transfer | Record diterima / dikirim board [motor] | 5516 / 5516 | sama | NORMAL |  |
| Timing | Laju MAX30102 FIFO [motor] | 99.850 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MAX die temp [motor] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju MPU6050 [motor] | 100.000 | 100 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 [motor] | 4.000 | 4 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju SHT31 status [motor] | 1.000 | 1 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju INA219 [motor] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju GSR ADC [motor] | 49.998 | 50 Hz ±3%, tanpa gap | NORMAL |  |
| Timing | Laju health/pin [motor] | 10.000 | 10 Hz ±3%, tanpa gap | NORMAL |  |
| Firmware | Loop maks (us) | 8430 | < 10000 us (1 tick) | NORMAL | Tick melebihi 10 ms -> sampel telat |
| Firmware | Tick overrun | 0 | 0 | NORMAL |  |
| I2C bus | Total error I2C selama stream | 0 | 0 | NORMAL | Lihat baris E di evidence_long.csv untuk modul & kode |
| MAX30102 | Kontinuitas nomor sampel FIFO | 0 | 0 loncatan | NORMAL |  |
| MAX30102 | FIFO overflow counter (sampel hilang di chip) | 31 | 0 | BERMASALAH | Host telat menguras FIFO -> sampel hilang |
| MAX30102 | Laju sampel aktual (clock internal chip) | 99.850 | 100 sps ±2% | NORMAL | HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%) |
| MAX30102 | ALC overflow (cahaya ambien berlebih) | 0 | 0 | NORMAL | Cahaya sekitar masuk sensor -> sinyal rusak |
| MAX30102 | Suhu die MAX30102 (°C) | 31.036 | 25-40 °C | NORMAL |  |
| MAX30102 | [motor] IR DC rata-rata (count, cfg logger) | 5522.126 | jari: 90k-230k; tanpa jari: < 10k | NORMAL | Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi |
| MPU6050 | Fraksi baca sukses | 1.000 | 1.0 | NORMAL |  |
| MPU6050 | WHO_AM_I | 104 | 104 (0x68) | NORMAL |  |
| MPU6050 | Cek diam (bias/noise) | tidak ada fase idle | jalankan tes idle | PERINGATAN |  |
| MPU6050 | Suhu die MPU (°C) | 26.859 | suhu ruang + 0..10 °C | NORMAL |  |
| SHT31 | Fraksi CRC valid | 1.000 | 1.0 | NORMAL | CRC salah = data korup di bus I2C |
| SHT31 | Heater internal aktif (status bit13) | 0 | 0 | NORMAL | Heater ON menaikkan suhu terbaca beberapa °C |
| SHT31 | Reset terdeteksi (status bit4) selama stream | 0 | 0 | NORMAL | Brown-out / suplai sensor turun |
| SHT31 | Command/CRC error (status bit1/0) | 0 | 0 | NORMAL |  |
| SHT31 | [motor] Suhu (°C) mean/std | 28.45 / 0.197 | ruang 20-35; kulit 30-36 | NORMAL |  |
| SHT31 | [motor] Noise sampel-ke-sampel suhu (°C) | 0.018 | < 0.05 °C (spek repeatability 0.04) | NORMAL |  |
| SHT31 | [motor] RH (%) mean | 64.846 | 10-90 % | NORMAL |  |
| SHT31 | Tren suhu (°C/menit) seluruh sesi | 2.034 | |tren| < 0.2 °C/mnt saat lingkungan stabil | PERINGATAN | Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas) |
| SHT31 | Suhu SHT31 - suhu die MPU (°C) | 1.587 | informasi | NORMAL | Pembanding silang: keduanya di PCB yang sama |
| INA219 | Fraksi ACK sebelum baca | 1.000 | 1.0 | NORMAL | NACK = chip mati / kehilangan suplai |
| INA219 | Fraksi baca register gagal | 0.000 | 0 | NORMAL |  |
| INA219 | CONFIG tetap 0x0B9F (yang ditulis) | 1.000 | 1.0 | NORMAL | Config balik ke default 0x399F = chip ter-reset (power-on reset berulang) |
| INA219 | Jumlah baca dengan CONFIG = default reset 0x399F | 0 | 0 | NORMAL | Bukti chip kehilangan daya -> VCC INA219 tidak tersambung 3V3 |
| INA219 | Register CALIBRATION | 0 | 0 di firmware ini | NORMAL | Cal=0 -> register CURRENT/POWER selalu 0; arus harus dihitung dari shunt (sudah dilakukan) |
| INA219 | Tegangan bus (V) | 4.053 | 3.0-4.25 V (1 sel Li-ion) | NORMAL | ≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND) |
| INA219 | Tegangan shunt (mV) mean/std | 0.002 / 0.004 | ≠0 saat ada beban | PERINGATAN | ≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-) |
| INA219 | Fraksi CNVR=1 (konversi baru) | 1.000 | > 0.5 | NORMAL |  |
| INA219 | Δ arus motor ON - OFF (mA) | -0.013 | > 20 mA bila motor lewat shunt | BERMASALAH | Tidak berubah = INA tidak berada di jalur arus beban |
| INA219 | Uji idle: config hilang/NACK setelah bus diam (ms) | tidak ada | tidak ada | NORMAL | Chip hidup parasit dari SDA/SCL; begitu bus diam ia mati -> VCC INA219 harus disambung 3V3 |
| GSR | [motor] Tegangan output (mV) mean/std | 2049.5 / 3.25 | idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open | NORMAL |  |
| GSR | V_open dipakai (gsrcal 'open' > fase idle > boot) (mV) | 2060.000 | dipakai sbg konstanta kalibrasi | NORMAL | Firmware lama pakai GSR_ADC_OPEN=2048 (asumsi) / 1850 mV di GUI |

## Diagnosa boot (level pin & register)

| Pin | GPIO | level (no pull) | level (pulldown int.) | mV |
|---|---|---|---|---|
| SDA | 5 | 1 | 1 | 3205 |
| SCL | 6 | 1 | 1 | 3205 |
| MOTOR | 7 | 0 | -1 | -1 |

Scan I2C (alamat ACK / error non-NACK): `[['0x40', '0'], ['0x44', '0'], ['0x57', '0'], ['0x68', '0']]`

| Modul | Register | Nilai |
|---|---|---|
| MPU | 0x19 | 0x0009 (9) |
| MPU | 0x1A | 0x0003 (3) |
| MPU | 0x1B | 0x0000 (0) |
| MPU | 0x1C | 0x0000 (0) |
| MPU | 0x6B | 0x0001 (1) |
| MPU | 0x75 | 0x0068 (104) |
| MAX | 0x02 | 0x00E0 (224) |
| MAX | 0x03 | 0x0002 (2) |
| MAX | 0x08 | 0x001F (31) |
| MAX | 0x09 | 0x0003 (3) |
| MAX | 0x0A | 0x0027 (39) |
| MAX | 0x0C | 0x0024 (36) |
| MAX | 0x0D | 0x0024 (36) |
| MAX | 0xFE | 0x0003 (3) |
| MAX | 0xFF | 0x0015 (21) |
| SHT | status | 0x0040 (64) |
| INA | 0x00_before | 0x0B9F (2975) |
| INA | 0x00_after | 0x0B9F (2975) |
| INA | 0x01 | 0x0000 (0) |
| INA | 0x02 | 0x1FB2 (8114) |
| INA | 0x03 | 0x0000 (0) |
| INA | 0x04 | 0x0000 (0) |
| INA | 0x05 | 0x0000 (0) |

Uji idle INA219 (tulis CONFIG 0x0B9F, diam N ms, cek ACK & CONFIG):

| idle ms | write ok | ACK | CONFIG |
|---|---|---|---|
| 0 | 1 | 1 | 0x0B9F |
| 1 | 1 | 1 | 0x0B9F |
| 2 | 1 | 1 | 0x0B9F |
| 5 | 1 | 1 | 0x0B9F |
| 10 | 1 | 1 | 0x0B9F |
| 20 | 1 | 1 | 0x0B9F |
| 50 | 1 | 1 | 0x0B9F |
| 100 | 1 | 1 | 0x0B9F |

GSR saat boot (200 sampel): mean ADC 2348.8, std 7.25, min 2332, max 2383, 2060.0 mV

## Kontinuitas / timing stream

| stream | name | phase | n | dur_s | rate_hz | expected_hz | gaps | max_dt_ms | jitter_ms | max_host_gap_ms |
|---|---|---|---|---|---|---|---|---|---|---|
| F | MAX30102 FIFO | motor | 1996 | 19.98 | 99.85 | 100 | 0 | 20.00 | 0.67 | 61.00 |
| X | MAX die temp | motor | 19 | 18.00 | 1.00 | 1 | 0 | 1000.17 | 0.05 | 33.00 |
| M | MPU6050 | motor | 2000 | 19.99 | 100.00 | 100 | 0 | 10.01 | 0.00 | 61.00 |
| T | SHT31 | motor | 80 | 19.75 | 4.00 | 4 | 0 | 250.84 | 0.69 | 61.00 |
| U | SHT31 status | motor | 20 | 19.00 | 1.00 | 1 | 0 | 1001.81 | 0.41 | 33.00 |
| P | INA219 | motor | 200 | 19.90 | 10.00 | 10 | 0 | 101.07 | 0.67 | 61.00 |
| G | GSR ADC | motor | 1000 | 19.98 | 50.00 | 50 | 0 | 20.91 | 0.08 | 61.00 |
| Q | health/pin | motor | 200 | 19.90 | 10.00 | 10 | 0 | 100.01 | 0.00 | 61.00 |

## Gambar

![gsr](figs/gsr.png)

![ina219](figs/ina219.png)

![mpu6050](figs/mpu6050.png)

![sht31](figs/sht31.png)


## Log info dari device

- `[boot] chip ESP32-S3 rev 0, cpu 240 MHz, flash 16777216 B, psram 8386279 B, sdk v4.4.7-dirty`
- `[recording_motor] motor ON 0 ms t=26106662`
- `[recording_motor] motor OFF 0 ms t=28106663`
- `[recording_motor] motor ON 500 ms t=33106656`
- `[recording_motor] motor OFF 0 ms t=33606014`
