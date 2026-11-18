"""
Analisis bukti sesi SUAKA.

Input : sessions/<sesi>/raw_serial.tsv (+ session_meta.json) dari evidence_logger.py
Output (di folder sesi):
  evidence_long.csv   SATU CSV berisi semua bukti, format panjang (tidy):
                      host_time, dev_t_s, phase, module, stage, channel, value, unit, note
                      stage = pin | raw | converted | output | diag | timing | ref
  wide/<modul>.csv    versi lebar per modul (lebih mudah dibuka di Excel)
  findings.json       daftar cek (nilai, ekspektasi, verdict) untuk agent/skrip lain
  REPORT.md           laporan manusia + gambar di figs/

Jalankan: python analyze_evidence.py <folder_sesi> [--no-long]
"""

import argparse
import glob
import json
import os
import re
import shutil
import sys
from datetime import datetime

import numpy as np
import pandas as pd
from scipy import signal

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_methods import (AC_MIN, FS_BVP, MAX_FS, PI_ARTIFACT, PI_MIN, friend_firmware, hr_autocorr, hr_friend,  # noqa: E402
                        hr_robust, hr_spectral, hr_suaka_pipeline, lms_like_device, signal_quality,
                        spo2_ratio)

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SESSIONS = os.path.join(ROOT, "sessions")

# ---------------- Konstanta konversi (dari datasheet + konfigurasi firmware) ----------------
MAX_FULL = 2 ** 18 - 1               # ADC 18-bit (pulse width 411 us)
MAX_NA_PER_LSB = 4096.0 / 2 ** 18    # ADC range 4096 nA (cfg logger)
# Per konfigurasi MAX30102 (perintah `cfg` di firmware):
ADC_RANGE_NA = {"logger": 4096.0, "teman": 16384.0, "custom": 4096.0}
# Rentang DC IR saat jari menempel, dari log asli board ini (config logger: 130k-157k;
# config teman ~= logger x 0.4375 -> 57k-69k). Batas dilonggarkan +-30 %.
FINGER_DC = {"logger": (90000, 230000), "teman": (40000, 110000), "custom": (30000, 250000)}
# Skala count -> count firmware teman untuk port checkForBeat (ambang jari 50000 bergantung skala)
FRIEND_SCALE = {"logger": 0.4375, "teman": 1.0, "custom": 0.4375}
ACC_LSB = 16384.0                    # +-2 g
GYRO_LSB = 131.0                     # +-250 dps
INA_SHUNT_OHM = 0.1
INA_SIGN = -1.0                      # VIN+/VIN- terbalik (lihat suaka_hw_logger)
INA_CFG_WRITTEN = 0x0B9F
INA_CFG_RESET = 0x399F
GSR_VCC_MV = 3300.0
LIION_TABLE = [(4.20, 100), (4.06, 90), (3.98, 80), (3.92, 70), (3.87, 60), (3.82, 50),
               (3.79, 40), (3.77, 30), (3.74, 20), (3.68, 10), (3.00, 0)]   # INA219_LiFePO4_SOC.ino
EXPECTED_RATE = {"F": 100, "M": 100, "G": 50, "T": 4, "P": 10, "Q": 10, "X": 1, "U": 1}
STREAM_NAME = {"F": "MAX30102 FIFO", "M": "MPU6050", "G": "GSR ADC", "T": "SHT31", "P": "INA219",
               "Q": "health/pin", "X": "MAX die temp", "U": "SHT31 status"}

COLS = {
    "F": ["t", "seq", "red", "ir", "wr", "ovf", "rd", "k"],
    "X": ["t", "ti", "tf", "int1", "int2"],
    "M": ["t", "ax", "ay", "az", "tmp", "gx", "gy", "gz", "ok", "dur_us"],
    "T": ["t", "hex", "ok", "dur_us"],
    "U": ["t", "status", "ok"],
    "P": ["t", "ack", "cfg", "shunt", "bus", "power", "current", "cal", "dur_us"],
    "G": ["t", "raw", "raw_min", "raw_max", "mv", "mv_min", "mv_max"],
    "Q": ["t", "sda", "scl", "motor", "heap", "chip_c", "loop_max_us", "i2c_err", "overrun"],
    "E": ["t", "mod", "code"],
    "L": ["t", "ir_led", "ir_led_readback"],   # arus LED IR ditulis + readback reg 0x0D (log lama: kolom 2 = LED red)
    "K": ["t", "name"],                   # penanda segmen (ledsweep/gsrcal/accel6)
    "W": ["t", "bpm"],                    # HR smartwatch yang diketik saat tes
}


# ---------------- Parsing ----------------
PIO_TIME = re.compile(r"^(\d\d):(\d\d):(\d\d)\.(\d{3}) > ")
PIO_NAME = re.compile(r"(\d{2})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})")


def iter_lines(path):
    """Hasilkan (host_time, phase_hint, line) dari raw_serial.tsv (logger Python) ATAU
    log `pio device monitor` (filter time + log2file). Untuk log pio, fase diturunkan
    dari penanda #BEGIN/#DUMP/#END yang dikirim firmware."""
    m = PIO_NAME.search(os.path.basename(path))
    day0 = None
    if m:
        y, mo, d = (int(v) for v in m.groups()[:3])
        day0 = datetime(2000 + y, mo, d).timestamp()
    data_phase = "between"
    last_sec = None
    with open(path, encoding="utf-8", errors="replace") as f:
        for ln in f:
            ln = ln.rstrip("\r\n")
            parts = ln.split("\t", 2)
            mt = PIO_TIME.match(ln)
            ht = np.nan
            if len(parts) == 3 and re.match(r"^\d+\.\d+$", parts[0]):   # raw_serial.tsv
                ht, ln = float(parts[0]), parts[2]
            elif mt:
                hh, mm, ss, ms = (int(v) for v in mt.groups())
                sec = hh * 3600 + mm * 60 + ss + ms / 1000
                if day0 is not None:
                    if last_sec is not None and sec < last_sec - 43200:
                        day0 += 86400   # lewat tengah malam
                    ht = day0 + sec
                last_sec = sec
                ln = ln[mt.end():]
            line = ln.strip()
            if line.startswith("#BEGIN,"):
                p = line.split(",")[1]
                data_phase = "boot" if p == "diag" else "recording_" + p
            elif line.startswith("#DUMP,"):
                data_phase = line.split(",")[1]
            elif line.startswith("#END,"):
                yield ht, data_phase, line
                data_phase = "between"
                continue
            yield ht, data_phase, line


def parse(path):
    recs = {k: [] for k in COLS}
    boot, info, marks, refs = [], [], [], []
    friend = {}
    for ht, phase, line in iter_lines(path):
        if not line:
            continue
        if line.startswith("@"):
            parse_friend_line(line, friend)
            continue
        if line.startswith("#"):
            marks.append((ht, phase, line[1:]))
            continue
        k, _, rest = line.partition(",")
        if k == "B":
            boot.append((ht, phase, rest.split(",")))
        elif k == "I":
            info.append((ht, phase, rest))
        elif k == "R":
            key, _, val = rest.partition(",")
            refs.append((key, val))
        elif k in COLS:
            vals = rest.split(",")
            if len(vals) != len(COLS[k]):
                continue
            recs[k].append([ht, phase] + vals)
    # Fase yang diulang: run terakhir memakai nama asli, sebelumnya diberi akhiran _try<n>
    order = []
    for ht, ph, mk in marks:
        if mk.startswith("BEGIN,"):
            p = mk.split(",")
            if p[1] != "diag":
                order.append((p[1], float(p[2]) if len(p) > 2 else np.nan, p[4] if len(p) > 4 else "logger"))
    rename, seen = {}, {}
    for name, _, _ in order:
        seen[name] = seen.get(name, 0) + 1
    # nomori run per fase lewat urutan #DUMP
    count = {}
    for _, _, mk in marks:
        if mk.startswith("DUMP,"):
            p = mk.split(",")[1]
            count[p] = count.get(p, 0) + 1
    if any(v > 1 for v in count.values()):
        # urutan record mengikuti file, jadi tandai run dengan memindai ulang
        idx = {p: 0 for p in count}
        cur = None
        tagged = {k: [] for k in recs}
        it = iter_lines(path)
        for ht, phase, line in it:
            if line.startswith("#DUMP,"):
                p = line.split(",")[1]
                idx[p] += 1
                cur = p if idx[p] == count[p] else "%s_try%d" % (p, idx[p])
            elif line.startswith("#END,"):
                cur = None
            k = line.partition(",")[0]
            if k in COLS and cur is not None:
                tagged[k].append(cur)
        for k in recs:
            j = 0
            for row in recs[k]:
                if row[1] in count and j < len(tagged[k]):
                    row[1] = tagged[k][j]
                    j += 1
    phases_meta = []
    used = {}
    for name, dur, cfg in order:
        used[name] = used.get(name, 0) + 1
        nm = name if used[name] == seen[name] else "%s_try%d" % (name, used[name])
        phases_meta.append({"name": nm, "duration_s": dur, "cfg": cfg})
    return_meta = {"phases": phases_meta, "refs": refs, "friend": friend}
    dfs = {}
    for k, rows in recs.items():
        df = pd.DataFrame(rows, columns=["host_time", "phase"] + COLS[k])
        for c in df.columns:
            if c not in ("phase", "hex", "mod", "name"):
                df[c] = pd.to_numeric(df[c], errors="coerce")
        dfs[k] = df
    return dfs, boot, info, marks, return_meta


def refs_to_meta(refs, meta):
    """Baris R,<kunci>,<nilai> dari firmware -> meta['reference'] (nilai terakhir menang)."""
    R = meta.setdefault("reference", {})
    for key, val in refs:
        val = val.strip()
        nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", val)]
        if key == "hr" and nums:
            R["hr_bpm"] = nums
        elif key == "hr_source":
            R["hr_source"] = val
        elif key == "room" and nums:
            R["room_temp_c"] = nums[0]
            if len(nums) > 1:
                R["room_rh"] = nums[1]
        elif key == "vbat" and nums:
            R["battery_v_multimeter"] = nums[0]
        elif key == "skint" and nums:
            R["skin_temp_c"] = nums[0]
        elif key == "note":
            meta["notes"] = (meta.get("notes", "") + " " + val).strip()


def unwrap_us(t):
    """micros() 32-bit -> detik monoton."""
    t = np.asarray(t, dtype=np.float64)
    if t.size == 0:
        return t
    d = np.diff(t)
    wraps = np.concatenate([[0], np.cumsum(d < -2 ** 31)])
    return (t + wraps * 2 ** 32) / 1e6


# ---------------- Konversi ----------------
def sht_crc(b):
    crc = 0xFF
    for x in b:
        crc ^= x
        for _ in range(8):
            crc = ((crc << 1) ^ 0x31) & 0xFF if crc & 0x80 else (crc << 1) & 0xFF
    return crc


