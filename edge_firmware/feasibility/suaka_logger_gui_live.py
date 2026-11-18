"""
SUAKA hardware logger GUI.

Pasangan firmware: suaka_hw_logger/src/main.cpp (XIAO ESP32S3).
Menampilkan status tiap modul, grafik live semua sensor, dan menyimpan log CSV.

Jalankan:  python suaka_logger_gui.py
Butuh:     pyserial, matplotlib, numpy (tkinter bawaan Python)
"""

import csv
import os
import queue
import threading
import time
from collections import deque
from datetime import datetime

import numpy as np
import serial
import serial.tools.list_ports
import tkinter as tk
from tkinter import ttk, messagebox

import matplotlib
matplotlib.use("TkAgg")
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
from matplotlib.figure import Figure

from demo_common import extract_hr

BAUD = 115200
FS = 100                      # Hz, laju baris D dari firmware
MAX_WINDOW_S = 60
REDRAW_MS = 150
LOG_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "logs")

DEFAULT_COLS = ["t_ms", "ir", "red", "ax", "ay", "az", "gx", "gy", "gz", "gsr_mv",
                "temp_c", "rh", "vbus_v", "shunt_mv", "i_ma", "p_mw", "motor"]
STATUS_COLS = ["t_ms", "mpu", "max", "sht", "ina", "gsr", "err_mpu", "err_max",
               "err_sht", "err_ina", "ina_retry", "overrun", "heap"]

# Palet: urutan kategori tetap (biru, oranye, aqua) + warna status yang dicadangkan
SURFACE = "#fcfcfb"
PAGE = "#f9f9f7"
INK = "#0b0b0b"
INK_2 = "#52514e"
GRID = "#e4e3df"
SERIES = ["#2a78d6", "#eb6834", "#1baf7a"]
STATUS = {"ok": "#0ca30c", "warn": "#c98500", "error": "#d03b3b", "off": "#8a8984"}
STATUS_ICON = {"ok": "● OK", "warn": "▲ PERINGATAN", "error": "✖ ERROR",
               "off": "○ TIDAK ADA"}

FINGER_IR = 50000             # IR di atas ini dianggap ada jari di MAX30102


class SerialReader(threading.Thread):
    def __init__(self, port, out_q):
        super().__init__(daemon=True)
        self.port = port
        self.q = out_q
        self.stop_evt = threading.Event()
        self.ser = None
        self.tx = queue.Queue()

    def send(self, data):
        self.tx.put(data)

    def run(self):
        try:
            self.ser = serial.Serial(self.port, BAUD, timeout=0.1)
        except Exception as e:
            self.q.put(("X", "Gagal buka %s: %s" % (self.port, e)))
            return
        self.q.put(("C", self.port))
        self.ser.write(b"s")      # minta header + status (board tidak reset saat port dibuka)
        buf = b""
        while not self.stop_evt.is_set():
            try:
                while not self.tx.empty():
                    self.ser.write(self.tx.get_nowait())
                chunk = self.ser.read(4096)
            except Exception as e:
                self.q.put(("X", "Koneksi putus: %s" % e))
                break
            if not chunk:
                continue
            buf += chunk
            *lines, buf = buf.split(b"\n")
            host_t = time.time()
            for raw in lines:
                line = raw.decode(errors="replace").strip()
                if len(line) > 2 and line[1] == ",":
                    self.q.put((line[0], line[2:], host_t))
        try:
            self.ser.close()
        except Exception:
            pass
        self.q.put(("D_CLOSED", None))

    def stop(self):
        self.stop_evt.set()


class SensorCard(ttk.Frame):
    def __init__(self, parent, title, pin):
        super().__init__(parent, style="Card.TFrame", padding=(10, 6))
        top = ttk.Frame(self, style="Card.TFrame")
        top.pack(fill="x")
        ttk.Label(top, text=title, style="CardTitle.TLabel").pack(side="left")
        ttk.Label(top, text=pin, style="CardPin.TLabel").pack(side="right")
        self.status = tk.Label(self, text=STATUS_ICON["off"], fg=STATUS["off"], bg=SURFACE,
                               font=("Segoe UI", 9, "bold"), anchor="w")
        self.status.pack(fill="x")
        self.value = ttk.Label(self, text="-", style="CardValue.TLabel")
        self.value.pack(fill="x")
        self.detail = ttk.Label(self, text="", style="CardDetail.TLabel", wraplength=230)
        self.detail.pack(fill="x")

    def set(self, state, value=None, detail=None):
        self.status.config(text=STATUS_ICON[state], fg=STATUS[state])
        if value is not None:
            self.value.config(text=value)
        if detail is not None:
            self.detail.config(text=detail)


