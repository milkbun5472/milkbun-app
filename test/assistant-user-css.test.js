const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const src = fs.readFileSync(__dirname + "/../js/assistant.js", "utf8");
const i = src.indexOf("  const CJK = /"), j = src.indexOf("\n  }\n", src.indexOf("function scrubCode")) + 4;
const scrub = new Function(src.slice(i, j) + "; return scrubCode;")();
test("秋秋给她抄的美化 CSS 照留，app 自己的代码照拦", () => {
  const a = scrub("把这段贴进去：\n```css\n[data-wk=\"now\"]{display:none !important}\n```\n删掉就回来。");
  assert.ok(a.includes('[data-wk="now"]{display:none !important}') && !a.includes("这段我不贴"));
  const b = scrub("这样：\n[data-wk=\"now\"] {\n  display: none !important;\n}\n好了");
  assert.ok(b.includes("display: none !important;") && b.includes("}"));
  const c = scrub("```js\nconst x = () => 1;\n```");
  assert.ok(c.includes("这段我不贴"));
  const d = scrub("看：\nfunction go() { return 1; }\n完");
  assert.ok(!d.includes("function go"));
});
