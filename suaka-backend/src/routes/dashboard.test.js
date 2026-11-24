import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { pool } from "../config/db.js";
import dashboardRouter from "./dashboard.js";

test("dashboard counts devices and camps independently and returns real telemetry with one row per survivor", async (t) => {
  const app = express();
  app.use("/api/dashboard", dashboardRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const calls = [];
  let empty = false;
  t.mock.method(pool, "query", async (sql, values) => {
    calls.push({ sql, values });
    if (sql.includes("FROM survivors s")) return { rows: empty ? [] : [
      { id: "s1", full_name: "Test Survivor", posko: { camp_id: "PK1" }, devices: { id: "d1", current_status: "running", is_online: true, last_sync: new Date().toISOString() } },
      { id: "s2", full_name: "No Device", devices: null },
    ] };
    if (sql.includes("FROM telemetry_logs")) return { rows: [{ device_id: "d1", stress_prediction: 1, recorded_at: new Date().toISOString() }] };
    if (sql.includes('AS "totalDevices"')) return { rows: [{ totalDevices: 5, activeDevices: 2, totalStaff: 7, totalPosko: 4 }] };
    throw new Error("Unexpected query");
  });
  const base = `http://127.0.0.1:${server.address().port}/api/dashboard`;
  const r = await fetch(`${base}?posko_id=camp-uuid&staff_id=staff-uuid`);
  assert.equal(r.status, 200);
  const result = await r.json();
  assert.equal(result.stats.totalSurvivors, 2);
  assert.equal(result.stats.totalDevices, 5);
  assert.equal(result.stats.activeDevices, 2);
  assert.equal(result.stats.inactiveDevices, 3);
  assert.equal(result.stats.totalStaff, 7);
  assert.equal(result.stats.totalPosko, 4);
  assert.equal(result.data[0].telemetry.stressPrediction, 1);
  assert.equal(result.data[1].device, null);
  assert.match(calls[0].sql, /LEFT JOIN LATERAL/);
  assert.match(calls[0].sql, /LIMIT 1/);
  assert.deepEqual(calls[0].values, ["camp-uuid", "staff-uuid"]);
  empty = true;
  const emptyResult = await (await fetch(base)).json();
  assert.deepEqual(emptyResult.data, []);
  assert.equal(emptyResult.stats.totalSurvivors, 0);
  assert.equal(emptyResult.stats.totalDevices, 5);
});
