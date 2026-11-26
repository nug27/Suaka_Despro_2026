# SUAKA sensor + edge AI firmware

This is the tracked PlatformIO project for the real sensor test. It replaces
the old dummy MQTT publisher and does not use `suaka_flash_check`.

## Model contract

The model input order is exactly:

```text
[hr, hrv_rmssd, eda_mean, delta_temp]
```

`hr`, `hrv_rmssd`, and `eda_mean` are z-scored using the 30-second boot
calibration kept in RAM. `delta_temp` is raw degrees Celsius:

```text
temp_last_window - temp_first_window
```

The window is 60 seconds. The generated `src/model.h` and
`src/feature_spec.json` come from `suaka-ai-core/src/train_baseline_rf.py`.

## Hardware assumptions already present in the repository

- I2C SDA = GPIO5 and SCL = GPIO6, matching the previous sensor test.
- MAX30102 = `0x57`.
- MPU-6050 = `0x68`.
- SHT31 = `0x44` (the current temperature sensor, replacing the V4 MLX90614).
- GSR = board pin `D0`.
- Motor driver = board pin `D8`; haptic output is disabled by default until
  vibration is confirmed.

The firmware prints feature values, z-scores, prediction, motion flag, and
inference time to the serial monitor. MQTT is intentionally not enabled in
this first sensor/model test; it will be added after the local inference
vector is verified.
