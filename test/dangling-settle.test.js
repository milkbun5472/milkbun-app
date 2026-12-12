const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const f = new Function(s.slice(s.indexOf('const DANGLING_LEAD'), s.indexOf('function splitLongBubble')) + ';return moveDanglingLeads')();
test("「好了」贴在问话尾巴上，跟着下一泡走", () => {
  assert.deepStrictEqual(f(["刚才不是你非逼着我承认的么好了", "不做，我真不碰你"]), ["刚才不是你非逼着我承认的么", "好了，不做，我真不碰你"]);
  assert.deepStrictEqual(f(["就那么好了", "嗯"]), ["就那么好了", "嗯"]);
  assert.deepStrictEqual(f(["这样不就好了", "嗯"]), ["这样不就好了", "嗯"]);
});
