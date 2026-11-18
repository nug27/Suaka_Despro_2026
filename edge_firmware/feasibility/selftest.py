from __future__ import annotations
import json, pickle
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.metrics import balanced_accuracy_score, confusion_matrix
from demo_common import ROOT, extract_hr, load_model, normalized_features, probability_from_coefficients
from run_feasibility import calibration_mask, transform

def main():
    fs=100.; t=np.arange(120*100)/fs; ppg=100000+1000*np.sin(2*np.pi*1.2*t); h=extract_hr(ppg,fs); assert h and abs(h["hr"]-72)<1.0, h
    rows=[]
    for name in ["hr","hr_eda"]:
        model,constants,coeff=load_model(name); x=np.asarray([0.25] if name=="hr" else [0.25,-0.10]); pickle_p=float(model.predict_proba([x])[0,1]); manual,logit,contrib=probability_from_coefficients(x,coeff); assert abs(pickle_p-manual)<1e-9, (name,pickle_p,manual); rows.append({"model":name,"p_pickle":pickle_p,"p_manual":manual,"abs_diff":abs(pickle_p-manual),"logit":logit,"contribution":contrib})
    df=pd.read_csv(ROOT/"windows_stride60.csv"); y=df.label.to_numpy(int); keep=~calibration_mask(df,2).to_numpy(); raw=df[["hr","rmssd","eda"]].to_numpy(float); full=[]
    for name,cols in [("hr",["hr"]),("hr_eda",["hr","eda"])]:
        model,constants,_=load_model(name); x,_=transform(raw,df,keep,keep,"V1",2,cols); p=model.predict(x); full.append({"model":name,"ba_full_subject_training":float(balanced_accuracy_score(y[keep],p[keep])),"confusion":confusion_matrix(y[keep],p[keep],labels=[0,1]).tolist(),"n":int(keep.sum())})
    out={"ppg_1_2hz":{"hr_bpm":h["hr"],"rr_frac":h["rr_frac"]},"coefficient_checks":rows,"wesad_full_data_fit_checks":full,"note":"full-data model check, not LOSO and not hardware accuracy"}
    (ROOT/"selftest_results.json").write_text(json.dumps(out,indent=2)); lines=["# Selftest result","", "[VERIFIED-RUN] Command: `.venv\\Scripts\\python.exe selftest.py`.",f'[VERIFIED-RUN] Synthetic 1.2 Hz PPG at 100 Hz for 120 s produced HR={h["hr"]:.6f} bpm; expected approximately 72 bpm.',"[VERIFIED-RUN] For both models, pickle probability and manual coefficient probability differed by <1e-9.","[VERIFIED-RUN] WESAD windows_stride60 check uses models trained on all non-calibration subjects; this is not LOSO and is not hardware validation.","", "| Model | full-data BA | confusion | n |","|---|---:|---|---:|"]+[f'| {x["model"]} | {x["ba_full_subject_training"]:.4f} | {x["confusion"]} | {x["n"]} |' for x in full]
    (ROOT/"SELFTEST_RESULTS.md").write_text("\n".join(lines)+"\n"); print(json.dumps(out))
if __name__=="__main__": main()
