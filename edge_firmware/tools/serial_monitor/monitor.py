"""Local SUAKA sensor/edge-AI serial monitor."""

from __future__ import annotations

import argparse
from collections import deque
from dataclasses import dataclass
from datetime import datetime
import math
from pathlib import Path
import queue
import re
import sys
import threading
import time
from typing import Iterable

from protocol import Record, parse_line, value_as_float, value_as_int


Z_WARNING = 3.0  # Heuristic for display only; not part of the firmware.
CAL_N_WARNING = 5  # Heuristic for display only; not part of the firmware.


def number(record: Record, key: str) -> float | None:
    return value_as_float(record.get(key))


def finite(record: Record, key: str) -> float | None:
    value = number(record, key)
    return value if value is not None and math.isfinite(value) else None


@dataclass
class Beat:
    t: float
    ir: float | None
    accepted: str


class MonitorState:
    """In-memory rolling state.  It has no serial or filesystem access."""

    def __init__(self, window_s: float = 60.0) -> None:
        self.window_s = window_s
        self.samples: deque[tuple[float, float, float | None]] = deque(maxlen=30000)
        self.raw: deque[dict[str, object]] = deque(maxlen=3000)
        self.beats: deque[Beat] = deque(maxlen=3000)
        self.windows: list[dict[str, object]] = []
        self.cfg: dict[str, str] = {}
        self.baseline: dict[str, str] = {}
        self.last_raw: dict[str, str] | None = None
        self.last_text: str | None = None
        self.structured_records = 0
        self.latest_t: float | None = None
        self.selected_window = -1

    def handle(self, record: Record) -> None:
        self.structured_records += 1
        if record.tag == "CFG":
            self.cfg.update(record.fields)
        elif record.tag == "S":
            t = number(record, "t")
            ir = number(record, "ir")
            red = number(record, "red")
            if t is not None and ir is not None:
                self.samples.append((t / 1000.0, ir, red))
                self.latest_t = t / 1000.0
        elif record.tag == "RAW":
            self.last_raw = dict(record.fields)
            raw = dict(record.fields)
            raw["_t"] = number(record, "t")
            self.raw.append(raw)
            if number(record, "t") is not None:
                self.latest_t = number(record, "t") / 1000.0
        elif record.tag == "BEAT":
            t = number(record, "t")
            if t is not None:
                self.beats.append(Beat(t / 1000.0, number(record, "ir"), record.get("accepted", "na") or "na"))
        elif record.tag == "CAL":
            if record.get("event") in {"done", "failed"}:
                self.baseline = dict(record.fields)
        elif record.tag == "WIN":
            self.windows.append(dict(record.fields))
            self.selected_window = len(self.windows) - 1

    def trim_start(self) -> float:
        latest = self.latest_t if self.latest_t is not None else 0.0
        return latest - self.window_s


class LineProcessor:
    def __init__(self, state: MonitorState, log_file=None, text_mode: bool = False) -> None:
        self.state = state
        self.log_file = log_file
        self.text_mode = text_mode
        self.last_receive = time.monotonic()

    def process(self, line: str) -> None:
        self.last_receive = time.monotonic()
        if self.log_file is not None:
            self.log_file.write(line)
            self.log_file.flush()
        record = parse_line(line)
        if record is None:
            stripped = line.rstrip("\r\n")
            if stripped and not stripped.startswith("#"):
                self.state.last_text = stripped
                print(stripped, flush=True)
            return
        self.state.handle(record)
        if self.text_mode:
            self._print_text(record)

    def _print_text(self, record: Record) -> None:
        if record.tag == "RAW":
            print("RAW " + " ".join(f"{key}={value}" for key, value in record.fields.items()), flush=True)
        elif record.tag == "CAL" and record.get("event") in {"done", "failed"}:
            print("\nCAL " + record.get("event", "") + ":", flush=True)
            print("  " + " ".join(f"{key}={value}" for key, value in record.fields.items()), flush=True)
        elif record.tag == "WIN":
            print("\nWIN:", flush=True)
            print("  " + " ".join(f"{key}={value}" for key, value in record.fields.items()), flush=True)


