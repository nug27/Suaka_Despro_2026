import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { pool } from "../config/db.js";
import deviceRouter from "./devices.js";
import survivorRouter from "./survivors.js";

async function serve(t, router) {
  const app = express();
  app.use(express.json());
  app.use(router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return (body) => fetch(`http://127.0.0.1:${server.address().port}/`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
const id = "a1000000-0000-0000-0000-000000000001";

test("register device validates MAC and references, rejects manual battery, and handles duplicate MAC", async (t) => {
  const post = await serve(t, deviceRouter);
  const calls = [];
  let error;
  t.mock.method(pool, "query", async (sql, values) => {
    if (error) throw Object.assign(new Error("db error"), { code: error });
    calls.push(values);
    return { rows: [{ id, mac_address: values[0] }] };
  });
  const body = { mac_address: "aa:bb:cc:dd:ee:99", posko_id: id };
  for (const invalid of [{ mac_address: "invalid" }, { posko_id: "POS-001" }, { survivor_id: "rina" }, { battery_percentage: "90" }, { battery_percentage: "NaN" }, { battery_percentage: "1.5" }]) assert.equal((await post({ ...body, ...invalid })).status, 400);
  assert.equal(calls.length, 0);
  assert.equal((await post(body)).status, 201);
  assert.deepEqual(calls[0], ["AA:BB:CC:DD:EE:99", id, null]);
  error = "23505";
  assert.equal((await post(body)).status, 409);
  error = "23503";
  assert.equal((await post(body)).status, 400);
});

test("register survivor commits pairing together and rolls back on unavailable device or database error", async (t) => {
  const post = await serve(t, survivorRouter);
  const calls = [];
  let occupied = false;
  let failPair = false;
  let releases = 0;
  t.mock.method(pool, "connect", async () => ({
    query: async (sql, values) => {
      calls.push({ sql, values });
      if (sql.startsWith("SELECT camp_id")) return { rows: [{ camp_id: "ACTUAL-POSKO" }] };
      if (sql.startsWith("SELECT id FROM posko_staff")) return { rows: [{ id }] };
      if (sql.startsWith("SELECT id, survivor_id")) return { rows: [{ id, survivor_id: occupied ? id : null }] };
      if (sql.includes("INSERT INTO survivors")) return { rows: [{ id, full_name: values[0] }] };
      if (sql.startsWith("UPDATE devices") && failPair) throw Object.assign(new Error("FK"), { code: "23503" });
      return { rows: [] };
    },
    release: () => { releases++; },
  }));
  const body = { full_name: " Test Survivor ", posko_id: id, device_id: id, assigned_staff_id: id, gender: "L", date_of_birth: "2000-01-01", emergency_contact_relation: "orang_tua" };
  for (const invalid of [{ full_name: " " }, { posko_id: "utara" }, { gender: "bad" }, { date_of_birth: "2000-02-30" }, { emergency_contact_relation: "orang-tua" }]) assert.equal((await post({ ...body, ...invalid })).status, 400);
  assert.equal(calls.length, 0);
  assert.equal((await post(body)).status, 201);
  assert.equal(calls.at(-1).sql, "COMMIT");
  const insert = calls.find((call) => call.sql.includes("INSERT INTO survivors"));
  assert.equal(insert.values[0], "Test Survivor");
  assert.equal(insert.values[1], "ACTUAL-POSKO");
  assert.ok(calls.some((call) => call.sql.includes("FOR UPDATE")));
  calls.length = 0;
  occupied = true;
  assert.equal((await post(body)).status, 409);
  assert.equal(calls.at(-1).sql, "ROLLBACK");
  assert.ok(!calls.some((call) => call.sql.includes("INSERT")));
  calls.length = 0;
  occupied = false;
  failPair = true;
  assert.equal((await post(body)).status, 400);
  assert.equal(calls.at(-1).sql, "ROLLBACK");
  assert.ok(!calls.some((call) => call.sql === "COMMIT"));
  assert.equal(releases, 3);
});
