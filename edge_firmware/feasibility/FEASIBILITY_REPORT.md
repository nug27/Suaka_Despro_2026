# SUAKA feasibility report

[VERIFIED-RUN] Eksperimen ini menguji kelayakan pemisahan baseline (label 1) dan stress (label 2) pada WESAD wrist, bukan akurasi pada hardware SUAKA.

## Verdict

[VERIFIED-RUN] Kriteria ditetapkan sebelum eksekusi dan tidak diubah sesudah hasil terlihat: V1 N=2 mean BA >= 0.75; worst subject >= 0.60; penurunan V1 vs V0 <= 0.05; penurunan tiap gangguan <= 0.10; konfigurasi terpilih harus jelas mengungguli majority dan HR-only.

| Kriteria | Hasil | Verdict |
|---|---:|---|
| V1 N=2 mean BA | 0.9292 >= 0.75 | **PASS** |
| V1 N=2 worst subject | 0.5417 >= 0.60 | **FAIL** |
| V1 vs V0 (same B/logistic) | delta=+0.0796; V0=0.8496, V1=0.9292 | **PASS** |
| robustness max drop | 0.0956 <= 0.10 | **PASS** |
| beats baselines | V1=0.9292; majority=0.5000; HR-only=0.8759 | **PASS** |

**[VERIFIED-RUN] VERDICT keseluruhan: NO-GO.**
[VERIFIED-RUN] Komponen yang gagal adalah worst-subject V1 N=2: 0.5417, di bawah ambang 0.60. Karena aturan meminta semua kriteria, verdict keseluruhan NO-GO.

## Data dan metode

[VERIFIED-RUN] Subject yang dipakai adalah S2–S17 sesuai daftar script training (15 fold LOSO), window 60 s, purity >= 0.9, stride 15 s untuk dataset latih dan stride 60 s untuk hasil akhir. Window count: 1,958 (stride 15) dan 494 (stride 60).
[VERIFIED-RUN] Fitur yang disimpan per window: subject, label, t_start, hr, rmssd, eda_mean, peak_valid_frac, acc_mag_std. Delta temperature tidak dipakai.
[VERIFIED-RUN] HR/RMSSD memakai bandpass Butterworth 0.5–8 Hz dan find_peaks; EDA adalah mean mentah; peak_valid_frac adalah fraksi RR interval 333.3–1500 ms; acc_mag_std adalah std magnitudo wrist ACC.
[ASSUMPTION] V0 diimplementasikan sebagai z-score global yang fit hanya pada baseline windows dari subject training di setiap fold, untuk mematuhi aturan anti-leakage. V1 memakai baseline subject-specific dari awal segmen baseline selama N menit; window kalibrasi dikeluarkan dari evaluasi.

## Tabel LOSO stride 60 s

[VERIFIED-RUN] Angka di bawah berasal langsung dari `results.json`; BA=balanced accuracy, AUC=ROC-AUC, min/med/max adalah BA per subject.

