import test from "node:test";
import assert from "node:assert/strict";
import { pool } from "../config/db.js";
import { liveDevicesCte } from "./device-presence.js";

test("PostgreSQL presence: exact 15 minutes stays active; older or missing messages are inactive", { skip: process.env.SUAKA_DATABASE_TESTS !== "1" }, async () => {
  // Read-only fixtures exercise the production SQL without modifying application tables.
  const sql = liveDevicesCte.replace("WITH live_devices", `WITH fixture_devices AS (
    SELECT id, id AS mac_address, NULL::uuid AS survivor_id, NULL::uuid AS posko_id,
      NULL::int AS battery_percentage, CURRENT_TIMESTAMP AS created_at, last_sync, current_status
    FROM (VALUES
      ('recent', CURRENT_TIMESTAMP - INTERVAL '14 minutes', 'running'),
      ('boundary', CURRENT_TIMESTAMP - INTERVAL '15 minutes', 'error_contact'),
      ('expired', CURRENT_TIMESTAMP - INTERVAL '15 minutes 0.001 seconds', 'running'),
      ('never', NULL::timestamptz, 'running'),
      ('telemetry', CURRENT_TIMESTAMP - INTERVAL '1 day', 'offline'),
      ('other-device', CURRENT_TIMESTAMP - INTERVAL '1 day', 'running'),
      ('future', CURRENT_TIMESTAMP + INTERVAL '1 day', 'running')
    ) v(id, last_sync, current_status)
  ), fixture_telemetry AS (
    SELECT 'telemetry' AS device_id, CURRENT_TIMESTAMP - INTERVAL '1 minute' AS recorded_at
  ), live_devices`).replace("FROM devices d", "FROM fixture_devices d").replace("FROM telemetry_logs", "FROM fixture_telemetry");
  try {
    const { rows } = await pool.query(`${sql} SELECT id, is_online, current_status FROM live_devices`);
    const byId = Object.fromEntries(rows.map((row) => [row.id, row]));
    assert.equal(byId.recent.is_online, true);
    assert.equal(byId.boundary.is_online, true);
    assert.equal(byId.boundary.current_status, "error_contact");
    assert.equal(byId.expired.is_online, false);
    assert.equal(byId.expired.current_status, "offline");
    assert.equal(byId.never.is_online, false);
    assert.equal(byId.telemetry.is_online, true);
    assert.equal(byId.telemetry.current_status, "calibrating");
    assert.equal(byId["other-device"].is_online, false);
    assert.equal(byId.future.is_online, false);
  } finally {
    await pool.end();
  }
});
