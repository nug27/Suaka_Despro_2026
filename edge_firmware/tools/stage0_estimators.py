#!/usr/bin/env python3
"""Stage 0 HR estimator comparison and quality gate."""
import argparse, json
from pathlib import Path
import numpy as np, pandas as pd
from scipy import signal

def bp(x,fs): return signal.sosfiltfilt(signal.butter(3,[0.5,8],btype='bandpass',fs=fs,output='sos'),x)
def A(x,fs):
    y=bp(x,fs); p,_=signal.find_peaks(y,distance=max(1,int(fs*60/180))); rr=np.diff(p)/fs
    v=rr[(rr>=1/3)&(rr<=1.5)]
    return 60/np.mean(v) if len(v)>=2 else np.nan
def B(x,fs):
    y=bp(x,fs); f,p=signal.welch(y,fs=fs,nperseg=min(len(y),4096)); m=(f>=.7)&(f<=3); return float(f[m][np.argmax(p[m])]*60) if m.any() else np.nan
def C(x,fs):
    y=bp(x,fs); ac=signal.correlate(y-y.mean(),y-y.mean(),mode='full')[len(y)-1:]; lo,hi=int(.33*fs),int(1.5*fs); k=lo+int(np.argmax(ac[lo:hi+1]));
    if 0<k<len(ac)-1:
        q=ac[k-1:k+2]; d=.5*(q[0]-q[2])/(q[0]-2*q[1]+q[2]) if q[0]-2*q[1]+q[2] else 0; k+=d
    return 60*fs/k if k else np.nan
def D(x,fs):
    y=bp(x,fs); f,p=signal.periodogram(y,fs=fs); m=(f>=.7)&(f<=3); f0=f[m][np.argmax(p[m])]; peaks,_=signal.find_peaks(y,distance=max(1,int(fs*60/(f0*60))),prominence=max(np.std(y)*.3,1e-9)); rr=np.diff(peaks)/fs; rr=rr[(rr>=1/3)&(rr<=1.5)]; return 60/np.mean(rr) if len(rr)>=2 else np.nan
def main():
    ap=argparse.ArgumentParser(); ap.add_argument('csv',type=Path); ap.add_argument('--out-dir',type=Path,required=True); ap.add_argument('--ir-min',type=float,default=50000); ap.add_argument('--ir-frac-min',type=float,default=.8); ap.add_argument('--ac-min',type=float,default=.2); ap.add_argument('--motion-max',type=float,default=.2); a=ap.parse_args()
    df=pd.read_csv(a.csv); t=df.t_ms.to_numpy(float); fs=1000/np.median(np.diff(t)); rows=[]; start=t[0]; end=t[-1]
    while start+60000<=end+1e-6:
        w=df[(df.t_ms>=start)&(df.t_ms<start+60000)]; ir=w.ir.to_numpy(float); valid=np.isfinite(ir)&(ir>=a.ir_min); vals=[A(ir[valid],fs),B(ir[valid],fs),C(ir[valid],fs),D(ir[valid],fs)] if valid.sum()>=3 else [np.nan]*4
        y=bp(ir[valid],fs) if valid.sum()>10 else np.array([]); ac=float(np.max(signal.correlate(y-y.mean(),y-y.mean(),mode='full')[len(y)-1:][int(.33*fs):int(1.5*fs)+1])/np.sum((y-y.mean())**2)) if len(y) else 0
        acc=np.sqrt(w.ax**2+w.ay**2+w.az**2); motion=float(np.std(acc)); finite=[v for v in vals if np.isfinite(v)]; agree=(max(finite)-min(finite)<=5) if len(finite)>=3 else False; ok=valid.mean()>=a.ir_frac_min and ac>=a.ac_min and agree and motion<=a.motion_max
        rows.append({'start_s':(start-t[0])/1000,'ir_frac':valid.mean(),'ac_strength':ac,'acc_std_g':motion,'A':vals[0],'B':vals[1],'C':vals[2],'D':vals[3],'agree_5bpm':agree,'valid':ok,'reason':'' if ok else 'quality gate'})
        start+=15000
    a.out_dir.mkdir(parents=True,exist_ok=True); out=pd.DataFrame(rows); out.to_csv(a.out_dir/'stage0_estimators.csv',index=False); (a.out_dir/'stage0_summary.json').write_text(json.dumps({'fs_hz':fs,'windows':len(out),'passed':int(out.valid.sum()),'rejected':int((~out.valid).sum())},indent=2)); print(out.to_string(index=False)); print(json.dumps({'fs_hz':fs,'windows':len(out),'passed':int(out.valid.sum()),'rejected':int((~out.valid).sum())}))
if __name__=='__main__': main()
