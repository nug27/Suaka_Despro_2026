import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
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
  const body = { full_name: " Test Staff ", email: " test@example.com ", role: "nakes", posko_id: "a1000000-0000-0000-0000-000000000001", contact_number: " 123 ", current_address: " Alamat " };
  for (const invalid of [{ full_name: " " }, { role: "invalid" }, { email: "invalid" }, { posko_id: "POS-001" }, { contact_number: [] }]) {
    assert.equal((await post({ ...body, ...invalid })).status, 400);
  }
  assert.equal(calls.length, 0);
  const result = await post(body);
  assert.equal(result.status, 201);
  assert.equal((await result.json()).data.posko_id, body.posko_id);
  assert.deepEqual(calls[0].values.slice(0, 6), ["Test Staff", "nakes", "test@example.com", "123", "Alamat", body.posko_id]);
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
