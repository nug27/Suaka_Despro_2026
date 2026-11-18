# SUAKA local serial monitor

This is a developer debugging tool for `edge_firmware/suaka_sensor_ai`. It
reads the optional `@CFG`, `@S`, `@RAW`, `@BEAT`, `@CAL`, `@WIN`, and `@EVT`
records, keeps the original received lines in `logs/`, and shows live sensor
and prediction-trace windows. It does not add a firmware product feature.

## Setup in PowerShell

From this directory:

```powershell
py -3.10 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

If PowerShell blocks activation for the current user, use
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` or invoke
`.venv\Scripts\python.exe` directly.

## Run

```powershell
python monitor.py --port COM5
python monitor.py --port COM5 --baud 115200 --window-s 60
python monitor.py --replay tests/fixtures/sample_synthetic.log
python monitor.py --replay tests/fixtures/sample_synthetic.log --speed 10 --text
```

When `--port` is omitted, the monitor lists ports and auto-selects the only
one found. The default baud is read from the nearest `platformio.ini` when
possible, otherwise it is 115200. In serial mode, lines are saved verbatim to
`logs/YYYYMMDD_HHMMSS.log`; lines that do not start with `@` are printed to
stdout and are still saved.

The reader runs in a separate thread and reconnects after a USB disconnect.
The monitor sets DTR and RTS false before opening the port, but some USB/UART
configurations can still reset an ESP32. Do not run this at the same time as a
PlatformIO Serial Monitor because a serial port normally has one owner.

The GUI has two windows: `SUAKA - Sensor Live` and `SUAKA - Prediction Trace`.
Use left/right or up/down in the trace window, or click a window index, to
select a prediction window. The selected time span is shaded on the IR plot.
Warnings such as small calibration `n`, an applied standard-deviation floor,
and large absolute z-scores are display heuristics only.

## Tests

```powershell
python -m pytest -q
python monitor.py --replay tests/fixtures/sample_synthetic.log --text
```

The fixture is synthetic and explicitly not sensor data.
