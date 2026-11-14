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

test("edit posko loads by UUID and updates the same row, with validation and not-found responses", async (t) => {
  const app = express();
  app.use(express.json());
  app.use("/api/posko", poskoRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const id = "b1000000-0000-0000-0000-000000000001";
  const body = { camp_id: "UPDATED", camp_address: "Alamat baru", hotline: "123", staff_coordinator_id: "a1000000-0000-0000-0000-000000000001" };
  let missing = false;
  const calls = [];
  t.mock.method(pool, "query", async (sql, values) => {
    calls.push({ sql, values });
    return { rows: missing ? [] : [{ id, ...body }] };
  });
  const base = `http://127.0.0.1:${server.address().port}/api/posko`;
  assert.equal((await fetch(`${base}/POSKO-01`)).status, 400);
  assert.equal(calls.length, 0);
  const read = await fetch(`${base}/${id}`);
  assert.equal((await read.json()).data.id, id);
  assert.deepEqual(calls[0].values, [id]);
  const update = () => fetch(`${base}/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await update();
  assert.equal(result.status, 200);
  assert.equal((await result.json()).data.id, id);
  assert.match(calls[1].sql, /UPDATE posko.*WHERE id = \$5/);
  assert.deepEqual(calls[1].values, [body.camp_id, body.camp_address, body.staff_coordinator_id, body.hotline, id]);
  const invalid = await fetch(`${base}/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(invalid.status, 400);
  assert.equal(calls.length, 2);
  missing = true;
  assert.equal((await fetch(`${base}/${id}`)).status, 404);
  assert.equal((await update()).status, 404);
});