class SerialReader(threading.Thread):
    def __init__(self, port: str, baud: int, lines: queue.Queue[str], stop: threading.Event) -> None:
        super().__init__(daemon=True)
        self.port = port
        self.baud = baud
        self.lines = lines
        self.stop = stop
        self.status = f"Connecting to {port}..."

    @staticmethod
    def _open(port: str, baud: int):
        import serial

        connection = serial.Serial(port=None, baudrate=baud, timeout=0.5)
        # Set these before open to reduce the chance of an ESP32 auto-reset.
        connection.dtr = False
        connection.rts = False
        connection.port = port
        connection.open()
        return connection

    def run(self) -> None:
        connection = None
        while not self.stop.is_set():
            if connection is None or not connection.is_open:
                try:
                    connection = self._open(self.port, self.baud)
                    self.status = f"Connected to {self.port} at {self.baud} baud; waiting for data"
                    print(f"Connected to {self.port} at {self.baud} baud", file=sys.stderr, flush=True)
                except Exception as exc:  # reconnect is expected when USB is unplugged
                    self.status = f"Cannot open {self.port}: {exc}"
                    print(f"Serial reconnect pending: {exc}", file=sys.stderr, flush=True)
                    self.stop.wait(1.0)
                    continue
            try:
                data = connection.readline()
                if data:
                    self.lines.put(data.decode("utf-8", errors="replace"))
            except Exception as exc:
                self.status = f"Disconnected from {self.port}; reconnecting"
                print(f"Serial disconnected; reconnecting: {exc}", file=sys.stderr, flush=True)
                try:
                    connection.close()
                except Exception:
                    pass
                connection = None
        if connection is not None:
            try:
                connection.close()
            except Exception:
                pass


class ReplayReader(threading.Thread):
    def __init__(self, path: Path, speed: float, lines: queue.Queue[str], stop: threading.Event) -> None:
        super().__init__(daemon=True)
        self.path = path
        self.speed = speed
        self.lines = lines
        self.stop = stop
        self.finished = threading.Event()
        self.status = f"Replay: {path.name}"

    def run(self) -> None:
        previous_t: float | None = None
        try:
            with self.path.open("r", encoding="utf-8", errors="replace", newline="") as source:
                for line in source:
                    if self.stop.is_set():
                        break
                    record = parse_line(line)
                    current_t = number(record, "t") if record is not None else None
                    if current_t is not None and previous_t is not None:
                        delay = max(0.0, (current_t - previous_t) / 1000.0 / self.speed)
                        self.stop.wait(min(delay, 2.0))
                    previous_t = current_t if current_t is not None else previous_t
                    self.lines.put(line)
        finally:
            self.status = "Replay finished"
            self.finished.set()


def find_platformio_baud() -> int:
    here = Path(__file__).resolve()
    candidates = [parent / "platformio.ini" for parent in [here.parent, *here.parents]]
    if len(here.parents) >= 3:
        candidates.append(here.parents[2] / "suaka_sensor_ai" / "platformio.ini")
    for candidate in candidates:
        if candidate.exists():
            text = candidate.read_text(encoding="utf-8", errors="replace")
            match = re.search(r"^\s*monitor_speed\s*=\s*(\d+)\s*$", text, re.MULTILINE)
            if match:
                return int(match.group(1))
    return 115200


def available_ports() -> list[str]:
    try:
        from serial.tools import list_ports

        return sorted(port.device for port in list_ports.comports())
    except ImportError:
        return []


def make_log_file() -> tuple[object, Path]:
    directory = Path(__file__).resolve().parent / "logs"
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / datetime.now().strftime("%Y%m%d_%H%M%S.log")
    return path.open("a", encoding="utf-8", newline=""), path


def nearest_sample_y(samples: Iterable[tuple[float, float, float | None]], x: float) -> float | None:
    values = list(samples)
    if not values:
        return None
    return min(values, key=lambda sample: abs(sample[0] - x))[1]


def format_window(window: dict[str, object], baseline: dict[str, str]) -> str:
    lines = [
        f"win_id={window.get('win_id', 'na')}  t={window.get('t_start', 'na')}..{window.get('t_end', 'na')} ms",
        "counts: " + " ".join(f"{key}={window.get(key, 'na')}" for key in (
            "hr_count", "rr_count", "rmssd_count", "gsr_count", "temp_count",
            "motion_samples", "ppg_samples", "finger_samples", "finger_fraction")),
        "features: " + " ".join(f"{key}={window.get(key, 'na')}" for key in ("hr", "rmssd", "eda", "dtemp")),
        "baseline:",
    ]
    for name in ("hr", "rmssd", "eda", "dtemp"):
        lines.append("  feature=" + name + " " + " ".join(
            f"{key}={baseline.get(f'{key}_{name}', 'na')}"
            for key in ("mean", "std_used", "n", "floor_applied")
        ))
    lines.extend([
        "z: " + " ".join(f"z{i}={window.get(f'z{i}', 'na')}" for i in range(4)),
        "prediction: " + " ".join(
            f"{key}={window.get(key, 'na')}" for key in ("pred_allowed", "pred", "skip_reason")),
    ])
    return "\n".join(lines)


