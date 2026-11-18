"""
Metode HR bersama untuk analyze_evidence.py dan compare_hr_methods.py.

  hr_suaka_pipeline  mirror suaka_flash_check / train_baseline_rf (BPF 0.5-8 Hz, find_peaks distance)
  hr_robust          rujukan: BPF 0.7-3.5 Hz + prominence adaptif, median RR
  hr_autocorr        rujukan independen: autokorelasi + interpolasi parabola (+ cek harmonik),
                     memberi skor kepercayaan 0..1 (puncak autokorelasi ternormalisasi)
  hr_spectral        Welch (hanya informasi; rapuh saat PI rendah)
  friend_firmware    port 1:1 SparkFun checkForBeat() + aturan suaka_sensor_ai (firmware teman)
  signal_quality     PI, SNR, skor -> gate "baik/ragu/buruk"
"""

import numpy as np
from scipy import signal

MAX_FS = 100.0
FS_BVP = 64
# Gate kualitas, dikalibrasi pada 28 window PPG asli (log teman 7 & 10 Nov, config logger):
# window bersih (robust/autokorelasi/spektral sepakat) punya skor autokorelasi 0.6-0.7 dan PI cuma
# 0.1-0.2 % (DC IR ~157k); PI > 5 % selalu artefak tekanan/gerak. Jadi PI rendah BUKAN penanda buruk.
PI_MIN = 0.05      # %  di bawah ini praktis tidak ada pulsa
PI_ARTIFACT = 5.0  # %  di atas ini hampir pasti artefak
AC_MIN = 0.5       # skor autokorelasi minimum untuk HR "baik"
AC_RAGU = 0.35
# DC IR minimum agar dianggap ADA jari (tanpa jari, menghadap udara: IR ~300; menghadap meja: ~68k!).
# 10k aman untuk semua config yang diuji; pantulan meja TIDAK tersaring oleh DC -> lihat E15.
DC_MIN = 10000

def lms_like_device(ppg, acc, taps=8, mu=0.01):
    """Port 1:1 lmsFilter() dari suaka_flash_check/src/main.cpp."""
    w = np.zeros(taps)
    x = np.zeros(taps)
    ppg_dc, acc_dc = ppg[0], acc[0]
    out = np.empty_like(ppg)
    for i in range(len(ppg)):
        ppg_dc += 0.01 * (ppg[i] - ppg_dc)
        acc_dc += 0.01 * (acc[i] - acc_dc)
        x[1:] = x[:-1]
        x[0] = acc[i] - acc_dc
        y = np.dot(w, x)
        power = 1e-6 + np.dot(x, x)
        e = (ppg[i] - ppg_dc) - y
        w += mu * e / power * x
        out[i] = ppg[i] - y
    return out


def hr_suaka_pipeline(ir, acc_at_64=None):
    """Mirror suaka_flash_check (ambil sampel terbaru tiap tick 64 Hz, invert, LMS,
    butter(3,[0.5,8]) sosfiltfilt, find_peaks(distance=21) tanpa prominence)."""
    n100 = len(ir)
    t64 = np.arange(int(n100 / MAX_FS * FS_BVP)) / FS_BVP
    idx = np.minimum((t64 * MAX_FS).astype(int), n100 - 1)
    x = -ir[idx].astype(float)
    if acc_at_64 is not None and len(acc_at_64) == len(x):
        x = lms_like_device(x, acc_at_64)
    if len(x) < FS_BVP * 4:
        return None
    sos = signal.butter(3, [0.5, 8], btype="bandpass", fs=FS_BVP, output="sos")
    y = signal.sosfiltfilt(sos, x)
    pk, _ = signal.find_peaks(y, distance=int(FS_BVP * 60 / 180))
    if len(pk) < 3:
        return None
    rr = np.diff(pk) / FS_BVP
    return {"hr": 60 / rr.mean(), "peaks": pk, "fs": FS_BVP, "y": y, "t": t64, "rr": rr}


