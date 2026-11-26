import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import staffRouter from "./staff.js";

test("create staff validates fields, saves posko UUID, and handles duplicate email and missing posko", async (t) => {
  const app = express();
  app.use(express.json());
  app.use("/api/staff", staffRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const calls = [];
  let errorCode;
  t.mock.method(pool, "query", async (sql, values) => {
    if (errorCode) throw Object.assign(new Error("database error"), { code: errorCode });
    calls.push({ sql, values });
    return { rows: [{ id: "new-staff", full_name: values[0], posko_id: values[5] }] };
  });
  const post = (body) => fetch(`http://127.0.0.1:${server.address().port}/api/staff`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const body = { full_name: " Test Staff ", email: " test@example.com ", role: "nakes", posko_id: "a1000000-0000-0000-0000-000000000001", contact_number: " 123 ", current_address: " Alamat ", password: "TestPassword123!" };
  for (const invalid of [{ full_name: " " }, { role: "invalid" }, { email: "invalid" }, { posko_id: "POS-001" }, { contact_number: [] }, { password: undefined }, { password: "short" }, { password: "x".repeat(73) }, { password: "é".repeat(37) }]) {
    assert.equal((await post({ ...body, ...invalid })).status, 400);
  }
  assert.equal(calls.length, 0);
  const result = await post(body);
  assert.equal(result.status, 201);
  assert.equal((await result.json()).data.posko_id, body.posko_id);
  assert.deepEqual(calls[0].values.slice(0, 6), ["Test Staff", "nakes", "test@example.com", "123", "Alamat", body.posko_id]);
  assert.match(calls[0].sql, /posko_id, password_hash/);
  assert.notEqual(calls[0].values[6], body.password);
  assert.equal(await bcrypt.compare(body.password, calls[0].values[6]), true);
  assert.doesNotMatch(calls[0].sql.split("RETURNING")[1], /password/);
  errorCode = "23505";
  const duplicate = await post(body);
  assert.equal(duplicate.status, 409);
  assert.match((await duplicate.json()).message, /Email sudah digunakan/);
  errorCode = "23503";
  const missing = await post(body);
  assert.equal(missing.status, 400);
  assert.match((await missing.json()).message, /Posko tidak ditemukan/);
});

test("edit staff loads public fields, validates changes, and updates only the requested staff", async (t) => {
  const app = express();
  app.use(express.json());
  app.use("/api/staff", staffRouter);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const id = "b1000000-0000-0000-0000-000000000001";
  const calls = [];
  let missing = false;
  let errorCode;
  t.mock.method(pool, "query", async (sql, values) => {
    if (errorCode) throw Object.assign(new Error("db error"), { code: errorCode });
    calls.push({ sql, values });
    return { rows: missing ? [] : [{ id, full_name: "Updated" }] };
  });
  const base = `http://127.0.0.1:${server.address().port}/api/staff`;
  const put = (body) => fetch(`${base}/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  assert.equal((await fetch(`${base}/invalid`)).status, 400);
  assert.equal(calls.length, 0);
  const read = await fetch(`${base}/${id}`);
  assert.equal(read.status, 200);
  assert.equal((await read.json()).data.id, id);
  assert.deepEqual(calls[0].values, [id]);
  assert.doesNotMatch(calls[0].sql, /password|SELECT \*/);
  for (const body of [{ full_name: " " }, { role: "invalid" }, { email: "bad" }, { posko_id: "POS-001" }]) assert.equal((await put(body)).status, 400);
  assert.equal(calls.length, 1);
  const result = await put({ full_name: " Updated ", role: "nakes", current_address: " New address " });
  assert.equal(result.status, 200);
  assert.deepEqual(calls[1].values, [id, "Updated", "nakes", "New address"]);
  assert.match(calls[1].sql, /UPDATE posko_staff.*WHERE id = \$1/);
  assert.doesNotMatch(calls[1].sql, /password/);
  const changed = await put({ password: "UpdatedPassword123!" });
  assert.equal(changed.status, 200);
  const passwordUpdate = calls.at(-1);
  assert.match(passwordUpdate.sql, /SET password_hash = \$2/);
  assert.equal(await bcrypt.compare("UpdatedPassword123!", passwordUpdate.values[1]), true);
  assert.doesNotMatch(passwordUpdate.sql.split("RETURNING")[1], /password/);
  errorCode = "23505";
  assert.equal((await put({ email: "taken@example.com" })).status, 409);
  errorCode = "23503";
  assert.equal((await put({ posko_id: id })).status, 400);
  errorCode = undefined;
  missing = true;
  assert.equal((await fetch(`${base}/${id}`)).status, 404);
  assert.equal((await put({ full_name: "Updated" })).status, 404);
  assert.equal((await put({})).status, 404);
});
