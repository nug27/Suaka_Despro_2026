from pathlib import Path
import math
import sys

sys.path.insert(0, str(Path(__file__).parents[1]))

from protocol import parse_line, value_as_float, value_as_int


def test_each_record_type_parses():
    lines = [
        "@CFG t=1 feat_order=hr,rmssd,eda,dtemp",
        "@S t=2 ir=123 red=456",
        "@RAW t=3 ir=123 red=456 gsr_adc=2000 temp_c=30.1 hum_pct=na accel_mag=1.0 finger=na motion=0 state=running eff_rate_hz=25 fifo_drop=na dbg_drop=0 heap_free=100000",
        "@BEAT t=4 ir=123 rr_ms=800 bpm=75.00000 accepted=1 reason=accepted",
        "@CAL t=5 event=done n_hr=10 n_rmssd=7 n_eda=100 n_dtemp=na",
        "@WIN t=20 win_id=1 t_start=10 t_end=20 hr_count=2 rr_count=2 rmssd_count=1 gsr_count=3 temp_count=na motion_samples=na finger_samples=na hr=75 rmssd=20 eda=2000 dtemp=0.1 z0=0 z1=1 z2=-1 z3=0.1 pred_allowed=1 pred=0 skip_reason=na",
        "@EVT t=6 event=state detail=running",
    ]
    assert [parse_line(line).tag for line in lines] == ["CFG", "S", "RAW", "BEAT", "CAL", "WIN", "EVT"]


def test_na_nan_and_conversions():
    record = parse_line("@RAW t=1 temp_c=nan hum_pct=na")
    assert record is not None
    assert math.isnan(value_as_float(record.get("temp_c")))
    assert value_as_float(record.get("hum_pct")) is None
    assert value_as_int("na") is None


def test_corrupt_lines_are_ignored():
    assert parse_line("@RAW") is None
    assert parse_line("@RAW t=1 broken") is None
    assert parse_line("@RAW t=1 t=2") is None
    assert parse_line("@ RAW t=1") is None
    assert parse_line("@RAW t=") is None


def test_non_protocol_text_is_ignored_by_parser():
    assert parse_line("[SENSOR] MAX30102 0x57: OK") is None
    assert parse_line("# synthetic fixture") is None

