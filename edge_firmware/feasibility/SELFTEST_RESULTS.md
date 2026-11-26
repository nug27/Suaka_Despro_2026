# Selftest result

[VERIFIED-RUN] Command: `.venv\Scripts\python.exe selftest.py`.
[VERIFIED-RUN] Synthetic 1.2 Hz PPG at 100 Hz for 120 s produced HR=71.985905 bpm; expected approximately 72 bpm.
[VERIFIED-RUN] For both models, pickle probability and manual coefficient probability differed by <1e-9.
[VERIFIED-RUN] WESAD windows_stride60 check uses models trained on all non-calibration subjects; this is not LOSO and is not hardware validation.

| Model | full-data BA | confusion | n |
|---|---:|---|---:|
| hr | 0.8493 | [[232, 35], [31, 151]] | 449 |
| hr_eda | 0.9530 | [[261, 6], [13, 169]] | 449 |
