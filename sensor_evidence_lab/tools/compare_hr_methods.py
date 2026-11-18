"""
Bandingkan algoritma HR pada PPG MAX30102 ASLI yang sama.

Input : CSV suaka_hw_logger (kolom t_ms, ir, ax, ay, az; IR mentah 100 sps, config 0x27:
        ADC range 4096 nA, LED IR 0x24 ~7.2 mA). Contoh data: branch origin/masih_error,
        edge_firmware/feasibility/logs/suaka_*.csv
Metode:
  sparkfun_pba   port 1:1 checkForBeat() SparkFun MAX3010x (heartRate.cpp, termasuk aritmetika
                 int16/uint16) + aturan firmware teman edge_firmware/suaka_sensor_ai/src/main.cpp:
                 finger = IR >= 50000 (kalau tidak, checkForBeat tidak dipanggil & lastBeat reset),
                 gerak |a|-1 > 0.2 g -> checkForBeat dilewati, RR diterima 250..2000 ms,
                 HR window = rata-rata bpm per detak.
                 IR diskalakan ke konfigurasi teman (adcRange 16384, LED IR 0x3F ~12.6 mA):
                 count_teman ~= count_hw_logger * (12.6/7.2) * (4096/16384) = 0.4375
  suaka_pipeline pipeline suaka_flash_check / train_baseline_rf (BPF 0.5-8 Hz, find_peaks distance)
  robust         BPF 0.7-3.5 Hz + prominence, median RR (rujukan)
  spectral       puncak Welch 0.7-3.5 Hz (rujukan independen)

Jalankan: py -3.13 compare_hr_methods.py <csv> [...] [--scale 0.4375] [--win 60] [--out DIR]
"""

import argparse
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_methods import (friend_firmware, hr_autocorr, hr_robust, hr_spectral,  # noqa: E402
                        hr_suaka_pipeline, signal_quality)

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

FS = 100.0

def analyze_file(path, scale, win_s, out):
    d = pd.read_csv(path)
    ir_raw = d.ir.values.astype(float)
    t = d.t_ms.values.astype(float)
    amag = np.sqrt(d.ax ** 2 + d.ay ** 2 + d.az ** 2).values
    motion = np.abs(amag - 1.0) > 0.20
    ir_f = np.round(ir_raw * scale).astype(np.int64)
    beats, rej = friend_firmware(ir_f, t, motion)
    bt = np.array([b[0] for b in beats])
    bpm = np.array([b[2] for b in beats])

    rows = []
    n = int(win_s * FS)
    for s0 in range(0, len(ir_raw) - n + 1, n):
        seg = ir_raw[s0:s0 + n]
        ts, te = t[s0], t[s0 + n - 1]
        if np.mean(seg > 50000 / scale) < 0.8:
            continue
        m = (bt >= ts) & (bt <= te)
        r = {"file": os.path.basename(path), "t_start_s": (ts - t[0]) / 1000, "win_s": win_s,
             "ir_mean_hwlogger": seg.mean(), "ir_mean_friend_scale": seg.mean() * scale,
             "motion_frac": motion[s0:s0 + n].mean(),
             "hr_friend_sparkfun": bpm[m].mean() if m.sum() else np.nan,
             "n_beats_friend": int(m.sum())}
        for name, fn in (("hr_suaka_pipeline", hr_suaka_pipeline), ("hr_robust", hr_robust),
                         ("hr_autocorr", hr_autocorr), ("hr_spectral", hr_spectral)):
            res = fn(seg)
            r[name] = res["hr"] if res else np.nan
        rob = hr_robust(seg)
        r["n_beats_robust"] = len(rob["peaks"]) if rob else 0
        q = signal_quality(seg)
        r["pi_pct"], r["ac_conf"], r["quality"] = q["pi"], q["conf"], q["label"]
        rows.append(r)
    df = pd.DataFrame(rows)
    stem = os.path.splitext(os.path.basename(path))[0]
    plot(out, stem, t, ir_raw, scale, bt, bpm, df)
    return df, rej, len(beats)


