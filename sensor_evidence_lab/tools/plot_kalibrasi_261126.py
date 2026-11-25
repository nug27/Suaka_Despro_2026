"""Grafik ringkasan validasi & kalibrasi sesi 25-26 Nov 2026 (E16-E21) untuk INVESTIGASI.md.

Jalankan dari folder sensor_evidence_lab:  py -3.13 tools/plot_kalibrasi_261126.py
Output: analyses/2026-11-26_kalibrasi/*.png
"""
import os
import re
import sys
from datetime import datetime

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import hr_methods as h  # noqa: E402

OUT = os.path.join(ROOT, "analyses", "2026-11-26_kalibrasi")
os.makedirs(OUT, exist_ok=True)
LOG = lambda n: os.path.join(ROOT, "logs", n)

# Palet (slot kategorikal 1-3, sudah divalidasi: CVD ΔE ≥ 9) + token teks/permukaan
BLUE, ORANGE, AQUA = "#2a78d6", "#eb6834", "#1baf7a"
INK, INK2, GRID, SURF, REF = "#0b0b0b", "#52514e", "#e4e3df", "#fcfcfb", "#8a8984"

plt.rcParams.update({
    "figure.facecolor": SURF, "axes.facecolor": SURF, "savefig.facecolor": SURF,
    "axes.edgecolor": GRID, "axes.labelcolor": INK2, "xtick.color": INK2, "ytick.color": INK2,
    "text.color": INK, "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.8,
    "axes.axisbelow": True, "axes.spines.top": False, "axes.spines.right": False, "font.size": 10,
    "axes.titlesize": 11, "axes.titleweight": "bold", "axes.titlelocation": "left",
    "legend.frameon": False, "lines.linewidth": 2,
})


def save(fig, name):
    fig.savefig(os.path.join(OUT, name), dpi=140, bbox_inches="tight")
    plt.close(fig)
    print("tulis", name)


# ---------------------------------------------------------------- HR vs smartwatch
def hms(s):
    return datetime.strptime(s, "%H:%M:%S.%f")


def load_finger(path):
    tests, cur, dump = [], None, False
    for l in open(path, encoding="utf-8"):
        ts, _, p = l.partition(" > ")
        p = p.strip()
        if p.startswith("#BEGIN,finger"):
            cur = {"t0": hms(ts), "dev0": int(p.split(",")[3]), "ir": [], "w": []}
            tests.append(cur)
            dump = False
        elif cur is None:
            continue
        elif p.startswith("#DUMP"):
            dump = True
        elif p.startswith("#END"):
            dump = False
        elif dump and p.startswith("F,"):
            cur["ir"].append(int(p.split(",")[4]))
        elif dump and p.startswith("W,"):
            a = p.split(",")
            cur["w"].append(((int(a[1]) - cur["dev0"]) / 1e6, float(a[2])))
        elif not dump and re.fullmatch(r"hr\s+(\d+\s+)?\d{2,3}", p):   # angka diketik 'hr 82'
            cur["w"].append(((hms(ts) - cur["t0"]).total_seconds(), float(p.split()[-1])))
    return tests


def beats(ir, fs=100):
    pk = np.array(h.hr_robust(ir)["peaks"]) / fs
    ibi = np.diff(pk) * 1000
    tb = pk[1:]
    ok = (ibi > 300) & (ibi < 1500)
    med = np.median(ibi[ok])
    ok &= np.abs(ibi - med) < 0.3 * med
    return tb[ok], ibi[ok]


