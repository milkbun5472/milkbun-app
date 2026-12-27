const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("经前那几天告诉他还有几天；快来时弹一次提醒，照现实的日子", () => {
  const i = c.indexOf("function periodPhaseNow"), j = c.indexOf("\nfunction periodMap", i);
  const env = c.slice(c.indexOf("function periodList"), c.indexOf("\n}\n", c.indexOf("function periodList")) + 3);
  assert.ok(/大约还有 " \+ next \+ " 天来/.test(c.slice(i, j)));
  assert.ok(/ph\.next >= 1 && ph\.next <= 3/.test(app) && /P\.remindAt !== dk/.test(app) && /tag: "period-soon"/.test(app));
  const seg = app.slice(app.indexOf("月事快来了"), app.indexOf("健康·小习惯到点"));
  assert.ok(!/vclock/.test(seg), "经期不跟虚拟时间");
});
test("群聊能写自己的心声卡：设置里有、导出带着、群里点开用它", () => {
  assert.ok(/h\(StateTplEditor, \{ value: gStateTpl, onChange: setGStateTpl, group: true, box: gStateTplBox, onBox: setGStateTplBox/.test(c));
  assert.ok(c.includes("customCSS: gCss, stateTpl: cleanStateTpl({ html: gStateTpl.html, fields: gStateTpl.fields || [] }), stateTplBox: gStateTplBox, stateTplBoxOff: !!gStateTplBoxOff }); onClose();"));
  assert.ok(c.includes("getLook: () => ({ chatBg, layout: gLayout, customCSS: gCss, stateTpl:"));
  assert.ok(/stateCardGroup && activeGroup && typeof cleanStateTpl === "function" \? cleanStateTpl\(\(gsFor\(activeGroup\.id\) \|\| \{\}\)\.stateTpl\)/.test(app));
});
