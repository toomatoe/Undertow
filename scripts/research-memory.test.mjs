import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initialize, retrieve } from "./research-memory.mjs";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "undertow-memory-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test("initialization is explicit and idempotent; existing notes are not overwritten", t => {
  const root = fixture(t);
  assert.throws(() => retrieve(root, "filings"));
  const folder = initialize(root);
  const index = join(folder, "Index.md");
  writeFileSync(index, "# My index");
  initialize(root);
  assert.equal(readFileSync(index, "utf8"), "# My index");
});

test("retrieval ranks relevant notes, ignores other folders, and bounds output", t => {
  const root = fixture(t);
  const folder = initialize(root);
  writeFileSync(join(folder, "Prospectus-classification.md"), "# 424B prospectus\nFixed-price and ATM classification. " + "x".repeat(900));
  writeFileSync(join(folder, "Other.md"), "# Other\nA 424B filing.");
  writeFileSync(join(folder, "Huge.md"), "# 424B prospectus\n" + "x".repeat(70000));
  mkdirSync(join(root, "Undertow"));
  writeFileSync(join(root, "Undertow", "Unrelated.md"), "# 424B prospectus");
  const result = retrieve(root, "424B prospectus", 1);
  assert.equal(result.length, 1);
  assert.equal(result[0].path, "ResearchMemory/Prospectus-classification.md");
  assert.ok(result[0].excerpt.length <= 600);
  assert.deepEqual(retrieve(root, "nonexistent"), []);
  assert.throws(() => retrieve(root, "424B", 11));
});
