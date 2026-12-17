const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const line = app.split("\n").find(l => /const salvageStr = key =>/.test(l));
// 动作里夹着没转义的引号：补捞不能停在第一个引号上，把动作截成半句（2026-12-17 截图：动描停在「低头」）
test("salvageStr 值里夹着裸引号也捞整句", () => {
  const fn = new Function("raw", line.replace("const salvageStr =", "return (") .replace(/;\s*$/, ")") );
  assert.strictEqual(fn('{"word":["a"],"action":"低头看了眼"摸鱼"群消息","mood":{"label":"x"}}')("action"), '低头看了眼"摸鱼"群消息');
  assert.strictEqual(fn('{"action":"普通动作"}')("action"), "普通动作");
  assert.strictEqual(fn('{"action":"好\\"的\\"", "x":1}')("action"), '好"的"');
});