def hr_robust(ir, fs=MAX_FS):
    """Rujukan: 100 Hz penuh, bandpass 0.7-3.5 Hz (42-210 bpm), prominence adaptif, median RR."""
    x = -ir.astype(float)
    if len(x) < fs * 4:
        return None
    sos = signal.butter(2, [0.7, 3.5], btype="bandpass", fs=fs, output="sos")
    y = signal.sosfiltfilt(sos, x)
    prom = 0.5 * np.std(y)
    pk, _ = signal.find_peaks(y, distance=int(fs * 0.33), prominence=prom)
    if len(pk) < 3:
        return None
    rr = np.diff(pk) / fs
    return {"hr": 60 / np.median(rr), "peaks": pk, "fs": fs, "y": y,
            "t": np.arange(len(y)) / fs, "rr": rr}


def hr_spectral(ir, fs=MAX_FS):
    x = -ir.astype(float)
    if len(x) < fs * 8:
        return None
    sos = signal.butter(2, [0.5, 4], btype="bandpass", fs=fs, output="sos")
    y = signal.sosfiltfilt(sos, x)
    f, p = signal.welch(y, fs=fs, nperseg=int(fs * 8), noverlap=int(fs * 6))
    band = (f >= 0.7) & (f <= 3.5)
    fpk = f[band][np.argmax(p[band])]
    snr = p[band].max() / (np.median(p[band]) + 1e-12)
    return {"hr": fpk * 60, "f": f, "p": p, "snr": snr}


def spo2_ratio(red, ir, fs=MAX_FS):
    if len(ir) < fs * 4:
        return None
    sos = signal.butter(2, [0.7, 3.5], btype="bandpass", fs=fs, output="sos")
    ac_r = np.std(signal.sosfiltfilt(sos, red.astype(float))) * 2 * np.sqrt(2)
    ac_i = np.std(signal.sosfiltfilt(sos, ir.astype(float))) * 2 * np.sqrt(2)
    dc_r, dc_i = np.mean(red), np.mean(ir)
    if dc_r <= 0 or dc_i <= 0 or ac_i <= 0:
        return None
    R = (ac_r / dc_r) / (ac_i / dc_i)
    spo2 = -45.060 * R * R + 30.354 * R + 94.845     # kurva contoh Maxim (BELUM dikalibrasi)
    return {"R": R, "spo2": spo2, "pi_ir_pct": 100 * ac_i / dc_i, "pi_red_pct": 100 * ac_r / dc_r}


FIR = [172, 321, 579, 927, 1360, 1858, 2390, 2916, 3391, 3768, 4012, 4096]


def i16(v):
    v &= 0xFFFF
    return v - 0x10000 if v & 0x8000 else v


def i32(v):
    v &= 0xFFFFFFFF
    return v - 0x100000000 if v & 0x80000000 else v


class SparkfunPBA:
    """Port persis heartRate.cpp (state global -> atribut). long = 32-bit di ESP32."""

    def __init__(self):
        self.ac_max, self.ac_min = 20, -20
        self.cur = 0
        self.prev = 0
        self.sig_min = self.sig_max = 0
        self.pos = self.neg = 0
        self.avg_reg = 0
        self.cbuf = [0] * 32
        self.offset = 0

    def dc(self, x):
        x &= 0xFFFF                                   # parameter uint16_t
        self.avg_reg = i32(self.avg_reg + ((i32(x << 15) - self.avg_reg) >> 4))
        return i16(self.avg_reg >> 15)                # return int16_t

    def fir(self, din):
        din = i16(din)                                # parameter int16_t
        c, o = self.cbuf, self.offset
        c[o] = din
        z = FIR[11] * c[(o - 11) & 0x1F]
        for i in range(11):
            z += FIR[i] * i16(c[(o - i) & 0x1F] + c[(o - 22 + i) & 0x1F])   # mul16(int16,int16)
        z = i32(z)
        self.offset = (o + 1) % 32
        return i16(z >> 15)

    def check(self, sample):
        beat = False
        self.prev = self.cur
        est = self.dc(sample)
        self.cur = self.fir(i32(sample - est))
        if self.prev < 0 and self.cur >= 0:
            self.ac_max, self.ac_min = self.sig_max, self.sig_min
            self.pos, self.neg = 1, 0
            self.sig_max = 0
            if 20 < (self.ac_max - self.ac_min) < 1000:
                beat = True
        if self.prev > 0 and self.cur <= 0:
            self.pos, self.neg = 0, 1
            self.sig_min = 0
        if self.pos and self.cur > self.prev:
            self.sig_max = self.cur
        if self.neg and self.cur < self.prev:
            self.sig_min = self.cur
        return beat


