import os
import pickle

import numpy as np
import pandas as pd
from micromlgen import port
from scipy import signal
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import LeaveOneGroupOut

# ---------------------------------------------------------------------------
# CONFIG
# ---------------------------------------------------------------------------
WESAD_DIR = "./data/raw"
SUBJECT_IDS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17]
SUBJECTS = [f"S{i}.pkl" for i in SUBJECT_IDS]

WINDOW_SEC = 60
STRIDE_SEC = 15
PURITY_THRESHOLD = 0.9

FS_BVP = 64     # Empatica E4 wrist BVP
FS_EDA = 4      # Empatica E4 wrist EDA
FS_TEMP = 4     # Empatica E4 wrist TEMP
LABEL_FS = 700  # label WESAD disampling di clock chest device (RespiBAN)
LABEL_MAP = {1: 0, 2: 1}  

FEATURE_COLS = ["hr", "hrv_sdnn", "hrv_rmssd", "scl", "scr_count", "delta_temp"]

N_ESTIMATORS = 15   # dalam range 10-20 (Section 3)
MAX_DEPTH = 8       # <= 10 (Section 3)


# ---------------------------------------------------------------------------
# LOAD
# ---------------------------------------------------------------------------
def load_subject(subject_id):
    path = os.path.join(WESAD_DIR, subject_id)
    with open(path, "rb") as f:
        data = pickle.load(f, encoding="latin1")
    wrist = data["signal"]["wrist"]
    return {
        "bvp": np.asarray(wrist["BVP"]).flatten(),
        "eda": np.asarray(wrist["EDA"]).flatten(),
        "temp": np.asarray(wrist["TEMP"]).flatten(),
        "label": np.asarray(data["label"]).flatten(),
    }


def make_windows(total_duration_sec):
    windows, t = [], 0
    while t + WINDOW_SEC <= total_duration_sec:
        windows.append((t, t + WINDOW_SEC))
        t += STRIDE_SEC
    return windows


def get_majority_label(label_arr, start_sec, end_sec):
    seg = label_arr[int(start_sec * LABEL_FS):int(end_sec * LABEL_FS)]
    seg = seg[np.isin(seg, list(LABEL_MAP.keys()))]
    if len(seg) == 0:
        return None, 0.0
    vals, counts = np.unique(seg, return_counts=True)
    majority_val = vals[np.argmax(counts)]
    purity = counts.max() / counts.sum()
    return LABEL_MAP[int(majority_val)], purity


# ---------------------------------------------------------------------------
# FEATURE EXTRACTION 
# ---------------------------------------------------------------------------
def extract_bvp_features(bvp_seg, fs=FS_BVP):
    if len(bvp_seg) < fs * 2:
        return None
    sos = signal.butter(3, [0.5, 8], btype="bandpass", fs=fs, output="sos")
    filtered = signal.sosfiltfilt(sos, bvp_seg)
    min_distance = int(fs * 60 / 180)  # asumsi HR maks 180 bpm
    peaks, _ = signal.find_peaks(filtered, distance=max(min_distance, 1))
    if len(peaks) < 3:
        return None
    rr = np.diff(peaks) / fs
    hr = 60.0 / np.mean(rr)
    sdnn = np.std(rr) * 1000
    rmssd = np.sqrt(np.mean(np.diff(rr) ** 2)) * 1000
    return hr, sdnn, rmssd


def extract_eda_features(eda_seg, fs=FS_EDA):
    if len(eda_seg) < fs * 4:
        return None
    sos = signal.butter(2, 0.05, btype="lowpass", fs=fs, output="sos")
    tonic = signal.sosfiltfilt(sos, eda_seg)
    phasic = eda_seg - tonic
    scl = float(np.mean(tonic))
    scr_peaks, _ = signal.find_peaks(phasic, height=0.01, distance=fs)
    return scl, len(scr_peaks)


