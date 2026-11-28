const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("狠话夹在中间也认、反复出现点明口头禅（她 2026-11-28；点她工作那句她说不要）", () => {
  const src = eng.slice(eng.indexOf("// 狠话成了口头禅"), eng.indexOf("function tailHintsFor(") + 1400);
  assert.match(src, /const threatNow = endsOnThreat\(tail\) \|\| threatIn\(turnText\);/);
  assert.match(src, /threatTurns >= 2/);
  assert.ok(!/herJobOf|她资料里写的工作/.test(eng), "点她工作那句已撤");
});
test("单聊、线下、群线下、群聊都把往前几轮和她的资料递进去", () => {
  assert.match(app, /tailHintsFor\(_prevTail, _prevTurnText, \{ recent: _olderTurns \}\)/);
  assert.match(app, /tailHintsFor\(out\[out\.length - 1\], out\.join\("\\n"\), \{ recent: older \}\)/);
  assert.match(eng, /tailHintsFor\(_said\[_said\.length - 1\], _said\.join\("\\n"\), \{ recent: _olderSaid \}\)/);
  assert.match(eng, /tailHintsFor\(_gSaid\[_gSaid\.length - 1\], _gSaid\.join\("\\n"\), \{ recent: _gOlderSaid \}\)/);
});
