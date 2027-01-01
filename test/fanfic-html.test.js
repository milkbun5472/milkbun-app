// 她 2027-01-01：同人文正文里的 HTML 跟线下、别册一样画成卡片
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const f = fs.readFileSync(path.resolve(__dirname, "..", "js/fanfic.js"), "utf8");
test("同人文正文走 proseHtmlSplit，HTML 画成 HtmlCardBox", () => {
  assert.match(f, /proseHtmlSplit\(String\(ch\.content \|\| ""\)\)/);
  assert.match(f, /"data-wk": "fichtml"[\s\S]{0,120}h\(HtmlCardBox, \{ html: sp\.html \}\)/);
});
