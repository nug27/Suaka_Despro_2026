from __future__ import annotations
import argparse, csv, sys, time
from collections import deque
from pathlib import Path
import numpy as np
import pandas as pd
from demo_common import ROOT, extract_hr, load_model, normalized_features, probability_from_coefficients

class Live:
    def __init__(self,args):
        self.a=args; self.model,self.constants,self.coeffs=load_model(args.model); self.rows=[]; self.fs=None; self.warned_rate=False; self.anchor=None; self.next_start=None; self.baseline=[]; self.baseline_target=max(1,int(round(args.baseline_min))); self.predictions=[]; self.last_p=deque(maxlen=3)
        name=Path(args.replay or args.csv).stem; self.outdir=ROOT/"sessions"/name; self.outdir.mkdir(parents=True,exist_ok=True); self.log=open(self.outdir/"live_log.csv","w",newline=""); self.writer=csv.writer(self.log); self.writer.writerow(["start_s","status","hr","hr_d","p_stress","mean_p_last3","label","confidence_pct","contribution"]); self.log.flush()
    def update_rate(self):
        if len(self.rows)<5:return
        t=np.array([r["t_ms"] for r in self.rows],float); d=np.diff(t); d=d[(d>0)&np.isfinite(d)]
        if len(d): self.fs=float(1000/np.median(d))
        ir=np.array([r["ir"] for r in self.rows]); dup=np.mean(ir[1:]==ir[:-1]) if len(ir)>1 else 0
        effective=self.fs*(1-dup) if self.fs else 0
        if effective<90 and not self.warned_rate:
            print(f"PERINGATAN: rate PPG efektif {effective:.2f} Hz (<90 Hz); fs median={self.fs:.2f} Hz, fraksi identik={dup:.3f}",flush=True); self.warned_rate=True
    def window(self,start):
        end=start+self.a.window_s*1000; w=pd.DataFrame([r for r in self.rows if start<=r["t_ms"]<end]);
        if w.empty or self.fs is None:return None
        ir=w.ir.to_numpy(float); valid=np.isfinite(ir)&(ir>=self.a.ir_min); ir_frac=float(valid.mean())
        reasons=[]
        if ir_frac<self.a.ir_frac_min: reasons.append(f"ir valid {ir_frac:.3f}<{self.a.ir_frac_min}")
        feat=extract_hr(ir[valid],self.fs) if valid.sum()>=3 else None
        if feat is None: reasons.append("RR/peak tidak cukup")
        elif feat["rr_frac"]<self.a.rr_frac_min: reasons.append(f"RR valid {feat['rr_frac']:.3f}<{self.a.rr_frac_min}")
        if feat is None or reasons:return {"valid":False,"start":start,"end":end,"reason":"; ".join(reasons) or "fitur tidak tersedia","ir_frac":ir_frac}
        feat["ir_frac"]=ir_frac
        if self.a.model=="hr_eda":
            g=pd.to_numeric(w.get("gsr_us",pd.Series(np.zeros(len(w)))),errors="coerce").to_numpy(float); gv=np.isfinite(g)&(g>0); feat["eda_frac"]=float(gv.mean())
            if feat["eda_frac"]<.8: return {"valid":False,"start":start,"end":end,"reason":f"EDA/GSR valid {feat['eda_frac']:.3f}<0.8","ir_frac":ir_frac}
            feat["eda"]=float(g[gv].mean())
        return {"valid":True,"start":start,"end":end,"features":feat}
    def consume(self):
        if len(self.rows)%100==0: self.update_rate()
        if not self.rows:return
        if self.anchor is None:self.anchor=self.rows[0]["t_ms"]; self.next_start=self.anchor
        if self.next_start+self.a.window_s*1000 > self.rows[-1]["t_ms"]: return
        while self.next_start+self.a.window_s*1000 <= self.rows[-1]["t_ms"]:
            item=self.window(self.next_start); start=self.next_start
            if item is None:break
            self.next_start += (self.a.window_s if len(self.baseline)<self.baseline_target else self.a.stride_s)*1000
            if not item["valid"]:
                print(f"{(start-self.anchor)/1000:.1f}s DATA TIDAK VALID: {item['reason']}",flush=True); continue
            f=item["features"]
            if len(self.baseline)<self.baseline_target:
                if self.a.model=="hr_eda" and "eda" not in f: print("DATA TIDAK VALID: EDA baseline hilang",flush=True); continue
                self.baseline.append(f); print(f"baseline {len(self.baseline)}/2: HR={f['hr']:.2f} bpm",flush=True)
                if len(self.baseline)==self.baseline_target: print(f"KALIBRASI SELESAI: baseline V1 N={self.baseline_target}",flush=True)
                continue
            base={"hr_mean":float(np.mean([x["hr"] for x in self.baseline]))}
            if self.a.model=="hr_eda":base["eda_mean"]=float(np.mean([x["eda"] for x in self.baseline]))
            x,rawvals=normalized_features(f,base,self.constants,self.a.model); p,logit,contrib=probability_from_coefficients(x,self.coeffs); label="STRESS" if p>=self.a.uncertain_high else "NORMAL" if p<=self.a.uncertain_low else "TIDAK PASTI"; conf=max(p,1-p)*100; self.last_p.append(p); mean3=float(np.mean(self.last_p)); session_s=(start-self.anchor)/1000
            print(f"{session_s:.1f}s status=OK HR={f['hr']:.2f} hr_d={f['hr']-base['hr_mean']:.2f} p_stress={p:.4f} avg3={mean3:.4f} {label} keyakinan={conf:.1f}% kontribusi={dict(zip(self.constants['feature_order'],contrib))}",flush=True)
            self.writer.writerow([f"{session_s:.3f}","OK",f["hr"],f["hr"]-base["hr_mean"],p,mean3,label,conf,dict(zip(self.constants["feature_order"],contrib))]); self.log.flush(); self.predictions.append(p)
    def close(self):
        self.log.flush(); self.log.close(); print(f"RINGKASAN: model={self.a.model}, windows_prediksi={len(self.predictions)}, rata-rata_p_stress={np.mean(self.predictions):.4f}" if self.predictions else f"RINGKASAN: model={self.a.model}, belum ada prediksi",flush=True)

