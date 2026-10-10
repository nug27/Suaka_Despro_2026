# Suaka_Despro_2026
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
