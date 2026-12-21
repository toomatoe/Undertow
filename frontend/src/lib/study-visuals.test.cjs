/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const result = {};
new Function("exports", ts.transpileModule(fs.readFileSync(__dirname + "/study-visuals.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText)(result);
const { barGeometry, elapsedLabel } = result;

test("signed bars share a zero baseline and symmetric scale", () => {
  assert.deepEqual(barGeometry(-0.01, 0.02), { left: 25, width: 25 });
  assert.deepEqual(barGeometry(0.02, 0.02), { left: 50, width: 50 });
  assert.deepEqual(barGeometry(0, 0.02), { left: 50, width: 0 });
  assert.equal(barGeometry(null, 0.02), null);
  assert.equal(barGeometry(NaN, 0.02), null);
});
test("elapsed time reports observed duration, not invented progress", () => {
  const start = "2026-01-01T00:00:00Z";
  assert.equal(elapsedLabel(start, Date.parse(start) + 65000), "1m 5s elapsed");
  assert.equal(elapsedLabel(start, Date.parse(start) + 3660000), "1h 1m elapsed");
  assert.equal(elapsedLabel("bad", 1), "Elapsed time unavailable");
});
