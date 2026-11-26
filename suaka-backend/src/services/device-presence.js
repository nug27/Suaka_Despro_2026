// Derive connectivity at read time; stored flags may outlive the last MQTT message.
export const liveDevicesCte = `WITH live_devices AS (
  SELECT d.id, d.mac_address, d.survivor_id, d.posko_id, d.battery_percentage, d.created_at,
    received.last_received_at AS last_sync,
    COALESCE(received.last_received_at >= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
      AND received.last_received_at <= CURRENT_TIMESTAMP, false) AS is_online,
    CASE WHEN received.last_received_at >= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
      AND received.last_received_at <= CURRENT_TIMESTAMP
      THEN COALESCE(NULLIF(d.current_status, 'offline'), 'calibrating')
      ELSE 'offline' END AS current_status
  FROM devices d
  LEFT JOIN LATERAL (
    SELECT MAX(recorded_at) AS last_telemetry_at FROM telemetry_logs WHERE device_id = d.id
  ) t ON true
  CROSS JOIN LATERAL (
    SELECT GREATEST(d.last_sync, t.last_telemetry_at) AS last_received_at
  ) received
)`;