def convert(dfs, t0, phase_cfg=None):
    F, M, T, P, G, Q, X = (dfs[k] for k in "FMTPGQX")
    for df in dfs.values():
        if len(df):
            df["dev_t_s"] = unwrap_us(df["t"]) - t0
    if len(F):
        lsb = F.phase.map(lambda p: ADC_RANGE_NA.get((phase_cfg or {}).get(p, "logger"), 4096.0) / 2 ** 18)
        F["cfg"] = F.phase.map(lambda p: (phase_cfg or {}).get(p, "logger"))
        F["red_nA"] = F.red * lsb
        F["ir_nA"] = F.ir * lsb
        F["ir_sat"] = F.ir >= MAX_FULL * 0.98
        F["red_sat"] = F.red >= MAX_FULL * 0.98
    if len(M):
        for a in ("ax", "ay", "az"):
            M[a + "_g"] = M[a] / ACC_LSB
        for g in ("gx", "gy", "gz"):
            M[g + "_dps"] = M[g] / GYRO_LSB
        M["die_c"] = M.tmp / 340.0 + 36.53
        M["a_mag_g"] = np.sqrt(M.ax_g ** 2 + M.ay_g ** 2 + M.az_g ** 2)
        M["pitch_deg"] = np.degrees(np.arctan2(-M.ax_g, np.sqrt(M.ay_g ** 2 + M.az_g ** 2)))
        M["roll_deg"] = np.degrees(np.arctan2(M.ay_g, M.az_g))
    if len(T):
        raw = T.hex.apply(lambda h: bytes.fromhex(h) if isinstance(h, str) and len(h) == 12 else b"\0" * 6)
        T["st_raw"] = raw.apply(lambda b: b[0] << 8 | b[1])
        T["srh_raw"] = raw.apply(lambda b: b[3] << 8 | b[4])
        T["crc_t_ok"] = raw.apply(lambda b: sht_crc(b[0:2]) == b[2])
        T["crc_rh_ok"] = raw.apply(lambda b: sht_crc(b[3:5]) == b[5])
        T["all_zero"] = raw.apply(lambda b: b == b"\0" * 6)
        T["temp_c"] = -45 + 175 * T.st_raw / 65535.0
        T["rh_pct"] = 100 * T.srh_raw / 65535.0
        T.loc[~(T.crc_t_ok & T.crc_rh_ok), ["temp_c", "rh_pct"]] = np.nan
        a, b = 17.62, 243.12
        g = np.log(np.clip(T.rh_pct, 1e-3, 100) / 100) + a * T.temp_c / (b + T.temp_c)
        T["dewpoint_c"] = b * g / (a - g)
    if len(P):
        ok = (P.shunt >= 0) & (P.bus >= 0)
        sh = P.shunt.where(P.shunt < 32768, P.shunt - 65536)
        P["shunt_mV"] = (sh * 0.01).where(ok)
        busi = P.bus.fillna(0).clip(lower=0).astype(np.int64).values
        P["bus_V"] = pd.Series((busi >> 3) * 0.004, index=P.index).where(ok)
        P["cnvr"] = pd.Series(((busi >> 1) & 1).astype(float), index=P.index).where(ok)
        P["ovf"] = pd.Series((busi & 1).astype(float), index=P.index).where(ok)
        P["cfg_is_written"] = P.cfg == INA_CFG_WRITTEN
        P["cfg_is_reset"] = P.cfg == INA_CFG_RESET
        P["i_mA"] = INA_SIGN * P.shunt_mV / INA_SHUNT_OHM
        P["p_mW"] = P.bus_V * P.i_mA
        P["soc_v_pct"] = P.bus_V.apply(soc_from_v)
    if len(Q):
        pass
    if len(X):
        X["max_die_c"] = X.ti + X.tf * 0.0625
        i1 = X.int1.fillna(0).clip(lower=0).astype(np.int64).values
        X["alc_ovf"] = (i1 >> 5) & 1
        X["a_full"] = (i1 >> 7) & 1
        X["pwr_rdy"] = i1 & 1


def soc_from_v(v):
    if not np.isfinite(v) or v < 0.5:
        return np.nan
    if v >= LIION_TABLE[0][0]:
        return 100.0
    if v <= LIION_TABLE[-1][0]:
        return 0.0
    for (vh, sh), (vl, sl) in zip(LIION_TABLE, LIION_TABLE[1:]):
        if vl <= v <= vh:
            return sl + (v - vl) / (vh - vl) * (sh - sl)
    return np.nan


def gsr_us(mv, vopen):
    denom = vopen - mv
    ohm = np.where(denom > 1, (GSR_VCC_MV + 2 * mv) * 10000.0 / np.maximum(denom, 1e-9), np.inf)
    return 1e6 / ohm, ohm


# ---------------- HR: lihat hr_methods.py ----------------


# ---------------- Laporan helper ----------------
class Findings:
    def __init__(self):
        self.items = []

    def add(self, module, check, value, expected, verdict, why=""):
        if isinstance(value, (float, np.floating)):
            value = round(float(value), 4)
        self.items.append({"module": module, "check": check, "value": value, "expected": expected,
                           "verdict": verdict, "explanation": why})

    def verdict(self, module):
        v = [i["verdict"] for i in self.items if i["module"] == module]
        for level in ("BERMASALAH", "PERINGATAN", "NORMAL"):
            if level in v:
                return level
        return "TIDAK DIUJI"


def stats(x):
    x = np.asarray(x, dtype=float)
    x = x[np.isfinite(x)]
    if not x.size:
        return dict(n=0, mean=np.nan, std=np.nan, min=np.nan, max=np.nan)
    return dict(n=x.size, mean=x.mean(), std=x.std(), min=x.min(), max=x.max())


def fmt(v, nd=3):
    if isinstance(v, (float, np.floating)):
        return "-" if not np.isfinite(v) else ("%." + str(nd) + "f") % v
    return str(v)


# ---------------- Analisis utama ----------------
def prepare_session(src):
    """Terima folder sesi (logger Python) atau file log pio -> (folder sesi, path raw)."""
    if os.path.isdir(src):
        cands = [os.path.join(src, "raw_serial.tsv")] + glob.glob(os.path.join(src, "*device-monitor-*.log")) + \
            [c for c in glob.glob(os.path.join(src, "*.csv")) if is_hwlogger_csv(c)]
        for c in cands:
            if os.path.exists(c):
                return src, c
        sys.exit("Tidak ada raw_serial.tsv / device-monitor-*.log di %s" % src)
    stem = os.path.splitext(os.path.basename(src))[0]
    stem = stem.replace("platformio-device-monitor-", "pio_").replace("device-monitor-", "pio_")
    if is_hwlogger_csv(src):
        stem = "hwlogger_" + stem
    sdir = os.path.join(SESSIONS, stem)
    os.makedirs(sdir, exist_ok=True)
    dst = os.path.join(sdir, os.path.basename(src))   # nama asli dipertahankan (berisi tanggal)
    if os.path.abspath(src) != os.path.abspath(dst):
        shutil.copyfile(src, dst)
    return sdir, dst


def latest_pio_log():
    # filter log2file PlatformIO menulis ke <folder kerja>/logs/device-monitor-<yymmdd-HHMMSS>.log
    logs = glob.glob(os.path.join(ROOT, "logs", "device-monitor-*.log")) + \
        glob.glob(os.path.join(os.getcwd(), "logs", "device-monitor-*.log"))
    return max(logs, key=os.path.getmtime) if logs else None


