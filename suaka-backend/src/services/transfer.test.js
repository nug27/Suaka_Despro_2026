import test from "node:test";
import assert from "node:assert/strict";
import { tables, transfer, transferRow } from "./transfer.js";

test("credentials excluded without modifying local rows", () => {
  const row = { id: "1", password: "secret", password_hash: "local-hash", auth_user_id: "local", full_name: "Admin" };
  assert.deepEqual(transferRow("posko_staff", row), { id: "1", full_name: "Admin" });
  assert.equal(row.password, "secret");
  assert.equal(row.password_hash, "local-hash");
  assert.deepEqual(transferRow("posko", { id: "1", staff_coordinator_id: "2" }), { id: "1" });
});

test("copies dependencies before restoring coordinator and stops on cloud error", async () => {
  const calls = [];
  const client = { async query(sql, [last]) {
    return { rows: last ? [] : [{ id: "1", staff_coordinator_id: "2" }] };
  } };
  const cloud = { from(table) { return {
    async upsert(rows, options) { calls.push(table); assert.equal(options.onConflict, "id"); return {}; },
    update(row) { return { async eq(key, id) { calls.push("coordinator"); assert.equal(id, "1"); return {}; } }; },
  }; } };
  const progress = {};
  await transfer(client, cloud, progress);
  assert.deepEqual(calls, ["posko", "posko_staff", "coordinator", ...tables.slice(2)]);
  assert.equal(progress.haptic_events, 1);
  await assert.rejects(transfer(client, { from() { return { async upsert() { return { error: { message: "conflict" } }; } }; } }, {}), /posko: conflict/);
});