| Varian | Set/model | BA mean | F1 | AUC | BA min/med/max |
|---|---|---:|---:|---:|---|
| V0 | A/logistic | 0.862 | 0.819 | 0.928 | 0.548 / 0.885 / 1.000 |
| V0 | A/rf15_d4 | 0.870 | 0.833 | 0.920 | 0.500 / 0.857 / 1.000 |
| V0 | A/rf15_d8 | 0.861 | 0.821 | 0.912 | 0.500 / 0.881 / 1.000 |
| V0 | B/logistic | 0.850 | 0.805 | 0.926 | 0.524 / 0.881 / 1.000 |
| V0 | B/rf15_d4 | 0.892 | 0.858 | 0.928 | 0.524 / 0.933 / 1.000 |
| V0 | B/rf15_d8 | 0.872 | 0.835 | 0.914 | 0.548 / 0.881 / 1.000 |
| V0 | C/logistic | 0.859 | 0.814 | 0.926 | 0.524 / 0.883 / 1.000 |
| V0 | C/rf15_d4 | 0.875 | 0.835 | 0.872 | 0.524 / 0.908 / 1.000 |
| V0 | C/rf15_d8 | 0.859 | 0.818 | 0.891 | 0.524 / 0.887 / 1.000 |
| V1_N1 | A/logistic | 0.927 | 0.914 | 0.977 | 0.500 / 0.974 / 1.000 |
| V1_N1 | A/rf15_d4 | 0.908 | 0.888 | 0.966 | 0.500 / 0.974 / 1.000 |
| V1_N1 | A/rf15_d8 | 0.893 | 0.872 | 0.960 | 0.500 / 0.947 / 1.000 |
| V1_N1 | B/logistic | 0.927 | 0.915 | 0.973 | 0.500 / 0.947 / 1.000 |
| V1_N1 | B/rf15_d4 | 0.906 | 0.886 | 0.947 | 0.500 / 0.974 / 1.000 |
| V1_N1 | B/rf15_d8 | 0.886 | 0.862 | 0.929 | 0.500 / 0.921 / 1.000 |
| V1_N1 | C/logistic | 0.822 | 0.784 | 0.917 | 0.636 / 0.833 / 1.000 |
| V1_N1 | C/rf15_d4 | 0.826 | 0.788 | 0.890 | 0.589 / 0.822 / 1.000 |
| V1_N1 | C/rf15_d8 | 0.829 | 0.792 | 0.898 | 0.551 / 0.868 / 1.000 |
| V1_N2 | A/logistic | 0.918 | 0.906 | 0.981 | 0.583 / 0.972 / 1.000 |
| V1_N2 | A/rf15_d4 | 0.911 | 0.894 | 0.967 | 0.583 / 0.972 / 1.000 |
| V1_N2 | A/rf15_d8 | 0.903 | 0.885 | 0.958 | 0.542 / 0.972 / 1.000 |
| V1_N2 | B/logistic | 0.929 | 0.920 | 0.981 | 0.542 / 0.972 / 1.000 |
| V1_N2 | B/rf15_d4 | 0.910 | 0.894 | 0.964 | 0.542 / 0.972 / 1.000 |
| V1_N2 | B/rf15_d8 | 0.905 | 0.887 | 0.954 | 0.542 / 0.972 / 1.000 |
| V1_N2 | C/logistic | 0.847 | 0.818 | 0.916 | 0.708 / 0.861 / 0.972 |
| V1_N2 | C/rf15_d4 | 0.829 | 0.795 | 0.890 | 0.637 / 0.833 / 0.972 |
| V1_N2 | C/rf15_d8 | 0.816 | 0.779 | 0.887 | 0.554 / 0.833 / 0.972 |
| V1_N3 | A/logistic | 0.939 | 0.932 | 0.986 | 0.583 / 0.971 / 1.000 |
| V1_N3 | A/rf15_d4 | 0.920 | 0.908 | 0.974 | 0.625 / 1.000 / 1.000 |
| V1_N3 | A/rf15_d8 | 0.924 | 0.912 | 0.969 | 0.625 / 1.000 / 1.000 |
| V1_N3 | B/logistic | 0.947 | 0.941 | 0.986 | 0.583 / 0.971 / 1.000 |
| V1_N3 | B/rf15_d4 | 0.928 | 0.917 | 0.977 | 0.667 / 0.971 / 1.000 |
| V1_N3 | B/rf15_d8 | 0.924 | 0.912 | 0.977 | 0.667 / 0.971 / 1.000 |
| V1_N3 | C/logistic | 0.824 | 0.797 | 0.912 | 0.701 / 0.812 / 0.955 |
| V1_N3 | C/rf15_d4 | 0.837 | 0.809 | 0.904 | 0.654 / 0.853 / 0.971 |
| V1_N3 | C/rf15_d8 | 0.825 | 0.795 | 0.900 | 0.635 / 0.824 / 0.971 |

[VERIFIED-RUN] Baseline majority mean/min/med/max BA: 0.500 / 0.500 / 0.500 / 0.500.
[VERIFIED-RUN] Baseline HR-only mean/min/med/max BA: 0.876 / 0.524 / 0.962 / 1.000.

## Konfigurasi terpilih dan robustness

[VERIFIED-RUN] Konfigurasi terbaik tiap varian dipilih berdasarkan mean BA stride 60: V0=B/rf15_d4, V1 N=1=A/logistic, V1 N=2=B/logistic, V1 N=3=B/logistic. Export dipilih dari V1 N=2: fitur B=(hr, eda), normalisasi V1 baseline 2 menit, LogisticRegression class_weight=balanced.

