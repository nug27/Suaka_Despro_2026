# Laporan Session Perbaikan dan Validasi Sensor SUAKA

Tanggal: 2026-11-06  
Tujuan: memeriksa perubahan tahap 2–4 dan membandingkan kondisi sensor tanpa
jari dengan kondisi jari menempel.

## Ringkasan hasil

Firmware yang berjalan belum menghasilkan konfigurasi dan field diagnostik
baru. Kedua log tidak mengandung `@CFG`, `@WIN`, atau `finger_fraction`.
Dengan demikian, log ini belum memvalidasi firmware hasil perubahan terakhir.

Perbandingan kedua log tetap menunjukkan:

- tanpa jari: tidak pernah `finger=1`, IR maksimum 362;
- dengan jari: hanya 6 baris `@RAW` menunjukkan `finger=1`, IR maksimum 67214;
- saat jari menempel, pembacaan kontak tidak stabil;
- kedua sesi mengalami ribuan error I2C MAX30102;
- kedua sesi tidak memiliki `@BEAT accepted=1` dan tidak menghasilkan `@WIN`.

## Kegiatan 1 — Pemeriksaan project dan pipeline fitur

File yang diperiksa:

- `suaka-ai-core/src/train_baseline_rf.py`
- `edge_firmware/suaka_sensor_ai/src/main.cpp`
- `edge_firmware/suaka_sensor_ai/src/feature_spec.json`
- `edge_firmware/tools/serial_monitor/monitor.py`

Temuan:

- fitur model adalah `[hr, hrv_rmssd, eda_mean, delta_temp]`;
- HR, RMSSD, dan EDA dinormalisasi; `delta_temp` tetap raw °C;
- threshold firmware adalah `IR >= 50000`;
- calibration firmware 30 detik dan window firmware 60 detik;
- EDA runtime adalah ADC mentah, bukan µS;
- sebelumnya RMSSD calibration ditambahkan berulang kali setiap beat;
- training sebelumnya memakai stride 15 detik, sedangkan firmware 60 detik.

## Kegiatan 2 — Analisis log tahap pertama

File: `edge_firmware/tools/serial_monitor/logs/20261106_002251.log`

Temuan:

- log menggabungkan dua sesi karena timestamp kembali dari sekitar 519000 ms
  ke 1653 ms;
- firmware terus berada di `calibrating`;
- tidak ditemukan `@BEAT accepted=1`;
- banyak sampel memiliki `ir=0`;
- terdapat error `requestFrom(): i2cWriteReadNonStop returned Error -1`;
- sempat ada IR tinggi setelah reset, tetapi tidak stabil.

Kesimpulan: masalah utama bukan hanya contact gate, tetapi juga koneksi atau
sampling MAX30102.

## Kegiatan 3 — Perubahan tahap 2: baseline RMSSD

File: `edge_firmware/suaka_sensor_ai/src/main.cpp`

Perubahan:

- RMSSD tidak lagi ditambahkan setiap beat selama calibration;
- seluruh RR valid calibration dikumpulkan;
- RMSSD calibration dihitung satu kali setelah calibration selesai;
- calibration hanya valid jika ada contact PPG yang cukup.

## Kegiatan 4 — Perubahan tahap 3: kontrak fitur

File:

- `suaka-ai-core/src/train_baseline_rf.py`
- `edge_firmware/suaka_sensor_ai/src/feature_spec.json`

Perubahan:

- training stride diubah dari 15 menjadi 60 detik;
- normalisasi training menggunakan window baseline label `0` per subject;
- metadata unit dan referensi normalisasi ditambahkan;
- perbedaan unit EDA ditulis eksplisit:

```text
training: WESAD_raw_signal
runtime: 12bit_ADC_counts
```

Model `model.h` belum diekspor ulang. Perubahan script belum berarti model
final sudah terlatih ulang.

## Kegiatan 5 — Perubahan tahap 4: contact gate

File: `edge_firmware/suaka_sensor_ai/src/main.cpp`

Counter baru:

