const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("聊天里的 HTML 卡片那一列和气泡定宽，卡片不再缩成一根线", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  const b = c.slice(c.indexOf("function cardLayout("), c.indexOf("function HtmlCard("));
  assert.ok(b.includes('col: { flex: "1 1 0%", width: "100%", maxWidth: "100%", minWidth: 0 }') && b.includes('width: "100%", alignSelf: "stretch"'));
});
test("HTML 卡片自己套一层截溢出的壳，不靠外面的容器也不会缩成线", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  const b = c.slice(c.indexOf("function HtmlCard("), c.indexOf("function HtmlCard(") + 3500);
  assert.ok(b.includes('"data-wk": "htmlcardwrap"') && b.includes('display: "block", width: "100%", maxWidth: "100%"') && !b.includes('width: "1px", minWidth: "100%"'));
});
