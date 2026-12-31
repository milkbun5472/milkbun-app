// 她 2026-12-31：秋秋别一直教人去找作者
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const a = fs.readFileSync(path.resolve(__dirname, "..", "js/assistant.js"), "utf8");
test("先自己想办法到底，留言板只在她问起时提", () => {
  assert.match(a, /先自己想办法到底/);
  assert.match(a, /只有她自己问起「能不能加上」「该找谁说」时/);
  assert.ok(!/作者有空会去看，不一定马上回哦/.test(a));
});
