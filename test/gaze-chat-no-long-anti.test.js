// 「Ta 眼里」聊天顺手写回那一格不挂成段叙事那份反八股（她 2026-12-02「改吧」）：每轮单聊群聊省 2700 字；成段写卡、改卡、复看照旧挂
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const g = fs.readFileSync(path.join(__dirname, "..", "js/gaze.js"), "utf8");
test("updateRule 不带 LONG_ANTI，写卡那两处还带", () => {
  const u = g.slice(g.indexOf("  function updateRule("), g.indexOf("function spec("));
  assert.ok(!/LONG_ANTI\(\)/.test(u));
  assert.equal((g.match(/LONG_ANTI\(\)/g) || []).length, 2);
});
