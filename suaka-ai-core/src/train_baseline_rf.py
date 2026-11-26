"""Train and export the SUAKA V5 edge Random Forest.

The exported model receives the same four features that the firmware sends:

    [hr, hrv_rmssd, eda_mean, delta_temp]

HR, HRV RMSSD, and EDA mean are z-scored. Delta temperature is deliberately
kept in raw degrees Celsius because it is already a within-window difference:
``temp_last - temp_first``.
"""

from __future__ import annotations

import json
import os
import pickle
from pathlib import Path

import numpy as np
import pandas as pd
from micromlgen import port
from scipy import signal
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import LeaveOneGroupOut


REPO_ROOT = Path(__file__).resolve().parents[2]
WESAD_DIR = Path(os.environ.get("WESAD_DIR", REPO_ROOT / "suaka-ai-core" / "data"))
MODEL_OUT = REPO_ROOT / "edge_firmware" / "suaka_sensor_ai" / "src" / "model.h"
SPEC_OUT = REPO_ROOT / "edge_firmware" / "suaka_sensor_ai" / "src" / "feature_spec.json"

SUBJECT_IDS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17]
SUBJECTS = [f"S{i}.pkl" for i in SUBJECT_IDS]

WINDOW_SEC = 60
# The firmware closes and resets a 60-second window; keep training cadence
# identical so the exported contract does not claim 15-second inference.
STRIDE_SEC = 60
PURITY_THRESHOLD = 0.9

FS_BVP = 64
FS_EDA = 4
FS_TEMP = 4
LABEL_FS = 700
LABEL_MAP = {1: 0, 2: 1}

N_ESTIMATORS = 15
MAX_DEPTH = 8
RANDOM_STATE = 42

FEATURE_COLS = ["hr", "hrv_rmssd", "eda_mean", "delta_temp"]
NORMALIZED_FEATURES = ["hr", "hrv_rmssd", "eda_mean"]
SCENARIOS = {
    "without_temp": ["hr", "hrv_rmssd", "eda_mean"],
    "temp_option1_baseline_difference": [
        "hr",
        "hrv_rmssd",
        "eda_mean",
        "delta_temp_baseline",
    ],
    "temp_option2_window_difference": FEATURE_COLS,
}


def load_subject(subject_id: str) -> dict[str, np.ndarray]:
    path = WESAD_DIR / subject_id
    with path.open("rb") as f:
        data = pickle.load(f, encoding="latin1")
    wrist = data["signal"]["wrist"]
    return {
        "bvp": np.asarray(wrist["BVP"]).flatten(),
        "eda": np.asarray(wrist["EDA"]).flatten(),
        "temp": np.asarray(wrist["TEMP"]).flatten(),
        "label": np.asarray(data["label"]).flatten(),
    }


def make_windows(total_duration_sec: float) -> list[tuple[int, int]]:
    windows = []
    start = 0
    while start + WINDOW_SEC <= total_duration_sec:
        windows.append((start, start + WINDOW_SEC))
        start += STRIDE_SEC
    return windows


def get_majority_label(label_arr: np.ndarray, start_sec: int, end_sec: int):
    segment = label_arr[int(start_sec * LABEL_FS) : int(end_sec * LABEL_FS)]
    segment = segment[np.isin(segment, list(LABEL_MAP.keys()))]
    if len(segment) == 0:
        return None, 0.0
    values, counts = np.unique(segment, return_counts=True)
    majority = values[np.argmax(counts)]
    purity = counts.max() / counts.sum()
    return LABEL_MAP[int(majority)], purity


def extract_bvp_features(bvp_segment: np.ndarray, fs: int = FS_BVP):
    """Return HR and RMSSD from the window using the same peak concept as firmware."""
    if len(bvp_segment) < fs * 2:
        return None
    sos = signal.butter(3, [0.5, 8], btype="bandpass", fs=fs, output="sos")
    filtered = signal.sosfiltfilt(sos, bvp_segment)
    min_distance = int(fs * 60 / 180)
    peaks, _ = signal.find_peaks(filtered, distance=max(min_distance, 1))
    if len(peaks) < 3:
        return None
    rr_ms = np.diff(peaks) / fs * 1000.0
    hr = 60000.0 / np.mean(rr_ms)
    rmssd = np.sqrt(np.mean(np.diff(rr_ms) ** 2))
    return float(hr), float(rmssd)