def analyze(src, write_long=True, force_long=False):
    sdir, raw_path = prepare_session(src)
    meta_path = os.path.join(sdir, "session_meta.json")
    meta = json.load(open(meta_path, encoding="utf-8")) if os.path.exists(meta_path) else {}
    imported = is_hwlogger_csv(raw_path)
    if imported:
        dfs, pmeta = import_hwlogger_csv(raw_path)
        boot, info, marks = [], [], []
        meta["source"] = "hw_logger_csv: " + os.path.basename(raw_path)
        write_long = write_long and force_long     # CSV lama besar; evidence_long hanya kalau --long
    else:
        dfs, boot, info, marks, pmeta = parse(raw_path)
    if pmeta.get("phases") or not meta.get("phases"):
        meta["phases"] = pmeta["phases"]        # log pio/CSV = sumber kebenaran; jangan pakai meta lama
    meta["reference"] = {}                       # dibangun ulang dari baris R di log
    refs_to_meta(pmeta["refs"], meta)
    meta.setdefault("session", os.path.basename(sdir))
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    firsts = [unwrap_us(df["t"])[0] for k, df in dfs.items() if len(df) and k != "E"]
    t0 = min(firsts) if firsts else 0
    phase_cfg = {p["name"]: p.get("cfg", "logger") for p in meta.get("phases", [])}
    convert(dfs, t0, phase_cfg)
    F, M, T, U, P, G, Q, X, E = (dfs[k] for k in "FMTUPGQXE")
    fd = Findings()
    figdir = os.path.join(sdir, "figs")
    os.makedirs(figdir, exist_ok=True)
    out_rows = []   # output akhir (stage=output) hasil olahan window
    tables = {}     # tabel tambahan untuk REPORT.md (ledsweep, gsrcal, accel6, smartwatch, firmware teman)
    vopen_cal = np.nan

    phases = [p["name"] for p in meta.get("phases", [])] or sorted(set(F.phase) - {"boot", "between"})
    ref = meta.get("reference", {})

    # ===== Boot / pin =====
    bootd = {"pins": [], "scan": [], "ack100": {}, "regs": [], "inaidle": [], "gsr": None, "found": None}
    for ht, ph, b in boot:
        kind = b[0]
        if kind == "PIN":
            bootd["pins"].append(b[1:])
        elif kind == "SCAN":
            bootd["scan"].append(b[1:])
        elif kind == "ACK100":
            bootd["ack100"][b[1]] = int(b[2])
        elif kind == "REG":
            bootd["regs"].append(b[1:])
        elif kind == "INAIDLE":
            bootd["inaidle"].append([int(v) for v in b[1:]])
        elif kind == "GSR":
            bootd["gsr"] = [float(v) for v in b[1:]]
        elif kind == "FOUND":
            bootd["found"] = [int(v) for v in b[1:]]
    # ambil diagnosa boot terakhir saja (logger mengirim 'b' setelah port dibuka)
    def last_block(lst, n):
        return lst[-n:] if len(lst) >= n else lst
    pins = last_block(bootd["pins"], 3)
    for name, gpio, lvl, lvl_pd, mv in pins:
        if name in ("SDA", "SCL"):
            ok = lvl == "1" and lvl_pd == "1" and 2800 <= int(mv) <= 3400
            fd.add("I2C bus", "%s (GPIO%s) idle: level=%s, dg pulldown=%s, %s mV" % (name, gpio, lvl, lvl_pd, mv),
                   int(mv), "HIGH walau pulldown internal, 3.0-3.3 V (ada pull-up eksternal)",
                   "NORMAL" if ok else "BERMASALAH",
                   "" if ok else "Tidak ada pull-up eksternal / jalur tertarik ke bawah")
    expected = {"0x40": "INA219", "0x44": "SHT31", "0x57": "MAX30102", "0x68": "MPU6050"}
    scan = {a: int(e) for a, e in bootd["scan"]}
    found_addr = [a for a, e in scan.items() if e == 0]
    for a, name in expected.items():
        if a not in bootd["ack100"]:
            continue          # diag boot tidak terekam di log ini (mis. jembatan tersambung setelah boot)
        acks = bootd["ack100"][a]
        fd.add(name, "ACK I2C %s (100x)" % a, acks, "100/100",
               "NORMAL" if acks == 100 else ("PERINGATAN" if acks > 0 else "BERMASALAH"),
               "" if acks == 100 else "Alamat tidak stabil/tidak menjawab")
    extra = [a for a in found_addr if a not in expected]
    if extra:
        fd.add("I2C bus", "Alamat tak terduga", ",".join(extra), "tidak ada", "PERINGATAN",
               "Ada device lain di bus (mis. 0x69 MPU AD0 high, 0x45 SHT ADDR high)")
    bus_err = [a for a, e in scan.items() if e not in (0, 2)]
    if bus_err:
        fd.add("I2C bus", "Error bus saat scan", ",".join("%s:%d" % (a, scan[a]) for a in bus_err), "0",
               "BERMASALAH", "Kode 4/5 = bus error/timeout (kabel, pull-up, short)")
    # Integritas transfer: jumlah record di #DUMP vs yang benar-benar terparse
    dumps = {}
    for _, _, mk in marks:
        if mk.startswith("DUMP,"):
            p = mk.split(",")
            dumps.setdefault(p[1], []).append(int(p[2]))
    for ph, ns in dumps.items():
        got = sum(int((df.phase == ph).sum()) for k, df in dfs.items())
        sent = ns[-1]
        fd.add("Transfer", "Record diterima / dikirim board [%s]" % ph, "%d / %d" % (got, sent), "sama",
               "NORMAL" if got == sent else "BERMASALAH",
               "" if got == sent else "Ada baris hilang/korup antara board dan file log")
    regs = {}
    for r in bootd["regs"]:
        regs[(r[0], r[1])] = int(r[2]) if r[2].lstrip("-").isdigit() else r[2]

    # ===== Timing / kontinuitas =====
    timing = []
    for k, df in dfs.items():
        if k not in EXPECTED_RATE or not len(df):
            continue
        for ph in phases:
            d = df[df.phase == ph]
            if len(d) < 3:
                continue
            ts = d.dev_t_s.values
            if k == "F":   # burst FIFO: pakai jumlah sampel / durasi
                dur = ts[-1] - ts[0]
            else:
                dur = ts[-1] - ts[0]
            rate = (len(d) - 1) / dur if dur > 0 else np.nan
            dts = np.diff(ts)
            exp_dt = 1.0 / EXPECTED_RATE[k]
            gaps = int(np.sum(dts > 2.5 * exp_dt)) if k != "F" else 0
            hdiff = np.diff(d.host_time.values)
            hgap = np.nanmax(hdiff) if np.isfinite(hdiff).any() else np.nan
            timing.append({"stream": k, "name": STREAM_NAME[k], "phase": ph, "n": len(d), "dur_s": dur,
                           "rate_hz": rate, "expected_hz": EXPECTED_RATE[k], "gaps": gaps,
                           "max_dt_ms": dts.max() * 1000, "jitter_ms": dts.std() * 1000,
                           "max_host_gap_ms": hgap * 1000})
    tdf = pd.DataFrame(timing)
    for _, r in tdf.iterrows():
        err = abs(r.rate_hz - r.expected_hz) / r.expected_hz
        v = "NORMAL" if err < 0.03 and r.gaps == 0 else ("PERINGATAN" if err < 0.10 else "BERMASALAH")
        fd.add("Timing", "Laju %s [%s]" % (r["name"], r.phase), r.rate_hz, "%d Hz ±3%%, tanpa gap" % r.expected_hz,
               v, "" if v == "NORMAL" else "gap=%d, max dt=%.1f ms" % (r.gaps, r.max_dt_ms))
    if len(Q) and Q.loop_max_us.notna().any():
        fd.add("Firmware", "Loop maks (us)", Q.loop_max_us.max(), "< 10000 us (1 tick)",
               "NORMAL" if Q.loop_max_us.max() < 10000 else "PERINGATAN", "Tick melebihi 10 ms -> sampel telat")
        fd.add("Firmware", "Tick overrun", int(Q.overrun.max()), "0",
               "NORMAL" if Q.overrun.max() == 0 else "PERINGATAN")
        fd.add("I2C bus", "Total error I2C selama stream", int(Q.i2c_err.max()), "0",
               "NORMAL" if Q.i2c_err.max() == 0 else "BERMASALAH",
               "Lihat baris E di evidence_long.csv untuk modul & kode")

    # ===== MAX30102 =====
    hr_table = []
    watch_rows = []
    if len(F):
        seq = F.seq.values
        seq_gap = int(np.sum(np.diff(seq) != 1))
        fd.add("MAX30102", "Kontinuitas nomor sampel FIFO", seq_gap, "0 loncatan",
               "NORMAL" if seq_gap == 0 else "BERMASALAH")
        ovf = int(F.ovf.max())
        fd.add("MAX30102", "FIFO overflow counter (sampel hilang di chip)", ovf, "0",
               "NORMAL" if ovf == 0 else "BERMASALAH", "Host telat menguras FIFO -> sampel hilang")
        n_tot, d_tot = 0, 0.0          # per fase (ada jeda antar fase di rekaman)
        for _, g in F.groupby("phase"):
            if len(g) > 200:
                n_tot += len(g) - 1
                d_tot += g.dev_t_s.iloc[-1] - g.dev_t_s.iloc[0]
        true_fs = n_tot / d_tot if d_tot > 0 else np.nan
        fd.add("MAX30102", "Laju sampel aktual (clock internal chip)", true_fs, "100 sps ±2%",
               "NORMAL" if abs(true_fs - 100) < 2 else "PERINGATAN",
               "HR dihitung dengan asumsi 100 sps; selisih clock = selisih HR yang sama (%)")
        if len(X):
            alc = int(X.alc_ovf.sum())
            fd.add("MAX30102", "ALC overflow (cahaya ambien berlebih)", alc, "0",
                   "NORMAL" if alc == 0 else "PERINGATAN", "Cahaya sekitar masuk sensor -> sinyal rusak")
            s = stats(X.max_die_c)
            fd.add("MAX30102", "Suhu die MAX30102 (°C)", s["mean"], "25-40 °C", "NORMAL" if 15 < s["mean"] < 45 else "PERINGATAN")
        W = dfs["W"]
        for ph in phases:
            d = F[F.phase == ph]
            if len(d) < 400:
                continue
            cfg = phase_cfg.get(ph, "logger")
            ir, red = d.ir.values.astype(float), d.red.values.astype(float)
            sir = stats(ir)
            zero = float(np.mean(ir == 0))
            sat = float(np.mean(d.ir_sat | d.red_sat))
            stuck = float(np.mean(np.diff(ir) == 0))
            lo, hi = FINGER_DC.get(cfg, FINGER_DC["logger"])
            is_hr = ph.startswith("finger") or ph.startswith("motion")
            if not ph.startswith("ledsweep"):
                fd.add("MAX30102", "[%s] IR DC rata-rata (count, cfg %s)" % (ph, cfg), sir["mean"],
                       "jari: %dk-%dk; tanpa jari: < 10k" % (lo // 1000, hi // 1000),
                       "NORMAL" if (is_hr and lo < sir["mean"] < hi) or (not is_hr and sir["mean"] < 30000) else "PERINGATAN",
                       "Rentang dari log asli board ini; 0 = FIFO mati; >250k = saturasi")
            if zero > 0.01:
                fd.add("MAX30102", "[%s] Fraksi sampel IR = 0" % ph, zero, "0", "BERMASALAH",
                       "Sensor tidak menghasilkan data (FIFO diam / mode salah)")
            if sat > 0:
                fd.add("MAX30102", "[%s] Fraksi sampel saturasi" % ph, sat, "0", "BERMASALAH" if sat > 0.01 else "PERINGATAN",
                       "ADC mentok 2^18 -> puncak terpotong")
            if stuck > 0.2:
                fd.add("MAX30102", "[%s] Fraksi sampel berulang identik" % ph, stuck, "< 0.2", "PERINGATAN",
                       "Data tidak diperbarui (sampel duplikat)")
            if not is_hr:
                continue
            tms = d.dev_t_s.values * 1000.0
            motion = None
            acc64 = None
            if len(M):
                mm = M[M.phase == ph]
                if len(mm) > 10:
                    amag = np.interp(d.dev_t_s.values, mm.dev_t_s.values, mm.a_mag_g.values)
                    motion = np.abs(amag - 1.0) > 0.20          # gate gerak firmware teman
                    t64 = d.dev_t_s.values[0] + np.arange(int(len(d) / MAX_FS * FS_BVP)) / FS_BVP
                    acc64 = np.interp(t64, mm.dev_t_s.values, mm.a_mag_g.values)
                    fd.add("MAX30102", "[%s] Fraksi waktu bergerak (||a|-1| > 0.2 g)" % ph, float(motion.mean()),
                           "≈0 untuk finger; >0 untuk motion", "NORMAL")
            scale = FRIEND_SCALE.get(cfg, FRIEND_SCALE["logger"])
            res_all = {
                "firmware_teman (SparkFun PBA)": hr_friend(ir, tms, motion, scale),
                "suaka_pipeline (firmware AI)": hr_suaka_pipeline(ir, acc64),
                "robust_prominence (rujukan)": hr_robust(ir),
                "autocorr (rujukan)": hr_autocorr(ir),
                "spectral_welch (info)": hr_spectral(ir),
            }
            q = signal_quality(ir)
            sp = spo2_ratio(red, ir)
            ref_hr = ref.get("hr_bpm")
            ref_mean = float(np.mean(ref_hr)) if ref_hr else np.nan
            wv = W[W.phase == ph] if len(W) else W
            if np.isnan(ref_mean) and len(wv):
                ref_mean = float(wv.bpm.mean())
            for name, res in res_all.items():
                hr = res["hr"] if res else np.nan
                if not res:
                    npk = np.nan
                elif "n" in res:
                    npk = res["n"]
                elif "peaks" in res:
                    npk = len(res["peaks"])
                else:
                    npk = np.nan
                hr_table.append({"method": name, "phase": ph, "quality": q["label"], "hr_bpm": hr, "n_peaks": npk,
                                 "ref_bpm": ref_mean, "error_bpm": hr - ref_mean})
            fd.add("MAX30102", "[%s] Kualitas sinyal (autokorelasi / PI)" % ph,
                   "%s (r=%.2f, PI=%.2f%%)" % (q["label"], q["conf"], q["pi"]),
                   "baik: r ≥ %.2f & PI %.2f-%.0f %%" % (AC_MIN, PI_MIN, PI_ARTIFACT),
                   {"baik": "NORMAL", "ragu": "PERINGATAN", "buruk": "BERMASALAH"}[q["label"]],
                   "PI rendah (0.1 %) normal untuk DC tinggi; PI > 5 % = artefak tekanan/gerak")
            fr = res_all["firmware_teman (SparkFun PBA)"]
            if fr:
                fd.add("MAX30102", "[%s] Firmware teman: detak ≥140 bpm" % ph, fr["frac_ge140"], "< 0.02",
                       "NORMAL" if fr["frac_ge140"] < 0.02 else "BERMASALAH",
                       "Detak palsu checkForBeat; nilai @BEAT yang tampil di monitor")
            rob, pipe = res_all["robust_prominence (rujukan)"], res_all["suaka_pipeline (firmware AI)"]
            if pipe and rob:
                ratio = len(pipe["peaks"]) / max(len(rob["peaks"]), 1)
                fd.add("MAX30102", "[%s] Rasio puncak pipeline AI / rujukan" % ph, ratio, "≈ 1.0",
                       "NORMAL" if ratio < 1.15 else "BERMASALAH",
                       "> 1 berarti pipeline menghitung puncak palsu sebagai detak")
            if sp:
                fd.add("MAX30102", "[%s] Perfusion index IR (%%)" % ph, sp["pi_ir_pct"], "%.2f-%.0f %%" % (PI_MIN, PI_ARTIFACT),
                       "NORMAL" if PI_MIN <= sp["pi_ir_pct"] <= PI_ARTIFACT else "PERINGATAN",
                       "Sangat kecil = tidak ada pulsa; besar = artefak")
            for name, res in res_all.items():
                if res and np.isfinite(ref_mean) and "info" not in name:
                    err = res["hr"] - ref_mean
                    fd.add("MAX30102", "[%s] HR %s vs smartwatch" % (ph, name), "%.1f vs %.1f (Δ %+.1f)" % (res["hr"], ref_mean, err),
                           "|Δ| ≤ 5 bpm", "NORMAL" if abs(err) <= 5 else ("PERINGATAN" if abs(err) <= 10 else "BERMASALAH"))
            # HR smartwatch ber-timestamp (W): bandingkan dengan window 10 s yang berakhir di waktu itu
            for _, w in wv.iterrows():
                m = ((d.dev_t_s >= w.dev_t_s - 10) & (d.dev_t_s <= w.dev_t_s)).values
                if m.sum() < 600:
                    continue
                seg = ir[m]
                row = {"phase": ph, "t_s": w.dev_t_s - d.dev_t_s.iloc[0], "watch_bpm": w.bpm}
                fr10 = hr_friend(seg, tms[m], motion[m] if motion is not None else None, scale)
                row["firmware_teman"] = fr10["hr"] if fr10 else np.nan
                for nm, fn in (("suaka_pipeline", hr_suaka_pipeline), ("robust", hr_robust), ("autocorr", hr_autocorr)):
                    r = fn(seg)
                    row[nm] = r["hr"] if r else np.nan
                row["quality"] = signal_quality(seg)["label"]
                watch_rows.append(row)
            # HR bergulir 10 s / langkah 2 s (output akhir per waktu)
            fs = MAX_FS
            win, step = int(10 * fs), int(2 * fs)
            tt = d.dev_t_s.values
            roll = []
            for s0 in range(0, len(ir) - win + 1, step):
                seg = ir[s0:s0 + win]
                te = tt[s0 + win - 1]
                ht = d.host_time.values[s0 + win - 1]
                fr10 = hr_friend(seg, tms[s0:s0 + win], motion[s0:s0 + win] if motion is not None else None, scale)
                rw = {"firmware_teman (SparkFun PBA)": fr10["hr"] if fr10 else np.nan}
                out_rows.append((ht, te, ph, "MAX30102", "output", "hr_firmware_teman_bpm",
                                 rw["firmware_teman (SparkFun PBA)"], "bpm", "SparkFun PBA, window 10 s"))
                for key, nm, fn in (("suaka_pipeline (firmware AI)", "hr_suaka_pipeline_bpm", lambda x: hr_suaka_pipeline(x)),
                                    ("robust_prominence (rujukan)", "hr_robust_bpm", hr_robust),
                                    ("autocorr (rujukan)", "hr_autocorr_bpm", hr_autocorr)):
                    r = fn(seg)
                    rw[key] = r["hr"] if r else np.nan
                    out_rows.append((ht, te, ph, "MAX30102", "output", nm, rw[key], "bpm", "window 10 s"))
                qq = signal_quality(seg)
                rw["quality"] = qq["label"]
                roll.append(rw)
                out_rows.append((ht, te, ph, "MAX30102", "diag", "quality_autocorr_r", qq["conf"], "r", qq["label"]))
                s2 = spo2_ratio(red[s0:s0 + win], seg)
                if s2:
                    out_rows.append((ht, te, ph, "MAX30102", "output", "spo2_uncal_pct", s2["spo2"], "%",
                                     "kurva Maxim, belum dikalibrasi"))
                    out_rows.append((ht, te, ph, "MAX30102", "output", "perfusion_index_ir_pct", s2["pi_ir_pct"], "%", ""))
            # Ringkasan yang dipakai untuk kesimpulan: median window 10 s berkualitas 'baik'
            rdf = pd.DataFrame(roll)
            good = rdf[rdf.quality == "baik"] if len(rdf) else rdf
            frac_good = len(good) / len(rdf) if len(rdf) else 0.0
            fd.add("MAX30102", "[%s] Fraksi window 10 s berkualitas 'baik'" % ph, frac_good, "≥ 0.5",
                   "NORMAL" if frac_good >= 0.5 else ("PERINGATAN" if frac_good >= 0.2 else "BERMASALAH"),
                   "Rendah = kontak/tekanan jari/gerak; HR fase ini tidak bisa dipercaya")
            if len(good):
                refg = good[["robust_prominence (rujukan)", "autocorr (rujukan)"]].mean(axis=1).median()
                for key in ("firmware_teman (SparkFun PBA)", "suaka_pipeline (firmware AI)",
                            "robust_prominence (rujukan)", "autocorr (rujukan)"):
                    hr = good[key].median()
                    hr_table.append({"method": key + " · median window 'baik'", "phase": ph,
                                     "quality": "baik (%d/%d window)" % (len(good), len(rdf)), "hr_bpm": hr,
                                     "n_peaks": np.nan, "ref_bpm": ref_mean, "error_bpm": hr - ref_mean})
                for key in ("firmware_teman (SparkFun PBA)", "suaka_pipeline (firmware AI)"):
                    b = (good[key] - good[["robust_prominence (rujukan)", "autocorr (rujukan)"]].mean(axis=1)).median()
                    fd.add("MAX30102", "[%s] Bias %s vs rujukan (window 'baik')" % (ph, key), b, "|bias| ≤ 3 bpm",
                           "NORMAL" if abs(b) <= 3 else ("PERINGATAN" if abs(b) <= 8 else "BERMASALAH"),
                           "rujukan median = %.1f bpm" % refg)
            plot_ppg(figdir, d, pipe, rob, res_all["spectral_welch (info)"], ref_mean, fr, ph, wv)

    # ===== MPU6050 =====
    if len(M):
        okfrac = M.ok.mean()
        fd.add("MPU6050", "Fraksi baca sukses", okfrac, "1.0", "NORMAL" if okfrac == 1 else "BERMASALAH")
        who = regs.get(("MPU", "0x75"))
        if who is not None:
            fd.add("MPU6050", "WHO_AM_I", who, "104 (0x68)", "NORMAL" if who == 0x68 else "PERINGATAN",
                   "" if who == 0x68 else "Chip klon (0x98=MPU6500/0x72) -> skala bisa beda")
        rest = M[(M.phase == "idle") & (M.ok == 1)]   # hanya fase idle; tanpa idle -> cek diam dilewati
        if not len(rest):
            fd.add("MPU6050", "Cek diam (bias/noise)", "tidak ada fase idle", "jalankan tes idle", "PERINGATAN")
        am = stats(rest.a_mag_g) if len(rest) else {"mean": np.nan, "std": np.nan}
        if len(rest):
            fd.add("MPU6050", "[idle] |a| saat diam (g)", am["mean"], "1.000 ± 0.03 g",
                   "NORMAL" if abs(am["mean"] - 1) <= 0.03 else ("PERINGATAN" if abs(am["mean"] - 1) <= 0.08 else "BERMASALAH"),
                   "Offset/skala accel belum dikalibrasi" if abs(am["mean"] - 1) > 0.03 else "")
            fd.add("MPU6050", "[idle] noise |a| std (g)", am["std"], "< 0.01 g", "NORMAL" if am["std"] < 0.01 else "PERINGATAN",
                   "Besar = board bergetar / tidak diam")
        for g in ("gx", "gy", "gz") if len(rest) else ():
            s = stats(rest[g + "_dps"])
            fd.add("MPU6050", "[idle] bias %s (°/s)" % g, s["mean"], "|bias| < 3 °/s (spek pabrik ±20)",
                   "NORMAL" if abs(s["mean"]) < 3 else ("PERINGATAN" if abs(s["mean"]) < 20 else "BERMASALAH"),
                   "Perlu kalibrasi offset gyro (rata-rata saat diam dikurangkan)" if abs(s["mean"]) >= 3 else "")
            fd.add("MPU6050", "[idle] noise %s std (°/s)" % g, s["std"], "< 0.3 °/s",
                   "NORMAL" if s["std"] < 0.3 else "PERINGATAN")
        s = stats(M.die_c)
        fd.add("MPU6050", "Suhu die MPU (°C)", s["mean"], "suhu ruang + 0..10 °C", "NORMAL" if 10 < s["mean"] < 50 else "PERINGATAN")
        plot_mpu(figdir, M)

    # ===== SHT31 =====
    if len(T):
        crc = float((T.crc_t_ok & T.crc_rh_ok).mean())
        fd.add("SHT31", "Fraksi CRC valid", crc, "1.0", "NORMAL" if crc == 1 else "BERMASALAH",
               "CRC salah = data korup di bus I2C")
        if T.all_zero.any():
            fd.add("SHT31", "Respons 6 byte nol", int(T.all_zero.sum()), "0", "BERMASALAH")
        if len(U):
            st = U.status[U.status >= 0].dropna().astype(np.int64).values
            heater = int(((st >> 13) & 1).sum())
            reset_det = int(((st >> 4) & 1).sum())
            cmd_err = int(((st >> 1) & 1).sum())
            fd.add("SHT31", "Heater internal aktif (status bit13)", heater, "0",
                   "NORMAL" if heater == 0 else "BERMASALAH", "Heater ON menaikkan suhu terbaca beberapa °C")
            fd.add("SHT31", "Reset terdeteksi (status bit4) selama stream", reset_det, "0",
                   "NORMAL" if reset_det == 0 else "PERINGATAN", "Brown-out / suplai sensor turun")
            fd.add("SHT31", "Command/CRC error (status bit1/0)", cmd_err, "0", "NORMAL" if cmd_err == 0 else "PERINGATAN")
        for ph in phases:
            d = T[T.phase == ph]
            if len(d) < 4:
                continue
            st, sr = stats(d.temp_c), stats(d.rh_pct)
            noise = np.std(np.diff(d.temp_c.dropna())) / np.sqrt(2) if d.temp_c.notna().sum() > 3 else np.nan
            fd.add("SHT31", "[%s] Suhu (°C) mean/std" % ph, "%.2f / %.3f" % (st["mean"], st["std"]),
                   "ruang 20-35; kulit 30-36", "NORMAL" if 15 < st["mean"] < 40 else "BERMASALAH")
            fd.add("SHT31", "[%s] Noise sampel-ke-sampel suhu (°C)" % ph, noise, "< 0.05 °C (spek repeatability 0.04)",
                   "NORMAL" if noise < 0.05 else "PERINGATAN")
            fd.add("SHT31", "[%s] RH (%%) mean" % ph, sr["mean"], "10-90 %", "NORMAL" if 5 < sr["mean"] < 95 else "PERINGATAN")
        drift = T.temp_c.dropna()
        if len(drift) > 8:
            tt = T.dev_t_s[T.temp_c.notna()]
            slope = np.polyfit(tt, drift, 1)[0] * 60
            fd.add("SHT31", "Tren suhu (°C/menit) seluruh sesi", slope, "|tren| < 0.2 °C/mnt saat lingkungan stabil",
                   "NORMAL" if abs(slope) < 0.2 else "PERINGATAN",
                   "Naik terus = pemanasan sendiri dari board/ESP32 (sensor dekat sumber panas)")
        if "room_temp_c" in ref:
            dlt = T.temp_c[T.phase == "idle"].mean() - ref["room_temp_c"]
            fd.add("SHT31", "Selisih vs termometer ruangan (°C)", dlt, "|Δ| ≤ 0.5 °C (akurasi ±0.3)",
                   "NORMAL" if abs(dlt) <= 0.5 else ("PERINGATAN" if abs(dlt) <= 2 else "BERMASALAH"),
                   "Δ positif besar = sensor kena panas board")
        if "skin_temp_c" in ref and (T.phase == "skin").any():
            dlt = T.temp_c[T.phase == "skin"].tail(8).mean() - ref["skin_temp_c"]
            fd.add("SHT31", "Selisih vs termometer kulit (°C)", dlt, "|Δ| ≤ 1 °C", "NORMAL" if abs(dlt) <= 1 else "PERINGATAN")
        if len(M):
            fd.add("SHT31", "Suhu SHT31 - suhu die MPU (°C)", T.temp_c.mean() - M.die_c.mean(), "informasi",
                   "NORMAL", "Pembanding silang: keduanya di PCB yang sama")
        plot_sht(figdir, T, M, Q)

    # ===== INA219 =====
    if len(P) and P.ack.isna().all():
        fd.add("INA219", "Cek level register (ACK/CONFIG/CNVR)", "tidak tersedia", "-", "PERINGATAN",
               "Sumber data (CSV hw_logger) tidak merekam register; pakai firmware evidence untuk bukti ini")
    if len(P) and P.ack.notna().any():
        ackf = float(P.ack.mean())
        fd.add("INA219", "Fraksi ACK sebelum baca", ackf, "1.0", "NORMAL" if ackf == 1 else "BERMASALAH",
               "NACK = chip mati / kehilangan suplai")
        fail = float((P[["cfg", "shunt", "bus"]] < 0).any(axis=1).mean())
        fd.add("INA219", "Fraksi baca register gagal", fail, "0", "NORMAL" if fail == 0 else "BERMASALAH")
        keep = float(P.cfg_is_written.mean())
        rst = int(P.cfg_is_reset.sum())
        fd.add("INA219", "CONFIG tetap 0x0B9F (yang ditulis)", keep, "1.0", "NORMAL" if keep > 0.99 else "BERMASALAH",
               "Config balik ke default 0x399F = chip ter-reset (power-on reset berulang)")
        fd.add("INA219", "Jumlah baca dengan CONFIG = default reset 0x399F", rst, "0",
               "NORMAL" if rst == 0 else "BERMASALAH", "Bukti chip kehilangan daya -> VCC INA219 tidak tersambung 3V3")
        cal = P.cal.dropna()
        fd.add("INA219", "Register CALIBRATION", int(cal.iloc[-1]) if len(cal) else -1, "0 di firmware ini",
               "NORMAL", "Cal=0 -> register CURRENT/POWER selalu 0; arus harus dihitung dari shunt (sudah dilakukan)")
    if len(P):
        bv = stats(P.bus_V)
        fd.add("INA219", "Tegangan bus (V)", bv["mean"], "3.0-4.25 V (1 sel Li-ion)",
               "NORMAL" if 3.0 <= bv["mean"] <= 4.25 else "BERMASALAH",
               "≈0 V = pin VIN- tidak tersambung ke baterai (INA mengukur tegangan di VIN- terhadap GND)")
        sh = stats(P.shunt_mV)
        fd.add("INA219", "Tegangan shunt (mV) mean/std", "%.3f / %.3f" % (sh["mean"], sh["std"]), "≠0 saat ada beban",
               "NORMAL" if abs(sh["mean"]) > 0.05 else "PERINGATAN",
               "≈0 = tidak ada arus lewat shunt (beban/baterai tidak lewat VIN+→VIN-)")
        if P.ack.notna().any():
            cn = P.cnvr.mean()
            fd.add("INA219", "Fraksi CNVR=1 (konversi baru)", cn, "> 0.5", "NORMAL" if cn > 0.5 else "PERINGATAN")
        if "battery_v_multimeter" in ref:
            dlt = bv["mean"] - ref["battery_v_multimeter"]
            fd.add("INA219", "Selisih bus vs multimeter (V)", dlt, "|Δ| ≤ 0.03 V", "NORMAL" if abs(dlt) <= 0.03 else "BERMASALAH")
        # respons motor
        mot = P[P.phase == "motor"]
        if len(mot) > 20 and len(Q):
            qm = Q[Q.phase == "motor"]
            mstate = np.interp(mot.dev_t_s, qm.dev_t_s, qm.motor) if len(qm) > 2 else np.zeros(len(mot))
            on, off = mot.i_mA[mstate > 0.5], mot.i_mA[mstate < 0.5]
            if len(on) > 2 and len(off) > 2:
                dI = on.mean() - off.mean()
                fd.add("INA219", "Δ arus motor ON - OFF (mA)", dI, "> 20 mA bila motor lewat shunt",
                       "NORMAL" if abs(dI) > 20 else "BERMASALAH",
                       "Tidak berubah = INA tidak berada di jalur arus beban")
        for i, row in enumerate(last_block(bootd["inaidle"], 8)):
            ms, w, a, c = row
            out_rows.append((np.nan, np.nan, "boot", "INA219", "diag", "idle_test_%dms_cfg" % ms, c, "reg",
                             "write=%d ack=%d %s" % (w, a, "RESET" if c == INA_CFG_RESET else "")))
        idle_reset = [r[0] for r in last_block(bootd["inaidle"], 8) if r[3] == INA_CFG_RESET or r[2] == 0]
        if bootd["inaidle"]:
            fd.add("INA219", "Uji idle: config hilang/NACK setelah bus diam (ms)",
                   ",".join(map(str, idle_reset)) or "tidak ada", "tidak ada",
                   "NORMAL" if not idle_reset else "BERMASALAH",
                   "Chip hidup parasit dari SDA/SCL; begitu bus diam ia mati -> VCC INA219 harus disambung 3V3")
        plot_ina(figdir, P, Q)

    # ===== Segmen (ledsweep / gsrcal / accel6) =====
    K = dfs["K"]

    def segments(ph):
        """[(nama, t_awal, t_akhir)] untuk fase bersegmen, dari record K."""
        k = K[K.phase == ph].sort_values("dev_t_s")
        if not len(k):
            return []
        ends = list(k.dev_t_s.values[1:])
        last = max([df.dev_t_s[df.phase == ph].max() for key, df in dfs.items()
                    if key in ("F", "M", "G") and len(df) and (df.phase == ph).any()] or [k.dev_t_s.values[-1]])
        ends.append(last)
        return list(zip(k.name.values, k.dev_t_s.values, ends))

    def settled(df, a, b, frac=0.6, max_s=None):
        """Ambil bagian akhir segmen supaya transisi tidak ikut. Segmen manual (ENTER) bisa panjang dan
        memuat saat board dipindah -> batasi ke `max_s` detik terakhir (bug accel6 2026-11-18)."""
        span = (b - a) * frac
        if max_s is not None:
            span = min(span, max_s)
        start = b - span
        return df[(df.dev_t_s >= start) & (df.dev_t_s < b)]

    # --- ledsweep: cari arus LED IR terbaik ---
    for ph in [p for p in phases if p.startswith("ledsweep")]:
        rows = []
        for name, a, b in segments(ph):
            d = settled(F[F.phase == ph], a, b, 0.75)
            if len(d) < 300:
                continue
            ir = d.ir.values.astype(float)
            q = signal_quality(ir)
            rob = hr_robust(ir)
            rows.append({"segmen": name, "ir_dc": ir.mean(), "ir_max": ir.max(),
                         "saturasi_frac": float(np.mean(ir >= MAX_FULL * 0.98)), "pi_pct": q["pi"],
                         "autocorr_r": q["conf"], "kualitas": q["label"], "hr_robust": rob["hr"] if rob else np.nan})
        if rows:
            t = pd.DataFrame(rows)
            tables["Sweep arus LED IR [%s]" % ph] = t
            ok = t[(t.saturasi_frac == 0) & (t.ir_max < MAX_FULL * 0.9)]
            best = ok.sort_values(["autocorr_r", "ir_dc"], ascending=[False, True]).head(1)
            if len(best):
                b = best.iloc[0]
                fd.add("MAX30102", "[%s] Arus LED IR terbaik (r autokorelasi tertinggi, tanpa saturasi)" % ph,
                       "%s (r=%.2f, DC=%.0f)" % (b.segmen, b.autocorr_r, b.ir_dc), "r ≥ %.2f" % AC_MIN,
                       "NORMAL" if b.autocorr_r >= AC_MIN else "PERINGATAN",
                       "Pakai nilai ini di firmware (register 0x0D); kalau semua r rendah -> masalah kontak, bukan LED")
            else:
                fd.add("MAX30102", "[%s] Arus LED IR tanpa saturasi" % ph, "tidak ada", "≥1 langkah", "BERMASALAH")

    # --- gsrcal: open + resistor diketahui -> verifikasi rumus Grove GSR ---
    for ph in [p for p in phases if p.startswith("gsrcal")]:
        rows, v_open_cal = [], np.nan
        for name, a, b in segments(ph):
            d = settled(G[G.phase == ph], a, b, 0.6, 5.0)
            if len(d) < 20:
                continue
            mv = d.mv.values
            r = {"segmen": name, "mv_mean": mv.mean(), "mv_std": mv.std(), "nominal_ohm": np.nan,
                 "hitung_ohm": np.nan, "error_pct": np.nan, "hitung_uS": np.nan}
            if name == "open":
                v_open_cal = mv.mean()
            else:
                m = re.match(r"R_([\d.]+)\s*([kKmM]?)", name)
                if m:
                    r["nominal_ohm"] = float(m.group(1)) * {"": 1, "k": 1e3, "K": 1e3, "m": 1e6, "M": 1e6}[m.group(2)]
            rows.append(r)
        if rows and np.isfinite(v_open_cal):
            t = pd.DataFrame(rows)
            us, ohm = gsr_us(t.mv_mean.values, v_open_cal)
            t["hitung_ohm"], t["hitung_uS"] = ohm, us
            t["error_pct"] = 100 * (t.hitung_ohm - t.nominal_ohm) / t.nominal_ohm
            tables["Kalibrasi GSR dengan resistor [%s] (V_open = %.1f mV)" % (ph, v_open_cal)] = t
            vopen_cal = v_open_cal
            for _, r in t[t.nominal_ohm.notna()].iterrows():
                e = r.error_pct
                fd.add("GSR", "[%s] Rumus Grove vs resistor %s" % (ph, r.segmen),
                       "hitung %.0f Ω vs %.0f Ω (%+.0f %%)" % (r.hitung_ohm, r.nominal_ohm, e) if np.isfinite(e) else "tak terhitung",
                       "|error| ≤ 20 %", "NORMAL" if np.isfinite(e) and abs(e) <= 20 else
                       ("PERINGATAN" if np.isfinite(e) and abs(e) <= 50 else "BERMASALAH"),
                       "Besar = rumus/konstanta (Vcc, 10k, V_open) tidak cocok dengan modul; pakai kurva resistor ini")
            fd.add("GSR", "[%s] V_open dari segmen open (mV)" % ph, v_open_cal, "stabil antar sesi", "NORMAL",
                   "Bandingkan dg fase idle; geser antar sesi = wajib kalibrasi tiap sesi")

    # --- accel6: offset & skala per sumbu + bias gyro ---
    for ph in [p for p in phases if p.startswith("accel6")]:
        pos = {}
        gyro = []
        for name, a, b in segments(ph):
            d = settled(M[(M.phase == ph) & (M.ok == 1)], a, b, 0.5, 3.0)
            if len(d) < 50:
                continue
            m = re.search(r"([+-])([XYZ])", name)
            if not m:
                continue
            pos[(m.group(2), m.group(1))] = {ax: d["a" + ax.lower() + "_g"].mean() for ax in "XYZ"}
            pos[(m.group(2), m.group(1))]["std"] = d.a_mag_g.std()
            gyro.append(d[["gx_dps", "gy_dps", "gz_dps"]].mean())
        rows = []
        for ax in "XYZ":
            if (ax, "+") in pos and (ax, "-") in pos:
                p_, m_ = pos[(ax, "+")][ax], pos[(ax, "-")][ax]
                off, sc = (p_ + m_) / 2, (p_ - m_) / 2
                rows.append({"sumbu": ax, "baca_+1g": p_, "baca_-1g": m_, "offset_g": off, "skala": sc,
                             "koreksi": "a_%s = (raw_g - %.4f) / %.4f" % (ax.lower(), off, sc)})
                fd.add("MPU6050", "[%s] Offset accel %s (g)" % (ph, ax), off, "|offset| ≤ 0.03 g",
                       "NORMAL" if abs(off) <= 0.03 else ("PERINGATAN" if abs(off) <= 0.08 else "BERMASALAH"),
                       "Kurangkan offset ini di firmware")
                fd.add("MPU6050", "[%s] Skala accel %s" % (ph, ax), sc, "1.00 ± 0.03",
                       "NORMAL" if abs(sc - 1) <= 0.03 else "PERINGATAN")
        if rows:
            tables["Kalibrasi accel 6 posisi [%s]" % ph] = pd.DataFrame(rows)
        if gyro:
            gb = pd.concat(gyro, axis=1).mean(axis=1)
            fd.add("MPU6050", "[%s] Bias gyro rata-rata semua posisi (°/s)" % ph,
                   "x %.2f, y %.2f, z %.2f" % (gb.gx_dps, gb.gy_dps, gb.gz_dps), "kurangkan di firmware",
                   "NORMAL" if max(abs(gb)) < 3 else "PERINGATAN")

    # ===== HR smartwatch ber-timestamp =====
    if watch_rows:
        tw = pd.DataFrame(watch_rows)
        tables["HR per waktu vs smartwatch (window 10 s berakhir saat angka diketik)"] = tw
        for c in ("firmware_teman", "suaka_pipeline", "robust", "autocorr"):
            e = (tw[c] - tw.watch_bpm).abs()
            if e.notna().any():
                fd.add("MAX30102", "MAE HR %s vs smartwatch ber-timestamp (bpm)" % c, float(e.mean()),
                       "≤ 5 bpm", "NORMAL" if e.mean() <= 5 else ("PERINGATAN" if e.mean() <= 10 else "BERMASALAH"),
                       "n=%d titik" % e.notna().sum())

    # ===== Log firmware teman (@S/@BEAT/@WIN/@RAW/@CFG) =====
    analyze_friend_protocol(pmeta.get("friend", {}), fd, tables, figdir)

    # ===== GSR =====
    vopen = np.nan
    if len(G):
        idle = G[G.phase == "idle"]
        vopen = vopen_cal if np.isfinite(vopen_cal) else (
            idle.mv.mean() if len(idle) else (bootd["gsr"][4] if bootd["gsr"] else np.nan))
        lin = np.polyfit(G.raw, G.mv, 1) if G.raw.notna().all() and np.ptp(G.raw) > 300 else [np.nan, np.nan]
        for ph in phases:
            d = G[G.phase == ph]
            if len(d) < 10:
                continue
            s = stats(d.mv)
            sat = float(((d.raw_max >= 4090) | (d.raw_min <= 5)).mean())
            fd.add("GSR", "[%s] Tegangan output (mV) mean/std" % ph, "%.1f / %.2f" % (s["mean"], s["std"]),
                   "idle≈V_open (~1.5-2.2 V); dipakai: lebih rendah dari V_open",
                   "NORMAL" if 100 < s["mean"] < 3100 else "BERMASALAH")
            if sat:
                fd.add("GSR", "[%s] ADC mentok 0/4095" % ph, sat, "0", "BERMASALAH")
            if ph.startswith("finger") and np.isfinite(vopen):
                drop = vopen - s["mean"]
                us, ohm = gsr_us(np.array([s["mean"]]), vopen)
                fd.add("GSR", "Penurunan tegangan saat elektroda dipakai (mV)", drop, "> 20 mV",
                       "NORMAL" if drop > 20 else "BERMASALAH",
                       "≈0 = elektroda tidak kontak / kabel putus / sensor tidak merespons kulit")
                fd.add("GSR", "Konduktansi kulit saat dipakai (µS)", float(us[0]), "1-20 µS (istirahat)",
                       "NORMAL" if 0.5 <= us[0] <= 25 else "PERINGATAN",
                       "Dihitung dg V_open dari fase idle (kalibrasi empiris)")
        fd.add("GSR", "V_open dipakai (gsrcal 'open' > fase idle > boot) (mV)", vopen, "dipakai sbg konstanta kalibrasi",
               "NORMAL" if np.isfinite(vopen) else "PERINGATAN",
               "Firmware lama pakai GSR_ADC_OPEN=2048 (asumsi) / 1850 mV di GUI")
        if np.isfinite(lin[0]):
            fd.add("GSR", "Linearitas raw ADC → mV (mV/count)", lin[0], "≈0.8 (3300/4095) dg atenuasi 11 dB",
                   "NORMAL" if 0.6 < lin[0] < 1.0 else "PERINGATAN",
                   "analogRead mentah vs analogReadMilliVolts (terkalibrasi eFuse) - pakai mV")
        us, ohm = gsr_us(G.mv.values, vopen)
        G["gsr_us"], G["gsr_ohm"] = us, ohm
        plot_gsr(figdir, G, vopen)

    # ===== Evidence long CSV =====
    if write_long:
        write_evidence_long(sdir, dfs, boot, info, marks, out_rows, ref, fd)
    write_wide(sdir, dfs)
    report(sdir, meta, fd, tdf, hr_table, bootd, regs, info, dfs, vopen, tables)
    for name, t in tables.items():
        fn = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:60]
        t.to_csv(os.path.join(sdir, "table_%s.csv" % fn), index=False, float_format="%.4g")
    with open(os.path.join(sdir, "findings.json"), "w", encoding="utf-8") as f:
        json.dump({"session": meta.get("session", os.path.basename(sdir)), "reference": ref,
                   "verdict": {m: fd.verdict(m) for m in MODULES},
                   "hr_methods": hr_table, "findings": fd.items}, f, indent=2, ensure_ascii=False, default=str)
    print("Selesai:", os.path.join(sdir, "REPORT.md"))


