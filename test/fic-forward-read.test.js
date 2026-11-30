// 同人文转发给角色：他读到开头六百来字，卡上照旧只露一小截（群里 2026-11-30）。私聊、群、追更新章同一份
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
test("一处截法，三处都用；卡面 excerpt 不变", () => {
  assert.match(app, /const ficReadPart = text => \{ const t = String\(text \|\| ""\); return t\.slice\(0, 600\)/);
  assert.equal((app.match(/read: ficReadPart\(/g) || []).length, 3);
  assert.match(app, /"｜开头：" \+ \(s\.read \|\| s\.excerpt\)/);
});
