from __future__ import annotations
import json, pickle
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, confusion_matrix, f1_score, roc_auc_score, brier_score_loss

from run_feasibility import calibration_mask, transform

ROOT=Path(__file__).resolve().parent; SEED=42

def reliability(y,p,bins=10):
    edges=np.linspace(0,1,bins+1); rows=[]
    for i in range(bins):
        m=(p>=edges[i]) & ((p<edges[i+1]) if i<bins-1 else (p<=edges[i+1]))
        rows.append({"bin":f"[{edges[i]:.1f},{edges[i+1]:.1f}{']' if i==bins-1 else ')'}","n":int(m.sum()),"mean_p":float(p[m].mean()) if m.any() else None,"stress_rate":float(y[m].mean()) if m.any() else None})
    return rows

def collect(df, model_name, cols):
    y=df.label.to_numpy(int); groups=df.subject.to_numpy(); raw=df[["hr","rmssd","eda"]].to_numpy(float); all_y=[]; all_p=[]; per=[]; cms=[]
    for subject in sorted(np.unique(groups)):
        tr=(groups!=subject) & ~calibration_mask(df,2).to_numpy(); te=(groups==subject) & ~calibration_mask(df,2).to_numpy()
        x,_=transform(raw,df,tr,te,"V1",2,cols)
        model=LogisticRegression(class_weight="balanced",max_iter=2000,random_state=SEED).fit(x[tr],y[tr])
        p=model.predict_proba(x[te])[:,1]; pred=(p>=.5).astype(int); yy=y[te]
        per.append({"subject":subject,"ba":float(balanced_accuracy_score(yy,pred)),"f1":float(f1_score(yy,pred,zero_division=0)),"auc":float(roc_auc_score(yy,p))}); cms.append(confusion_matrix(yy,pred,labels=[0,1])); all_y.append(yy); all_p.append(p)
    yy=np.concatenate(all_y); pp=np.concatenate(all_p); pred=(pp>=.5).astype(int)
    return {"ba":float(balanced_accuracy_score(yy,pred)),"f1":float(f1_score(yy,pred,zero_division=0)),"auc":float(roc_auc_score(yy,pp)),"brier":float(brier_score_loss(yy,pp)),"confusion":np.sum(cms,axis=0).tolist(),"per_subject":per,"reliability_10":reliability(yy,pp,10),"y":yy,"p":pp}

def main():
    df=pd.read_csv(ROOT/"windows_stride60.csv"); results={}
    for name,cols in [("hr_only",["hr"]),("hr_eda",["hr","eda"])]: results[name]=collect(df,name,cols)
    export=ROOT/"export"/"hr_only"; export.mkdir(exist_ok=True)
    keep=~calibration_mask(df,2).to_numpy(); raw=df[["hr","rmssd","eda"]].to_numpy(float); x,meta=transform(raw,df,keep,keep,"V1",2,["hr"]); y=df.label.to_numpy(int); model=LogisticRegression(class_weight="balanced",max_iter=2000,random_state=SEED).fit(x[keep],y[keep]); pickle.dump(model,(export/"model.pkl").open("wb"))
    constants={"feature_order":["hr"],"variant":"V1","baseline_minutes":2,"baseline_formula":{"hr":"hr-mean_baseline"},"std_constants":{"values":{"hr":float(meta["stats"]["hr"])}},"window_sec":60,"stride_sec":60,"source":"WESAD wrist; no delta_temp"}
    (export/"constants.json").write_text(json.dumps(constants,indent=2)); (export/"coefficients.json").write_text(json.dumps({"feature_order":["hr"],"coef":model.coef_.tolist(),"intercept":model.intercept_.tolist(),"logit":"intercept + sum(coef_i * x_i), contribution_i=coef_i*x_i"},indent=2))
    serial={"metadata":{"command":".venv\\Scripts\\python.exe run_hr_only.py","loso_folds":15,"window_stride":60},"models":{}}
    for k,v in results.items(): serial["models"][k]={a:b for a,b in v.items() if a not in ("y","p")}
    (ROOT/"hr_only_results.json").write_text(json.dumps(serial,indent=2))
    lines=["# HR-only feasibility result","",f"[VERIFIED-RUN] Command: `.venv\\Scripts\\python.exe run_hr_only.py`.","[VERIFIED-RUN] LOSO memakai 15 subject; transform V1 N=2 dan semua std fold hanya dari subject training.","", "| Model | BA | F1 | AUC | Brier | Confusion [baseline,stress] |","|---|---:|---:|---:|---:|---|"]
    for k,v in results.items(): lines.append(f'| {k} | {v["ba"]:.4f} | {v["f1"]:.4f} | {v["auc"]:.4f} | {v["brier"]:.4f} | {v["confusion"]} |')
    lines += ["","[VERIFIED-RUN] Nilai per subject (BA/F1/AUC):"]
    for k,v in results.items(): lines.append("- "+k+": "+", ".join(f'{x["subject"]}={x["ba"]:.3f}/{x["f1"]:.3f}/{x["auc"]:.3f}' for x in v["per_subject"]))
    lines += ["","## Reliability table (10 bins)",""]
    for k,v in results.items():
        lines += [f"### {k}","| Bin | n | mean p | observed stress |","|---|---:|---:|---:|"]
        for x in v["reliability_10"]:
            mp="" if x["mean_p"] is None else f'{x["mean_p"]:.4f}'; sr="" if x["stress_rate"] is None else f'{x["stress_rate"]:.4f}'
            lines.append(f'| {x["bin"]} | {x["n"]} | {mp} | {sr} |')
    lines += ["","[VERIFIED-RUN] Model B adalah model export hr+eda dari feasibility; metrik kalibrasi dihitung ulang dengan LOSO pada windows_stride60.csv. Tidak ada klaim akurasi hardware.","[VERIFIED-RUN] Kontribusi logit saat inferensi: `logit = intercept + coef_hr * hr_d_terstandar` untuk HR-only; untuk B ditambah `coef_eda * eda_r_terstandar`."]
    (ROOT/"HR_ONLY_RESULTS.md").write_text("\n".join(lines)+"\n")
    print(json.dumps({k:{a:v[a] for a in ["ba","f1","auc","brier"]} for k,v in results.items()}))

if __name__=="__main__": main()