tests = load_finger(LOG("device-monitor-261126-001128.log")) + load_finger(LOG("device-monitor-261126-002214.log"))
names = ["A · istirahat", "B · setelah aktivitas", "C · napas lambat 4/6 s"]
fig, axs = plt.subplots(1, 3, figsize=(13, 3.6), sharey=True)
stats = []
for ax, nm, t in zip(axs, names, tests):
    tb, ibi = beats(np.array(t["ir"], float))
    grid = np.arange(10, 120.1, 2)
    hr10 = [60000 / np.median(ibi[(tb >= g - 10) & (tb < g)]) if ((tb >= g - 10) & (tb < g)).sum() >= 3 else np.nan
            for g in grid]
    ax.plot(grid, hr10, color=ORANGE, label="MAX30102 (median 10 s)")
    wt = np.array([w[0] for w in t["w"]])
    wv = np.array([w[1] for w in t["w"]])
    ax.plot(wt, wv, "o", color=BLUE, ms=7, mec=SURF, mew=2, label="Smartwatch")
    err = [60000 / np.median(ibi[(tb >= max(0, a - 10)) & (tb < max(10, a))]) - v for a, v in t["w"]]
    mae = np.nanmean(np.abs(err))
    print(nm, np.round(err, 1), "MAE", round(mae, 2))
    stats.append(mae)
    ax.set_title(nm)
    ax.text(0.98, 0.04, f"MAE {mae:.1f} bpm", transform=ax.transAxes, ha="right", color=INK2)
    ax.set_xlabel("detik")
    ax.set_xlim(0, 122)
axs[0].set_ylabel("HR (bpm)")
axs[0].legend(loc="upper left")
fig.suptitle("HR MAX30102 vs smartwatch (26 Nov 2026)", x=0.01, ha="left", fontweight="bold", y=1.04)
save(fig, "hr_vs_smartwatch.png")

# Algoritma: HR tiap metode vs smartwatch (titik), dua sesi
sesi = [("25 Nov · finger 90 s", 60.0, {"Rujukan autocorr": 61.9, "Rujukan robust": 65.9,
                                        "Firmware teman": 70.9, "Pipeline AI": 84.4}),
        ("26 Nov · tes A istirahat", 64.9, {"Rujukan autocorr": 65.3, "Rujukan robust": 66.1,
                                           "Firmware teman": 76.3, "Pipeline AI": 90.1})]
fig, axs = plt.subplots(1, 2, figsize=(11, 2.9), sharey=True)
for ax, (nm, ref, d) in zip(axs, sesi):
    ks = list(d)[::-1]
    y = np.arange(len(ks))
    ax.axvline(ref, color=REF, lw=1.5, ls="--")
    ax.text(ref, len(ks) - 0.45, f"smartwatch {ref:.0f}", color=INK2, ha="center", fontsize=9)
    ax.hlines(y, ref, [d[k] for k in ks], color=GRID, lw=2)
    ax.plot([d[k] for k in ks], y, "o", color=ORANGE, ms=9, mec=SURF, mew=2)
    for yi, k in zip(y, ks):
        ax.text(d[k] + 1.2, yi, f"{d[k]:.1f} ({d[k] - ref:+.0f})", va="center", color=INK, fontsize=9)
    ax.set_yticks(y, ks)
    ax.set_xlim(55, 100)
    ax.set_ylim(-0.6, len(ks) - 0.1)
    ax.set_title(nm)
    ax.set_xlabel("HR (bpm)")
    ax.grid(axis="y", visible=False)
save(fig, "hr_algoritma.png")

# ---------------------------------------------------------------- MPU6050
fig, axs = plt.subplots(1, 2, figsize=(10, 2.8))
ax = axs[0]
off = [28, -24, 64]
ax.bar(["X", "Y", "Z"], off, color=BLUE, width=0.5)
for i, v in enumerate(off):
    ax.text(i, v + (3 if v > 0 else -3), f"{v:+d} mg", ha="center", va="bottom" if v > 0 else "top", color=INK)
ax.axhline(0, color=INK2, lw=0.8)
ax.set_ylim(-45, 85)
ax.set_title("Offset accelerometer")
ax.set_ylabel("mg")
ax = axs[1]
gb = [-7.91, 0.51, 1.87]
ax.bar(["X", "Y", "Z"], gb, color=BLUE, width=0.5)
for i, v in enumerate(gb):
    ax.text(i, v + (0.3 if v > 0 else -0.3), f"{v:+.2f} °/s", ha="center", va="bottom" if v > 0 else "top", color=INK)
ax.axhline(0, color=INK2, lw=0.8)
ax.set_ylim(-10, 4)
ax.set_title("Bias gyro saat diam")
ax.set_ylabel("°/s")
fig.suptitle("Kalibrasi MPU6050 6 posisi (26 Nov 2026)", x=0.01, ha="left", fontweight="bold", y=1.05)
save(fig, "mpu6050_kalibrasi.png")

