"""SUAKA logger GUI for the current ``suaka_sensor_ai`` firmware.

The original version consumed the retired H/D/S/I CSV protocol. This version
consumes @CFG/@S/@RAW/@BEAT/@CAL/@WIN/@EVT records while retaining Tkinter and
Matplotlib for the desktop display.

Run from the repository root with: python suaka_logger_gui.py
"""

from __future__ import annotations

import csv
import math
import os
import queue
import sys
import threading
import time
from collections import deque
from datetime import datetime
from pathlib import Path

import numpy as np
import serial
import serial.tools.list_ports
import tkinter as tk
from tkinter import messagebox, ttk

import matplotlib

matplotlib.use("TkAgg")
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
from matplotlib.figure import Figure


ROOT = Path(__file__).resolve().parent
PROTOCOL_DIR = ROOT / "edge_firmware" / "tools" / "serial_monitor"
if str(PROTOCOL_DIR) not in sys.path:
    sys.path.insert(0, str(PROTOCOL_DIR))
from protocol import Record, parse_line, value_as_float


BAUD = 115200
REDRAW_MS = 150
LOG_DIR = ROOT / "logs"
SERIES = ["ir", "red", "accel_mag", "gsr_adc", "temp_c", "hum_pct", "eff_rate_hz"]
CSV_COLS = [
    "t_ms", "ir", "red", "gsr_adc", "temp_c", "hum_pct", "accel_mag",
    "motion", "state", "eff_rate_hz", "hr", "rmssd", "eda", "dtemp",
    "z0", "z1", "z2", "z3", "pred_allowed", "pred",
]

SURFACE = "#fcfcfb"
PAGE = "#f9f9f7"
INK = "#0b0b0b"
INK_2 = "#52514e"
GRID = "#e4e3df"
PLOT_COLORS = ["#2a78d6", "#eb6834", "#1baf7a"]
STATUS = {"ok": "#0ca30c", "warn": "#c98500", "error": "#d03b3b", "off": "#8a8984"}
STATUS_ICON = {"ok": "● OK", "warn": "▲ PERINGATAN", "error": "✖ ERROR", "off": "○ TIDAK ADA"}


class SerialReader(threading.Thread):
    """Read complete lines and reconnect after USB CDC disappears."""

    def __init__(self, port: str, out_q: queue.Queue) -> None:
        super().__init__(daemon=True)
        self.port = port
        self.q = out_q
        self.stop_evt = threading.Event()
        self.ser = None
        self._line_buffer = b""

    def stop(self) -> None:
        self.stop_evt.set()
        if self.ser is not None:
            try:
                self.ser.close()
            except Exception:
                pass

    def _open(self):
        connection = serial.Serial(port=None, baudrate=BAUD, timeout=0.2)
        # Avoid the common ESP32-S3 USB CDC reset when opening the port.
        connection.dtr = False
        connection.rts = False
        connection.port = self.port
        connection.open()
        return connection

    def run(self) -> None:
        connection = None
        while not self.stop_evt.is_set():
            if connection is None or not connection.is_open:
                try:
                    connection = self._open()
                    self.ser = connection
                    self.q.put(("C", self.port, time.time()))
                except Exception as exc:
                    self._line_buffer = b""
                    self.q.put(("X", f"Gagal membuka {self.port}: {exc}", time.time()))
                    self.stop_evt.wait(1.0)
                    continue
            try:
                chunk = connection.read(4096)
                if not chunk:
                    continue
                self._line_buffer += chunk
                while b"\n" in self._line_buffer:
                    raw, self._line_buffer = self._line_buffer.split(b"\n", 1)
                    line = raw.decode("utf-8", errors="replace").rstrip("\r\n")
                    if line:
                        self.q.put(("L", line, time.time()))
            except Exception as exc:
                self.q.put(("X", f"Koneksi {self.port} terputus: {exc}", time.time()))
                try:
                    connection.close()
                except Exception:
                    pass
                self._line_buffer = b""
                connection = None
                self.ser = None
                self.stop_evt.wait(0.5)
        if connection is not None:
            try:
                connection.close()
            except Exception:
                pass
        self.q.put(("D", None, time.time()))


class SensorCard(ttk.Frame):
    def __init__(self, parent, title: str, pin: str) -> None:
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

    def set(self, state: str, value: str | None = None, detail: str | None = None) -> None:
        self.status.config(text=STATUS_ICON[state], fg=STATUS[state])
        if value is not None:
            self.value.config(text=value)
        if detail is not None:
            self.detail.config(text=detail)


