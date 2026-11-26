<<<<<<< HEAD
﻿# Suaka_Despro_2026
Kelompok 
Nama : 
1. Malik
2. Wiellona
3. Ulil
4. Rafly

## Node-RED MQTT ke Supabase

File `node-red-suaka-mqtt.json` menerima telemetry MQTT dari broker EMQX, lalu melakukan upsert ke Supabase REST API:

- `telemetry` -> `telemetry_logs` dengan conflict key `telemetry_id`
- `device/status` -> `devices` dengan conflict key `device_id`
- `survivor/profile` -> `survivors` dengan conflict key `survivor_id`
- `haptic_events` -> `haptic_events` dengan conflict key `event_id`

Supabase tidak menyediakan endpoint MQTT. Karena itu MQTT tetap digunakan sebagai transport dari ESP32 ke Node-RED, sedangkan Supabase menjadi tujuan penyimpanan datanya.

Sebelum deploy flow, atur environment Node-RED berikut pada host yang menjalankan Node-RED, bukan di file flow:

```text
SUPABASE_URL=https://hvsijtjpjfwwwlpfoktw.supabase.co
SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
```

`SUPABASE_SERVICE_ROLE_KEY` hanya dipakai Node-RED untuk REST API dan tidak boleh dikirim ke browser atau di-commit. Karena key service role sudah pernah dibagikan di chat, rotasi key tersebut di Supabase sebelum deployment. Pastikan tabel dan unique constraint yang disebut di atas sudah dibuat; nama kolom yang dikirim flow mengikuti payload dummy telemetry.
=======
# experiment/sensor-evidence

Branch **eksperimen yang terpisah total** dari pekerjaan utama SUAKA.

- Branch ini **orphan**: tidak punya riwayat bersama dengan `main`, `firmware`, `software`, dll.
  Merge ke branch tim tidak dimaksudkan dan tidak boleh dilakukan.
- Isinya cuma satu "ruang": [`sensor_evidence_lab/`](sensor_evidence_lab/), paket investigasi bukti
  sensor (firmware bukti, tools analisis Python, dokumentasi, hasil).
- GUI Python `suaka_hw_logger` **tidak** disertakan.

Mulai dari:
1. [`sensor_evidence_lab/CLAUDE.md`](sensor_evidence_lab/CLAUDE.md): aturan, brief, hasil sementara, langkah berikutnya
2. [`sensor_evidence_lab/INVESTIGASI.md`](sensor_evidence_lab/INVESTIGASI.md): hipotesis, bukti, log sesi
3. [`sensor_evidence_lab/README.md`](sensor_evidence_lab/README.md): cara pakai firmware & tools

Checkout terpisah tanpa mengganggu working tree utama:

```bash
git fetch origin
git worktree add ../SUAKA_experiment_branch experiment/sensor-evidence
```
>>>>>>> 2db47a270468b6faea40a8114600b51fb366cd06