# ---------------- Protokol firmware teman (suaka_sensor_ai, SUAKA_SERIAL_MONITOR=1) ----------------
def parse_friend_line(line, store):
    """'@BEAT t=123 ir=.. bpm=..' -> store['BEAT'].append({...}). Nilai numerik dikonversi."""
    tag, _, rest = line[1:].partition(" ")
    row = {}
    for tok in rest.split():
        k, eq, v = tok.partition("=")
        if not eq:
            continue
        try:
            row[k] = float(v)
        except ValueError:
            row[k] = np.nan if v in ("na", "nan") else v
    store.setdefault(tag, []).append(row)


def analyze_friend_protocol(fr, fd, tables, figdir):
    if not fr or not fr.get("S"):
        return
    S = pd.DataFrame(fr["S"]).dropna(subset=["t", "ir"]).sort_values("t")
    B = pd.DataFrame(fr.get("BEAT", []))
    Wn = pd.DataFrame(fr.get("WIN", []))
    R = pd.DataFrame(fr.get("RAW", []))
    cfg = fr.get("CFG", [{}])[-1]
    mod = "Firmware teman"
    dt = np.diff(S.t.values)
    fs = 1000.0 / np.median(dt) if len(dt) else np.nan
    gaps = int(np.sum(dt > 3 * np.median(dt))) if len(dt) else 0
    fd.add(mod, "Laju @S (setelah decimasi /%d)" % 4, fs, "≈ 25 Hz (100 sps / 4)",
           "NORMAL" if abs(fs - 25) < 2 else "PERINGATAN", "@S hanya tiap 4 sampel; gap = baris terbuang (dbg_drop)")
    fd.add(mod, "Gap @S (> 3x dt median)", gaps, "0", "NORMAL" if gaps == 0 else "PERINGATAN")
    if len(R) and "eff_rate_hz" in R:
        er = R.eff_rate_hz.median()
        fd.add(mod, "Laju PPG efektif (@RAW eff_rate_hz)", er, "≈100 (setup 400 sps/avg4); @CFG menulis ir_rate_hz=%s"
               % cfg.get("ir_rate_hz", "?"), "NORMAL" if abs(er - 100) < 10 else "PERINGATAN",
               "Bandingkan dengan klaim @CFG")
        if "dbg_drop" in R:
            fd.add(mod, "Baris debug terbuang (dbg_drop akhir)", R.dbg_drop.max(), "0",
                   "NORMAL" if R.dbg_drop.max() == 0 else "PERINGATAN")
    if len(B) and "bpm" in B:
        acc = B[B.get("accepted") == 1] if "accepted" in B else B
        bpm = acc.bpm.dropna()
        if len(bpm):
            fd.add(mod, "@BEAT diterima: median / mean bpm", "%.1f / %.1f (n=%d)" % (bpm.median(), bpm.mean(), len(bpm)),
                   "median ≈ smartwatch", "NORMAL")
            fd.add(mod, "@BEAT ≥ 140 bpm", float((bpm >= 140).mean()), "< 0.02",
                   "NORMAL" if (bpm >= 140).mean() < 0.02 else "BERMASALAH", "Detak palsu checkForBeat")
        else:
            fd.add(mod, "@BEAT diterima", 0, "> 0", "BERMASALAH", "Kalibrasi tidak akan pernah valid")
    # window: pakai @WIN kalau ada, kalau tidak potongan 60 s
    wins = []
    if len(Wn) and "t_start" in Wn:
        wins = [(r.t_start, r.t_end, r.get("hr", np.nan)) for _, r in Wn.iterrows()]
    else:
        t0, t1 = S.t.min(), S.t.max()
        wins = [(a, a + 60000, np.nan) for a in np.arange(t0, t1 - 60000 + 1, 60000)]
    rows = []
    for a, b, hr_dev in wins:
        s = S[(S.t >= a) & (S.t <= b)]
        if len(s) < fs * 20:
            continue
        tu = np.arange(s.t.min(), s.t.max(), 1000.0 / fs)
        ir = np.interp(tu, s.t.values, s.ir.values)
        bb = B[(B.t >= a) & (B.t <= b)] if len(B) and "t" in B else B
        bpm = bb.bpm.dropna() if len(bb) and "bpm" in bb else pd.Series(dtype=float)
        rob, acr = hr_robust(ir, fs), hr_autocorr(ir, fs)
        q = signal_quality(ir, fs=fs)
        rows.append({"t_start_s": a / 1000, "hr_device_@WIN": hr_dev,
                     "hr_mean_@BEAT": bpm.mean() if len(bpm) else np.nan,
                     "hr_median_@BEAT": bpm.median() if len(bpm) else np.nan,
                     "hr_robust_dari_@S": rob["hr"] if rob else np.nan,
                     "hr_autocorr_dari_@S": acr["hr"] if acr else np.nan,
                     "kualitas": q["label"], "finger_frac": float((s.ir >= 50000).mean())})
    if rows:
        t = pd.DataFrame(rows)
        tables["Firmware teman: HR device vs rujukan dari @S"] = t
        dev = t["hr_device_@WIN"].where(t["hr_device_@WIN"].notna(), t["hr_mean_@BEAT"])
        refv = t[["hr_robust_dari_@S", "hr_autocorr_dari_@S"]].mean(axis=1)
        e = (dev - refv)
        if e.notna().any():
            fd.add(mod, "Bias HR device vs rujukan (bpm, median)", float(e.median()), "|bias| ≤ 5",
                   "NORMAL" if abs(e.median()) <= 5 else ("PERINGATAN" if abs(e.median()) <= 10 else "BERMASALAH"))
        fig, ax = plt.subplots(figsize=(11, 4))
        if len(B) and "bpm" in B:
            ax.plot(B.t / 1000, B.bpm, ".", ms=3, color="#eb6834", label="@BEAT bpm")
        ax.plot(t.t_start_s + 30, refv, "s-", color="#1baf7a", label="rujukan dari @S")
        ax.plot(t.t_start_s + 30, dev, "o-", color="#d03b3b", label="HR device")
        ax.set_ylim(30, 240)
        ax.legend(fontsize=7, frameon=False)
        _style(ax, "Firmware teman: per detak vs rujukan", "bpm")
        fig.tight_layout()
        fig.savefig(os.path.join(figdir, "firmware_teman.png"), dpi=110)
        plt.close(fig)


