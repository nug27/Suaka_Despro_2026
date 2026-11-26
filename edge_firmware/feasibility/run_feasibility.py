from __future__ import annotations

import argparse, json, pickle
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import signal
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, confusion_matrix, f1_score, roc_auc_score

SUBJECT_IDS = [2,3,4,5,6,7,8,9,10,11,13,14,15,16,17]
FS_BVP, FS_EDA, FS_ACC, LABEL_FS = 64, 4, 32, 700
WINDOW, PURITY, SEED = 60, .9, 42
SETS = {"A":["hr","rmssd","eda"], "B":["hr","eda"], "C":["hr","rmssd"]}
MODELS = {"logistic": lambda: LogisticRegression(class_weight="balanced", max_iter=2000, random_state=SEED),
          "rf15_d4": lambda: RandomForestClassifier(n_estimators=15,max_depth=4,class_weight="balanced",random_state=SEED),
          "rf15_d8": lambda: RandomForestClassifier(n_estimators=15,max_depth=8,class_weight="balanced",random_state=SEED)}

def label_for(y, a, b):
    x = y[int(a*LABEL_FS):int(b*LABEL_FS)]
    x = x[np.isin(x,[1,2])]
    if not len(x): return None, 0.
    v,c = np.unique(x, return_counts=True); i=int(np.argmax(c))
    return {1:0,2:1}[int(v[i])], float(c[i]/c.sum())

def first_baseline_start(y):
    idx=np.flatnonzero(y==1)
    return float(idx[0]/LABEL_FS) if len(idx) else 0.

def extract_bvp(x):
    if len(x)<FS_BVP*2 or not np.all(np.isfinite(x)): return None
    sos=signal.butter(3,[.5,8],btype="bandpass",fs=FS_BVP,output="sos")
    z=signal.sosfiltfilt(sos,x)
    peaks,_=signal.find_peaks(z,distance=int(FS_BVP*60/180))
    if len(peaks)<3: return None
    rr=np.diff(peaks)/FS_BVP*1000
    valid=(rr>=333.333)&(rr<=1500.)
    frac=float(valid.mean())
    if valid.sum()<2: return None
    rr=rr[valid]
    return float(60000/rr.mean()), float(np.sqrt(np.mean(np.diff(rr)**2))), frac

def extract_bvp_filtered(x):
    if len(x)<FS_BVP*2: return None
    peaks,_=signal.find_peaks(x,distance=int(FS_BVP*60/180))
    if len(peaks)<3: return None
    rr=np.diff(peaks)/FS_BVP*1000; valid=(rr>=333.333)&(rr<=1500.)
    if valid.sum()<2: return None
    rr=rr[valid]
    return float(60000/rr.mean()), float(np.sqrt(np.mean(np.diff(rr)**2))), float(valid.mean())

def build(data_dir, stride):
    rows=[]
    for sid in SUBJECT_IDS:
        with (data_dir/f"S{sid}.pkl").open("rb") as f: d=pickle.load(f,encoding="latin1")
        w=d["signal"]["wrist"]
        bvp=np.asarray(w["BVP"]).reshape(-1); eda=np.asarray(w["EDA"]).reshape(-1); acc=np.asarray(w["ACC"])
        lab=np.asarray(d["label"]).reshape(-1); total=len(bvp)/FS_BVP; base_start=first_baseline_start(lab)
        sos=signal.butter(3,[.5,8],btype="bandpass",fs=FS_BVP,output="sos")
        bvp_filtered=signal.sosfiltfilt(sos,bvp)
        for start in np.arange(0,total-WINDOW+1,stride):
            end=float(start+WINDOW); y,p=label_for(lab,start,end)
            if y is None or p<PURITY: continue
            bf=extract_bvp_filtered(bvp_filtered[int(start*FS_BVP):int(end*FS_BVP)])
            if bf is None: continue
            ee=eda[int(start*FS_EDA):int(end*FS_EDA)]
            aa=acc[int(start*FS_ACC):int(end*FS_ACC)]
            if len(ee)<FS_EDA*4 or len(aa)<2: continue
            mag=np.linalg.norm(aa[:,:3] if aa.ndim==2 and aa.shape[1]>=3 else aa.reshape(-1,1),axis=1)
            eda_mean=float(np.mean(ee))
            rows.append(dict(subject=f"S{sid}",label=y,t_start=float(start),hr=bf[0],rmssd=bf[1],eda=eda_mean,eda_mean=eda_mean,peak_valid_frac=bf[2],acc_mag_std=float(np.std(mag)),baseline_segment_start=base_start))
    return pd.DataFrame(rows)

