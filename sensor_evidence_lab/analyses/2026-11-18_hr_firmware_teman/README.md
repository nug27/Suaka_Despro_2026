# Audit HR firmware teman (`suaka_sensor_ai`) pada PPG asli

- Firmware diaudit: branch `origin/masih_error` commit `79d0d98`,
  `edge_firmware/suaka_sensor_ai/src/main.cpp` + library `sparkfun/SparkFun MAX3010x @ ^1.1.2`
  (`heartRate.cpp`, algoritma PBA `checkForBeat`).
- Data: 5 rekaman PPG asli 100 sps dari board yang sama (firmware `suaka_hw_logger`, jari menempel),
  di branch yang sama: `edge_firmware/feasibility/logs/suaka_20261107_121548.csv`, `..._124841`,
  `..._20261110_112738`, `..._120724`, `edge_firmware/suaka_hw_logger/gui/logs/suaka_20261110_112157.csv`.
  Tidak ada referensi smartwatch yang terekam untuk file ini.
- Skrip: `sensor_evidence_lab/tools/compare_hr_methods.py` (port 1:1 `checkForBeat` termasuk aritmetika
  int16/uint16, plus aturan firmware: ambang jari IR ≥ 50000, gate gerak, RR 250–2000 ms, HR = mean bpm).
- Reproduksi: `git show origin/masih_error:<path> > file.csv` lalu
  `py -3.13 sensor_evidence_lab/tools/compare_hr_methods.py file1.csv file2.csv ... --out <dir>`

## Hasil

| | firmware teman (SparkFun PBA) | pipeline AI (`suaka_flash_check`) | rujukan robust | spektral |
|---|---|---|---|---|
| median HR window 60 s (28 window) | **101.6** | 103.3 | 88.2 | 67.5 (gagal, SNR rendah) |

Sensitivitas skala IR (konfigurasi teman: adcRange 16384, LED IR 0x3F, dibanding logger 4096/0x24
→ skala ≈ 0.4375; diuji 0.25–2.0):

| skala | detak | median bpm per detak | detak ≥ 140 bpm | 120–140 bpm | mean semua detak |
|---|---|---|---|---|---|
| 0.25 | 0 | - | - | - | - (IR < ambang jari 50000) |
| 0.4375 | 2430 | 93.8 | 13.4 % | 9.9 % | 102.1 |
| 1.0 | 2454 | 95.2 | 15.5 % | 10.3 % | 105.0 |
| 2.0 | 2348 | 95.2 | 15.5 % | 10.1 % | 104.7 |

## Kesimpulan

1. **Sensor MAX30102 menangkap pulsa yang benar**: median interval detak ≈ 94–95 bpm, sesuai
   smartwatch 90–100. Bukan sensor rusak / tidak terkalibrasi.
2. **Masalah kualitas sinyal = artefak, bukan PI rendah** (dikoreksi setelah gate kualitas
   dikalibrasi): PI median per rekaman 0.08 / 0.10 / 0.31 / 0.53 / 2.43 %, tapi window paling bersih
   (autokorelasi r 0.56-0.72, robust/autocorr/Welch sepakat ±3 bpm) justru ber-PI 0.08-0.19 % karena
   DC IR tinggi. Window dengan PI > 5 % adalah artefak tekanan/gerak. Hanya 6 dari 28 window 60 s
   yang berkualitas 'baik'; di window itu firmware teman **+5.7 bpm**, pipeline AI **+6.6 bpm** (median)
   di atas rujukan (`hr_compare_windows.csv` kolom `quality`).
3. **`checkForBeat` tidak robust untuk sinyal seperti ini**: tiap zero-crossing naik dengan p-p 20–1000
   dianggap detak; tidak ada refractory period selain RR ≥ 250 ms (≤ 240 bpm). Hasilnya 13–16 % detak
   individual ≥ 140 bpm (detak ganda/palsu) dan sebaran 30–240 bpm (lihat `hr_compare_*.png`
   panel bawah). Nilai `@BEAT bpm=` yang tampil bergulir di monitor akan sering 140–200+.
4. **HR window = rata-rata bpm** (bukan 60000/rata-rata RR) → detak pendek palsu menarik rata-rata ke
   atas: +5..15 bpm dibanding rujukan pada window yang sama.
5. Pada rekaman ini, rata-rata window **tidak** mencapai 140–160 secara konsisten (maks 123). Angka 140–160
   yang dilaporkan kemungkinan (a) nilai per detak `@BEAT`, atau (b) sesi dengan kontak lebih buruk.
   Untuk memastikan perlu log serial asli firmware teman (`@BEAT`/`@WIN`) + smartwatch dari sesi yang sama;
   laporan teman `docsFolder/SESSION_REPORT_20261106.md` mencatat 0 detak accepted di sesi mereka.
6. Catatan lain di kode: `averageDCEstimator(int32_t*, uint16_t x)` memotong IR 18-bit ke 16-bit
   (IR teman ≈ 58–72 ribu melintasi 65536 → glitch DC saat melintas); RR memakai `millis()` saat FIFO
   diproses, bukan waktu sampel (jitter; RMSSD terdistorsi); `ir_rate_hz=25` di `@CFG` tidak sesuai
   konfigurasi nyata 400 sps / avg 4 = 100 sps.

## Rekomendasi

- Ganti `checkForBeat` dengan deteksi puncak berbasis window (BPF 0.7–3.5 Hz + prominence adaptif +
  median RR), atau autokorelasi (opsi C di `edge_firmware/HR_ESTIMATOR.md`), dan tolak RR yang
  menyimpang > 25 % dari median lokal.
- HR = 60000 / median(RR), bukan mean(bpm).
- Perbaiki sinyal: naikkan arus LED IR hingga DC ~ 100–200 ribu tanpa saturasi, tekanan jari ringan
  & konsisten, tutup sensor dari cahaya; pakai gate kualitas (autokorelasi ≥ 0.5) dan tolak window
  ber-PI > 5 % (artefak). Cari arus LED terbaik dengan menu `6` (ledsweep).
- Timestamp detak dari nomor sampel FIFO (n / fs), bukan `millis()`.