# ---------------- Import CSV suaka_hw_logger ----------------
def is_hwlogger_csv(path):
    if not path.lower().endswith(".csv"):
        return False
    with open(path, encoding="utf-8", errors="replace") as f:
        return f.readline().startswith("host_time,t_ms,ir,red")


def import_hwlogger_csv(path):
    """CSV GUI suaka_hw_logger (100 Hz, sensor lambat ditahan) -> frame mentah setara protokol evidence.
    Hanya kolom yang benar-benar ada yang diisi; register INA/status/pin = NaN (tidak direkam logger)."""
    d = pd.read_csv(path)
    n = len(d)
    t_us = (d.t_ms.values - d.t_ms.values[0]) * 1000.0
    ht = d.host_time.values
    fing = pd.Series(d.ir.values).rolling(100, center=True, min_periods=1).median().values > 50000
    # blok kontinu
    blocks, s0 = [], 0
    for i in range(1, n + 1):
        if i == n or fing[i] != fing[s0]:
            blocks.append((s0, i, bool(fing[s0])))
            s0 = i
    phase = np.array(["transisi"] * n, dtype=object)
    fb = [b for b in blocks if b[2] and (b[1] - b[0]) >= 2000]
    nb = [b for b in blocks if not b[2] and (b[1] - b[0]) >= 2000]
    longest = max(fb, key=lambda b: b[1] - b[0]) if fb else None
    names, k = [], 1
    for b in sorted(fb + nb):
        if b[2]:
            nm = "finger" if b == longest else "finger_b%d" % k
            k += b != longest
        else:
            nm = "nocontact_b%d" % (len(names) + 1)
        phase[b[0]:b[1]] = nm
        names.append({"name": nm, "duration_s": (b[1] - b[0]) / 100.0, "cfg": "logger"})

    def frame(key, idx, cols):
        df = pd.DataFrame({"host_time": ht[idx], "phase": phase[idx], "t": t_us[idx]})
        for c, v in cols.items():
            df[c] = v
        return df[["host_time", "phase"] + COLS[key]]

    all_i = np.arange(n)
    dfs = {k: pd.DataFrame(columns=["host_time", "phase"] + v) for k, v in COLS.items()}
    dfs["F"] = frame("F", all_i, {"seq": all_i, "red": d.red.values, "ir": d.ir.values, "wr": 0, "ovf": 0,
                                  "rd": 0, "k": 0})
    dfs["M"] = frame("M", all_i, {"ax": np.round(d.ax.values * 16384), "ay": np.round(d.ay.values * 16384),
                                  "az": np.round(d.az.values * 16384), "tmp": np.nan,
                                  "gx": np.round(d.gx.values * 131), "gy": np.round(d.gy.values * 131),
                                  "gz": np.round(d.gz.values * 131), "ok": 1, "dur_us": np.nan})
    ti = all_i[::25]
    st = np.clip(np.round((d.temp_c.values[ti] + 45) / 175 * 65535), 0, 65535).astype(int)
    srh = np.clip(np.round(d.rh.values[ti] / 100 * 65535), 0, 65535).astype(int)
    hexs = []
    for a, b in zip(st, srh):
        ba, bb = [a >> 8, a & 255], [b >> 8, b & 255]
        hexs.append("%02X%02X%02X%02X%02X%02X" % (ba[0], ba[1], sht_crc(ba), bb[0], bb[1], sht_crc(bb)))
    dfs["T"] = frame("T", ti, {"hex": hexs, "ok": 1, "dur_us": np.nan})
    pi_ = all_i[::10]
    sh = np.round(d.shunt_mv.values[pi_] / 0.01).astype(int) & 0xFFFF
    bus = (np.round(d.vbus_v.values[pi_] / 0.004).astype(int) << 3)
    dfs["P"] = frame("P", pi_, {"ack": np.nan, "cfg": np.nan, "shunt": sh, "bus": bus, "power": np.nan,
                                "current": np.nan, "cal": np.nan, "dur_us": np.nan})
    gi = all_i[::2]
    dfs["G"] = frame("G", gi, {"raw": np.nan, "raw_min": np.nan, "raw_max": np.nan, "mv": d.gsr_mv.values[gi],
                               "mv_min": np.nan, "mv_max": np.nan})
    dfs["Q"] = frame("Q", pi_, {"sda": np.nan, "scl": np.nan, "motor": d.motor.values[pi_], "heap": np.nan,
                                "chip_c": np.nan, "loop_max_us": np.nan, "i2c_err": np.nan, "overrun": np.nan})
    for k in dfs:
        for c in dfs[k].columns:
            if c not in ("phase", "hex", "mod", "name"):
                dfs[k][c] = pd.to_numeric(dfs[k][c], errors="coerce")
    return dfs, {"phases": names, "refs": [], "friend": {}, "source": "hw_logger_csv"}