- `calibrationPpgSamples`
- `calibrationFingerSamples`
- `windowPpgSamples`
- `windowFingerSamples`

Gate baru:

```text
finger_fraction = finger_samples / ppg_samples
minimum finger_fraction = 0.80
```

Field serial baru yang seharusnya muncul pada firmware baru:

```text
@CFG ... finger_fraction_min=0.80
@CAL ... ppg_samples=... finger_samples=... finger_fraction=...
@WIN ... ppg_samples=... finger_samples=... finger_fraction=...
```

## Kegiatan 6 — Mengatasi `rg` tidak tersedia

Karena ripgrep tidak ada di PATH, validasi dilakukan memakai PowerShell:

```powershell
Select-String `
  -Path .\logs\20261106_012134.log `
  -Pattern '^@CAL|^@BEAT|^@WIN|^@RAW'
```

Ini hanya mengubah cara membaca log; isi log tidak diubah.

## Kegiatan 7 — Log tanpa jari

File: `20261106_012134.log`

| Parameter | Hasil |
|---|---:|
| Total baris | 25173 |
| `@RAW` | 132 |
| `@RAW finger=1` | 0 |
| IR maksimum dari `@RAW`/`@S` | 362 |
| `@BEAT accepted=1` | 0 |
| `@WIN` | 0 |
| `@CFG` | 0 |
| Baris error I2C | 24778 |

Firmware berulang kali mengirim `error_contact` dan tetap berada di
`state=calibrating`.

## Kegiatan 8 — Log dengan jari

File: `20261106_012546.log`

| Parameter | Hasil |
|---|---:|
| Total baris | 28266 |
| `@RAW` | 144 |
| `@RAW finger=1` | 6 |
| IR maksimum dari `@RAW`/`@S` | 67214 |
| `@BEAT accepted=1` | 0 |
| `@WIN` | 0 |
| `@CFG` | 0 |
| Baris error I2C | 27854 |

Contoh `finger=1`:

```text
@RAW t=31926 ir=65786 ... finger=1 ...
@RAW t=33086 ir=66269 ... finger=1 ...
@RAW t=34241 ir=66615 ... finger=1 ...
@RAW t=92086 ir=66455 ... finger=1 ...
@RAW t=93242 ir=65346 ... finger=1 ...
```

Di antara sampel tersebut nilai kembali menjadi `finger=0`. Jadi, meskipun
jari terus menempel, MAX30102 tidak menghasilkan pembacaan kontak yang stabil.

## Kegiatan 9 — Validasi firmware baru

Kedua log tidak memuat:

- `@CFG`;
- `@WIN`;
- `finger_fraction_min=0.80`;
- field `finger_fraction`;
- field baru `ppg_samples` dan `finger_samples` pada `@WIN`.

Kesimpulan: kedua log masih menunjukkan format firmware lama, atau capture
dimulai sebelum record konfigurasi firmware baru diterima. Perubahan source
code belum terbukti berjalan di board.

## Kesimpulan untuk Claude

1. Perubahan source code tahap 2–4 sudah dibuat.
2. Log tanpa jari konsisten menunjukkan `finger=0`.
3. Log dengan jari hanya menunjukkan `finger=1` sesekali, bukan kontak stabil.
4. Tidak ada beat valid, calibration tidak berhasil, dan tidak ada window.
5. Error I2C MAX30102 sangat dominan pada kedua log.
6. Firmware baru belum tervalidasi karena field diagnostik baru tidak muncul.

## Tindakan berikutnya

1. Pastikan build dan upload selesai dengan status `SUCCESS`.
2. Buka serial monitor sebelum menekan reset board.
3. Cari `@CFG` yang memuat `threshold_finger=50000`,
   `finger_fraction_min=0.80`, `win_s=60`, `stride_s=60`, dan `cal_s=30`.
4. Pastikan log baru memuat `finger_fraction`.
5. Jika error I2C tetap ada, periksa power, ground, SDA GPIO5, SCL GPIO6,
   wiring, dan alamat MAX30102 sebelum menilai algoritme.
