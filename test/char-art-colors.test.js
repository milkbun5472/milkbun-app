// 她 2026-12-31：让TA画——头发眼睛颜色画不对
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const eng = fs.readFileSync(path.resolve(__dirname, "..", "js/engine.js"), "utf8");
test("画功不管颜色：发色瞳色肤色照参考图画对", () => {
  const i = eng.indexOf("function buildCharArtPrompt"), j = eng.indexOf("if (typeof window", i);
  const f = new Function(eng.slice(i, j) + "; return buildCharArtPrompt;")();
  const out = f({ name: "A", persona: "" }, "简笔画", [{ name: "A", appearance: "银发红瞳", ref: 1 }]);
  assert.match(out, /发色、瞳色、肤色/);
  assert.match(out, /照参考图和外貌画对/);
});