def extract_eda_mean(eda_segment: np.ndarray, fs: int = FS_EDA):
    """V5 K11: mean raw EDA, with no Butterworth/SCL/SCR processing."""
    if len(eda_segment) < fs * 4:
        return None
    return float(np.mean(eda_segment))


def extract_delta_temp(temp_segment: np.ndarray):
    """V5 feature definition: final temperature minus initial temperature."""
    if len(temp_segment) < 2:
        return None
    return float(temp_segment[-1] - temp_segment[0])


def baseline_temp_mean(rec: dict[str, np.ndarray]) -> float:
    """Use WESAD label 1 samples as the long baseline for comparison option 1."""
    baseline_labels = rec["label"] == 1
    if not np.any(baseline_labels):
        return float(np.mean(rec["temp"]))
    temp_times = np.arange(len(rec["temp"])) / FS_TEMP
    label_times = np.arange(len(rec["label"])) / LABEL_FS
    baseline_at_temp_rate = np.interp(temp_times, label_times, rec["label"])
    baseline_temp = rec["temp"][np.rint(baseline_at_temp_rate).astype(int) == 1]
    return float(np.mean(baseline_temp)) if len(baseline_temp) else float(np.mean(rec["temp"]))


def build_dataset() -> pd.DataFrame:
    rows = []
    for subject in SUBJECTS:
        print(f"Processing {subject} ...")
        rec = load_subject(subject)
        total_duration = len(rec["bvp"]) / FS_BVP
        temp_baseline = baseline_temp_mean(rec)

        for start, end in make_windows(total_duration):
            label, purity = get_majority_label(rec["label"], start, end)
            if label is None or purity < PURITY_THRESHOLD:
                continue

            bvp_features = extract_bvp_features(
                rec["bvp"][int(start * FS_BVP) : int(end * FS_BVP)]
            )
            eda_mean = extract_eda_mean(
                rec["eda"][int(start * FS_EDA) : int(end * FS_EDA)]
            )
            delta_temp_window = extract_delta_temp(
                rec["temp"][int(start * FS_TEMP) : int(end * FS_TEMP)]
            )
            if bvp_features is None or eda_mean is None or delta_temp_window is None:
                continue

            hr, rmssd = bvp_features
            temp_window = rec["temp"][int(start * FS_TEMP) : int(end * FS_TEMP)]
            rows.append(
                {
                    "subject": subject,
                    "hr": hr,
                    "hrv_rmssd": rmssd,
                    "eda_mean": eda_mean,
                    "delta_temp": delta_temp_window,
                    "delta_temp_baseline": float(np.mean(temp_window) - temp_baseline),
                    "label": label,
                }
            )
    return pd.DataFrame(rows)


def normalize_features(
    df: pd.DataFrame,
    feature_cols: list[str],
    mask_prob: float = 0.0,
) -> np.ndarray:
    """Normalize against each subject's label-0 baseline windows.

    Firmware calibration is intended to represent the subject's relaxed
    baseline, so using all labels (the previous behavior) made the reference
    depend on the stress class too. The runtime still estimates these
    statistics from a 30-second calibration; the unit mismatch for EDA is
    recorded in the exported spec and requires hardware calibration/retraining.
    """
    values = df[feature_cols].to_numpy(dtype=np.float32).copy()
    groups = df["subject"].to_numpy()
    normalized_indices = [
        index for index, name in enumerate(feature_cols) if name in NORMALIZED_FEATURES
    ]
    rng = np.random.default_rng(RANDOM_STATE)

    for subject in np.unique(groups):
        mask = groups == subject
        baseline_mask = mask & (df["label"].to_numpy() == 0)
        if not np.any(baseline_mask):
            baseline_mask = mask
        for index in normalized_indices:
            mean = float(np.mean(values[baseline_mask, index]))
            std = float(np.std(values[baseline_mask, index]))
            values[mask, index] = (values[mask, index] - mean) / max(std, 1e-6)

        if mask_prob > 0 and normalized_indices:
            subject_rows = np.flatnonzero(mask)
            for row in subject_rows:
                if rng.random() < mask_prob:
                    count = int(rng.choice([1, min(2, len(normalized_indices))]))
                    columns = rng.choice(normalized_indices, count, replace=False)
                    values[row, columns] = 0.0

    return values