class App(tk.Tk):
    def __init__(self) -> None:
        super().__init__()
        self.title("SUAKA Hardware Logger - sensor_ai")
        self.geometry("1400x880")
        self.configure(bg=PAGE)
        self._style()

        self.q: queue.Queue = queue.Queue()
        self.reader: SerialReader | None = None
        self.protocol_mode = "unknown"
        self.cfg: dict[str, str] = {}
        self.last_raw: dict[str, str] = {}
        self.last_cal: dict[str, str] = {}
        self.last_window: dict[str, str] = {}
        self.last_structured_host = 0.0
        self.last_text_host = 0.0
        self.last_text_line = ""
        self.beats: deque[tuple[float, str]] = deque(maxlen=1000)
        self.windows: deque[dict[str, str]] = deque(maxlen=300)
        self.time_ms: deque[float] = deque(maxlen=30000)
        self.series = {key: deque(maxlen=30000) for key in SERIES}
        self.rate_count = 0
        self.rate_t0 = time.time()
        self.rate_hz = 0.0
        self.csv_file = None
        self.csv_writer = None
        self.event_file = None
        self.window_s = tk.IntVar(value=10)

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

    def _style(self) -> None:
        style = ttk.Style(self)
        style.theme_use("clam")
        style.configure("Page.TFrame", background=PAGE)
        style.configure("Card.TFrame", background=SURFACE, relief="solid", borderwidth=1)
        style.configure("TLabel", background=PAGE, foreground=INK)
        style.configure("CardTitle.TLabel", background=SURFACE, foreground=INK, font=("Segoe UI", 10, "bold"))
        style.configure("CardPin.TLabel", background=SURFACE, foreground=INK_2, font=("Segoe UI", 8))
        style.configure("CardValue.TLabel", background=SURFACE, foreground=INK, font=("Consolas", 9))
        style.configure("CardDetail.TLabel", background=SURFACE, foreground=INK_2, font=("Segoe UI", 8))

    def _build_toolbar(self) -> None:
        bar = ttk.Frame(self, style="Page.TFrame", padding=(8, 8))
        bar.pack(fill="x")
        ttk.Label(bar, text="Port").pack(side="left")
        self.port_cb = ttk.Combobox(bar, width=30, state="readonly")
        self.port_cb.pack(side="left", padx=4)
        ttk.Button(bar, text="↻", width=3, command=self.refresh_ports).pack(side="left")
        self.conn_btn = ttk.Button(bar, text="Connect", command=self.toggle_connect)
        self.conn_btn.pack(side="left", padx=(6, 14))
        self.rec_btn = ttk.Button(bar, text="● Mulai rekam CSV", command=self.toggle_record)
        self.rec_btn.pack(side="left")
        self.rec_lbl = ttk.Label(bar, text="", foreground=INK_2)
        self.rec_lbl.pack(side="left", padx=6)
        ttk.Separator(bar, orient="vertical").pack(side="left", fill="y", padx=10)
        ttk.Label(bar, text="Jendela").pack(side="left", padx=(14, 2))
        for seconds in (10, 30, 60):
            ttk.Radiobutton(bar, text=f"{seconds} s", value=seconds, variable=self.window_s).pack(side="left")

    def _build_cards(self, body) -> None:
        side = ttk.Frame(body, style="Page.TFrame", width=260)
        side.pack(side="left", fill="y", padx=(0, 8))
        side.pack_propagate(False)
        self.cards = {
            "link": SensorCard(side, "Koneksi ESP32-S3", "USB CDC"),
            "max": SensorCard(side, "MAX30102 PPG", "I2C 0x57"),
            "mpu": SensorCard(side, "MPU6050", "I2C 0x68"),
            "sht": SensorCard(side, "SHT31", "I2C 0x44"),
            "gsr": SensorCard(side, "Grove GSR", "ADC D0"),
            "cal": SensorCard(side, "Kalibrasi", "30 s boot"),
            "pred": SensorCard(side, "Prediksi", "@WIN"),
        }
        for card in self.cards.values():
            card.pack(fill="x", pady=3)

    def _build_plots(self, body) -> None:
        frame = ttk.Frame(body, style="Page.TFrame")
        frame.pack(side="left", fill="both", expand=True)
        self.fig = Figure(figsize=(10, 7), dpi=90, facecolor=SURFACE)
        self.fig.subplots_adjust(left=0.07, right=0.985, top=0.95, bottom=0.07, hspace=0.55, wspace=0.18)
        spec = [
            ("PPG MAX30102", [("ir", "IR"), ("red", "Red")], "count"),
            ("Akselerometer MPU6050", [("accel_mag", "|a|")], "g"),
            ("GSR", [("gsr_adc", "ADC")], "raw ADC"),
            ("Suhu SHT31", [("temp_c", "Suhu")], "°C"),
            ("Kelembapan SHT31", [("hum_pct", "RH")], "%"),
            ("Laju PPG efektif", [("eff_rate_hz", "Hz")], "Hz"),
        ]
        self.panels = []
        for index, (title, linespec, unit) in enumerate(spec):
            ax = self.fig.add_subplot(3, 2, index + 1)
            ax.set_facecolor(SURFACE)
            ax.set_title(f"{title}  [{unit}]", loc="left", fontsize=9, color=INK)
            ax.tick_params(labelsize=7, colors=INK_2, length=0)
            ax.grid(True, color=GRID, linewidth=0.6)
            for spine in ax.spines.values():
                spine.set_visible(False)
            lines = []
            for color_index, (column, label) in enumerate(linespec):
                (line,) = ax.plot([], [], color=PLOT_COLORS[color_index], linewidth=1.4, label=label)
                lines.append((column, line))
            if len(linespec) > 1:
                ax.legend(loc="upper left", fontsize=7, frameon=False, ncol=len(linespec))
            self.panels.append((ax, lines))
        for ax, _ in self.panels[-2:]:
            ax.set_xlabel("detik (0 = sekarang)", fontsize=7, color=INK_2)
        self.canvas = FigureCanvasTkAgg(self.fig, master=frame)
        self.canvas.get_tk_widget().pack(fill="both", expand=True)

    def _build_log(self) -> None:
        self.log = tk.Text(self, height=5, bg=SURFACE, fg=INK, font=("Consolas", 8), relief="flat")
        self.log.pack(fill="x", padx=8, pady=(0, 8))

    def log_msg(self, message: str) -> None:
        line = f"{datetime.now().strftime('%H:%M:%S')}  {message}\n"
        self.log.insert("end", line)
        self.log.see("end")
        if int(self.log.index("end-1c").split(".")[0]) > 400:
            self.log.delete("1.0", "100.0")
        if self.event_file:
            self.event_file.write(line)
            self.event_file.flush()

    def refresh_ports(self) -> None:
        ports = list(serial.tools.list_ports.comports())
        items = [f"{port.device}  {port.description}" for port in ports]
        self.port_cb["values"] = items
        pick = next((index for index, port in enumerate(ports) if port.vid == 0x303A), 0 if items else None)
        if pick is not None:
            self.port_cb.current(pick)
        self.log_msg("Port ditemukan: " + (", ".join(port.device for port in ports) if ports else "tidak ada"))

    def toggle_connect(self) -> None:
        if self.reader is not None:
            self.reader.stop()
            self.reader.join(timeout=1.0)
            self.reader = None
            self.conn_btn.config(text="Connect")
            return
        selected = self.port_cb.get().split()
        if not selected:
            messagebox.showwarning("Port", "Tidak ada port serial. Klik refresh dan pastikan ESP32 muncul di Device Manager.")
            return
        self.reader = SerialReader(selected[0], self.q)
        self.reader.start()
        self.conn_btn.config(text="Disconnect")

    def toggle_record(self) -> None:
        if self.csv_file:
            self.csv_file.close()
            self.event_file.close()
            self.csv_file = self.csv_writer = self.event_file = None
            self.rec_btn.config(text="● Mulai rekam CSV")
            self.rec_lbl.config(text="")
            return
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        path = LOG_DIR / f"suaka_{stamp}.csv"
        self.csv_file = path.open("w", newline="", encoding="utf-8")
        self.csv_writer = csv.writer(self.csv_file)
        self.csv_writer.writerow(["host_time"] + CSV_COLS)
        self.event_file = (LOG_DIR / f"suaka_{stamp}_events.log").open("w", encoding="utf-8")
        self.rec_btn.config(text="■ Stop rekam")
        self.rec_lbl.config(text=path.name)
        self.log_msg(f"Rekam ke {path}")

    def _append_series(self, t_ms: float, values: dict[str, object]) -> None:
        self.time_ms.append(t_ms)
        for key, buffer in self.series.items():
            value = values.get(key)
            if isinstance(value, str):
                value = value_as_float(value)
            try:
                buffer.append(float(value) if value is not None and math.isfinite(float(value)) else np.nan)
            except (TypeError, ValueError):
                buffer.append(np.nan)

    def _write_csv(self, host_t: float, t_ms: float, values: dict[str, object]) -> None:
        if not self.csv_writer:
            return
        row = [host_t]
        for column in CSV_COLS:
            row.append(t_ms if column == "t_ms" else values.get(column, ""))
        self.csv_writer.writerow(row)
        self.csv_file.flush()

    def _update_cfg_cards(self) -> None:
        sensor_i2c = self.cfg.get("sensor_i2c", "")
        for key, label in (("max", "MAX30102"), ("sht", "SHT31"), ("mpu", "MPU6050")):
            if f"{label}_OK" in sensor_i2c:
                self.cards[key].set("ok", "OK", "terdeteksi saat boot")
            elif f"{label}_FAIL" in sensor_i2c:
                self.cards[key].set("error", "FAIL", "tidak terdeteksi saat boot")

    def _handle_record(self, record: Record, host_t: float) -> None:
        self.protocol_mode = "current"
        self.last_structured_host = host_t
        if record.tag == "CFG":
            self.cfg.update(record.fields)
            self._update_cfg_cards()
            self.log_msg("@CFG diterima: feat_order=" + self.cfg.get("feat_order", "na"))
        elif record.tag == "S":
            t_ms = value_as_float(record.get("t"))
            ir = value_as_float(record.get("ir"))
            if t_ms is None or ir is None:
                return
            values = {"ir": ir, "red": value_as_float(record.get("red"))}
            self._append_series(t_ms, values)
            self.rate_count += 1
            self._write_csv(host_t, t_ms, values)
        elif record.tag == "RAW":
            t_ms = value_as_float(record.get("t"))
            if t_ms is None:
                return
            self.last_raw = dict(record.fields)
            values = {key: record.get(key) for key in ("gsr_adc", "temp_c", "hum_pct", "accel_mag", "eff_rate_hz")}
            self._append_series(t_ms, values)
            self._write_csv(host_t, t_ms, {**values, **self.last_raw})
        elif record.tag == "BEAT":
            t_ms = value_as_float(record.get("t"))
            if t_ms is not None:
                self.beats.append((t_ms, record.get("accepted", "na") or "na"))
        elif record.tag == "CAL":
            event = record.get("event", "")
            if event in {"done", "failed"}:
                self.last_cal = dict(record.fields)
                self.log_msg(f"@CAL {event}: n_hr={record.get('n_hr', 'na')} n_rmssd={record.get('n_rmssd', 'na')} n_eda={record.get('n_eda', 'na')}")
            elif event == "start":
                self.log_msg("@CAL start: baseline sensor dimulai")
        elif record.tag == "WIN":
            self.last_window = dict(record.fields)
            self.windows.append(dict(record.fields))
            self.log_msg(f"@WIN id={record.get('win_id', 'na')} pred={record.get('pred', 'na')} allowed={record.get('pred_allowed', 'na')}")
        elif record.tag == "EVT":
            self.log_msg(f"@EVT {record.get('event', 'na')} {record.get('detail', 'na')}")

    def on_line(self, line: str, host_t: float) -> None:
        record = parse_line(line)
        if record is not None:
            self._handle_record(record, host_t)
        elif line.startswith("@"):
            self.log_msg("Record @ korup diabaikan: " + line[:120])
        elif line and not line.startswith("#"):
            self.protocol_mode = "legacy"
            self.last_text_host = host_t
            self.last_text_line = line
            self.log_msg("Legacy/text: " + line[:160])

    def poll_queue(self) -> None:
        try:
            for _ in range(5000):
                kind, payload, host_t = self.q.get_nowait()
                if kind == "L":
                    self.on_line(payload, host_t)
                elif kind == "C":
                    self.log_msg(f"Terhubung ke {payload} pada {BAUD} baud; menunggu @ record")
                elif kind == "X":
                    self.log_msg(payload)
                elif kind == "D":
                    self.log_msg("Reader serial berhenti")
                    self.conn_btn.config(text="Connect")
        except queue.Empty:
            pass
        self.after(50, self.poll_queue)

    def _raw_float(self, key: str) -> float | None:
        return value_as_float(self.last_raw.get(key))

    def update_health(self) -> None:
        now = time.time()
        elapsed = now - self.rate_t0
        self.rate_hz = self.rate_count / elapsed if elapsed > 0 else 0.0
        self.rate_count = 0
        self.rate_t0 = now
        alive = self.reader is not None and now - self.last_structured_host < 3.0
        if self.reader is None:
            self.cards["link"].set("off", "Tidak terhubung", "Pilih COM lalu Connect")
        elif not alive:
            if self.protocol_mode == "legacy":
                self.cards["link"].set("warn", "Firmware lama", "Terhubung, tetapi belum mengirim @ record. Flash ulang sensor_ai.")
            else:
                self.cards["link"].set("error", "Tidak ada @ record", "Cek firmware sensor_ai dan kabel USB")
        elif self.protocol_mode == "legacy":
            self.cards["link"].set("warn", "Firmware lama", "Output teks terdeteksi; tunggu @CFG/@RAW setelah flash ulang")
        else:
            self.cards["link"].set("ok", f"{self.rate_hz:.1f} @S/s", "USB CDC aktif")

        if self.last_raw:
            finger = self.last_raw.get("finger")
            ir = self._raw_float("ir")
            accel = self._raw_float("accel_mag")
            gsr = self._raw_float("gsr_adc")
            temp = self._raw_float("temp_c")
            ppg_samples = value_as_float(self.last_raw.get("ppg_samples"))
            if ppg_samples is not None and ppg_samples <= 0:
                self.cards["max"].set("error", "Tidak ada data PPG", "cek kabel/I2C/power MAX30102")
            elif finger == "1":
                ir_text = "IR={:.0f}".format(ir) if ir is not None else "IR=na"
                self.cards["max"].set("ok", "Kontak terdeteksi", ir_text)
            elif finger == "0":
                self.cards["max"].set("warn", "Tidak tersentuh", "prediksi ditahan oleh contact gate")
            if accel is not None and math.isfinite(accel):
                self.cards["mpu"].set("ok", f"|a|={accel:.3f} g", "@RAW")
            elif accel is not None:
                self.cards["mpu"].set("error", "Tidak terbaca", "requestFrom I2C gagal")
            if gsr is not None and math.isfinite(gsr):
                self.cards["gsr"].set("ok", f"ADC={gsr:.0f}", "nilai mentah; bukan µS")
            if temp is not None and math.isfinite(temp):
                self.cards["sht"].set("ok", f"{temp:.2f} °C", "@RAW")
            elif temp is not None:
                self.cards["sht"].set("error", "Tidak terbaca", "requestFrom I2C gagal")
        if self.last_cal:
            event = self.last_cal.get("event", "")
            state = "ok" if event == "done" else "warn"
            self.cards["cal"].set(state, event, f"HR={self.last_cal.get('n_hr', 'na')} RMSSD={self.last_cal.get('n_rmssd', 'na')} EDA={self.last_cal.get('n_eda', 'na')}")
        if self.last_window:
            pred = self.last_window.get("pred", "na")
            allowed = self.last_window.get("pred_allowed", "na")
            state = "ok" if pred in {"0", "1"} and allowed == "1" else "warn"
            self.cards["pred"].set(state, f"pred={pred}", f"allowed={allowed} reason={self.last_window.get('skip_reason', 'na')}")
        self.after(1000, self.update_health)

    def redraw(self) -> None:
        if len(self.time_ms) > 1:
            t = np.asarray(self.time_ms, dtype=float) / 1000.0
            x = t - t[-1]
            win = self.window_s.get()
            mask = x >= -win
            for axis, lines in self.panels:
                low, high = np.inf, -np.inf
                for key, line in lines:
                    y = np.asarray(self.series[key], dtype=float)
                    line.set_data(x[mask], y[mask])
                    finite = y[mask][np.isfinite(y[mask])]
                    if finite.size:
                        low, high = min(low, finite.min()), max(high, finite.max())
                axis.set_xlim(-win, 0)
                if np.isfinite(low):
                    pad = (high - low) * 0.1 or max(abs(high) * 0.01, 0.01)
                    axis.set_ylim(low - pad, high + pad)
            self.canvas.draw_idle()
        self.after(REDRAW_MS, self.redraw)

    def on_close(self) -> None:
        if self.reader:
            self.reader.stop()
        if self.csv_file:
            self.csv_file.close()
            self.event_file.close()
        self.destroy()


if __name__ == "__main__":
    App().mainloop()
