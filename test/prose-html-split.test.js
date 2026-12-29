// 她 2026-12-29：线下、番外里模型写了 HTML，显示成卡片，不露代码
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const e = R("js/engine.js"), comp = R("js/components.js"), bc = R("js/biece.js");
const a = Math.min(e.indexOf("const HTML_CARD_HEAD"), e.indexOf("const HTML_CARD_MIN") >= 0 ? e.indexOf("const HTML_CARD_MIN") : Infinity);
const fn = new Function(e.slice(a, e.indexOf("function splitCardsAndLines")) + "; return proseHtmlSplit;")();
test("正文后面夹一块 HTML：劈成正文和卡片；没有 HTML 的不动", () => {
  const r = fn("他把手机递过来。\n\n<div style=\"padding:8px;border-radius:12px;background:#fff8f0;color:#333\"><b>状态</b>：心情 好，在想你，手里拿着那杯热可可</div>");
  assert.ok(r && r.rest === "他把手机递过来。" && /<div/.test(r.html));
  assert.equal(fn("他笑了一下，说我在"), null);
  assert.equal(fn("他说 3<5 是对的"), null);
});
test("线下、别册都接上了", () => {
  assert.match(comp, /function OffCard\(props\) \{/);
  assert.match(comp, /h\(HtmlCardBox, \{ html \}\)/);
  assert.match(bc, /const _bh = typeof proseHtmlSplit === "function"/);
});
