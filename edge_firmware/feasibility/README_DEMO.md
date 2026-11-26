# SUAKA demo: PPG-only confidence pipeline

[ASSUMPTION] Demo ini membuktikan alur `CSV ir -> PPG bandpass/peaks -> HR -> baseline V1 -> model -> probabilitas + kontribusi logit`; ini bukan estimasi akurasi hardware dan bukan validasi klinis.

## 1. Selftest

[VERIFIED-RUN] Jalankan dari folder ini:

```powershell
.\.venv\Scripts\python.exe selftest.py
```

[VERIFIED-RUN] Selftest membuat PPG 1.2 Hz, 100 Hz, 120 s; mengecek HR sekitar 72 bpm, mencocokkan probabilitas pickle dengan rumus koefisien hingga <1e-9, dan menghitung sanity-check pada `windows_stride60.csv` dengan model akhir yang dilatih pada semua subject non-kalibrasi. Hasil ada di `SELFTEST_RESULTS.md` dan `selftest_results.json`.

## 2. Gladi bersih dengan replay

[VERIFIED-RUN] Contoh replay tercepat memakai CSV rekaman lama:

```powershell
.\.venv\Scripts\python.exe live_predict.py --replay ..\suaka_hw_logger\gui\logs\suaka_20261021_010055.csv --speed 0 --model hr
```

[ASSUMPTION] CSV lama dapat tidak memiliki IR valid. Untuk pipeline demo, gunakan CSV dengan kolom `t_ms,ir`; `--speed 0` memutar secepat mungkin, sedangkan `--speed 10` kira-kira 10x waktu sesi.

[VERIFIED-RUN] Smoke-test sintetik yang menghasilkan HR ~72 bpm:

```powershell
.\.venv\Scripts\python.exe live_predict.py --replay demo_replay.csv --speed 0 --model hr
```

[VERIFIED-RUN] Model HR-only memakai `export/hr_only/`; model `hr_eda` memakai export `hr+eda`. Model `hr_eda` akan menolak window jika `gsr_us` tidak valid >=80%.

## 3. Hari-H

[VERIFIED-RUN] Terminal 1 menjalankan salinan GUI yang flush setiap baris:

```powershell
.\.venv\Scripts\python.exe suaka_logger_gui_live.py
```

[VERIFIED-RUN] Terminal 2 menjalankan prediksi terhadap file CSV yang sedang ditulis (ganti nama file sesuai label GUI):

```powershell
.\.venv\Scripts\python.exe live_predict.py --csv .\logs\suaka_YYYYMMDD_HHMMSS.csv --model hr
```

[ASSUMPTION] Jalankan dari `edge_firmware/feasibility`; jika GUI menyimpan log di folder asalnya, gunakan path absolut CSV tersebut. GUI asli tidak diubah.

[VERIFIED-RUN] Parameter penting: `--ir-min 50000`, `--ir-frac-min 0.8`, `--rr-frac-min 0.8`, `--window-s 60`, `--stride-s 15`, `--baseline-min 2`, `--uncertain-low 0.4`, `--uncertain-high 0.6`.

## 4. Skor offline

[VERIFIED-RUN] Setelah sesi, blok eksploratori diberikan sebagai `start_s,end_s,label` dengan label 0=normal dan 1=stress:

```powershell
.\.venv\Scripts\python.exe score_session.py --csv .\logs\suaka_YYYYMMDD_HHMMSS.csv --blocks "0,120,0;120,300,1" --model hr --out .\sessions\hari_h
```

[VERIFIED-RUN] Output: `windows.csv`, `timeline.png`, dan `summary.md`. BA/confusion matrix hanya dihitung jika kedua label tersedia; jika tidak, summary hanya melaporkan jumlah window dan mean probabilitas per blok.

## 5. Pergelangan / IR threshold

[ASSUMPTION] Default `--ir-min 50000` mengikuti ambang IR yang dipakai GUI, bukan hasil kalibrasi hardware baru. Untuk pergelangan, cek distribusi `ir` pada CSV lalu ubah threshold tanpa mengubah GUI:

```powershell
.\.venv\Scripts\python.exe live_predict.py --csv .\logs\suaka_YYYYMMDD_HHMMSS.csv --model hr --ir-min 30000
```

[VERIFIED-RUN] Program memperkirakan `fs` dari median selisih `t_ms`, menghitung fraksi IR identik beruntun, dan memberi peringatan jika rate efektif <90 Hz. Waktu sesi selalu berasal dari `t_ms`, bukan `host_time`.

[VERIFIED-RUN] Definisi bandpass, `find_peaks`, batas RR valid, HR, RMSSD, baseline V1, dan pembagian std mengikuti `run_feasibility.py`; implementasi HR live adalah salinan ekuivalen yang menerima `fs` aktual CSV. Perbedaan yang disengaja: WESAD memakai `fs=64` Hz, sedangkan live memakai median `t_ms` agar sampling hardware tidak diasumsikan 64 Hz.

## Artefak

[VERIFIED-RUN] `run_hr_only.py` menghasilkan `HR_ONLY_RESULTS.md`, `hr_only_results.json`, dan `export/hr_only/{constants.json,model.pkl,coefficients.json}`. `selftest.py` menghasilkan `SELFTEST_RESULTS.md` dan `selftest_results.json`. Semua output live berada di `sessions/<nama_csv>/live_log.csv`.

[VERIFIED-RUN] Kontribusi fitur yang dicetak adalah kontribusi langsung ke logit: `coef_i * x_i`, dengan `x_i` nilai fitur setelah baseline dan std scaler. Probabilitas dihitung dari sigmoid logit.
