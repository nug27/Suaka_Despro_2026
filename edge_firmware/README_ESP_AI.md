# SUAKA ESP32-S3 AI prototype

Basis firmware disalin ke `suaka_hw_logger_ai`; folder asli tidak diubah. Tidak ada flash.

## Tahap 0

```powershell
py -3 tools/gen_params.py --export feasibility/export/hr_only --out suaka_hw_logger_ai/src/model_params.h
py -3 tools/stage0_estimators.py feasibility/logs/suaka_20261110_120724.csv --out-dir feasibility/stage0 --ir-min 5000
py -3 feasibility/live_predict_v2.py --csv feasibility/logs/suaka_20261110_120724.csv --hr-method A
```

`live_predict_v2.py` menerima `--hr-method A|B|C|D`; A mempertahankan definisi live/model lama. Perbandingan A-D dan gate dijalankan oleh `stage0_estimators.py`.

## Firmware

```powershell
Copy-Item suaka_hw_logger_ai/include/secrets.h.example suaka_hw_logger_ai/include/secrets.h
py -3 -m platformio run -d suaka_hw_logger_ai
py -3 -m platformio device monitor -d suaka_hw_logger_ai -b 115200
```

`upload` sengaja tidak dijalankan. MQTT dan baterai masih TODO di prototype ini; `battery_pct=100` placeholder.
