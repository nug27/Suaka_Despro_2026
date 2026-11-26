"""
Perekam bukti SUAKA versi Python (ALTERNATIF dari `pio device monitor`).

Cara utama adalah menu di `pio device monitor` (lihat README). Skrip ini melakukan hal
yang sama secara otomatis: kirim perintah ke firmware sensor_evidence_lab, tunggu dump tiap
fase (#END), rekam semua baris ke sessions/<sesi>/raw_serial.tsv, lalu panggil
analyze_evidence.py.

Contoh:
  py -3.13 evidence_logger.py                                   # interaktif
  py -3.13 evidence_logger.py --phases idle:30,finger:60,motor:20,skin:60
  py -3.13 evidence_logger.py --no-prompt --gap 10 --ref-hr 95,97 --room 29.5,60 --vbat 3.95
"""

import argparse
import json
import os
import subprocess
import sys
import threading
import time
from datetime import datetime

import serial
import serial.tools.list_ports

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SESSIONS = os.path.join(ROOT, "sessions")

INSTRUKSI = {
    "idle": "Lepas semua kontak: jangan sentuh MAX30102, lepas elektroda GSR, board diam di meja.",
    "finger": "Ujung jari telunjuk menempel ringan di MAX30102, elektroda GSR di 2 jari tangan lain, "
              "pakai smartwatch, duduk diam & rileks.",
    "skin": "Tempel SHT31 ke kulit pergelangan, tetap diam.",
    "motor": "Board diam. Motor ON otomatis detik 5-7, pulse 0.5 s di detik 12.",
    "motion": "Seperti finger, tapi gerakkan tangan pelan sesekali.",
    "ledsweep": "Jari diam di MAX30102; arus LED IR berganti otomatis tiap 8 s.",
}
# Fase bersegmen manual (ENTER per segmen) hanya lewat menu `pio device monitor`
MANUAL_ONLY = ("gsrcal", "accel6")


def find_port():
    for p in serial.tools.list_ports.comports():
        if p.vid == 0x303A:          # Espressif USB-Serial/JTAG (ESP32-S3)
            return p.device
    return None


class Recorder(threading.Thread):
    def __init__(self, ser, path):
        super().__init__(daemon=True)
        self.ser, self.f = ser, open(path, "w", encoding="utf-8", newline="\n")
        self.stop_evt = threading.Event()
        self.lock = threading.Lock()
        self.ended = []          # fase yang sudah #END
        self.last_status = ""

    def run(self):
        buf = b""
        while not self.stop_evt.is_set():
            try:
                chunk = self.ser.read(16384)
            except Exception as e:
                print("Serial error:", e)
                break
            if not chunk:
                continue
            buf += chunk
            *lines, buf = buf.split(b"\n")
            t = time.time()
            with self.lock:
                for raw in lines:
                    line = raw.decode(errors="replace").strip()
                    if not line:
                        continue
                    self.f.write("%.6f\t-\t%s\n" % (t, line))
                    if line.startswith("#END,"):
                        self.ended.append(line.split(",")[1])
                    elif line.startswith("  [") or line.startswith("   ") or line.startswith("I,") \
                            or line.startswith("!!"):
                        print("   " + line.strip())
        self.f.close()

    def send(self, cmd):
        self.ser.write((cmd + "\r\n").encode())

    def wait_end(self, phase, timeout):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if phase in self.ended:
                self.ended.remove(phase)
                return True
            time.sleep(0.1)
        return False


def ask(prompt, no_prompt):
    if no_prompt:
        return ""
    try:
        return input(prompt)
    except EOFError:
        return ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port")
    ap.add_argument("--phases", default="idle:30,finger:60,motor:20")
    ap.add_argument("--no-prompt", action="store_true")
    ap.add_argument("--cfg", choices=["logger", "teman"], help="konfigurasi MAX30102 sebelum rekam")
    ap.add_argument("--gap", type=float, default=0, help="jeda detik antar fase (mode --no-prompt)")
    ap.add_argument("--label", default="")
    ap.add_argument("--ref-hr")
    ap.add_argument("--ref-src")
    ap.add_argument("--room")
    ap.add_argument("--vbat")
    ap.add_argument("--skin")
    ap.add_argument("--no-analyze", action="store_true")
    args = ap.parse_args()

    port = args.port or find_port()
    if not port:
        sys.exit("Board ESP32-S3 tidak ditemukan. Colok USB atau pakai --port COMx.")
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    sdir = os.path.join(SESSIONS, stamp + ("_" + args.label if args.label else ""))
    os.makedirs(sdir, exist_ok=True)

    ser = serial.Serial(port, 115200, timeout=0.05)
    rec = Recorder(ser, os.path.join(sdir, "raw_serial.tsv"))
    rec.start()
    print("Sesi %s  port %s\nDiagnosa pin & I2C..." % (sdir, port))
    if args.cfg:
        rec.send("cfg " + args.cfg)
        time.sleep(1)
    rec.send("diag")
    if not rec.wait_end("diag", 20):
        print("!! tidak ada respons diag; firmware sensor_evidence_lab sudah di-flash?")

    for item in args.phases.split(","):
        name, dur = item.split(":")
        if name in MANUAL_ONLY:
            print("!! fase '%s' butuh ENTER per segmen: jalankan dari pio device monitor (menu 7/8)" % name)
            continue
        print("\n== Fase '%s' (%s s) ==\n   %s" % (name, dur, INSTRUKSI.get(name, "")))
        ask("   ENTER kalau siap... ", args.no_prompt)
        if args.no_prompt and args.gap:
            time.sleep(args.gap)
        rec.send("%s %s" % (name, dur))
        if not rec.wait_end(name, float(dur) + 120):
            print("!! fase %s tidak selesai (timeout)" % name)
        if name == "finger":
            hr = args.ref_hr or ask("   HR smartwatch selama fase ini (mis. 95,97; kosong = lewati): ", args.no_prompt)
            if hr:
                rec.send("hr " + hr)
            src = args.ref_src or ask("   Nama smartwatch (kosong = lewati): ", args.no_prompt)
            if src:
                rec.send("src " + src)
        if name == "skin":
            sk = args.skin or ask("   Suhu kulit termometer (°C, kosong = lewati): ", args.no_prompt)
            if sk:
                rec.send("skint " + sk)
    room = args.room or ask("\nSuhu,RH ruangan referensi (mis. 29.5,60; kosong = lewati): ", args.no_prompt)
    if room:
        rec.send("room " + room)
    vb = args.vbat or ask("Tegangan baterai multimeter (V, kosong = lewati): ", args.no_prompt)
    if vb:
        rec.send("vbat " + vb)
    note = ask("Catatan bebas: ", args.no_prompt) or args.label
    if note:
        rec.send("note " + note)
    time.sleep(1)
    rec.stop_evt.set()
    rec.join(timeout=2)
    ser.close()
    with open(os.path.join(sdir, "session_meta.json"), "w", encoding="utf-8") as f:
        json.dump({"session": os.path.basename(sdir), "start": stamp, "port": port, "label": args.label},
                  f, indent=2, ensure_ascii=False)
    print("\nRekaman mentah: %s" % os.path.join(sdir, "raw_serial.tsv"))
    if not args.no_analyze:
        subprocess.call([sys.executable, os.path.join(HERE, "analyze_evidence.py"), sdir])


if __name__ == "__main__":
    main()