| Gangguan pada fold uji | BA | Penurunan BA |
|---|---:|---:|
| eda_scale_0.5 | 0.877 | 0.052 |
| eda_scale_2 | 0.871 | 0.058 |
| eda_offset_plus20 | 0.891 | 0.039 |
| eda_offset_minus20 | 0.929 | -0.000 |
| hr_sigma2 | 0.935 | -0.005 |
| hr_sigma5 | 0.908 | 0.021 |
| hr_sigma10 | 0.859 | 0.070 |
| hr_bias_plus3 | 0.925 | 0.004 |
| hr_bias_minus3 | 0.910 | 0.019 |
| rmssd_inflate30pct | 0.929 | 0.000 |
| eda_missing | 0.834 | 0.096 |

[VERIFIED-RUN] Confusion matrix agregat konfigurasi terpilih, urutan kelas [baseline, stress]: `[[260, 7], [21, 161]]`.
[VERIFIED-RUN] BA konfigurasi terpilih per subject: S10=1.000, S11=1.000, S13=0.958, S14=0.972, S15=0.944, S16=0.972, S17=1.000, S2=0.542, S3=0.708, S4=0.972, S5=1.000, S6=1.000, S7=1.000, S8=0.944, S9=0.909.
[VERIFIED-RUN] Gangguan terburuk adalah HR noise sigma 10 bpm (drop 0.0961), diikuti EDA hilang (drop 0.0956); keduanya masih <= 0.10. RMSSD inflation tidak mengubah BA pada konfigurasi B karena RMSSD tidak termasuk fitur.

## Analisis gerakan

[VERIFIED-RUN] Mean acc_mag_std baseline=2.1938 dan stress=4.7831; stress lebih tinggi.
[VERIFIED-RUN] Dengan threshold fold-local persentil-90 training, fraksi high-motion baseline=0.0096 dan stress=0.2582. Ini menunjukkan stress pada dataset ini sistematis lebih banyak gerakan.
[VERIFIED-RUN] BA konfigurasi terpilih full data=0.9292; setelah window high-motion dikeluarkan dari train/test per fold=0.9252. Perubahan=-0.0040.
[ASSUMPTION] Perbedaan ini adalah sinyal risiko artefak gerakan, bukan bukti kausal bahwa model hanya belajar gerakan; fitur ACC tidak masuk konfigurasi B, tetapi HR/EDA dapat tetap terkontaminasi gerakan.

## Artefak dan pengulangan

[VERIFIED-RUN] Artefak tersimpan di folder ini: `windows_stride15.csv`, `windows_stride60.csv`, `results.json`, `export/constants.json`, `export/model_B_logistic_V1_N2.pkl`, dan `export/logistic_coefficients.json`.
[VERIFIED-RUN] Perintah pengulangan dari `edge_firmware/feasibility`:

```powershell
.\.venv\Scripts\python.exe run_feasibility.py --data ..\..\suaka-ai-core\data
```

[VERIFIED-RUN] `run_feasibility.py` membuat ulang window, menjalankan LOSO dengan statistik fold-local, robustness pada fold uji tanpa retraining, movement analysis, dan export. Model existing `model.h` serta `feature_spec.json` tidak ditulis.

## Keterbatasan dan hal yang tidak diuji

[VERIFIED-RUN] WESAD bukan hardware SUAKA: WESAD wrist memakai E4 BVP/EDA/ACC, sedangkan target memakai MAX30102 dan Grove GSR; hasil ini bukan estimasi akurasi hardware.
[VERIFIED-RUN] Evaluasi hanya 15 subject; label stress TSST dapat memicu bicara dan gerakan, sehingga confounding gerakan relevan.
[VERIFIED-RUN] Yang belum diuji: sinkronisasi dan sampling MAX30102/Grove GSR, noise/quantization/ADC range hardware, latency dan memory firmware, kalibrasi lintas hari, stressor selain TSST, serta validasi pada subject baru dari domain hardware.

## Lima langkah berikutnya paling berdampak

1. [ASSUMPTION] Kumpulkan pasangan data WESAD-like dan SUAKA pada subject baru dengan protokol baseline 2 menit dan stress/non-stress yang sama.
2. [ASSUMPTION] Ukur ulang robustness menggunakan noise, saturasi, missingness, dan unit/range MAX30102/Grove GSR yang empiris.
3. [ASSUMPTION] Uji ablation/penyaringan gerakan dan evaluasi khusus segmen bicara untuk memisahkan stress dari artefak.
4. [ASSUMPTION] Port model terpilih ke firmware secara terpisah, ukur RAM/flash/latency, dan lakukan golden-vector test; jangan menimpa model.h sebelum kontrak stabil.
5. [ASSUMPTION] Re-run LOSO plus validasi temporal lintas sesi/hari dengan baseline calibration leakage audit.