# ---------------- Tulis CSV ----------------
def write_evidence_long(sdir, dfs, boot, info, marks, out_rows, ref, fd):
    """Satu CSV berisi semua tahap: pin -> raw -> converted -> output (+diag/timing/ref)."""
    spec = {
        "F": ("MAX30102", [("raw", "red", "count"), ("raw", "ir", "count"), ("raw", "seq", "#"),
                           ("diag", "wr", "ptr"), ("diag", "rd", "ptr"), ("diag", "ovf", "count"),
                           ("converted", "red_nA", "nA"), ("converted", "ir_nA", "nA")]),
        "X": ("MAX30102", [("raw", "ti", "reg"), ("raw", "tf", "reg"), ("raw", "int1", "reg"),
                           ("converted", "max_die_c", "°C"), ("diag", "alc_ovf", "flag")]),
        "M": ("MPU6050", [("raw", c, "LSB") for c in ("ax", "ay", "az", "tmp", "gx", "gy", "gz")]
              + [("converted", c + "_g", "g") for c in ("ax", "ay", "az")]
              + [("converted", c + "_dps", "°/s") for c in ("gx", "gy", "gz")]
              + [("converted", "die_c", "°C"), ("output", "a_mag_g", "g"), ("output", "pitch_deg", "°"),
                 ("output", "roll_deg", "°"), ("timing", "dur_us", "us")]),
        "T": ("SHT31", [("raw", "st_raw", "tick"), ("raw", "srh_raw", "tick"), ("diag", "crc_t_ok", "bool"),
                        ("diag", "crc_rh_ok", "bool"), ("output", "temp_c", "°C"), ("output", "rh_pct", "%"),
                        ("output", "dewpoint_c", "°C"), ("timing", "dur_us", "us")]),
        "U": ("SHT31", [("raw", "status", "reg")]),
        "P": ("INA219", [("diag", "ack", "bool"), ("raw", "cfg", "reg"), ("raw", "shunt", "reg"),
                         ("raw", "bus", "reg"), ("raw", "power", "reg"), ("raw", "current", "reg"),
                         ("raw", "cal", "reg"), ("converted", "shunt_mV", "mV"), ("converted", "bus_V", "V"),
                         ("diag", "cnvr", "flag"), ("diag", "ovf", "flag"), ("diag", "cfg_is_reset", "bool"),
                         ("output", "i_mA", "mA"), ("output", "p_mW", "mW"), ("output", "soc_v_pct", "%"),
                         ("timing", "dur_us", "us")]),
        "G": ("GSR", [("pin", "raw", "adc"), ("pin", "raw_min", "adc"), ("pin", "raw_max", "adc"),
                      ("pin", "mv", "mV"), ("pin", "mv_min", "mV"), ("pin", "mv_max", "mV"),
                      ("output", "gsr_ohm", "ohm"), ("output", "gsr_us", "µS")]),
        "Q": ("ESP32S3", [("pin", "sda", "level"), ("pin", "scl", "level"), ("pin", "motor", "level"),
                          ("diag", "heap", "B"), ("diag", "chip_c", "°C"), ("timing", "loop_max_us", "us"),
                          ("diag", "i2c_err", "count"), ("diag", "overrun", "count")]),
    }
    frames = []
    for k, (mod, chans) in spec.items():
        df = dfs[k]
        if not len(df):
            continue
        for stage, col, unit in chans:
            if col not in df:
                continue
            frames.append(pd.DataFrame({"host_time": df.host_time, "dev_t_s": df.dev_t_s, "phase": df.phase,
                                        "module": mod, "stage": stage, "channel": col,
                                        "value": df[col].astype(float), "unit": unit, "note": ""}))
    E = dfs["E"]
    if len(E):
        frames.append(pd.DataFrame({"host_time": E.host_time, "dev_t_s": E.dev_t_s, "phase": E.phase,
                                    "module": E["mod"], "stage": "diag", "channel": "i2c_error_code",
                                    "value": E.code.astype(float), "unit": "code",
                                    "note": "2=NACK addr 3=NACK data 4=other 5=timeout 99=byte kurang"}))
    extra = []
    for ht, ph, b in boot:
        extra.append((ht, np.nan, ph, "BOOT", "pin" if b[0] == "PIN" else "diag", b[0] + ":" + ":".join(b[1:-1]),
                      pd.to_numeric(b[-1], errors="coerce"), "", ",".join(b)))
    for ht, ph, msg in info:
        extra.append((ht, np.nan, ph, "INFO", "diag", "info", np.nan, "", msg))
    for ht, ph, msg in marks:
        extra.append((ht, np.nan, ph, "LOGGER", "diag", "marker", np.nan, "", msg))
    for k, v in ref.items():
        extra.append((np.nan, np.nan, "ref", "REFERENCE", "ref", k,
                      float(np.mean(v)) if isinstance(v, list) else pd.to_numeric(v, errors="coerce"), "",
                      json.dumps(v, ensure_ascii=False)))
    extra += out_rows
    cols = ["host_time", "dev_t_s", "phase", "module", "stage", "channel", "value", "unit", "note"]
    frames.append(pd.DataFrame(extra, columns=cols))
    long = pd.concat(frames, ignore_index=True).sort_values(["dev_t_s", "module"], na_position="first", kind="stable")
    path = os.path.join(sdir, "evidence_long.csv")
    long.to_csv(path, index=False, float_format="%.6g", encoding="utf-8")
    print("evidence_long.csv: %d baris" % len(long))