# ---------------------------------------------------------------- GSR
VO = 1645.0
G = np.linspace(0.05, 60, 600)
R = 1e6 / G
mv = np.clip((R - 20000) / (2 * R + 40000), 0, None) * 2 * VO
fig, ax = plt.subplots(figsize=(8.5, 3.6))
ax.axvspan(2, 20, color="#eef4fc", lw=0)
ax.text(11, 1720, "rentang kulit 2-20 µS", ha="center", color=INK2, fontsize=9)
ax.plot(G, mv, color=BLUE, label="Rumus Grove GSR (V_open 1645 mV)")
ax.plot([0], [1646], "o", color=ORANGE, ms=8, mec=SURF, mew=2, label="Terukur: open & resistor")
ax.annotate("open 1646 mV", (0, 1646), (3, 1560), color=INK, fontsize=9)
ax.plot([58], [0], "o", color=ORANGE, ms=8, mec=SURF, mew=2)
ax.annotate("10k / 1k / 100 Ω → 0 mV\n(≥ 100 µS, di luar skala)", (58, 0), (38, 230), color=INK, fontsize=9,
            arrowprops=dict(arrowstyle="-", color=INK2, lw=0.8))
skin_mv = np.array([876, 981, 1055])
skin_g = 1e6 / (20000 * (1 + skin_mv / VO) / (1 - skin_mv / VO))
ax.plot(skin_g, skin_mv, "o", color=AQUA, ms=8, mec=SURF, mew=2, label="Kulit jari (awal / median / akhir)")
ax.annotate(f"kulit {skin_g.min():.1f}-{skin_g.max():.1f} µS", (skin_g[1], skin_mv[1]), (22, 1300), color=INK, fontsize=9,
            arrowprops=dict(arrowstyle="-", color=INK2, lw=0.8))
ax.set_xlim(-1, 62)
ax.set_ylim(-60, 1800)
ax.set_xlabel("Konduktansi kulit (µS)")
ax.set_ylabel("Output GSR (mV)")
ax.set_title("Kalibrasi GSR Grove v1.2 (26 Nov 2026)")
ax.legend(loc="center right", bbox_to_anchor=(1, 0.52))
save(fig, "gsr_kalibrasi.png")

# ---------------------------------------------------------------- SHT31
def sht_series(path, phase):
    t, T, on = [], [], False
    for l in open(path, encoding="utf-8"):
        if f"#BEGIN,{phase}" in l:
            on, t, T = True, [], []
        m = re.search(r"\[%s +(\d+)/\d+s\].*T ([0-9.]+)C" % phase, l)
        if on and m:
            t.append(int(m.group(1)))
            T.append(float(m.group(2)))
        if on and f"#END,{phase}" in l:
            on = False
    return np.array(t), np.array(T)


fig, axs = plt.subplots(1, 2, figsize=(11, 3.2))
for ax, (ph, ref, nm, lim) in zip(axs, [("idle", 25.5, "Udara ruang", (24.5, 28.5)),
                                         ("skin", 30.9, "Ditempel kulit", (28, 31.5))]):
    t, T = sht_series(LOG("device-monitor-261126-020424.log"), ph)
    ax.plot(t, T, color=ORANGE, label="SHT31")
    ax.axhline(ref, color=BLUE, lw=2, ls="--", label="Termometer")
    d = T[-30:].mean() - ref
    ax.text(t[-1], ref + (0.12 if d < 0 else -0.12), f"termometer {ref}", ha="right",
            va="bottom" if d < 0 else "top", color=INK2, fontsize=9)
    ax.text(t[-1], T[-30:].min() - 0.2 if d > 0 else T[-30:].max() + 0.2,
            f"SHT31 30 s terakhir {T[-30:].mean():.2f} ({d:+.1f} °C)", ha="right",
            va="top" if d > 0 else "bottom", color=INK, fontsize=9)
    ax.set_ylim(*lim)
    ax.set_title(nm)
    ax.set_xlabel("detik")
    ax.set_ylabel("°C")
axs[0].legend(loc="center right")
fig.suptitle("SHT31 vs termometer (26 Nov 2026)", x=0.01, ha="left", fontweight="bold", y=1.04)
save(fig, "sht31_vs_termometer.png")
