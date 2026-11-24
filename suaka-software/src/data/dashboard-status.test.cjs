const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const source = fs.readFileSync(`${__dirname}/dashboard-mock-data.ts`, "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const scope = { exports: {} };
vm.runInNewContext(compiled, scope);
const { getPhysiologicalStatus, isWithinDataRange } = scope.exports;

test("live dashboard uses current telemetry time, device state and actual date for filters", () => {
  const now = Date.now();
  const ago = (minutes) => new Date(now - minutes * 60000).toISOString();
  const row = { deviceSystemStatus: "running", lastSyncAt: ago(1), telemetryRecordedAt: ago(5), stressPrediction: 1 };
  assert.equal(getPhysiologicalStatus(row, now), "Stress");
  assert.equal(getPhysiologicalStatus({ ...row, stressPrediction: 0 }, now), "Normal");
  assert.equal(getPhysiologicalStatus({ ...row, telemetryRecordedAt: ago(31) }, now), "No Data");
  assert.equal(getPhysiologicalStatus({ ...row, telemetryRecordedAt: null }, now), "No Data");
  assert.equal(getPhysiologicalStatus({ ...row, deviceSystemStatus: "offline" }, now), "No Data");
  assert.equal(getPhysiologicalStatus({ ...row, deviceSystemStatus: "error_contact" }, now), "No Data");
  assert.equal(getPhysiologicalStatus({ ...row, telemetryRecordedAt: "bad" }, now), "No Data");
  assert.equal(isWithinDataRange(ago(30), "1h"), true);
  assert.equal(isWithinDataRange(ago(61), "1h", now), false);
  assert.equal(isWithinDataRange(ago(1441), "24h", now), false);
  assert.equal(isWithinDataRange(ago(-5), "1h", now), false);
  assert.equal(isWithinDataRange("bad", "1h", now), false);
  assert.equal(isWithinDataRange(null, "1h", now), false);
});
