"""
Uji hipotesis H1: HR 140-160 bpm berasal dari SIMULATOR di suaka_flash_check, bukan sensor.

Dasar: suaka_flash_check/src/main.cpp memakai SDA=GPIO8, SCL=GPIO9, padahal PCB
(probe di suaka_hw_logger) memakai SDA=GPIO5, SCL=GPIO6. Dengan pin salah, i2cPresent()
gagal -> hasMax=false -> SIM_WHEN_MISSING=1 -> PPG diganti simFastTick().

Skrip ini port 1:1 simFastTick (RNG xorshift sama), lmsFilter, sosfiltfilt butter(3,[0.5,8])
dan find_peaks(distance=21), lalu mencetak HR tiap window (60 s, stride 30 s) persis
seperti log [FEAT] hr=... di firmware.

Jalankan: python replicate_flash_check_sim.py [menit=6]
"""

import sys

import numpy as np
from scipy import signal

FS = 64
WIN, STRIDE = 60, 30


class Rng:
    def __init__(self):
        self.s = 0x12345678

    def uniform(self):
        s = self.s
        s ^= (s << 13) & 0xFFFFFFFF
        s ^= s >> 17
        s ^= (s << 5) & 0xFFFFFFFF
        self.s = s & 0xFFFFFFFF
        return (self.s >> 8) / 16777216.0

    def gauss(self):
        u1, u2 = self.uniform() + 1e-7, self.uniform()
        return np.sqrt(-2 * np.log(u1)) * np.cos(2 * np.pi * u2)


def simulate(seconds):
    rng = Rng()
    phase, ibi = 0.0, 0.83
    burst, prev = 0.0, [0.0, 0.0, 0.0]
    dt = 1.0 / FS
    ppg, acc, true_hr = [], [], []
    for n in range(int(seconds * FS)):
        t = n / FS
        stress = int(t / 120.0) % 2 == 1
        phase += dt / ibi
        if phase >= 1:
            phase -= 1
            mean, sd = (0.60, 0.015) if stress else (0.85, 0.05)
            ibi = min(max(mean + sd * rng.gauss(), 0.35), 1.5)
        if burst <= 0 and rng.uniform() < 0.002:
            burst = 3.0
        if burst > 0:
            motion = 0.3 * np.sin(2 * np.pi * 1.7 * t)
            burst -= dt
        else:
            motion = 0.0
        p = phase
        shape = np.exp(-((p - 0.2) / 0.15) ** 2) + 0.15 * np.exp(-((p - 0.5) / 0.15) ** 2)
        ppg.append(1500 * shape + 2000 * prev[2] + 3 * rng.gauss() + 50000)
        prev = [motion, prev[0], prev[1]]
        acc.append(1 + motion + 0.01 * rng.gauss())
        true_hr.append(60 / ibi)
    return np.array(ppg), np.array(acc), np.array(true_hr)


def lms(ppg, acc, taps=8, mu=0.01):
    w, x = np.zeros(taps), np.zeros(taps)
    pd_, ad = ppg[0], acc[0]
    out = np.empty_like(ppg)
    for i in range(len(ppg)):
        pd_ += 0.01 * (ppg[i] - pd_)
        ad += 0.01 * (acc[i] - ad)
        x[1:] = x[:-1]
        x[0] = acc[i] - ad
        y = w @ x
        e = (ppg[i] - pd_) - y
        w += mu * e / (1e-6 + x @ x) * x
        out[i] = ppg[i] - y
    return out


def main():
    minutes = float(sys.argv[1]) if len(sys.argv) > 1 else 6
    ppg, acc, true_hr = simulate(minutes * 60)
    clean = lms(ppg, acc)
    sos = signal.butter(3, [0.5, 8], btype="bandpass", fs=FS, output="sos")
    print("window_end_s,fase_sim,hr_pipeline_bpm,hr_sim_sebenarnya_bpm,n_peaks")
    for end in range(WIN, int(minutes * 60) + 1, STRIDE):
        seg = clean[(end - WIN) * FS:end * FS]
        y = signal.sosfiltfilt(sos, seg)
        pk, _ = signal.find_peaks(y, distance=int(FS * 60 / 180))
        hr = 60 / np.mean(np.diff(pk) / FS)
        fase = "stres" if int((end - 1) / 120) % 2 else "tenang"
        print("%d,%s,%.1f,%.1f,%d" % (end, fase, hr, true_hr[(end - WIN) * FS:end * FS].mean(), len(pk)))


if __name__ == "__main__":
    main()