class MonitorGUI:
    def __init__(self, state: MonitorState, lines: queue.Queue[str], processor: LineProcessor, source) -> None:
        import matplotlib.pyplot as plt
        from matplotlib.animation import FuncAnimation

        self.plt = plt
        self.state = state
        self.lines = lines
        self.processor = processor
        self.source = source
        self.sensor = plt.figure("SUAKA - Sensor Live", figsize=(11, 8))
        self.sensor_axes = self.sensor.subplots(4, 1, sharex=True)
        self.sensor_axes[0].set_ylabel("IR / RED")
        self.sensor_axes[1].set_ylabel("GSR ADC")
        self.sensor_axes[2].set_ylabel("Temp °C")
        self.sensor_axes[3].set_ylabel("Accel |g|")
        self.sensor_axes[3].set_xlabel("Device time (s)")
        self.humidity_axis = self.sensor_axes[2].twinx()
        self.humidity_axis.set_ylabel("Humidity %")
        self.status = self.sensor.text(0.01, 0.995, "Waiting for @RAW...", va="top", family="monospace")
        self.motion_patches = []
        self.window_patch = None

        self.trace = plt.figure("SUAKA - Prediction Trace", figsize=(13, 8))
        grid = self.trace.add_gridspec(2, 3, height_ratios=[1.1, 2.0])
        self.trace_text = self.trace.add_subplot(grid[0, :])
        self.trace_text.axis("off")
        self.raw_axis = self.trace.add_subplot(grid[1, 0])
        self.z_axis = self.trace.add_subplot(grid[1, 1])
        self.pred_axis = self.trace.add_subplot(grid[1, 2])
        self.raw_axis.set_title("Raw features")
        self.z_axis.set_title("Model z/input vector")
        self.pred_axis.set_title("Prediction")
        self.trace.canvas.mpl_connect("key_press_event", self.on_key)
        self.trace.canvas.mpl_connect("button_press_event", self.on_click)
        self.animation = FuncAnimation(self.sensor, self.update, interval=200, cache_frame_data=False)

    def on_key(self, event) -> None:
        if not self.state.windows or event.key not in {"up", "down", "left", "right"}:
            return
        delta = -1 if event.key in {"left", "up"} else 1
        current = self.state.selected_window if self.state.selected_window >= 0 else 0
        self.state.selected_window = max(0, min(len(self.state.windows) - 1, current + delta))
        self.update_trace()

    def on_click(self, event) -> None:
        if event.inaxes not in {self.raw_axis, self.z_axis, self.pred_axis} or event.xdata is None:
            return
        if not self.state.windows:
            return
        index = min(range(len(self.state.windows)), key=lambda i: abs(i - event.xdata))
        self.state.selected_window = index
        self.update_trace()

    def drain(self) -> None:
        for _ in range(2000):
            try:
                line = self.lines.get_nowait()
            except queue.Empty:
                return
            self.processor.process(line)

    def update(self, _frame=None) -> None:
        self.drain()
        self.update_sensor()
        self.update_trace()

    def update_sensor(self) -> None:
        state = self.state
        start = state.trim_start()
        samples = [(t, ir, red) for t, ir, red in state.samples if t >= start]
        if samples:
            x = [item[0] for item in samples]
            ir = [item[1] for item in samples]
            red = [item[2] for item in samples]
            self.sensor_axes[0].clear()
            self.sensor_axes[0].plot(x, ir, label="IR", color="tab:blue")
            if any(value is not None for value in red):
                self.sensor_axes[0].plot(x, [value if value is not None else math.nan for value in red], label="RED", color="tab:red", alpha=0.7)
            self.sensor_axes[0].legend(loc="upper left")
            for beat in state.beats:
                if beat.t >= start:
                    y = nearest_sample_y(samples, beat.t)
                    if y is not None:
                        color = {"1": "green", "0": "red"}.get(beat.accepted, "gray")
                        self.sensor_axes[0].plot(beat.t, y, marker="o", color=color, linestyle="None")
            threshold = value_as_float(state.cfg.get("threshold_finger"))
            if threshold is not None and math.isfinite(threshold):
                self.sensor_axes[0].axhline(threshold, color="orange", linestyle="--")
            self.sensor_axes[0].set_xlim(start, max(start + state.window_s, x[-1]))

        raw = [row for row in state.raw if isinstance(row.get("_t"), (float, int)) and float(row["_t"]) / 1000.0 >= start]
        for axis_index, key in ((1, "gsr_adc"), (2, "temp_c"), (3, "accel_mag")):
            self.sensor_axes[axis_index].clear()
            pairs = [(float(row["_t"]) / 1000.0, value_as_float(str(row.get(key))) if row.get(key) is not None else None) for row in raw]
            pairs = [(tx, value) for tx, value in pairs if value is not None and math.isfinite(value)]
            if pairs:
                self.sensor_axes[axis_index].plot([p[0] for p in pairs], [p[1] for p in pairs], color="tab:green")
        self.humidity_axis.clear()
        humidity = [(float(row["_t"]) / 1000.0, value_as_float(str(row.get("hum_pct")))) for row in raw]
        humidity = [(tx, value) for tx, value in humidity if value is not None and math.isfinite(value)]
        if humidity:
            self.humidity_axis.plot([p[0] for p in humidity], [p[1] for p in humidity], color="tab:purple")

        for patch in self.motion_patches:
            patch.remove()
        self.motion_patches = []
        for previous, current in zip(raw, raw[1:]):
            if previous.get("motion") == "1":
                x0 = float(previous["_t"]) / 1000.0
                x1 = float(current["_t"]) / 1000.0
                self.motion_patches.append(self.sensor_axes[3].axvspan(x0, x1, color="orange", alpha=0.18))

        latest = state.last_raw or {}
        age = "na"
        if state.latest_t is not None:
            age = f"{max(0.0, time.monotonic() - self.processor.last_receive):.1f}s"
        if latest:
            status = (
                "{source}\nfinger={finger} motion={motion} state={state} eff_rate_hz={rate} "
                "fifo_drop={fifo} dbg_drop={drop} data_age={age}"
            ).format(
                source=self.source.status,
                finger=latest.get("finger", "na"), motion=latest.get("motion", "na"),
                state=latest.get("state", "na"), rate=latest.get("eff_rate_hz", "na"),
                fifo=latest.get("fifo_drop", "na"), drop=latest.get("dbg_drop", "na"), age=age)
        elif state.last_text:
            status = f"{self.source.status}\nNo structured @ records received. Last firmware text: {state.last_text}"
        else:
            status = f"{self.source.status}\nWaiting for @CFG/@RAW/@S records..."
        self.status.set_text(status)
        self.sensor.tight_layout(rect=(0, 0, 1, 0.96))

    def update_trace(self) -> None:
        state = self.state
        self.trace_text.clear()
        self.trace_text.axis("off")
        if not state.windows:
            self.trace_text.text(0, 1, "Waiting for @WIN...", va="top", family="monospace")
            self.trace.canvas.draw_idle()
            return
        index = max(0, min(state.selected_window, len(state.windows) - 1))
        state.selected_window = index
        selected = state.windows[index]
        detail = format_window(selected, state.baseline)
        warnings: list[str] = []
        for feature in ("hr", "rmssd", "eda", "dtemp"):
            if state.baseline.get(f"floor_applied_{feature}") == "1":
                warnings.append(f"floor_applied_{feature}=1")
            n = value_as_int(state.baseline.get(f"n_{feature}"))
            if n is not None and n < CAL_N_WARNING:
                warnings.append(f"small_n_{feature}={n}")
        for i in range(4):
            z = value_as_float(str(selected.get(f"z{i}", "na")))
            if z is not None and math.isfinite(z) and abs(z) > Z_WARNING:
                warnings.append(f"|z{i}|>{Z_WARNING:g}")
        self.trace_text.text(0, 1, detail, va="top", family="monospace", fontsize=9)
        if warnings:
            self.trace_text.text(0, 0.02, "WARNING: " + ", ".join(warnings), color="red", family="monospace", fontsize=10)

        self.raw_axis.clear()
        self.z_axis.clear()
        self.pred_axis.clear()
        x = list(range(len(state.windows)))
        for key in ("hr", "rmssd", "eda", "dtemp"):
            self.raw_axis.plot(x, [value_as_float(str(row.get(key, "nan"))) for row in state.windows], marker=".", label=key)
        for i in range(4):
            self.z_axis.plot(x, [value_as_float(str(row.get(f"z{i}", "nan"))) for row in state.windows], marker=".", label=f"z{i}")
        pred = [value_as_float(str(row.get("pred", "nan"))) if row.get("pred") not in {None, "na"} else math.nan for row in state.windows]
        self.pred_axis.step(x, pred, where="mid", label="pred")
        invalid = [i for i, row in enumerate(state.windows) if row.get("pred") in {None, "na"} or row.get("pred_allowed") == "0"]
        self.pred_axis.scatter(invalid, [0] * len(invalid), color="red", marker="x", label="skipped")
        for axis in (self.raw_axis, self.z_axis, self.pred_axis):
            axis.set_xlabel("window index")
            axis.legend(loc="best", fontsize=8)
            axis.axvline(index, color="black", alpha=0.3)
        self.trace.tight_layout()
        self.trace.canvas.draw_idle()
        self.update_window_span(selected)

    def update_window_span(self, window: dict[str, object]) -> None:
        if self.window_patch is not None:
            self.window_patch.remove()
            self.window_patch = None
        start = value_as_float(str(window.get("t_start", "na")))
        end = value_as_float(str(window.get("t_end", "na")))
        if start is not None and end is not None:
            self.window_patch = self.sensor_axes[0].axvspan(start / 1000.0, end / 1000.0, color="cyan", alpha=0.18)


