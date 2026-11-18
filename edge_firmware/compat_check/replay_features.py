"""Replay a GUI logger CSV using the training feature definitions.

Input columns: ir (preferred; red is accepted as fallback), gsr_mv or gsr_us,
and temp_c. The logger's t_ms is used for windowing. This does not silently
convert Grove GSR into WESAD units; that incompatibility is reported.
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

import numpy as np
from scipy import signal


def feature_window(rows, fs_ppg):
    ir = np.asarray([float(r["ir"]) for r in rows])
    eda = np.asarray([float(r["gsr_us"]) if r.get("gsr_us") else float(r["gsr_mv"]) for r in rows])
    temp = np.asarray([float(r["temp_c"]) for r in rows])
    sos = signal.butter(3, [0.5, 8], btype="bandpass", fs=fs_ppg, output="sos")
    filtered = signal.sosfiltfilt(sos, ir)
    peaks, _ = signal.find_peaks(filtered, distance=max(int(fs_ppg * 60 / 180), 1))
    if len(peaks) < 3:
        return None
    rr = np.diff(peaks) / fs_ppg * 1000.0
    return {"hr": float(60000 / np.mean(rr)),
            "hrv_rmssd": float(np.sqrt(np.mean(np.diff(rr) ** 2))),
            "eda_mean": float(np.mean(eda)),
            "delta_temp": float(temp[-1] - temp[0]),
            "ppg_peaks": int(len(peaks))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv", type=Path)
    ap.add_argument("--norm", type=Path, default=Path(__file__).with_name("norm_constants.json"))
    ap.add_argument("--fs-ppg", type=float, default=100.0,
                    help="effective logger PPG rate; training assumes 64 Hz")
    args = ap.parse_args()
    with args.csv.open(newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    if len(rows) < 2:
        raise SystemExit("CSV kosong atau tidak memiliki baris D")
    t0 = float(rows[0]["t_ms"])
    window = [r for r in rows if float(r["t_ms"]) - t0 < 60_000]
    result = feature_window(window, args.fs_ppg) if len(window) > 8 else None
    if result is None:
        print(json.dumps({"status": "insufficient_ppg", "rows": len(window),
                          "message": "Need a 60 s window with at least 3 peaks; existing logs have IR=0."}, indent=2))
        return
    norms = json.loads(args.norm.read_text(encoding="utf-8"))
    for name in ["hr", "hrv_rmssd", "eda_mean"]:
        ref = norms["pooled_label_0_std"][name]
        result[name + "_z"] = (result[name] - ref["mean"]) / ref["std_population"]
        result[name + "_outside_p05_p95"] = not (ref["percentiles"]["p05"] <= result[name] <= ref["percentiles"]["p95"])
    result["status"] = "ok"
    result["warning"] = "eda_mean remains in CSV units; verify WESAD_raw_signal vs Grove conversion before model prediction."
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
