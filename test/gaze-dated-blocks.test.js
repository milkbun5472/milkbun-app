const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const src = fs.readFileSync(__dirname + "/../js/gaze.js", "utf8");
test("Ta 眼里每块带上写的日子，写的时候不用相对时间", () => {
  assert.ok(src.includes("const wroteOn = (b, charId) =>"));
  const t = src.slice(src.indexOf("function text(charId"), src.indexOf("function updateRule"));
  assert.ok(/wroteOn\(box\.blocks\[k\], charId\)/.test(t), "聊天里拼的那份没带日子");
  const rv = src.slice(src.indexOf("function reviewSpec"), src.indexOf("function review("));
  assert.ok(/wroteOn\(/.test(rv) && /TIME_ABS/.test(rv), "复看那份没带");
  assert.ok(/NO_REPHRASE \+ TIME_ABS/.test(src.slice(src.indexOf("function updateRule"), src.indexOf("function spec("))), "聊天写回规则没带");
  assert.ok(/TIME_ABS/.test(src.slice(src.indexOf("function seedSpec"), src.indexOf("function seed("))), "建卡没带");
});
