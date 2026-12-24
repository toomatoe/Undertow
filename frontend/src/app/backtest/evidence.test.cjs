/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function loadSource(file) {
  const result = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  new Function("exports", "require", code)(result, (name) => {
    if (name.endsWith(".css")) return {};
    if (name.startsWith("@/")) {
      const base = path.join(__dirname, "../..", name.slice(2));
      return loadSource(fs.existsSync(base + ".tsx") ? base + ".tsx" : base + ".ts");
    }
    return require(name);
  });
  return result;
}
const EvidencePanel = loadSource(path.join(__dirname, "EvidencePanel.tsx")).default;
const gate = (name, status) => ({ gate: name, status, value: "result", threshold: "required", why: "reason" });
function render(report) {
  return renderToStaticMarkup(React.createElement(EvidencePanel, { report }));
}
test("archived report displays unknown coverage instead of invented zeros", () => {
  const html = render({ readiness: [gate("Old gate", "pass")], coverage: { A: { companies_in_size_range: 100 }, B: {} } });
  assert.match(html, /Older report/);
  assert.match(html, /Not recorded/);
  assert.match(html, /does not establish complete SEC coverage/);
  assert.match(html, /Candidate issuers<\/dt><dd>100/);
});
test("new report distinguishes recorded zero from missing submissions and groups failed checks first", () => {
  const html = render({ readiness: [gate("Passed gate", "pass"), gate("SEC submissions coverage", "fail"), gate("Pending gate", "pending")], coverage: { A: { issuer_submissions_unavailable: 7, submission_pages_unavailable: 0 }, B: {} } });
  assert.doesNotMatch(html, /Older report/);
  assert.match(html, /Issuer submissions missing<\/dt><dd>7/);
  assert.match(html, /Historical pages missing<\/dt><dd>0/);
  assert.ok(html.indexOf("SEC submissions coverage") < html.indexOf("Passed gate"));
  assert.ok(html.indexOf("Passed gate") < html.indexOf("Pending gate"));
});
