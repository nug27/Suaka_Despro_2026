import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { pool } from "../config/db.js";
import survivorRouter from "./survivors.js";

async function serve(t) {
  const app = express();
  app.use(express.json());
  app.use("/survivors", survivorRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/survivors`;
}
const id = "c1000000-0000-0000-0000-000000000001";
const device = "d1000000-0000-0000-0000-000000000001";

test("survivor detail returns the requested profile, stored battery, telemetry and real haptic events", async (t) => {
  const base = await serve(t);
  let missing = false;
  const calls = [];
  t.mock.method(pool, "query", async (sql, values) => {
    calls.push({ sql, values });
    if (sql.includes("FROM survivors s")) return { rows: missing ? [] : [{ id, full_name: "Actual profile", assigned_staff_id: id, devices: { id: device, battery_percentage: 61 } }] };
    if (sql.includes("FROM telemetry_logs")) return { rows: [{ id: "log", avg_hr_bpm: "82", recorded_at: new Date().toISOString() }] };
    if (sql.includes("FROM haptic_events")) return { rows: [{ id: "haptic", telemetry_log_id: "log", triggered_at: new Date().toISOString() }] };
    throw new Error("Unexpected query");
  });
  assert.equal((await fetch(`${base}/bad`)).status, 400);
  assert.equal((await fetch(`${base}/${id}?range=bad`)).status, 400);
  assert.equal(calls.length, 0);
  const result = await (await fetch(`${base}/${id}`)).json();
  assert.equal(result.data.profile.id, id);
  assert.equal(result.data.profile.assigned_staff_id, id);
  assert.equal(result.data.device.battery_percentage, 61);
  assert.equal(result.data.telemetryHistory[0].avg_hr_bpm, "82");
  assert.equal(result.data.hapticEventCount24h, 1);
  assert.equal(result.data.hapticEvents[0].telemetry_log_id, "log");
  assert.deepEqual(calls[0].values, [id]);
  assert.match(calls[0].sql, /LEFT JOIN LATERAL/);
  missing = true;
  assert.equal((await fetch(`${base}/${id}`)).status, 404);
});

test("survivor edit saves profile and pairing atomically, protects occupied devices and returns 404", async (t) => {
  const base = await serve(t);
  const calls = [];
  let occupied = false;
  let missing = false;
  let failPair = false;
  let releases = 0;
  t.mock.method(pool, "connect", async () => ({
    query: async (sql, values) => {
      calls.push({ sql, values });
      if (sql.startsWith("SELECT id FROM survivors")) return { rows: missing ? [] : [{ id }] };
      if (sql.startsWith("SELECT camp_id")) return { rows: [{ camp_id: "REAL-CAMP" }] };
      if (sql.startsWith("SELECT id, survivor_id")) return { rows: [{ id: device, survivor_id: occupied ? device : id }] };
      if (sql.startsWith("UPDATE survivors") || sql.startsWith("SELECT * FROM survivors")) return { rows: [{ id }] };
      if (sql.startsWith("UPDATE devices SET survivor_id = $1") && failPair) throw Object.assign(new Error("FK"), { code: "23503" });
      return { rows: [] };
    },
    release: () => { releases++; },
  }));
  const put = (body) => fetch(`${base}/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  assert.equal((await put({ full_name: " " })).status, 400);
  assert.equal(calls.length, 0);
  const body = { full_name: " Updated ", posko_id: id, device_id: device };
  assert.equal((await put(body)).status, 200);
  assert.equal(calls.at(-1).sql, "COMMIT");
  const update = calls.find((call) => call.sql.startsWith("UPDATE survivors"));
  assert.deepEqual(update.values, [id, "Updated", "REAL-CAMP", id]);
  assert.ok(calls.some((call) => call.sql.startsWith("UPDATE devices SET survivor_id = NULL")));
  calls.length = 0;
  occupied = true;
  assert.equal((await put(body)).status, 409);
  assert.equal(calls.at(-1).sql, "ROLLBACK");
  assert.ok(!calls.some((call) => call.sql.startsWith("UPDATE")));
  occupied = false;
  failPair = true;
  calls.length = 0;
  assert.equal((await put(body)).status, 400);
  assert.equal(calls.at(-1).sql, "ROLLBACK");
  failPair = false;
  calls.length = 0;
  assert.equal((await put({ device_id: "" })).status, 200);
  assert.ok(calls.some((call) => call.sql.startsWith("UPDATE devices SET survivor_id = NULL") && call.values[1] === null));
  missing = true;
  assert.equal((await put(body)).status, 404);
  assert.equal(releases, 5);
});
