// 群里 2026-12-05「评论区总是串号」：楼中楼一批里层主、帖主各只认一条，多标的那几条当别人说的
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("回她那一批：is_owner／is_op 多标的不再顶层主、帖主的号", () => {
  assert.match(app, /let ownerTaken = false, opTaken = false;/);
  assert.match(app, /if \(ownerish && ownerTaken\) x = \{ \.\.\.x, is_owner: false/);
  assert.match(app, /if \(opish && opTaken\) x = \{ \.\.\.x, is_op: false/);
});
test("落出来的路人／熟面孔跟她同名：回她那几处丢掉，别处换个名字（群里 2026-12-05「又在演 user」）", () => {
  assert.match(app, /const forumPublicNpcOf = \(x, board, salt\) => \{/);
  assert.match(app, /return \{ \.\.\.\(names\.has\(String\(g\.name \|\| ""\)\.trim\(\)\) \? \{ \.\.\.g, name: "路过的网友" \} : g\), her: true \};/);
  assert.match(app, /if \(rn && rn\.her\) return null;/);
  assert.match(app, /if \(npc\.her\) return null;/);
});
