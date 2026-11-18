"""Rebuild WESAD windows and emit label-wise and pooled baseline constants.

This intentionally imports the training module instead of duplicating its
feature definitions. It never writes model.h or feature_spec.json.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np


def percentile(values):
    values = np.asarray(values, dtype=float)
    return {"p05": float(np.percentile(values, 5)),
            "p50": float(np.percentile(values, 50)),
            "p95": float(np.percentile(values, 95))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--output", default=Path(__file__).with_name("norm_constants.json"), type=Path)
    args = ap.parse_args()
    repo = Path(__file__).resolve().parents[2]
    import sys
    sys.path.insert(0, str(repo / "suaka-ai-core" / "src"))
    import train_baseline_rf as train

    df = train.build_dataset()
    result = {"status": "ok", "source": "suaka-ai-core/src/train_baseline_rf.py",
              "window_sec": train.WINDOW_SEC, "stride_sec": train.STRIDE_SEC,
              "features": {}, "pooled_label_0_std": {}}
    for feature in ["hr", "hrv_rmssd", "eda_mean"]:
        result["features"][feature] = {}
        for label in [0, 1]:
            values = df.loc[df["label"] == label, feature].to_numpy(float)
            result["features"][feature][str(label)] = {
                "n": int(len(values)), "mean": float(np.mean(values)),
                "std_population": float(np.std(values)), "percentiles": percentile(values)}
        baseline = df.loc[df["label"] == 0, feature].to_numpy(float)
        result["pooled_label_0_std"][feature] = {
            "n": int(len(baseline)), "mean": float(np.mean(baseline)),
            "std_population": float(np.std(baseline)), "percentiles": percentile(baseline)}
    args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