def run_text(source: SerialReader | ReplayReader, lines: queue.Queue[str], processor: LineProcessor, stop: threading.Event) -> None:
    source.start()
    try:
        while not stop.is_set():
            try:
                processor.process(lines.get(timeout=0.2))
            except queue.Empty:
                if isinstance(source, ReplayReader) and source.finished.is_set() and lines.empty():
                    break
    except KeyboardInterrupt:
        pass
    finally:
        stop.set()
        source.join(timeout=2.0)


def run_gui(source: SerialReader | ReplayReader, lines: queue.Queue[str], processor: LineProcessor, stop: threading.Event, state: MonitorState) -> None:
    import matplotlib.pyplot as plt

    source.start()
    gui = MonitorGUI(state, lines, processor, source)
    try:
        plt.show()
    finally:
        stop.set()
        source.join(timeout=2.0)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="SUAKA local serial sensor and prediction monitor")
    parser.add_argument("--port", help="serial port, for example COM5")
    parser.add_argument("--baud", type=int, default=None, help="serial baud rate (default: platformio.ini or 115200)")
    parser.add_argument("--replay", type=Path, help="replay a saved log instead of opening a serial port")
    parser.add_argument("--speed", type=float, default=1.0, help="replay speed multiplier")
    parser.add_argument("--text", action="store_true", help="terminal mode without matplotlib windows")
    parser.add_argument("--window-s", type=float, default=60.0, help="rolling live graph width in seconds")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    if args.speed <= 0:
        print("--speed must be greater than zero", file=sys.stderr)
        return 2
    baud = args.baud or find_platformio_baud()
    lines: queue.Queue[str] = queue.Queue()
    stop = threading.Event()
    log_file = None
    if args.replay is not None:
        if not args.replay.exists():
            print(f"Replay file not found: {args.replay}", file=sys.stderr)
            return 2
        source: SerialReader | ReplayReader = ReplayReader(args.replay, args.speed, lines, stop)
    else:
        port = args.port
        if port is None:
            ports = available_ports()
            if len(ports) == 1:
                port = ports[0]
            else:
                print("Available serial ports:")
                for item in ports:
                    print(f"  {item}")
                if not ports:
                    print("No serial ports found. Use --replay or connect the board.", file=sys.stderr)
                else:
                    print("Pass --port because more than one port is available.", file=sys.stderr)
                return 2
        log_file, path = make_log_file()
        print(f"Saving received lines to {path}", file=sys.stderr)
        source = SerialReader(port, baud, lines, stop)

    state = MonitorState(args.window_s)
    processor = LineProcessor(state, log_file=log_file, text_mode=args.text)
    try:
        if args.text:
            run_text(source, lines, processor, stop)
        else:
            run_gui(source, lines, processor, stop, state)
    finally:
        if log_file is not None:
            log_file.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