def row_from_dict(d):
    try:return {"t_ms":float(d["t_ms"]),"ir":float(d["ir"]),**({"gsr_us":float(d.get("gsr_us",0))} if "gsr_us" in d else {})}
    except (KeyError,ValueError):return None

def main():
    ap=argparse.ArgumentParser(); ap.add_argument("--csv"); ap.add_argument("--replay"); ap.add_argument("--speed",type=float,default=1.0); ap.add_argument("--model",choices=["hr","hr_eda"],default="hr"); ap.add_argument("--ir-min",type=float,default=50000); ap.add_argument("--ir-frac-min",type=float,default=.8); ap.add_argument("--rr-frac-min",type=float,default=.8); ap.add_argument("--uncertain-low",type=float,default=.4); ap.add_argument("--uncertain-high",type=float,default=.6); ap.add_argument("--window-s",type=float,default=60); ap.add_argument("--stride-s",type=float,default=15); ap.add_argument("--baseline-min",type=float,default=2); a=ap.parse_args();
    if bool(a.csv)==bool(a.replay): ap.error("pilih tepat satu --csv atau --replay")
    if a.baseline_min!=2: print("[ASSUMPTION] Model export V1 dikalibrasi N=2; --baseline-min selain 2 hanya mengubah alur demo, bukan model.",flush=True)
    live=Live(a)
    try:
        if a.replay:
            with open(a.replay,newline="") as f:
                rd=csv.DictReader(f); prev=None
                for d in rd:
                    row=row_from_dict(d)
                    if row is None:continue
                    if prev is not None and a.speed>0: time.sleep(max(0,(row["t_ms"]-prev)/1000/a.speed))
                    live.rows.append(row); live.consume(); prev=row["t_ms"]
        else:
            with open(a.csv,newline="") as f:
                header_line=f.readline()
                if not header_line:
                    raise ValueError("CSV belum memiliki header")
                fields=next(csv.reader([header_line]))
                while True:
                    line=f.readline()
                    if not line:
                        time.sleep(.5)
                        continue
                    if not line.endswith(("\n", "\r")):
                        time.sleep(.1)
                        continue
                    values=next(csv.reader([line]))
                    d=dict(zip(fields,values))
                    row=row_from_dict(d)
                    if row is not None: live.rows.append(row); live.consume()
    except KeyboardInterrupt: print("\nCtrl+C diterima",flush=True)
    finally: live.close()
if __name__=="__main__": main()
