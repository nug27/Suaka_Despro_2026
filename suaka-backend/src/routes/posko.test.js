import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { pool } from "../config/db.js";
import poskoRouter from "./posko.js";

test("create posko validates input, saves real staff ID, and reports missing coordinator", async (t) => {
  const app = express();
  app.use(express.json());
  app.use("/api/posko", poskoRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const calls = [];
  const query = t.mock.method(pool, "query", async (sql, values) => {
    calls.push({ sql, values });
    return { rows: [{ id: "new-posko", camp_id: values[0] }] };
  });
  const post = (body) => fetch(`http://127.0.0.1:${server.address().port}/api/posko`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const body = { camp_id: " TEST ", camp_address: " Alamat ", hotline: " 123 ", staff_coordinator_id: "a1000000-0000-0000-0000-000000000001" };
  assert.equal((await post({ ...body, camp_id: " " })).status, 400);
  assert.equal((await post({ ...body, staff_coordinator_id: "STAFF-001" })).status, 400);
  assert.equal(calls.length, 0);
  const result = await post(body);
  assert.equal(result.status, 201);
  assert.equal((await result.json()).success, true);
  assert.deepEqual(calls[0].values, ["TEST", "Alamat", body.staff_coordinator_id, "123"]);
  assert.match(calls[0].sql, /INSERT INTO posko/);
  query.mock.mockImplementation(async () => { throw Object.assign(new Error("foreign key"), { code: "23503" }); });
  const invalid = await post(body);
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).message, /Koordinator tidak ditemukan/);
});
