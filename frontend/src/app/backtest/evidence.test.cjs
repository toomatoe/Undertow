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
    if (name.startsWith("./")) {
      const base = path.join(path.dirname(file), name);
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

const { selectTrades } = loadSource(path.join(__dirname, "../../lib/trade-log.ts"));
const sampleTrades = [
  { ticker: "ABC", company: "Alpha Labs", form: "424B5", exit_reason: "time", entry_date: "2023-01-01", net_pnl: -10 },
  { ticker: "DEF", company: "Alpha Medical", form: "424B4", exit_reason: "recall", entry_date: "2023-01-02", net_pnl: 15 },
  { ticker: "GHI", company: "Gamma", form: "424B5", exit_reason: "time", entry_date: "2023-01-03", net_pnl: 25 },
];
test("trade log search accepts case-insensitive ticker, company and form tokens", () => {
  assert.deepEqual(selectTrades(sampleTrades, " alpha  424b5 ", "", "date_desc").map(t => t.ticker), ["ABC"]);
  assert.deepEqual(selectTrades(sampleTrades, "def", "", "date_desc").map(t => t.ticker), ["DEF"]);
  assert.deepEqual(selectTrades(sampleTrades, "nonexistent", "", "date_desc"), []);
});
test("trade log combines exit and search filters and sorts without mutating the archived list", () => {
  assert.deepEqual(selectTrades(sampleTrades, "424b5", "time", "pnl_desc").map(t => t.ticker), ["GHI", "ABC"]);
  assert.deepEqual(selectTrades(sampleTrades, "", "recall", "date_asc").map(t => t.ticker), ["DEF"]);
  assert.deepEqual(selectTrades(sampleTrades, "  ", "", "date_asc").map(t => t.ticker), ["ABC", "DEF", "GHI"]);
  assert.deepEqual(sampleTrades.map(t => t.ticker), ["ABC", "DEF", "GHI"]);
});

const TradeLog = loadSource(path.join(__dirname, "../../components/backtest/TradeLog.tsx")).default;
test("trade log exposes the selected period, search and CSV result count", () => {
  const trades = Array.from({ length: 51 }, (_, i) => ({
    ...sampleTrades[0], ticker: `TEST${i}`, filed: "2023-01-01", exit_date: "2023-01-02", days_held: 1,
    entry_price: 2, exit_move: 0.01, net_return: -0.01, filing_url: "https://www.sec.gov/example",
  }));
  const html = renderToStaticMarkup(React.createElement(TradeLog, { periods: { A: { trades }, B: { trades: [] } } }));
  assert.match(html, /aria-pressed="true">Period A/);
  assert.match(html, /aria-pressed="false">Period B/);
  assert.match(html, /type="search"/);
  assert.match(html, /51 of 51 trades matched/);
  assert.match(html, /Download 51 trades \(CSV\)/);
  assert.match(html, /1–50 of 51/);
  assert.doesNotMatch(html, />TEST50</);
});
test("empty trade period is distinguishable from a filtered result", () => {
  const html = renderToStaticMarkup(React.createElement(TradeLog, { periods: { A: { trades: [] } } }));
  assert.match(html, /No trades recorded for this period/);
  assert.match(html, /0 of 0 trades matched/);
  assert.match(html, /disabled="">Download 0 trades \(CSV\)/);
});
