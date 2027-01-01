const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
test("线下排版：卡片／书页／剧本，根上挂 data-offlayout，单人和群见面都有", () => {
  assert.ok(cp.includes("const OFF_LAYOUTS = [") && cp.includes("function offLayoutCss(layout, t, alpha)") && cp.includes("function OffLayoutPick("));
  assert.strictEqual(cp.split('"data-offlayout": os.layout || "card"').length - 1, 2);
  assert.strictEqual(cp.split('h("style", { "data-wk": "offlayoutcss" }, offLayoutCss(os.layout, t, os.paperAlpha))').length - 1, 2);
  assert.strictEqual(cp.split("onSaveSettings({ layout: sLayout, paperAlpha: sPaper, hideThought: !sShowTh, ").length - 1, 2);
  assert.ok(cp.includes('offShow("look", "layout", "排版"') && cp.includes('gShow("scene", "layout", "排版"'));
});
test("排版只是一份 CSS：沿用原来的挂点，不改结构", () => {
  const i = cp.indexOf("function offLayoutCss("), css = cp.slice(i, cp.indexOf("function OffLayoutPick(", i));
  for (const k of ["offbody", "offcard", "offhead", "offname", "offtext", "offsay", "offmsg"]) assert.ok(css.includes('[data-wk="' + k + '"]'), k);
  assert.ok(css.includes("backdrop-filter:blur(' + blur + 'px)") && css.includes(".5 : Number(alpha)"));
});