def plot(out, stem, t, ir, scale, bt, bpm, df):
    fig, axs = plt.subplots(3, 1, figsize=(11, 9))
    ts = (t - t[0]) / 1000
    axs[0].plot(ts, ir * scale, lw=0.5, color="#2a78d6")
    axs[0].axhline(50000, color="#d03b3b", ls="--", lw=1, label="ambang jari 50000")
    axs[0].axhline(65536, color="#c98500", ls=":", lw=1, label="65536 (batas uint16 di averageDCEstimator)")
    axs[0].legend(fontsize=7, frameon=False)
    axs[0].set_title("IR diskalakan ke konfigurasi firmware teman", loc="left", fontsize=9)
    # zoom 10 s pertama yang ada detak
    if len(bt):
        z0 = bt[0]
        m = (t >= z0) & (t <= z0 + 10000)
        axs[1].plot(ts[m], ir[m], lw=0.8, color="#2a78d6")
        bb = bt[(bt >= z0) & (bt <= z0 + 10000)]
        for b in bb:
            axs[1].axvline((b - t[0]) / 1000, color="#eb6834", lw=0.8)
        axs[1].set_title("10 s: IR mentah + detak yang diterima firmware teman (garis oranye) = %d detak"
                         % len(bb), loc="left", fontsize=9)
    axs[2].plot((bt - t[0]) / 1000, bpm, ".", ms=3, color="#eb6834", label="bpm per detak (firmware teman)")
    if len(df):
        mid = df.t_start_s + df.win_s / 2
        axs[2].plot(mid, df.hr_friend_sparkfun, "o-", color="#d03b3b", label="HR window firmware teman")
        axs[2].plot(mid, df.hr_robust, "s-", color="#1baf7a", label="HR rujukan robust")
        axs[2].plot(mid, df.hr_spectral, "^-", color="#2a78d6", label="HR rujukan spektral")
    axs[2].legend(fontsize=7, frameon=False)
    axs[2].set_ylabel("bpm")
    axs[2].set_xlabel("detik")
    for a in axs:
        a.grid(True, color="#e4e3df", lw=0.6)
    fig.tight_layout()
    fig.savefig(os.path.join(out, "hr_compare_%s.png" % stem), dpi=110)
    plt.close(fig)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv", nargs="+")
    ap.add_argument("--scale", type=float, default=0.4375)
    ap.add_argument("--win", type=float, default=60)
    ap.add_argument("--out", default=".")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    allr = []
    for p in a.csv:
        df, rej, nb = analyze_file(p, a.scale, a.win, a.out)
        print("%s: %d window, %d detak diterima, %d RR ditolak" % (os.path.basename(p), len(df), nb, rej))
        allr.append(df)
    res = pd.concat(allr, ignore_index=True)
    res.to_csv(os.path.join(a.out, "hr_compare_windows.csv"), index=False, float_format="%.2f")
    cols = ["file", "t_start_s", "pi_pct", "ac_conf", "quality", "n_beats_friend", "n_beats_robust",
            "hr_friend_sparkfun", "hr_suaka_pipeline", "hr_robust", "hr_autocorr", "hr_spectral"]
    with pd.option_context("display.width", 200, "display.max_rows", 200):
        print(res[cols].round(1).to_string(index=False))
        hrc = ["hr_friend_sparkfun", "hr_suaka_pipeline", "hr_robust", "hr_autocorr", "hr_spectral"]
        print("\nMedian semua window:")
        print(res[hrc].median().round(1).to_string())
        good = res[res.quality == "baik"]
        print("\nWindow kualitas 'baik' (autokorelasi >= 0.5, PI 0.05-5 %%): n=%d" % len(good))
        if len(good):
            print(good[hrc].median().round(1).to_string())
            ref = good[["hr_robust", "hr_autocorr"]].mean(axis=1)
            for c in ("hr_friend_sparkfun", "hr_suaka_pipeline"):
                print("  bias %s vs rata2(robust,autocorr): %+.1f bpm (median)" % (c, (good[c] - ref).median()))


if __name__ == "__main__":
    main()
