import numpy as np

WESAD_MEAN = {"hr": 90.11289300323944, "hrv_sdnn": 185.70014435891667, "hrv_rmssd": 234.72151995746296, "scl": 2.1064724155201335, "scr_count": 7.6593462717058225, "delta_temp": -0.0025740551583248224}
WESAD_STD = {"hr": 15.133425006659797, "hrv_sdnn": 50.31063325593773, "hrv_rmssd": 60.309912457153985, "scl": 2.7949026965584887, "scr_count": 7.96159653516669, "delta_temp": 0.12762549505386322}

ESP32_CAL_MEAN = np.array([80.0, 50.0, 40.0, 3.0, 1.5, 0.15])
ESP32_CAL_STD = np.array([8.0, 12.0, 10.0, 1.2, 0.8, 0.1])

raw_live_data = np.array([88.0, 62.0, 50.0, 4.2, 2.3, 0.25])

# Z-score normalization using WESAD statistics
normalized_data = (raw_live_data - ESP32_CAL_MEAN) / ESP32_CAL_STD

print("Data Mentah dari Sensor:", raw_live_data)
print("Data Setelah Z-Score (Input ke Model):", np.round(normalized_data, 3))

if np.all(np.abs(normalized_data) < 4.0):
    print("✅ VALID: Data ternormalisasi berada dalam rentang distribusi yang diharapkan model.")
else:
    print("⚠️ WARNING: Ada fitur yang outlier ekstrem, cek kembali DSP atau kontak sensor.")