const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("别册书架记住翻到哪儿和哪几个月展开着", () => {
  const s = fs.readFileSync(path.join(__dirname, "..", "js/biece.js"), "utf8");
  assert.ok(s.includes("let shelfY = 0, shelfOpenM = {};") && s.includes("shelfRef.current.scrollTop = shelfY") && s.includes("shelfY = e.currentTarget.scrollTop") && s.includes("shelfOpenM = n"));
  const fn = s.slice(s.indexOf("function Biece("), s.indexOf('if (view === "new") return'));
  assert.ok(fn.includes("React.useLayoutEffect("), "hook 在早返回上面");
});