def extract_temp_feature(temp_seg):
    if len(temp_seg) < 2:
        return None
    return float(temp_seg[-1] - temp_seg[0])


def build_dataset():
    rows = []
    for subj in SUBJECTS:
        print(f"Processing {subj} ...")
        rec = load_subject(subj)
        total_duration = len(rec["bvp"]) / FS_BVP
        for start, end in make_windows(total_duration):
            label, purity = get_majority_label(rec["label"], start, end)
            if label is None or purity < PURITY_THRESHOLD:
                continue

            bvp_feat = extract_bvp_features(rec["bvp"][int(start * FS_BVP):int(end * FS_BVP)])
            if bvp_feat is None:
                continue
            eda_feat = extract_eda_features(rec["eda"][int(start * FS_EDA):int(end * FS_EDA)])
            if eda_feat is None:
                continue
            delta_temp = extract_temp_feature(rec["temp"][int(start * FS_TEMP):int(end * FS_TEMP)])
            if delta_temp is None:
                continue

            hr, sdnn, rmssd = bvp_feat
            scl, scr_count = eda_feat
            rows.append({
                "subject": subj, "hr": hr, "hrv_sdnn": sdnn, "hrv_rmssd": rmssd,
                "scl": scl, "scr_count": scr_count, "delta_temp": delta_temp,
                "label": label,
            })
    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# LOSO CV 
# ---------------------------------------------------------------------------
def run_loso(df):
    X = df[FEATURE_COLS].values
    y = df["label"].values
    groups = df["subject"].values

    logo = LeaveOneGroupOut()
    accs, f1s = [], []
    for train_idx, test_idx in logo.split(X, y, groups):
        clf = RandomForestClassifier(n_estimators=N_ESTIMATORS, max_depth=MAX_DEPTH, random_state=42)
        clf.fit(X[train_idx], y[train_idx])
        preds = clf.predict(X[test_idx])
        acc = accuracy_score(y[test_idx], preds)
        f1 = f1_score(y[test_idx], preds)
        print(f"[LOSO] held-out={groups[test_idx][0]:>4}  acc={acc:.3f}  f1={f1:.3f}")
        accs.append(acc)
        f1s.append(f1)

    print(f"\n=== LOSO SUMMARY === mean acc={np.mean(accs):.3f} (+/-{np.std(accs):.3f}) | "
          f"mean f1={np.mean(f1s):.3f} (+/-{np.std(f1s):.3f})")
    print("\nCatat angka ini di laporan Section 9 sebagai baseline WESAD sebelum on-device validation.")


# ---------------------------------------------------------------------------
# FINAL MODEL + MICROMLGEN EXPORT
# ---------------------------------------------------------------------------
def train_final_and_export(df, out_path="model.h"):
    X = df[FEATURE_COLS].values
    y = df["label"].values
    clf = RandomForestClassifier(n_estimators=N_ESTIMATORS, max_depth=MAX_DEPTH, random_state=42)
    clf.fit(X, y)

    print("\n--- Classification report (in-sample, sanity check saja, BUKAN metrik final) ---")
    print(classification_report(y, clf.predict(X)))

    c_code = port(clf)
    with open(out_path, "w") as f:
        f.write(c_code)

    size_kb = os.path.getsize(out_path) / 1024
    print(f"\nExported -> {out_path} ({size_kb:.1f} KB)")
    print("WAJIB: cek ini muat di flash ESP32-S3 SEBELUM lanjut tuning akurasi (Section 3).")
    print(f"Fitur & urutan input untuk firmware Malik: {FEATURE_COLS}")


if __name__ == "__main__":
    df = build_dataset()
    print(f"\nTotal window terkumpul (setelah purity filter >= {PURITY_THRESHOLD}): {len(df)}")
    print(df["label"].value_counts())

    if len(df) == 0:
        raise SystemExit("Dataset kosong - cek path WESAD_DIR dan struktur folder.")

    run_loso(df)
    train_final_and_export(df)