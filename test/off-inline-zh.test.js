const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("线下台词后紧跟「| 中文」：中文认成台词自带译文，从叙述里摘掉", () => {
  const s = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  const b = s.slice(s.indexOf("function offBody("), s.indexOf("function offCardSkin("));
  assert.ok(b.includes("const inlineZh = {};") && b.includes("zhReady: inlineZh[i] || offSayZhOf(sayZh, sen)") && b.includes('.replace(/^[ \\t]+(?=\\S)/, " ")'));
});