def write_wide(sdir, dfs):
    wdir = os.path.join(sdir, "wide")
    os.makedirs(wdir, exist_ok=True)
    names = {"F": "max30102_fifo", "X": "max30102_slow", "M": "mpu6050", "T": "sht31", "U": "sht31_status",
             "P": "ina219", "G": "gsr", "Q": "esp32_health_pins", "E": "i2c_errors", "L": "max30102_led",
             "K": "segments", "W": "smartwatch_hr"}
    for k, df in dfs.items():
        if len(df):
            df.to_csv(os.path.join(wdir, names[k] + ".csv"), index=False, float_format="%.6g")


# ---------------- Gambar ----------------
def _style(ax, title, unit):
    ax.set_title(title, loc="left", fontsize=9)
    ax.set_ylabel(unit, fontsize=8)
    ax.grid(True, color="#e4e3df", lw=0.6)
    for s in ax.spines.values():
        s.set_visible(False)
    ax.tick_params(labelsize=7, length=0)


def plot_ppg(figdir, d, pipe, rob, spec, ref, fr=None, ph="finger", wv=None):
    fig, axs = plt.subplots(4, 1, figsize=(11, 11))
    t0 = d.dev_t_s.values[0]
    t = d.dev_t_s.values - t0
    axs[0].plot(t, d.ir.values, color="#2a78d6", lw=0.8, label="IR")
    axs[0].plot(t, d.red.values, color="#d03b3b", lw=0.8, label="Red")
    axs[0].legend(fontsize=7, frameon=False)
    _style(axs[0], "MAX30102 mentah (fase %s)" % ph, "count")
    # bpm per detak firmware teman vs rujukan bergulir vs smartwatch
    if fr:
        axs[1].plot(fr["t"] / 1000.0 - t0, fr["bpm"], ".", ms=4, color="#eb6834",
                    label="firmware teman per detak (%.0f%% ≥140)" % (100 * fr["frac_ge140"]))
    if rob:
        pk_t = rob["t"][rob["peaks"]]
        if len(pk_t) > 2:
            rr = np.diff(pk_t)
            axs[1].plot(pk_t[1:], 60.0 / rr, "-", lw=1, color="#1baf7a", label="rujukan robust per detak")
    if wv is not None and len(wv):
        axs[1].plot(wv.dev_t_s.values - t0, wv.bpm.values, "s", ms=7, color="#0ca30c", label="smartwatch (diketik)")
    elif np.isfinite(ref):
        axs[1].axhline(ref, color="#0ca30c", lw=1.5, label="smartwatch %.1f" % ref)
    axs[1].set_ylim(30, 240)
    axs[1].legend(fontsize=7, frameon=False, ncol=2)
    _style(axs[1], "HR per detak", "bpm")
    if pipe:
        m = pipe["t"] < 15
        axs[2].plot(pipe["t"][m], pipe["y"][m], color="#eb6834", lw=0.9)
        pk = pipe["peaks"][pipe["t"][pipe["peaks"]] < 15]
        axs[2].plot(pipe["t"][pk], pipe["y"][pk], "v", color="#0b0b0b", ms=5)
        _style(axs[2], "Pipeline firmware AI (BPF 0.5-8 Hz, find_peaks distance) -> %.1f bpm, 15 s pertama"
               % pipe["hr"], "a.u.")
    if rob:
        m = rob["t"] < 15
        axs[3].plot(rob["t"][m], rob["y"][m], color="#1baf7a", lw=0.9)
        pk = rob["peaks"][rob["t"][rob["peaks"]] < 15]
        axs[3].plot(rob["t"][pk], rob["y"][pk], "v", color="#0b0b0b", ms=5)
        _style(axs[3], "Rujukan robust (BPF 0.7-3.5 Hz + prominence) -> %.1f bpm" % rob["hr"], "a.u.")
    axs[3].set_xlabel("detik", fontsize=8)
    fig.tight_layout()
    fig.savefig(os.path.join(figdir, "ppg_%s.png" % ph), dpi=110)
    plt.close(fig)


