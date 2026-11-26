import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import { createSession, requireAdmin, requireUser, adminOnlyWrites } from "./access.js";
import authRouter from "../routes/auth.js";

test("admin privileges cannot be claimed by nakes, forged headers, anonymous requests or revoked sessions", async (t) => {
  const password = "AccessTest123!";
  const admin = { id: "admin-id", email: "admin@test.invalid", full_name: "Test Admin", role: "admin", password_hash: await bcrypt.hash(password, 4) };
  const nakes = { ...admin, id: "nakes-id", email: "nakes@test.invalid", role: "nakes" };
  const users = new Map([[admin.id, admin], [nakes.id, nakes]]);
  t.mock.method(pool, "query", async (sql, [value]) => ({ rows: [...users.values()].filter((user) => sql.includes("WHERE email") ? user.email === value : user.id === value) }));
  const app = express();
  app.use(express.json());
  app.use("/auth", authRouter);
  app.use(requireUser);
  let writes = 0;
  for (const path of ["/staff", "/posko"]) {
    app.use(path, adminOnlyWrites);
    app.get(path, (req, res) => res.json({ success: true }));
    app.post(path, (req, res) => { writes++; res.json({ success: true }); });
    app.put(`${path}/id`, (req, res) => { writes++; res.json({ success: true }); });
    app.delete(`${path}/id`, (req, res) => { writes++; res.json({ success: true }); });
  }
  for (const path of ["/transfer/preview", "/transfer/run", "/setup/seed-users"]) app.post(path, requireAdmin, (req, res) => { writes++; res.json({ success: true }); });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (path, method = "GET", token, body) => fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), "X-Role": "admin" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const nakesToken = createSession(nakes);
  const adminToken = createSession(admin);
  assert.match(adminToken, /^[a-f0-9]{64}$/);
  for (const path of ["/staff", "/posko", "/transfer/preview", "/transfer/run", "/setup/seed-users"]) {
    assert.equal((await request(path, "POST", nakesToken, { role: "admin", email: admin.email, password })).status, 403);
    assert.equal((await request(path, "POST")).status, 401);
  }
  for (const path of ["/staff/id", "/posko/id"]) for (const method of ["PUT", "DELETE"]) assert.equal((await request(path, method, nakesToken, { role: "admin" })).status, 403);
  assert.equal((await request("/staff", "POST", "local-token-admin-id")).status, 401);
  assert.equal(writes, 0);
  assert.equal((await request("/staff", "GET", nakesToken)).status, 200);
  assert.equal((await request("/posko", "POST", adminToken)).status, 200);
  admin.role = "nakes";
  assert.equal((await request("/staff", "POST", adminToken)).status, 403);
  admin.role = "admin";
  assert.equal((await request("/auth/login", "POST", undefined, { email: admin.email, password: "wrong" })).status, 401);
  const login = await (await request("/auth/login", "POST", undefined, { email: admin.email, password })).json();
  assert.match(login.token, /^[a-f0-9]{64}$/);
  const me = await (await request("/auth/me", "GET", login.token)).json();
  assert.equal(me.user.role, "admin");
  assert.equal(Object.hasOwn(me.user, "password_hash"), false);
  assert.equal((await request("/auth/logout", "POST", login.token)).status, 200);
  assert.equal((await request("/auth/me", "GET", login.token)).status, 401);
  admin.password_hash = "changed";
  assert.equal((await request("/staff", "POST", adminToken)).status, 401);
  users.delete(nakes.id);
  assert.equal((await request("/auth/me", "GET", nakesToken)).status, 401);
  const expired = createSession(admin);
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 8 * 60 * 60 * 1000);
  assert.equal((await request("/auth/me", "GET", expired)).status, 401);
});
