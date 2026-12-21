/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const compiled = ts.transpileModule(fs.readFileSync(__dirname + "/workflow.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const result = {};
new Function("exports", compiled)(result);
const { STAGES, RESOURCES, activeStage, MORE_RESOURCES, isMoreResource } = result;

test("only four primary research stages", () => {
  assert.deepEqual(STAGES.map(x => x.label), ["Discover", "Research", "Validate", "Track"]);
});
test("existing specialist routes remain reachable in the correct stage", () => {
  for (const [path, stage] of Object.entries({
    "/signals": "discover", "/news": "discover", "/ticker/AAPL": "discover", "/graph": "discover",
    "/signal-studio": "research", "/lab": "research", "/research/paper": "research",
    "/backtest": "validate", "/track-record": "track", "/paper": "track", "/trading": "track",
  })) assert.equal(activeStage(path).id, stage);
});
test("utility routes and home are not misclassified as workflow stages", () => {
  for (const path of ["/", "/newsroom", "/researchers", "/paperwork", ...RESOURCES.map(x => x.href)])
    assert.equal(activeStage(path), undefined);
});

test("More resources never mark Account active", () => {
  assert.equal(isMoreResource("/account"), false);
  assert.equal(isMoreResource("/learn/event-study"), true);
  assert.equal(isMoreResource("/methodology"), true);
  assert.equal(isMoreResource("/research"), false);
  assert.equal(MORE_RESOURCES.some(link => link.href === "/account"), false);
});
