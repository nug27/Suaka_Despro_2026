const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

test("API uses frontend origin, preserves headers, and explains failures", async () => {
  const source = fs.readFileSync(`${__dirname}/api.ts`, "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  let request;
  let reply = () => Response.json({ success: true });
  const scope = { exports: {}, Headers, fetch: async (url, options) => { request = { url, options }; return reply(); } };
  vm.runInNewContext(compiled, scope);
  const { apiRequest } = scope.exports;
  assert.equal((await apiRequest("/posko", { method: "POST", headers: { "X-Test": "yes" }, body: "{}" })).success, true);
  assert.equal(request.url, "/api/posko");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.headers.get("X-Test"), "yes");
  assert.equal(request.options.headers.get("Content-Type"), "application/json");
  reply = () => Response.json({ message: "Koordinator tidak ditemukan." }, { status: 400 });
  await assert.rejects(() => apiRequest("/posko"), /Koordinator tidak ditemukan/);
  reply = () => new Response("Bad Gateway", { status: 502 });
  await assert.rejects(() => apiRequest("/posko"), /HTTP 502/);
  reply = () => { throw new TypeError("Failed to fetch"); };
  await assert.rejects(() => apiRequest("/posko"), /Tidak dapat terhubung/);
});
