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

const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function newsletterComponent(path, sandbox, mocks) {
  const js = ts.transpileModule(fs.readFileSync(__dirname + "/../" + path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  const localRequire = name => {
    if (name === "@/components/SandboxEmptyState") return { IS_SANDBOX: sandbox };
    if (Object.hasOwn(mocks, name)) return mocks[name];
    return require(name);
  };
  new Function("exports", "require", js)(exports, localRequire);
  return exports.default;
}

for (const sandbox of [false, true]) {
  test(`newsletter renders honest archive controls (sandbox=${sandbox})`, async () => {
    const empty = () => null;
    const archive = newsletterComponent("components/newsletter/ArchiveList.tsx", sandbox, {
      "next/link": { default: empty }, "./ArchiveList.module.css": { default: {} }, "./format": {},
    });
    const html = renderToStaticMarkup(React.createElement(archive, { issues: [] }));
    assert.equal(html.includes("Preview this week so far"), !sandbox);
    assert.equal(html.includes("No archived issues in this sandbox."), sandbox);
    assert.equal(html.includes("first one is built automatically"), !sandbox);

    const workspace = newsletterComponent("components/newsletter/NewsletterWorkspace.tsx", sandbox, {
      "next/navigation": { useRouter: () => ({}) }, "@/lib/api": {}, "./ArchiveList": { default: archive },
      "./format": {}, "./IssueView": { default: empty },
    });
    const ws = renderToStaticMarkup(React.createElement(workspace, { issues: [], issue: null }));
    assert.equal(ws.includes("New issues and previews are disabled."), sandbox);
    assert.equal(ws.includes("Use Preview this week so far"), !sandbox);

    const page = newsletterComponent("app/newsletter/page.tsx", sandbox, {
      "@/components/SubscribeForm": { default: () => React.createElement("form", null, "Subscribe fixture") },
      "@/components/newsletter/NewsletterWorkspace": { default: empty },
      "@/lib/server-api": { SITE_URL: "http://localhost", getNewsletterIssues: async () => ({ ok: true, data: [] }) },
    });
    const pageHtml = renderToStaticMarkup(await page());
    assert.equal(pageHtml.includes("Archive only in this developer sandbox."), sandbox);
    assert.equal(pageHtml.includes("Generated automatically every Monday"), !sandbox);
    assert.equal(pageHtml.includes("Subscribe fixture"), !sandbox);

    const missing = newsletterComponent("app/newsletter/[issue]/not-found.tsx", sandbox, {
      "next/link": { default: empty },
    });
    const missingHtml = renderToStaticMarkup(React.createElement(missing));
    assert.equal(missingHtml.includes("New issues are not generated here."), sandbox);
    assert.equal(missingHtml.includes("built automatically on Monday"), !sandbox);
  });
}
