from __future__ import annotations

import json
import pickle
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import signal

ROOT = Path(__file__).resolve().parent
FS_WESAD = 64
FEATURES = ["hr", "rmssd", "eda"]

def load_model(name: str):
    if name == "hr":
        base = ROOT / "export" / "hr_only"
        model = pickle.load((base / "model.pkl").open("rb"))
        constants = json.loads((base / "constants.json").read_text())
        coeffs = json.loads((base / "coefficients.json").read_text())
    elif name == "hr_eda":
        base = ROOT / "export"
        model = pickle.load((base / "model_B_logistic_V1_N2.pkl").open("rb"))
        constants = json.loads((base / "constants.json").read_text())
        coeffs = json.loads((base / "logistic_coefficients.json").read_text())
    else:
        raise ValueError("model harus hr atau hr_eda")
    return model, constants, coeffs

def extract_hr(ppg, fs):
    """Same peak/valid-RR definition as run_feasibility.extract_bvp, with live fs."""
    x = np.asarray(ppg, dtype=float)
    if len(x) < fs * 2 or not np.all(np.isfinite(x)):
        return None
    sos = signal.butter(3, [0.5, 8], btype="bandpass", fs=fs, output="sos")
    filtered = signal.sosfiltfilt(sos, x)
    peaks, _ = signal.find_peaks(filtered, distance=max(int(fs * 60 / 180), 1))
    if len(peaks) < 3:
        return None
    rr_ms = np.diff(peaks) / fs * 1000.0
    valid = (rr_ms >= 333.333) & (rr_ms <= 1500.0)
    if valid.sum() < 2:
        return None
    rr = rr_ms[valid]
    return {"hr": float(60000.0 / rr.mean()), "rmssd": float(np.sqrt(np.mean(np.diff(rr) ** 2))), "rr_frac": float(valid.mean()), "peaks": int(len(peaks))}

def raw_features_from_window(df, fs):
    h = extract_hr(df["ir"].to_numpy(), fs)
    if h is None:
        return None
    result = dict(h)
    if "gsr_us" in df:
        g = pd.to_numeric(df["gsr_us"], errors="coerce").to_numpy(float)
        valid = np.isfinite(g) & (g > 0)
        result["eda"] = float(np.mean(g[valid])) if valid.sum() else None
        result["eda_frac"] = float(valid.mean())
    return result

def normalized_features(raw, baseline, constants, model_name):
    vals = {"hr": (raw["hr"] - baseline["hr_mean"]) / max(constants["std_constants"]["values"]["hr"], 1e-6)}
    if model_name == "hr_eda":
        vals["eda"] = (raw["eda"] / max(baseline["eda_mean"], 1e-6) - 1.0) / max(constants["std_constants"]["values"]["eda"], 1e-6)
    return np.asarray([vals[c] for c in constants["feature_order"]], dtype=float), vals

def probability_from_coefficients(x, coefficients):
    coef = np.asarray(coefficients["coef"], dtype=float).reshape(-1)
    intercept = float(np.asarray(coefficients["intercept"], dtype=float).reshape(-1)[0])
    logit = intercept + float(np.dot(coef, np.asarray(x, dtype=float)))
    return float(1.0 / (1.0 + np.exp(-logit))), logit, (coef * np.asarray(x, dtype=float)).tolist()

def session_windows(csv_path, window_s=60, stride_s=15, ir_min=50000):
    df = pd.read_csv(csv_path)
    if "t_ms" not in df or "ir" not in df:
        raise ValueError("CSV wajib memiliki kolom t_ms dan ir")
    t = pd.to_numeric(df.t_ms, errors="coerce").to_numpy(float)
    diffs = np.diff(t); diffs = diffs[np.isfinite(diffs) & (diffs > 0)]
    fs = float(1000.0 / np.median(diffs)) if len(diffs) else float("nan")
    out = []
    if not np.isfinite(fs) or fs <= 0:
        return df, fs, out
    start = float(t[0]); end = float(t[-1]); s = start
    while s + window_s * 1000 <= end + 1e-6:
        m = (t >= s) & (t < s + window_s * 1000)
        w = df.loc[m].copy()
        if len(w):
            ir = pd.to_numeric(w.ir, errors="coerce").to_numpy(float)
            ir_valid = np.isfinite(ir) & (ir >= ir_min)
            feat = raw_features_from_window(w.loc[ir_valid].assign(ir=ir[ir_valid]), fs) if ir_valid.sum() >= 3 else None
            out.append({"start_ms": s, "end_ms": s + window_s * 1000, "n": int(len(w)), "ir_frac": float(ir_valid.mean()), "features": feat, "window": w})
        s += stride_s * 1000
    return df, fs, out