def calibration_mask(df,n):
    return (df.label==0)&(df.t_start < df.baseline_segment_start+n*60)

def transform(raw, df, train_idx, test_idx, variant, n, cols):
    names=["hr","rmssd","eda"]
    r=raw.copy().astype(float)
    if variant=="V0":
        baseline_train=train_idx & (df.label.to_numpy()==0)
        if not baseline_train.any(): baseline_train=train_idx
        stats={c:(float(np.mean(r[baseline_train, names.index(c)])),float(np.std(r[baseline_train, names.index(c)]))) for c in names}
        for c in cols:
            j=names.index(c); mu,sd=stats[c]; r[:,j]=(r[:,j]-mu)/max(sd,1e-6)
        return r[:,[names.index(c) for c in cols]], {"stats":stats,"calibration":[]}
    cal=calibration_mask(df,n).to_numpy()
    for s in df.subject.unique():
        sm=(df.subject.to_numpy()==s); cm=sm&cal
        if not cm.any(): cm=sm&(df.label.to_numpy()==0)
        for j in range(3):
            base=float(np.mean(r[cm,j]));
            if j==0: r[sm,j]=r[sm,j]-base
            elif j==1: r[sm,j]=np.log(np.maximum(r[sm,j],1e-6)/max(base,1e-6))
            else: r[sm,j]=r[sm,j]/max(base,1e-6)-1
    stats={c:float(np.std(r[train_idx & ~cal[df.index.to_numpy()]],)) if False else None for c in cols}
    # std constants are fitted only on non-calibration training windows.
    keep=np.zeros(len(df),dtype=bool); keep[train_idx]=True; keep &= ~cal
    for c in cols:
        j=names.index(c); stats[c]=float(np.std(r[keep,j])); r[:,j]/=max(stats[c],1e-6)
    return r[:,[names.index(c) for c in cols]], {"stats":stats,"calibration":df.index[cal].tolist()}

def score(y,p,prob):
    return dict(ba=float(balanced_accuracy_score(y,p)), f1=float(f1_score(y,p,zero_division=0)), auc=float(roc_auc_score(y,prob)) if len(np.unique(y))==2 else float("nan"))

def eval_config(df, variant,n,feature_set,model_name, perturb=None, movement=None):
    names=["hr","rmssd","eda"]; raw=df[names].to_numpy(float); y=df.label.to_numpy(int); groups=df.subject.to_numpy()
    per=[]; agg=[]; cms=[]; all_test=[]
    for subj in sorted(np.unique(groups)):
        tr=groups!=subj; te=groups==subj
        if movement == "exclude_high":
            threshold=float(np.percentile(df.loc[tr,"acc_mag_std"],90))
            tr &= df.acc_mag_std.to_numpy()<=threshold; te &= df.acc_mag_std.to_numpy()<=threshold
        if variant.startswith("V1"):
            tr &= ~calibration_mask(df,n).to_numpy(); te &= ~calibration_mask(df,n).to_numpy()
        xraw=raw.copy(); rng=np.random.default_rng(SEED+hash(subj)%1000)
        if perturb and perturb["type"]=="eda": xraw[te,2]=xraw[te,2]*perturb["scale"]+perturb["offset"]*float(np.mean(raw[te,2]))
        if perturb and perturb["type"]=="hr": xraw[te,0]=xraw[te,0]+rng.normal(0,perturb["sigma"],te.sum())+perturb["bias"]
        if perturb and perturb["type"]=="rmssd":
            q=np.flatnonzero(te); take=rng.random(len(q))<.30; xraw[q[take],1]*=rng.uniform(1,3,take.sum())
        x,meta=transform(xraw,df,tr,te,"V0" if variant=="V0" else "V1",n,SETS[feature_set])
        if perturb and perturb["type"]=="missing_eda" and "eda" in SETS[feature_set]: x[te,SETS[feature_set].index("eda")]=0
        model=MODELS[model_name](); model.fit(x[tr],y[tr]); p=model.predict(x[te]); prob=model.predict_proba(x[te])[:,1]
        z=score(y[te],p,prob); z["subject"]=subj; per.append(z); cms.append(confusion_matrix(y[te],p,labels=[0,1])); all_test.append((y[te],p,prob))
    yy=np.concatenate([a[0] for a in all_test]); pp=np.concatenate([a[1] for a in all_test]); pr=np.concatenate([a[2] for a in all_test])
    s=score(yy,pp,pr); s.update(subject_min=float(min(a["ba"] for a in per)),subject_median=float(np.median([a["ba"] for a in per])),subject_max=float(max(a["ba"] for a in per)),confusion=np.sum(cms,axis=0).tolist(),per_subject=per)
    return s

