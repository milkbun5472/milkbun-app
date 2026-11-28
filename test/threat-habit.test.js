const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("狠话夹在中间也认、反复出现点明口头禅、拿她的工作打趣点一句（她 2026-11-28）", () => {
  const src = eng.slice(eng.indexOf("// 狠话成了口头禅"), eng.indexOf("function tailHintsFor(") + 1400);
  assert.match(src, /const threatNow = endsOnThreat\(tail\) \|\| threatIn\(turnText\);/);
  assert.match(src, /threatTurns >= 2/);
  assert.match(src, /她资料里写的工作（" \+ job \+ "）是她白天做的事/);
  assert.ok(!/审计/.test(src.replace(/\/\/.*$/mg, "")), "职业不写死");
});
test("职业从她资料里认", () => {
  const src = eng.slice(eng.indexOf("function herJobOf("), eng.indexOf("function threatIn("));
  const herJobOf = new Function(src + "; return herJobOf;")();
  assert.equal(herJobOf("职业：审计\n喜欢猫"), "审计");
  assert.equal(herJobOf("她是一名会计师，平时"), "会计师");
  assert.equal(herJobOf("喜欢猫，爱吃辣"), "");
});
test("单聊、线下、群线下、群聊都把往前几轮和她的资料递进去", () => {
  assert.match(app, /tailHintsFor\(_prevTail, _prevTurnText, \{ recent: _olderTurns, herPersona:/);
  assert.match(app, /tailHintsFor\(out\[out\.length - 1\], out\.join\("\\n"\), \{ recent: older, herPersona:/);
  assert.match(eng, /tailHintsFor\(_said\[_said\.length - 1\], _said\.join\("\\n"\), \{ recent: _olderSaid, herPersona: ctx\.profile && ctx\.profile\.persona \}\)/);
  assert.match(eng, /tailHintsFor\(_gSaid\[_gSaid\.length - 1\], _gSaid\.join\("\\n"\), \{ recent: _gOlderSaid, herPersona: ctx\.profile && ctx\.profile\.persona \}\)/);
});
