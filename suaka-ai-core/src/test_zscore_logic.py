import numpy as np


FEATURE_ORDER = ["hr", "hrv_rmssd", "eda_mean", "delta_temp"]
CAL_MEAN = np.array([80.0, 40.0, 2048.0])
CAL_STD = np.array([8.0, 10.0, 500.0])
RAW_LIVE_FEATURES = np.array([88.0, 50.0, 2300.0, 0.25])

# V5: only HR, HRV RMSSD, and EDA mean are z-scored. Delta Temp is raw °C.
normalized_first_three = (RAW_LIVE_FEATURES[:3] - CAL_MEAN) / CAL_STD
model_input = np.concatenate((normalized_first_three, [RAW_LIVE_FEATURES[3]]))

assert FEATURE_ORDER == ["hr", "hrv_rmssd", "eda_mean", "delta_temp"]
assert model_input[3] == RAW_LIVE_FEATURES[3]
assert np.all(np.isfinite(model_input))

print("Urutan fitur:", FEATURE_ORDER)
print("Data mentah:", RAW_LIVE_FEATURES)
print("Input model:", np.round(model_input, 3))
print("PASS: Delta Temp tetap raw dan tiga fitur lain dinormalisasi.")
