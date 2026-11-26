"""
Jembatan serial untuk sesi yang DIKENDALIKAN AGENT (port dibuka sekali, tidak di-reset ulang).

- Membuka COMx sekali dan terus membaca; semua baris ditulis ke
  logs/device-monitor-<yymmdd>-<HHMMSS>.log dengan format filter `time` pio
  ("HH:MM:SS.mmm > baris"), jadi analyze_evidence.py membacanya seperti log pio biasa.
- Perintah dikirim dengan menaruh file teks di folder kontrol (default logs/ctl/):
  isi file = satu atau beberapa baris; tiap baris dikirim + CRLF. Baris kosong = ENTER.
  File dihapus setelah dikirim. File `STOP` menghentikan jembatan.
- Status ditulis ke logs/ctl/status.txt (nama log, jumlah baris, #END terakhir).

Kenapa: membuka-tutup port memicu reset board (DTR/RTS) dan setelan `cfg` hilang; selain itu
hanya satu program boleh memegang port (lihat CLAUDE.md).

Pakai:
  py -3.13 tools/serial_bridge.py --port COM7          (jalan di background)
  echo diag > logs/ctl/001.cmd                          (kirim perintah)
  py -3.13 tools/serial_bridge.py --wait-end diag       (tunggu sampai #END,diag muncul)
"""

import argparse
import glob
import os
import sys
import time
from datetime import datetime

import serial

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LOGS = os.path.join(ROOT, "logs")
CTL = os.path.join(LOGS, "ctl")


def run(port):
    os.makedirs(CTL, exist_ok=True)
    for f in glob.glob(os.path.join(CTL, "*")):
        os.remove(f)
    name = "device-monitor-%s.log" % datetime.now().strftime("%y%m%d-%H%M%S")
    path = os.path.join(LOGS, name)
    out = open(path, "w", encoding="utf-8", newline="\n")
    s = serial.Serial(port, 115200, timeout=0.05)
    buf, n, last_end = b"", 0, ""

    def status():
        with open(os.path.join(CTL, "status.txt"), "w", encoding="utf-8") as f:
            f.write("log=%s\nlines=%d\nlast_end=%s\nt=%.1f\n" % (name, n, last_end, time.time()))

    status()
    print("log:", path, flush=True)
    last_status = 0
    while True:
        if os.path.exists(os.path.join(CTL, "STOP")):
            break
        try:
            if s is None:
                s = serial.Serial(port, 115200, timeout=0.05)
                out.write("%s > [BRIDGE] port tersambung lagi\n" % datetime.now().strftime("%H:%M:%S.%f")[:-3])
            for cf in sorted(glob.glob(os.path.join(CTL, "*.cmd"))):
                lines = open(cf, encoding="utf-8").read().splitlines() or [""]
                for ln in lines:
                    s.write((ln.strip() + "\r\n").encode())
                    time.sleep(0.15)
                os.remove(cf)          # hapus hanya setelah benar-benar terkirim
            chunk = s.read(16384)
        except Exception as e:
            out.write("%s > [BRIDGE] serial error: %s\n" % (datetime.now().strftime("%H:%M:%S.%f")[:-3], e))
            out.flush()
            try:
                if s is not None:
                    s.close()
            except Exception:
                pass
            s = None
            time.sleep(0.5)
            continue
        if chunk:
            buf += chunk
            *lines, buf = buf.split(b"\n")
            ts = datetime.now().strftime("%H:%M:%S.%f")[:-3]
            for raw in lines:
                line = raw.decode(errors="replace").rstrip("\r")
                out.write("%s > %s\n" % (ts, line))
                n += 1
                if line.startswith("#END,"):
                    last_end = line.split(",")[1]
            out.flush()
        if time.time() - last_status > 0.5:
            status()
            last_status = time.time()
    out.close()
    s.close()
    os.remove(os.path.join(CTL, "STOP"))
    print("berhenti", flush=True)


def wait_end(phase, timeout):
    """Tunggu #END,<phase> muncul di log aktif; cetak ringkasan status live terakhir."""
    t0 = time.time()
    st = os.path.join(CTL, "status.txt")
    log = dict(l.split("=", 1) for l in open(st, encoding="utf-8").read().splitlines())["log"]
    path = os.path.join(LOGS, log)
    start_size = os.path.getsize(path)
    while time.time() - t0 < timeout:
        with open(path, encoding="utf-8", errors="replace") as f:
            f.seek(start_size)
            new = f.read()
        if "#END,%s" % phase in new:
            return new
        time.sleep(0.5)
    return None


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", default="COM7")
    ap.add_argument("--wait-end")
    ap.add_argument("--timeout", type=float, default=300)
    a = ap.parse_args()
    if a.wait_end:
        r = wait_end(a.wait_end, a.timeout)
        if r is None:
            sys.exit("timeout menunggu #END,%s" % a.wait_end)
        keep = [l for l in r.splitlines() if not any(l.split(" > ", 1)[-1].startswith(k) for k in
                ("F,", "M,", "G,", "T,", "P,", "Q,", "X,", "U,", "L,", "K,", "W,", "E,", "B,REG", "B,SCAN"))]
        print("\n".join(keep[-60:]))
    else:
        run(a.port)
