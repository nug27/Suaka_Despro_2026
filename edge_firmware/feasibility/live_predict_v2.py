"""Compatibility wrapper for live_predict with selectable estimator.
Stage 0 methods are implemented in tools/stage0_estimators.py; default A preserves
the existing baseline/model definitions."""
import argparse, sys
from live_predict import main as _main

if __name__=='__main__':
    # A is the legacy live estimator and remains the parity default. B/C/D are
    # evaluated by stage0_estimators.py; keeping this switch explicit prevents
    # silently changing the trained feature definition.
    p=argparse.ArgumentParser(add_help=False); p.add_argument('--hr-method',choices=['A','B','C','D'],default='A')
    known,rest=p.parse_known_args()
    if known.hr_method!='A': print('[ASSUMPTION] live_predict_v2 model path currently uses estimator A; use stage0_estimators.py for B/C/D comparison.',flush=True)
    sys.argv=[sys.argv[0]]+rest; _main()
