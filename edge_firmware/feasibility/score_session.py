from __future__ import annotations
import argparse, json
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.metrics import balanced_accuracy_score, confusion_matrix
from demo_common import ROOT, extract_hr, load_model, normalized_features, probability_from_coefficients

def blocks_arg(s):
    out=[]
    for part in s.split(";"):
        a,b,y=part.split(","); out.append((float(a),float(b),int(y)))
    return out

def main():
    ap=argparse.ArgumentParser(); ap.add_argument("--csv",required=True); ap.add_argument("--blocks",required=True,help="start_s,end_s,label;..."); ap.add_argument("--model",choices=["hr","hr_eda"],default="hr"); ap.add_argument("--out",type=Path); ap.add_argument("--ir-min",type=float,default=50000); ap.add_argument("--ir-frac-min",type=float,default=.8); ap.add_argument("--rr-frac-min",type=float,default=.8); ap.add_argument("--window-s",type=float,default=60); ap.add_argument("--stride-s",type=float,default=15); args=ap.parse_args(); out=(args.out or (ROOT/"sessions"/Path(args.csv).stem)); out.mkdir(parents=True,exist_ok=True)
    df=pd.read_csv(args.csv); t=pd.to_numeric(df.t_ms,errors="coerce").to_numpy(float); d=np.diff(t); d=d[(d>0)&np.isfinite(d)]; fs=float(1000/np.median(d)); model,constants,coeff=load_model(args.model); blocks=blocks_arg(args.blocks); anchor=t[0]; baseline=[]; rows=[]; start=anchor; last=t[-1]
    while start+args.window_s*1000<=last+1e-9:
        m=(t>=start)&(t<start+args.window_s*1000); w=df.loc[m]; ir=pd.to_numeric(w.ir,errors="coerce").to_numpy(float); iv=np.isfinite(ir)&(ir>=args.ir_min); feat=None; reason=""
        if iv.mean()<args.ir_frac_min: reason=f"ir valid {iv.mean():.3f}"
        else:
            feat=extract_hr(ir[iv],fs)
            if feat is None: reason="peak/RR tidak cukup"
            elif feat["rr_frac"]<args.rr_frac_min: reason=f"RR valid {feat['rr_frac']:.3f}"
        if feat is not None and not reason and args.model=="hr_eda":
            g=pd.to_numeric(w.get("gsr_us",pd.Series(np.zeros(len(w)))),errors="coerce").to_numpy(float); gv=np.isfinite(g)&(g>0); feat["eda_frac"]=float(gv.mean())
            if feat["eda_frac"]<.8: reason=f"EDA valid {feat['eda_frac']:.3f}"
            else: feat["eda"]=float(g[gv].mean())
        s=(start-anchor)/1000
        if not reason and feat is not None:
            if len(baseline)<2: baseline.append(feat); status="BASELINE"
            else:
                base={"hr_mean":float(np.mean([x["hr"] for x in baseline]))};
                if args.model=="hr_eda":base["eda_mean"]=float(np.mean([x["eda"] for x in baseline]))
                x,vals=normalized_features(feat,base,constants,args.model); p,logit,contrib=probability_from_coefficients(x,coeff); status="PREDICT"; rows.append({"start_s":s,"hr":feat["hr"],"hr_d":feat["hr"]-base["hr_mean"],"p_stress":p,"logit":logit,"contribution":json.dumps(dict(zip(constants["feature_order"],contrib))),"status":status,"label":next((y for a,b,y in blocks if a<=s<b),"")})
        else: status="INVALID"
        start += (args.window_s if len(baseline)<2 else args.stride_s)*1000
    result=pd.DataFrame(rows); result.to_csv(out/"windows.csv",index=False)
    try:
        import matplotlib.pyplot as plt
        fig,ax=plt.subplots(2,1,sharex=True,figsize=(12,6)); ax[0].plot(result.start_s,result.hr,".-"); ax[0].set_ylabel("HR bpm"); ax[1].plot(result.start_s,result.p_stress,".-"); ax[1].axhline(.5,color="k",lw=.7); ax[1].set_ylabel("p stress"); ax[1].set_xlabel("session seconds")
        for a,b,y in blocks:
            for aa in ax: aa.axvspan(a,b,color="red" if y else "green",alpha=.12)
        fig.tight_layout(); fig.savefig(out/"timeline.png",dpi=140); plt.close(fig); (out/"timeline_error.txt").unlink(missing_ok=True)
    except Exception as e: (out/"timeline_error.txt").write_text(str(e))
    lines=["# Session score","",f"[VERIFIED-RUN] CSV={args.csv}; model={args.model}; fs median={fs:.3f} Hz; windows predicted={len(result)}.","[ASSUMPTION] Block labels are exploratory session annotations, not clinical ground truth.","", "| Block | n windows | mean p_stress |","|---|---:|---:|"]
    for a,b,y in blocks:
        q=result[(result.start_s>=a)&(result.start_s<b)]; lines.append(f'| {a:.1f}-{b:.1f}s label={y} | {len(q)} | {q.p_stress.mean():.4f} |' if len(q) else f'| {a:.1f}-{b:.1f}s label={y} | 0 | n/a |')
    labeled=result[result.label!=""].copy()
    if set(labeled.label.astype(int).unique())=={0,1}:
        pred=(labeled.p_stress>=.5).astype(int); lines += ["",f'[ASSUMPTION] Exploratory labels n kecil: BA={balanced_accuracy_score(labeled.label.astype(int),pred):.4f}; confusion={confusion_matrix(labeled.label.astype(int),pred,labels=[0,1]).tolist()}.']
    else: lines += ["","[ASSUMPTION] BA/confusion matrix tidak dihitung karena blok tidak memuat label normal dan stress secara lengkap."]
    (out/"summary.md").write_text("\n".join(lines)+"\n"); print(f"[VERIFIED-RUN] wrote {out}")
if __name__=="__main__": main()