class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("SUAKA Hardware Logger")
        self.geometry("1400x880")
        self.configure(bg=PAGE)
        self._style()

        self.q = queue.Queue()
        self.reader = None
        self.cols = list(DEFAULT_COLS)
        n = FS * MAX_WINDOW_S
        self.buf = {c: deque(maxlen=n) for c in DEFAULT_COLS + ["gsr_us"]}
        self.ppg_samples = deque(maxlen=FS * 10)
        self.last = {}
        self.status = None
        self.prev_status = None
        self.last_data_host = 0
        self.hr_minute_started = time.monotonic()
        self.hr_minute_values = []
        self.rate_count = 0
        self.rate_t0 = time.time()
        self.rate_hz = 0.0
        self.csv_file = None
        self.csv_writer = None
        self.event_file = None

        self.window_s = tk.IntVar(value=10)
        self.gsr_vcc = tk.DoubleVar(value=3300.0)
        self.gsr_open = tk.DoubleVar(value=1850.0)

        self._build_toolbar()
        body = ttk.Frame(self, style="Page.TFrame")
        body.pack(fill="both", expand=True, padx=8, pady=(0, 8))
        self._build_cards(body)
        self._build_plots(body)
        self._build_log()

        self.refresh_ports()
        self.after(50, self.poll_queue)
        self.after(REDRAW_MS, self.redraw)
        self.after(1000, self.update_health)
        self.protocol("WM_DELETE_WINDOW", self.on_close)

    # ---------------- UI ----------------
    def _style(self):
        s = ttk.Style(self)
        s.theme_use("clam")
        s.configure("Page.TFrame", background=PAGE)
        s.configure("Card.TFrame", background=SURFACE, relief="solid", borderwidth=1)
        s.configure("TLabel", background=PAGE, foreground=INK)
        s.configure("CardTitle.TLabel", background=SURFACE, foreground=INK, font=("Segoe UI", 10, "bold"))
        s.configure("CardPin.TLabel", background=SURFACE, foreground=INK_2, font=("Segoe UI", 8))
        s.configure("CardValue.TLabel", background=SURFACE, foreground=INK, font=("Consolas", 9))
        s.configure("CardDetail.TLabel", background=SURFACE, foreground=INK_2, font=("Segoe UI", 8))

    def _build_toolbar(self):
        bar = ttk.Frame(self, style="Page.TFrame", padding=(8, 8))
        bar.pack(fill="x")
        ttk.Label(bar, text="Port").pack(side="left")
        self.port_cb = ttk.Combobox(bar, width=28, state="readonly")
        self.port_cb.pack(side="left", padx=4)
        ttk.Button(bar, text="↻", width=3, command=self.refresh_ports).pack(side="left")
        self.conn_btn = ttk.Button(bar, text="Connect", command=self.toggle_connect)
        self.conn_btn.pack(side="left", padx=(6, 14))

        self.rec_btn = ttk.Button(bar, text="● Mulai rekam CSV", command=self.toggle_record)
        self.rec_btn.pack(side="left")
        self.rec_lbl = ttk.Label(bar, text="", foreground=INK_2)
        self.rec_lbl.pack(side="left", padx=6)

        ttk.Separator(bar, orient="vertical").pack(side="left", fill="y", padx=10)
        ttk.Label(bar, text="Motor (D8)").pack(side="left")
        ttk.Button(bar, text="Pulse 0.5 s", command=lambda: self.send(b"m")).pack(side="left", padx=2)
        ttk.Button(bar, text="ON", width=5, command=lambda: self.send(b"1")).pack(side="left", padx=2)
        ttk.Button(bar, text="OFF", width=5, command=lambda: self.send(b"0")).pack(side="left", padx=2)
        ttk.Button(bar, text="Deteksi ulang sensor", command=lambda: self.send(b"r")).pack(side="left", padx=(10, 2))

        ttk.Label(bar, text="Jendela").pack(side="left", padx=(14, 2))
        for w in (10, 30, 60):
            ttk.Radiobutton(bar, text="%d s" % w, value=w, variable=self.window_s).pack(side="left")

    def _build_cards(self, body):
        side = ttk.Frame(body, style="Page.TFrame", width=260)
        side.pack(side="left", fill="y", padx=(0, 8))
        side.pack_propagate(False)
        self.cards = {
            "link": SensorCard(side, "Koneksi ESP32-S3", "USB CDC"),
            "hr": SensorCard(side, "Denyut jantung", "MAX30102 PPG"),
            "mpu": SensorCard(side, "MPU6050 (GY-521)", "I2C 0x68"),
            "max": SensorCard(side, "MAX30102 PPG", "I2C 0x57"),
            "sht": SensorCard(side, "GY-SHT31", "I2C 0x44"),
            "ina": SensorCard(side, "INA219", "I2C 0x40"),
            "gsr": SensorCard(side, "Grove GSR", "D0 / GPIO1"),
            "motor": SensorCard(side, "Driver motor", "D8 / GPIO7"),
        }
        for c in self.cards.values():
            c.pack(fill="x", pady=3)

        cal = ttk.Frame(side, style="Card.TFrame", padding=(10, 6))
        cal.pack(fill="x", pady=3)
        ttk.Label(cal, text="Kalibrasi GSR", style="CardTitle.TLabel").grid(row=0, column=0, columnspan=2, sticky="w")
        ttk.Label(cal, text="Vcc GSR (mV)", style="CardDetail.TLabel").grid(row=1, column=0, sticky="w")
        ttk.Entry(cal, textvariable=self.gsr_vcc, width=8).grid(row=1, column=1, sticky="e")
        ttk.Label(cal, text="V open (mV)", style="CardDetail.TLabel").grid(row=2, column=0, sticky="w")
        ttk.Entry(cal, textvariable=self.gsr_open, width=8).grid(row=2, column=1, sticky="e")
        ttk.Button(cal, text="Ambil V open (lepas elektroda)", command=self.calibrate_gsr).grid(
            row=3, column=0, columnspan=2, sticky="ew", pady=(4, 0))
        cal.columnconfigure(0, weight=1)

    def _build_plots(self, body):
        frame = ttk.Frame(body, style="Page.TFrame")
        frame.pack(side="left", fill="both", expand=True)
        self.fig = Figure(figsize=(10, 7), dpi=90, facecolor=SURFACE)
        self.fig.subplots_adjust(left=0.07, right=0.985, top=0.95, bottom=0.07, hspace=0.55, wspace=0.18)
        # (judul, [(kolom, label)], satuan) - satu sumbu per panel, tanpa sumbu ganda
        spec = [
            ("PPG MAX30102", [("ir", "IR"), ("red", "Red")], "count"),
            ("Akselerometer MPU6050", [("ax", "x"), ("ay", "y"), ("az", "z")], "g"),
            ("Giroskop MPU6050", [("gx", "x"), ("gy", "y"), ("gz", "z")], "°/s"),
            ("GSR (konduktansi kulit)", [("gsr_us", "GSR")], "µS"),
            ("Suhu SHT31", [("temp_c", "Suhu")], "°C"),
            ("Kelembapan SHT31", [("rh", "RH")], "%"),
            ("Tegangan bus INA219", [("vbus_v", "V bus")], "V"),
            ("Arus INA219", [("i_ma", "I")], "mA"),
        ]
        self.panels = []
        for i, (title, series, unit) in enumerate(spec):
            ax = self.fig.add_subplot(4, 2, i + 1)
            ax.set_facecolor(SURFACE)
            ax.set_title("%s  [%s]" % (title, unit), loc="left", fontsize=9, color=INK)
            ax.tick_params(labelsize=7, colors=INK_2, length=0)
            ax.grid(True, color=GRID, linewidth=0.6)
            for sp in ax.spines.values():
                sp.set_visible(False)
            lines = []
            for k, (col, label) in enumerate(series):
                (ln,) = ax.plot([], [], color=SERIES[k], linewidth=1.4, label=label)
                lines.append((col, ln))
            if len(series) > 1:
                ax.legend(loc="upper left", fontsize=7, frameon=False, ncol=len(series))
            self.panels.append((ax, lines))
        for ax, _ in self.panels[-2:]:
            ax.set_xlabel("detik (0 = sekarang)", fontsize=7, color=INK_2)
        self.canvas = FigureCanvasTkAgg(self.fig, master=frame)
        self.canvas.get_tk_widget().pack(fill="both", expand=True)

    def _build_log(self):
        self.log = tk.Text(self, height=5, bg=SURFACE, fg=INK, font=("Consolas", 8), relief="flat")
        self.log.pack(fill="x", padx=8, pady=(0, 8))

    def log_msg(self, msg):
        line = "%s  %s\n" % (datetime.now().strftime("%H:%M:%S"), msg)
        self.log.insert("end", line)
        self.log.see("end")
        if int(self.log.index("end-1c").split(".")[0]) > 400:
            self.log.delete("1.0", "100.0")
        if self.event_file:
            self.event_file.write(line)

    # ---------------- Koneksi ----------------
    def refresh_ports(self):
        ports = list(serial.tools.list_ports.comports())
        items = ["%s  %s" % (p.device, p.description) for p in ports]
        self.port_cb["values"] = items
        # VID Espressif 0x303A = USB-Serial/JTAG ESP32-S3
        pick = next((i for i, p in enumerate(ports) if p.vid == 0x303A), 0 if items else None)
        if pick is not None:
            self.port_cb.current(pick)

    def toggle_connect(self):
        if self.reader:
            self.reader.stop()
            self.reader = None
            self.conn_btn.config(text="Connect")
            return
        sel = self.port_cb.get().split()
        if not sel:
            messagebox.showwarning("Port", "Tidak ada port serial.")
            return
        self.reader = SerialReader(sel[0], self.q)
        self.reader.start()
        self.conn_btn.config(text="Disconnect")

    def send(self, data):
        if self.reader:
            self.reader.send(data)
        else:
            self.log_msg("Belum connect.")

    # ---------------- Rekam ----------------
    def toggle_record(self):
        if self.csv_file:
            self.csv_file.close()
            self.event_file.close()
            self.csv_file = self.csv_writer = self.event_file = None
            self.rec_btn.config(text="● Mulai rekam CSV")
            self.rec_lbl.config(text="")
            return
        os.makedirs(LOG_DIR, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        path = os.path.join(LOG_DIR, "suaka_%s.csv" % stamp)
        self.csv_file = open(path, "w", newline="")
        self.csv_writer = csv.writer(self.csv_file)
        self.csv_writer.writerow(["host_time"] + self.cols + ["gsr_us"])
        self.event_file = open(os.path.join(LOG_DIR, "suaka_%s_events.log" % stamp), "w")
        self.rec_btn.config(text="■ Stop rekam")
        self.rec_lbl.config(text=os.path.basename(path))
        self.log_msg("Rekam ke %s" % path)
        if self.status:
            self.log_msg("Status saat mulai: " + self.describe_status(self.status))

    # ---------------- Data ----------------
    def gsr_us(self, mv):
        vcc, vopen = self.safe_float(self.gsr_vcc, 3300), self.safe_float(self.gsr_open, 1850)
        denom = vopen - mv
        if denom <= 1:
            return 0.0
        ohm = (vcc + 2 * mv) * 10000.0 / denom   # rumus wiki Seeed Grove GSR, versi mV
        return 1e6 / ohm

    @staticmethod
    def safe_float(var, default):
        try:
            return float(var.get())
        except (tk.TclError, ValueError):
            return default

    def calibrate_gsr(self):
        v = list(self.buf["gsr_mv"])[-2 * FS:]
        if not v:
            self.log_msg("Belum ada data GSR.")
            return
        self.gsr_open.set(round(float(np.nanmean(v)), 1))
        self.log_msg("V open GSR = %.1f mV" % self.gsr_open.get())

    def poll_queue(self):
        try:
            for _ in range(5000):
                item = self.q.get_nowait()
                kind = item[0]
                if kind == "D":
                    self.on_data(item[1], item[2])
                elif kind == "S":
                    self.on_status(item[1])
                elif kind == "H":
                    self.cols = item[1].split(",")
                elif kind == "I":
                    self.log_msg(item[1])
                elif kind == "C":
                    self.ppg_samples.clear()
                    self.log_msg("Terhubung ke %s" % item[1])
                elif kind == "X":
                    self.log_msg(item[1])
                    self.reader = None
                    self.conn_btn.config(text="Connect")
        except queue.Empty:
            pass
        self.after(50, self.poll_queue)

    def on_data(self, payload, host_t):
        parts = payload.split(",")
        if len(parts) != len(self.cols):
            return
        try:
            vals = [float(p) for p in parts]
        except ValueError:
            return
        row = dict(zip(self.cols, vals))
        row["gsr_us"] = self.gsr_us(row.get("gsr_mv", 0))
        self.ppg_samples.append((row.get("t_ms", np.nan), row.get("ir", np.nan)))
        for c in self.buf:
            self.buf[c].append(row.get(c, np.nan))
        self.last = row
        self.last_data_host = host_t
        self.rate_count += 1
        if self.csv_writer:
            self.csv_writer.writerow(["%.3f" % host_t] + parts + ["%.4f" % row["gsr_us"]])
            self.csv_file.flush()

    def on_status(self, payload):
        parts = payload.split(",")
        if len(parts) != len(STATUS_COLS):
            return
        st = dict(zip(STATUS_COLS, (int(p) for p in parts)))
        self.prev_status, self.status = self.status, st
        if self.prev_status is None or st["t_ms"] < self.prev_status["t_ms"]:
            self.log_msg("Status: " + self.describe_status(st))
        elif self.event_file:
            self.event_file.write("%s  S %s\n" % (datetime.now().strftime("%H:%M:%S"), payload))

    @staticmethod
    def describe_status(st):
        names = [("mpu", "MPU6050"), ("max", "MAX30102"), ("sht", "SHT31"), ("ina", "INA219"), ("gsr", "GSR")]
        return ", ".join("%s=%s" % (n, "OK" if st[k] else "TIDAK ADA") for k, n in names)

    # ---------------- Kesehatan sensor ----------------
    def delta(self, key):
        if not self.status or not self.prev_status or self.status["t_ms"] < self.prev_status["t_ms"]:
            return 0
        return self.status[key] - self.prev_status[key]

    def update_health(self):
        now = time.time()
        dt = now - self.rate_t0
        self.rate_hz = self.rate_count / dt if dt > 0 else 0
        self.rate_count, self.rate_t0 = 0, now
        c = self.cards
        L, st = self.last, self.status
        alive = self.reader is not None and now - self.last_data_host < 2

        if not self.reader:
            c["link"].set("off", "Tidak terhubung", "")
        elif not alive:
            c["link"].set("error", "Tidak ada data", "Cek kabel / firmware suaka_hw_logger")
        else:
            state = "ok" if self.rate_hz > FS * 0.9 else "warn"
            detail = "overrun=%d  heap=%d B" % (st["overrun"], st["heap"]) if st else ""
            c["link"].set(state, "%.0f sampel/s  (target %d)" % (self.rate_hz, FS), detail)

        if st and alive:
            self.update_hr_card(now, alive)
            self.health_card("mpu", "err_mpu",
                             "a=(%.2f, %.2f, %.2f) g" % (L["ax"], L["ay"], L["az"]))
            finger = L["ir"] > FINGER_IR
            self.health_card("max", "err_max", "IR=%d  Red=%d" % (L["ir"], L["red"]),
                             "jari terdeteksi" if finger else "tidak ada jari (IR < %d)" % FINGER_IR)
            self.health_card("sht", "err_sht", "%.2f °C   %.1f %%RH" % (L["temp_c"], L["rh"]))
            retry = self.delta("ina_retry")
            ina_val = "%.3f V  %.1f mA  %.0f mW" % (L["vbus_v"], L["i_ma"], L["p_mw"])
            if st["ina"] and self.delta("err_ina") == 0 and retry > 0:
                c["ina"].set("warn", ina_val,
                             "%d retry/s: chip ter-reset saat bus idle. Cek VCC INA219 = 3V3." % retry)
            else:
                self.health_card("ina", "err_ina", ina_val,
                                 "bus 0 V: VIN- belum dapat tegangan baterai" if L["vbus_v"] < 0.5 else "")
            gsr_state = "ok" if st["gsr"] else "warn"
            c["gsr"].set(gsr_state, "%.0f mV   %.3f µS" % (L["gsr_mv"], L["gsr_us"]),
                         "" if st["gsr"] else "Output di luar rentang wajar saat boot")
            c["motor"].set("ok", "ON" if L["motor"] else "OFF",
                           "Status pin saja; getaran dicek manual (tombol Pulse)")
        else:
            self.update_hr_card(now, alive)
        self.after(1000, self.update_health)

    def update_hr_card(self, now, alive):
        self.report_hr_minute(now)
        card = self.cards["hr"]
        st = self.status
        if not self.reader or not alive:
            card.set("off", "-- bpm", "Menunggu data PPG")
            return
        if st and not st["max"]:
            card.set("off", "-- bpm", "MAX30102 tidak terdeteksi")
            return

        samples = np.asarray(self.ppg_samples, dtype=float)
        if len(samples) < 3:
            card.set("warn", "-- bpm", "Mengumpulkan sampel PPG")
            return
        timestamps, ir = samples.T
        valid = np.isfinite(timestamps) & np.isfinite(ir) & (ir >= FINGER_IR)
        if not valid[-1]:
            card.set("warn", "-- bpm", "Letakkan jari pada sensor")
            return

        last_invalid = np.flatnonzero(~valid)
        start = int(last_invalid[-1] + 1) if last_invalid.size else 0
        timestamps, ir = timestamps[start:], ir[start:]
        intervals = np.diff(timestamps)
        intervals = intervals[np.isfinite(intervals) & (intervals > 0)]
        if len(intervals) < 2:
            card.set("warn", "-- bpm", "Mengumpulkan sampel PPG")
            return
        fs = 1000.0 / float(np.median(intervals))
        if len(ir) < fs * 2:
            card.set("warn", "-- bpm", "Menunggu sinyal stabil")
            return

        result = extract_hr(ir, fs)
        if result is None or result["rr_frac"] < 0.8:
            card.set("warn", "-- bpm", "Kualitas denyut belum memadai")
            return
        card.set("ok", "%.0f bpm" % result["hr"], "Estimasi PPG real-time")
        self.hr_minute_values.append(result["hr"])

    def report_hr_minute(self, now):
        if now - self.hr_minute_started < 60:
            return
        if self.hr_minute_values:
            average = float(np.mean(self.hr_minute_values))
            self.log_msg("Rata-rata HR 1 menit: %.1f bpm (%d estimasi valid)" %
                         (average, len(self.hr_minute_values)))
        else:
            self.log_msg("Rata-rata HR 1 menit: tidak tersedia (tidak ada data valid)")
        self.hr_minute_values.clear()
        self.hr_minute_started = now

    def health_card(self, key, err_key, value, detail=""):
        st = self.status
        if not st[key]:
            self.cards[key].set("off", "-", "Tidak terdeteksi saat boot. Coba 'Deteksi ulang'.")
            return
        d = self.delta(err_key)
        if d > 0:
            self.cards[key].set("error", value, "%d error I2C/detik (total %d)" % (d, st[err_key]))
        else:
            self.cards[key].set("ok", value, detail or "error total %d" % st[err_key])

    # ---------------- Grafik ----------------
    def redraw(self):
        n = len(self.buf["t_ms"])
        if n > 1:
            t = np.asarray(self.buf["t_ms"]) / 1000.0
            win = self.window_s.get()
            start = np.searchsorted(t, t[-1] - win)
            step = max(1, (n - start) // 1500)      # batasi titik per garis supaya tetap ringan
            idx = slice(start, n, step)
            x = t[idx] - t[-1]
            for ax, lines in self.panels:
                lo, hi = np.inf, -np.inf
                for col, ln in lines:
                    y = np.asarray(self.buf[col])[idx]
                    ln.set_data(x, y)
                    finite = y[np.isfinite(y)]
                    if finite.size:
                        lo, hi = min(lo, finite.min()), max(hi, finite.max())
                ax.set_xlim(-win, 0)
                if np.isfinite(lo):
                    pad = (hi - lo) * 0.1 or max(abs(hi) * 0.01, 0.01)
                    ax.set_ylim(lo - pad, hi + pad)
            self.canvas.draw_idle()
        self.after(REDRAW_MS, self.redraw)

    def on_close(self):
        if self.reader:
            self.reader.stop()
        if self.csv_file:
            self.csv_file.close()
            self.event_file.close()
        self.destroy()


if __name__ == "__main__":
    App().mainloop()
