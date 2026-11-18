from __future__ import annotations
import csv, threading, time
from pathlib import Path

def main():
    p=Path(__file__).parent/"tail_flush_test.csv"
    def writer():
        with p.open("w",newline="") as f:
            w=csv.writer(f); w.writerow(["t_ms","ir"]); f.flush()
            for i in range(3): w.writerow([i*10,100000+i]); f.flush(); time.sleep(.1)
    start=time.perf_counter(); th=threading.Thread(target=writer); th.start(); seen=0
    while time.perf_counter()-start<2:
        if p.exists():
            with p.open() as f: seen=max(seen,sum(1 for _ in f)-1)
        if seen>=1: break
        time.sleep(.05)
    th.join(); elapsed=time.perf_counter()-start; assert seen>=1 and elapsed<=2, (seen,elapsed)
    print(f"[VERIFIED-RUN] simulated flushed CSV row visible in {elapsed:.3f}s (<=2s), rows_seen={seen}")
    p.unlink(missing_ok=True)
if __name__=="__main__": main()