def plot_mpu(figdir, M):
    fig, axs = plt.subplots(3, 1, figsize=(11, 7), sharex=True)
    t = M.dev_t_s
    for i, c in enumerate(("ax_g", "ay_g", "az_g")):
        axs[0].plot(t, M[c], lw=0.7, color=["#2a78d6", "#eb6834", "#1baf7a"][i], label=c)
    axs[0].legend(fontsize=7, frameon=False, ncol=3)
    _style(axs[0], "Akselerometer", "g")
    axs[1].plot(t, M.a_mag_g, lw=0.7, color="#0b0b0b")
    axs[1].axhline(1, color="#0ca30c", ls="--", lw=1)
    _style(axs[1], "|a| (garis hijau = 1 g ideal)", "g")
    for i, c in enumerate(("gx_dps", "gy_dps", "gz_dps")):
        axs[2].plot(t, M[c], lw=0.7, color=["#2a78d6", "#eb6834", "#1baf7a"][i], label=c)
    axs[2].legend(fontsize=7, frameon=False, ncol=3)
    _style(axs[2], "Giroskop (seharusnya ≈0 saat diam)", "°/s")
    axs[2].set_xlabel("detik", fontsize=8)
    fig.tight_layout()
    fig.savefig(os.path.join(figdir, "mpu6050.png"), dpi=110)
    plt.close(fig)


def plot_sht(figdir, T, M, Q):
    fig, axs = plt.subplots(2, 1, figsize=(11, 6), sharex=True)
    axs[0].plot(T.dev_t_s, T.temp_c, color="#eb6834", lw=1.2, label="SHT31")
    if len(M):
        axs[0].plot(M.dev_t_s, M.die_c, color="#8a8984", lw=0.6, label="die MPU6050")
    if len(Q):
        axs[0].plot(Q.dev_t_s, Q.chip_c, color="#d03b3b", lw=0.6, label="chip ESP32-S3")
    axs[0].legend(fontsize=7, frameon=False)
    _style(axs[0], "Suhu: SHT31 vs sensor suhu internal di PCB", "°C")
    axs[1].plot(T.dev_t_s, T.rh_pct, color="#2a78d6", lw=1.2)
    _style(axs[1], "Kelembapan SHT31", "%RH")
    axs[1].set_xlabel("detik", fontsize=8)
    fig.tight_layout()
    fig.savefig(os.path.join(figdir, "sht31.png"), dpi=110)
    plt.close(fig)


def plot_ina(figdir, P, Q):
    fig, axs = plt.subplots(4, 1, figsize=(11, 8), sharex=True)
    axs[0].plot(P.dev_t_s, P.bus_V, color="#2a78d6", lw=1)
    _style(axs[0], "Tegangan bus (VIN- ke GND)", "V")
    axs[1].plot(P.dev_t_s, P.i_mA, color="#eb6834", lw=1, label="arus dari shunt")
    if len(Q):
        ax2 = axs[1]
        ax2.fill_between(Q.dev_t_s, 0, Q.motor * max(1, np.nanmax(np.abs(P.i_mA.fillna(0))) or 1),
                         color="#1baf7a", alpha=0.2, step="post", label="motor ON")
    axs[1].legend(fontsize=7, frameon=False)
    _style(axs[1], "Arus (shunt/0.1 Ω)", "mA")
    axs[2].plot(P.dev_t_s, P.cfg, ".", color="#0b0b0b", ms=2)
    axs[2].axhline(INA_CFG_WRITTEN, color="#0ca30c", ls="--", lw=1)
    axs[2].axhline(INA_CFG_RESET, color="#d03b3b", ls="--", lw=1)
    _style(axs[2], "Register CONFIG (hijau 0x0B9F ditulis, merah 0x399F = chip reset, -1 = gagal baca)", "nilai")
    axs[3].plot(P.dev_t_s, P.ack, ".", color="#d03b3b", ms=2)
    _style(axs[3], "ACK alamat 0x40", "1=ACK")
    axs[3].set_xlabel("detik", fontsize=8)
    fig.tight_layout()
    fig.savefig(os.path.join(figdir, "ina219.png"), dpi=110)
    plt.close(fig)


def plot_gsr(figdir, G, vopen):
    fig, axs = plt.subplots(2, 1, figsize=(11, 6), sharex=True)
    axs[0].plot(G.dev_t_s, G.mv, color="#2a78d6", lw=0.8)
    if np.isfinite(vopen):
        axs[0].axhline(vopen, color="#d03b3b", ls="--", lw=1, label="V_open %.0f mV" % vopen)
        axs[0].legend(fontsize=7, frameon=False)
    _style(axs[0], "Output GSR di pin D0", "mV")
    axs[1].plot(G.dev_t_s, G.gsr_us, color="#1baf7a", lw=0.8)
    _style(axs[1], "Konduktansi kulit", "µS")
    axs[1].set_xlabel("detik", fontsize=8)
    fig.tight_layout()
    fig.savefig(os.path.join(figdir, "gsr.png"), dpi=110)
    plt.close(fig)


# ---------------- REPORT.md ----------------
def md_table(df):
    cols = list(df.columns)
    out = ["| " + " | ".join(cols) + " |", "|" + "---|" * len(cols)]
    for _, r in df.iterrows():
        out.append("| " + " | ".join(fmt(r[c], 2) for c in cols) + " |")
    return "\n".join(out)


MODULES = ["I2C bus", "Transfer", "Timing", "Firmware", "MAX30102", "Firmware teman", "MPU6050", "SHT31",
           "INA219", "GSR"]


def report(sdir, meta, fd, tdf, hr_table, bootd, regs, info, dfs, vopen, tables=None):
    L = []
    L.append("# Laporan bukti sensor SUAKA - sesi `%s`\n" % meta.get("session", os.path.basename(sdir)))
    L.append("Dibuat otomatis oleh `sensor_evidence_lab/tools/analyze_evidence.py`. Data mentah: `raw_serial.tsv`; "
             "semua tahap (pin → raw → converted → output) ada di `evidence_long.csv`.\n")
    L.append("- Mulai: %s, port %s" % (meta.get("start", "?"), meta.get("port", "?")))
    L.append("- Fase: " + ", ".join("%s (%gs)" % (p["name"], p["duration_s"]) for p in meta.get("phases", [])))
    L.append("- Referensi: `%s`" % json.dumps(meta.get("reference", {}), ensure_ascii=False))
    if meta.get("notes"):
        L.append("- Catatan: %s" % meta["notes"])
    L.append("\n## Ringkasan verdict\n")
    L.append("| Modul | Verdict |\n|---|---|")
    for m in MODULES:
        L.append("| %s | **%s** |" % (m, fd.verdict(m)))
    if hr_table:
        L.append("\n## Heart rate: perbandingan metode per fase\n")
        L.append("Rujukan = robust & autocorr. Kualitas dari skor autokorelasi (lihat hr_methods.py). "
                 "HR fase berkualitas 'buruk' jangan dipakai.\n")
        L.append("| Fase | Kualitas | Metode | HR (bpm) | Jumlah detak | Smartwatch | Error |\n|---|---|---|---|---|---|---|")
        for r in hr_table:
            L.append("| %s | %s | %s | %s | %s | %s | %s |" % (r["phase"], r.get("quality", "-"), r["method"],
                     fmt(r["hr_bpm"], 1), fmt(r["n_peaks"], 0), fmt(r["ref_bpm"], 1), fmt(r["error_bpm"], 1)))
    for name, t in (tables or {}).items():
        L.append("\n## %s\n" % name)
        L.append(md_table(t))
    L.append("\n## Semua cek\n")
    L.append("| Modul | Cek | Nilai | Ekspektasi | Verdict | Penjelasan |\n|---|---|---|---|---|---|")
    for i in fd.items:
        L.append("| %s | %s | %s | %s | %s | %s |" % (i["module"], i["check"], fmt(i["value"]), i["expected"],
                                                     i["verdict"], i["explanation"]))
    L.append("\n## Diagnosa boot (level pin & register)\n")
    L.append("| Pin | GPIO | level (no pull) | level (pulldown int.) | mV |\n|---|---|---|---|---|")
    for p in bootd["pins"][-3:]:
        L.append("| " + " | ".join(p) + " |")
    L.append("\nScan I2C (alamat ACK / error non-NACK): `%s`\n" % bootd["scan"][-10:])
    L.append("| Modul | Register | Nilai |\n|---|---|---|")
    for (mod, r), v in regs.items():
        L.append("| %s | %s | %s |" % (mod, r, ("0x%04X (%d)" % (v, v)) if isinstance(v, int) and v >= 0 else v))
    if bootd["inaidle"]:
        L.append("\nUji idle INA219 (tulis CONFIG 0x0B9F, diam N ms, cek ACK & CONFIG):\n")
        L.append("| idle ms | write ok | ACK | CONFIG |\n|---|---|---|---|")
        for ms, w, a, c in bootd["inaidle"][-8:]:
            L.append("| %d | %d | %d | %s |" % (ms, w, a, ("0x%04X" % c) if c >= 0 else "gagal"))
    if bootd["gsr"]:
        L.append("\nGSR saat boot (200 sampel): mean ADC %.1f, std %.2f, min %d, max %d, %.1f mV" % tuple(bootd["gsr"]))
    if len(tdf):
        L.append("\n## Kontinuitas / timing stream\n")
        L.append(md_table(tdf))
    L.append("\n## Gambar\n")
    for f in sorted(glob.glob(os.path.join(sdir, "figs", "*.png"))):
        b = os.path.basename(f)
        L.append("![%s](figs/%s)\n" % (b[:-4], b))
    L.append("\n## Log info dari device\n")
    for ht, ph, msg in info[-40:]:
        L.append("- `[%s] %s`" % (ph, msg))
    with open(os.path.join(sdir, "REPORT.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("source", nargs="?", help="folder sesi ATAU file logs/device-monitor-*.log "
                    "(kosong = log pio terbaru di sensor_evidence_lab/)")
    ap.add_argument("--no-long", action="store_true")
    ap.add_argument("--long", action="store_true", help="paksa tulis evidence_long.csv untuk CSV hw_logger")
    a = ap.parse_args()
    src = a.source or latest_pio_log()
    if not src:
        sys.exit("Tidak ada log. Beri path log pio atau folder sesi.")
    print("Sumber:", src)
    analyze(src, write_long=not a.no_long, force_long=a.long)