def make_classifier() -> RandomForestClassifier:
    return RandomForestClassifier(
        n_estimators=N_ESTIMATORS,
        max_depth=MAX_DEPTH,
        random_state=RANDOM_STATE,
    )


def run_loso_scenario(df: pd.DataFrame, name: str, feature_cols: list[str]) -> dict:
    print(f"\n=== LOSO: {name} ===")
    x = normalize_features(df, feature_cols)
    y = df["label"].to_numpy()
    groups = df["subject"].to_numpy()
    logo = LeaveOneGroupOut()
    accuracies, f1_scores = [], []

    for train_idx, test_idx in logo.split(x, y, groups):
        classifier = make_classifier()
        classifier.fit(x[train_idx], y[train_idx])
        predictions = classifier.predict(x[test_idx])
        accuracy = accuracy_score(y[test_idx], predictions)
        f1 = f1_score(y[test_idx], predictions, zero_division=0)
        print(
            f"[LOSO] held-out={groups[test_idx][0]:>4} "
            f"acc={accuracy:.3f} f1={f1:.3f}"
        )
        accuracies.append(accuracy)
        f1_scores.append(f1)

    result = {
        "accuracy_mean": float(np.mean(accuracies)),
        "f1_mean": float(np.mean(f1_scores)),
        "accuracy_by_subject": accuracies,
        "f1_by_subject": f1_scores,
    }
    print(
        f"[SUMMARY] {name}: acc={result['accuracy_mean']:.3f} "
        f"f1={result['f1_mean']:.3f}"
    )
    return result


def train_final_and_export(
    df: pd.DataFrame,
    output_path: Path = MODEL_OUT,
    spec_path: Path = SPEC_OUT,
) -> None:
    feature_cols = SCENARIOS["temp_option2_window_difference"]
    x = normalize_features(df, feature_cols, mask_prob=0.2)
    y = df["label"].to_numpy()
    classifier = make_classifier()
    classifier.fit(x, y)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(port(classifier), encoding="utf-8")
    spec = {
        "model_version": "v5-rf-4f-option2",
        "feature_order": feature_cols,
        "zscore_features": NORMALIZED_FEATURES,
        "raw_features": ["delta_temp"],
        "delta_temp_definition": "temp_last_window_minus_temp_first_window_celsius",
        "normalization_reference": "subject_label_0_baseline_windows",
        "normalization_std": "population_std_of_subject_label_0_baseline_windows",
        "runtime_normalization_reference": "30_second_boot_calibration",
        "training_eda_unit": "WESAD_raw_signal",
        "runtime_eda_unit": "12bit_ADC_counts",
        "window_sec": WINDOW_SEC,
        "stride_sec": STRIDE_SEC,
        "estimators": N_ESTIMATORS,
        "max_depth": MAX_DEPTH,
    }
    spec_path.write_text(json.dumps(spec, indent=2) + "\n", encoding="utf-8")
    print(f"Exported model -> {output_path} ({output_path.stat().st_size / 1024:.1f} KB)")
    print(f"Exported feature spec -> {spec_path}")


def main() -> None:
    df = build_dataset()
    if df.empty:
        raise SystemExit("Dataset kosong - cek WESAD_DIR dan struktur data.")

    print(f"\nTotal window: {len(df)}")
    print(df["label"].value_counts())
    print("\nFeature order:", FEATURE_COLS)
    print("Normalized features:", NORMALIZED_FEATURES)
    print("Raw feature: delta_temp = temp_last - temp_first")

    results = {
        name: run_loso_scenario(df, name, feature_cols)
        for name, feature_cols in SCENARIOS.items()
    }
    results_path = REPO_ROOT / "suaka-ai-core" / "models" / "loso_temperature_comparison.json"
    results_path.parent.mkdir(parents=True, exist_ok=True)
    results_path.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    train_final_and_export(df)


if __name__ == "__main__":
    main()