def baseline_results(df):
    y=df.label.to_numpy(int); groups=df.subject.to_numpy(); out={}
    for kind in ["majority","hr_only"]:
        vals=[]
        for subj in sorted(np.unique(groups)):
            tr=groups!=subj; te=groups==subj
            if kind=="majority": p=np.full(te.sum(),int(np.bincount(y[tr]).argmax()))
            else:
                h=df.hr.to_numpy(); cand=np.unique((h[tr][:-1]+h[tr][1:])/2) if tr.sum()>1 else [np.mean(h[tr])]
                best=(-1,None,None)
                for t in cand:
                    for sign in [1,-1]:
                        q=(sign*h[tr]>=sign*t).astype(int); b=balanced_accuracy_score(y[tr],q)
                        if b>best[0]: best=(b,t,sign)
                p=(best[2]*h[te]>=best[2]*best[1]).astype(int)
            vals.append(float(balanced_accuracy_score(y[te],p)))
        out[kind]=dict(mean=float(np.mean(vals)),min=float(np.min(vals)),median=float(np.median(vals)),max=float(np.max(vals)))
    return out

def main():
    ap=argparse.ArgumentParser(); ap.add_argument("--data",type=Path,default=Path("../../suaka-ai-core/data")); args=ap.parse_args(); root=Path(__file__).parent; export=root/"export"; export.mkdir(exist_ok=True)
    data_dir=(root/args.data).resolve() if not args.data.is_absolute() else args.data.resolve()
    p15=root/"windows_stride15.csv"; p60=root/"windows_stride60.csv"
    if p15.exists() and p60.exists() and "eda" in pd.read_csv(p60,nrows=1).columns:
        df15=pd.read_csv(p15); df60=pd.read_csv(p60)
    else:
        df15=build(data_dir,15); df60=build(data_dir,60); df15.to_csv(p15,index=False); df60.to_csv(p60,index=False)
    results={"metadata":{"subjects":SUBJECT_IDS,"purity":PURITY,"window_sec":60,"strides_sec":[15,60],"seed":SEED},"configs":{},"baselines":baseline_results(df60),"movement":{}}
    for stride,df in [(15,df15),(60,df60)]:
        results[f"stride{stride}"]={}
        for variant,n in [("V0",0),("V1_N1",1),("V1_N2",2),("V1_N3",3)]:
            results[f"stride{stride}"][variant]={}
            for fs in SETS:
                for mn in MODELS:
                    results[f"stride{stride}"][variant][f"{fs}/{mn}"]=eval_config(df,variant,n,fs,mn)
    # Robustness and movement are reported on final-cadence data and best model per variant.
    for variant,n in [("V0",0),("V1_N1",1),("V1_N2",2),("V1_N3",3)]:
        cand=results["stride60"][variant]; key=max(cand,key=lambda k:cand[k]["ba"]); fs,mn=key.split("/"); clean=cand[key]
        r={"selected":key,"clean_ba":clean["ba"],"perturbations":{}}
        perts=[("eda_scale_0.5",{"type":"eda","scale":.5,"offset":0}),("eda_scale_2",{"type":"eda","scale":2,"offset":0}),("eda_offset_plus20",{"type":"eda","scale":1,"offset":.2}),("eda_offset_minus20",{"type":"eda","scale":1,"offset":-.2}),("hr_sigma2",{"type":"hr","sigma":2,"bias":0}),("hr_sigma5",{"type":"hr","sigma":5,"bias":0}),("hr_sigma10",{"type":"hr","sigma":10,"bias":0}),("hr_bias_plus3",{"type":"hr","sigma":0,"bias":3}),("hr_bias_minus3",{"type":"hr","sigma":0,"bias":-3}),("rmssd_inflate30pct",{"type":"rmssd"}),("eda_missing",{"type":"missing_eda"})]
        for name,p in perts:
            z=eval_config(df60,variant,n,fs,mn,p); r["perturbations"][name]={"ba":z["ba"],"drop":clean["ba"]-z["ba"]}
        if variant=="V1_N2":
            r["without_high_motion"]=eval_config(df60,variant,n,fs,mn,movement="exclude_high")
        results["configs"][variant]={"selected":key,"clean":clean,"robustness":r}
    for c in [0,1]:
        m=df60.label==c; results["movement"][str(c)]={"mean_acc_mag_std":float(df60.loc[m,"acc_mag_std"].mean()),"n":int(m.sum())}
    # Fold-local movement threshold and evaluation.
    mov=[]
    for subj in sorted(df60.subject.unique()):
        tr=df60.subject!=subj; te=df60.subject==subj; threshold=float(np.percentile(df60.loc[tr,"acc_mag_std"],90)); mov.append({"subject":subj,"threshold_train_p90":threshold,"high_motion_test_fraction":float((df60.loc[te,"acc_mag_std"]>threshold).mean())})
    results["movement"]["fold_thresholds"]=mov
    results["movement"]["high_motion_fraction_by_label"]={str(c):float((df60.loc[df60.label==c,"acc_mag_std"]>np.percentile(df60.acc_mag_std,90)).mean()) for c in [0,1]}
    (root/"results.json").write_text(json.dumps(results,indent=2,allow_nan=True),encoding="utf-8")
    best=results["configs"]["V1_N2"]; fs,mn=best["selected"].split("/"); model=MODELS[mn](); df=df60; names=SETS[fs]; raw=df[["hr","rmssd","eda"]].to_numpy(float); y=df.label.to_numpy(int); allx=[]
    # Export a deployable full-data reference using V1 subject calibration and training-only std analogue (all non-cal rows).
    cal=calibration_mask(df,2).to_numpy(); keep=~cal; x,export_meta=transform(raw,df,keep,keep,"V1",2,names); model.fit(x[keep],y[keep]); pickle.dump(model,(export/f"model_{fs}_{mn}_V1_N2.pkl").open("wb"))
    constants={"feature_order":names,"variant":"V1","baseline_minutes":2,"baseline_formula":{"hr":"hr-mean_baseline","rmssd":"log(rmssd/mean_baseline)","eda":"eda/mean_baseline-1"},"std_constants":{"note":"per-feature std from non-calibration windows of all training data for exported full-data reference","values":{c:float(export_meta["stats"][c]) for c in names}},"window_sec":60,"stride_sec":60,"purity":PURITY,"source":"WESAD wrist; no delta_temp"}
    (export/"constants.json").write_text(json.dumps(constants,indent=2),encoding="utf-8")
    if mn=="logistic": (export/"logistic_coefficients.json").write_text(json.dumps({"feature_order":names,"coef":model.coef_.tolist(),"intercept":model.intercept_.tolist()},indent=2),encoding="utf-8")
    print(json.dumps({"windows_stride15":len(df15),"windows_stride60":len(df60),"best_V1_N2":best["selected"],"best_ba":best["clean"]["ba"]}))

if __name__=="__main__": main()
