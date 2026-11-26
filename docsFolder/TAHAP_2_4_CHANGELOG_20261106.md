# History perbaikan tahap 2–4

Tanggal: 2026-11-06

## Bukti dari log tahap pertama

File yang diperiksa:

`edge_firmware/tools/serial_monitor/logs/20261106_002251.log`

Log berisi dua sesi karena timestamp device kembali dari sekitar `519000 ms`
ke `1653 ms`. Pada sesi setelah reset:

- firmware tetap berada pada `state=calibrating`;
- tidak ada `@BEAT` accepted;
- hanya beberapa `@RAW` sempat menunjukkan `finger=1`, dengan IR sekitar
  `67154–68161`, lalu kembali `finger=0`;
- banyak sampel lain bernilai `ir=0`;
- log juga berisi error I2C `requestFrom(): i2cWriteReadNonStop returned Error -1`.

Kesimpulan: log belum membuktikan kontak jari yang stabil. Masalah hardware/I2C
MAX30102 masih harus diperiksa terpisah dari perbaikan software.

## Perubahan tahap 2: baseline RMSSD

File: `edge_firmware/suaka_sensor_ai/src/main.cpp`

Sebelumnya RMSSD kumulatif dimasukkan ke `calibrationRmssd` setiap kali beat
diterima. Hal ini menghasilkan seri RMSSD yang tidak tepat untuk menghitung
baseline dan dapat membuat std jatuh ke floor `1.0 ms`.

Sekarang:

- seluruh RR valid selama kalibrasi tetap disimpan;
- RMSSD kalibrasi dihitung satu kali setelah interval kalibrasi selesai;
- nilai tersebut dipakai sebagai satu feature baseline RMSSD;
- `@CAL` setelah perubahan akan melaporkan `n_rmssd=1` bila RR valid cukup.

## Perubahan tahap 3: kontrak fitur dan normalisasi

File:

- `suaka-ai-core/src/train_baseline_rf.py`
- `edge_firmware/suaka_sensor_ai/src/feature_spec.json`

Perubahan:

- stride training diubah dari 15 detik menjadi 60 detik agar sama dengan
  window firmware;
- normalisasi training sekarang memakai window label `0` sebagai baseline
  subject, bukan mencampur label baseline dan stress;
- metadata normalisasi ditulis eksplisit ke `feature_spec.json`;
- unit EDA ditulis eksplisit sebagai `WESAD_raw_signal` untuk training dan
  `12bit_ADC_counts` untuk runtime firmware.

Catatan: perbedaan unit EDA belum diselesaikan secara fisik. Model final tidak
boleh dianggap sudah retrained hanya karena script dan spec berubah. Retraining
harus dijalankan setelah pipeline Python tersedia dan keputusan konversi EDA
sudah dibuat.

## Perubahan tahap 4: contact gate berbasis fraction

File: `edge_firmware/suaka_sensor_ai/src/main.cpp`

Ditambahkan penghitung:

- `calibrationPpgSamples`
- `calibrationFingerSamples`
- `windowPpgSamples`
- `windowFingerSamples`

Threshold contact gate tetap berasal dari threshold project yang ada:

```text
IR >= 50000
```

Ditambahkan syarat sustained contact:

```text
finger_fraction = finger_samples / ppg_samples
finger_fraction >= 0.80
```

Syarat ini berlaku untuk validasi calibration dan feature window. Angka `0.80`
adalah gate konservatif software untuk menolak kontak sesaat; angka ini perlu
dituning lagi setelah log dengan sensor yang koneksinya stabil tersedia.

Record serial tambahan:

- `@CFG` sekarang memuat `finger_fraction_min=0.80`;
- `@CAL` memuat `ppg_samples`, `finger_samples`, dan `finger_fraction`;
- `@WIN` memuat `ppg_samples`, `finger_samples`, dan `finger_fraction`.

Monitor terminal juga menampilkan field baru tersebut pada detail window.

## Verifikasi

Pemeriksaan yang berhasil:

- `feature_spec.json` valid dibaca sebagai JSON;
- `stride_sec` sekarang bernilai `60`;
- `git diff --check` tidak menemukan whitespace error pada file tracked;
- parser monitor tidak diubah secara inkompatibel; field serial tambahan tetap
  diperlakukan sebagai key-value biasa.

Pemeriksaan yang belum dapat dijalankan di environment ini:

- build PlatformIO firmware;
- pytest Python;
- export ulang `model.h`.

Python launcher lokal dan executable virtual environment mengarah ke runtime
Python yang tidak tersedia, sedangkan command `pio` yang ada tidak menjalankan
build. Karena itu `model.h` sengaja tidak diganti.

## Kondisi sebelum uji berikutnya

1. Periksa kabel, power, alamat I2C, dan solder MAX30102 berdasarkan error I2C
   pada log.
2. Flash firmware perubahan ini.
3. Jalankan satu sesi tanpa jari dan satu sesi dengan jari stabil.
4. Pastikan `@RAW` memiliki `ppg_samples` yang konsisten, lalu cek
   `finger_fraction` pada `@CAL` dan `@WIN`.
5. Hanya setelah calibration berhasil dan `@BEAT accepted` muncul, evaluasi
   kembali HR, RMSSD, z-score, dan prediksi.