def friend_firmware(ir, t_ms, motion, threshold=50000):
    """Alur processHeartSamples() firmware teman. Kembalikan list (t_ms, rr_ms, bpm)."""
    pba = SparkfunPBA()
    last = 0
    beats, crossings_rejected = [], 0
    for x, t, mv in zip(ir, t_ms, motion):
        if x < threshold:
            last = 0
            continue
        if mv or not pba.check(int(x)):
            continue
        if last:
            rr = t - last
            if 250 <= rr <= 2000:
                beats.append((t, rr, 60000.0 / rr))
            else:
                crossings_rejected += 1
        last = t
    return beats, crossings_rejected


def hr_autocorr(ir, fs=MAX_FS):
    """HR dari autokorelasi sinyal BPF 0.7-3.5 Hz. Cek harmonik: kalau puncak di lag/2 hampir
    sama kuat, pilih lag terpendek yang valid (hindari HR setengah)."""
    x = -np.asarray(ir, dtype=float)
    if len(x) < fs * 5:
        return None
    sos = signal.butter(2, [0.7, 3.5], btype="bandpass", fs=fs, output="sos")
    y = signal.sosfiltfilt(sos, x - x.mean())
    y = y - y.mean()
    n = len(y)
    r = np.correlate(y, y, mode="full")[n - 1:]
    if r[0] <= 0:
        return None
    r = r / r[0]
    lo, hi = int(fs * 60 / 210), int(fs * 60 / 40)       # 40-210 bpm
    seg = r[lo:hi]
    if len(seg) < 3:
        return None
    k = int(np.argmax(seg)) + lo
    half = k // 2
    if half >= lo:
        k2 = half - 2 + int(np.argmax(r[half - 2:half + 3]))
        if r[k2] > 0.8 * r[k]:
            k = k2
    if 1 <= k < len(r) - 1:                                # interpolasi parabola
        a, b, c = r[k - 1], r[k], r[k + 1]
        den = a - 2 * b + c
        kf = k + (0.5 * (a - c) / den if den != 0 else 0.0)
    else:
        kf = float(k)
    return {"hr": 60.0 * fs / kf, "conf": float(r[k]), "lag_s": kf / fs, "r": r}


def signal_quality(ir, red=None, fs=MAX_FS):
    """PI IR (%), SNR spektral, skor autokorelasi -> label baik/ragu/buruk (lihat konstanta di atas)."""
    ir = np.asarray(ir, dtype=float)
    if len(ir) < fs * 5 or np.mean(ir) <= 0:
        return {"pi": np.nan, "snr": np.nan, "conf": np.nan, "label": "buruk"}
    sos = signal.butter(2, [0.7, 3.5], btype="bandpass", fs=fs, output="sos")
    ac = np.std(signal.sosfiltfilt(sos, ir - ir.mean())) * 2 * np.sqrt(2)
    pi = 100 * ac / np.mean(ir)
    spec = hr_spectral(ir, fs)
    acr = hr_autocorr(ir, fs)
    conf = acr["conf"] if acr else 0.0
    if np.mean(ir) < DC_MIN:
        return {"pi": pi, "snr": spec["snr"] if spec else np.nan, "conf": conf, "label": "buruk"}
    ok_pi = PI_MIN <= pi <= PI_ARTIFACT
    label = "baik" if (ok_pi and conf >= AC_MIN) else ("ragu" if (pi <= 2 * PI_ARTIFACT and conf >= AC_RAGU) else "buruk")
    return {"pi": pi, "snr": spec["snr"] if spec else np.nan, "conf": conf, "label": label}


def hr_friend(ir, t_ms, motion=None, scale=1.0, threshold=50000):
    """Firmware teman pada satu window: HR = mean bpm detak yang diterima."""
    ir = np.round(np.asarray(ir, dtype=float) * scale).astype(np.int64)
    if motion is None:
        motion = np.zeros(len(ir), dtype=bool)
    beats, rej = friend_firmware(ir, np.asarray(t_ms, dtype=float), motion, threshold)
    if len(beats) < 2:
        return None
    bpm = np.array([b[2] for b in beats])
    return {"hr": bpm.mean(), "n": len(beats), "bpm": bpm, "frac_ge140": float(np.mean(bpm >= 140)),
            "t": np.array([b[0] for b in beats])}
