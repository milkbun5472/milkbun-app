// 她 2026-12-21「线下也可以 html 心声卡」→「都做了」：单人线下、群线下每一拍可附心声卡，跟线上同一张
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const app = R("app.js"), comp = R("components.js"), eng = R("engine.js");
test("单人线下：抽同一个盲盒、把栏交给他、收回来记 tplId 和 extra", () => {
  assert.match(app, /const _offTplRoll = !sideRoom && typeof stateTplRoll === "function"/);
  assert.match(app, /stateExtraSpec: _offTpl && typeof stateExtraSpec === "function" \? stateExtraSpec\(_offTpl\) : ""/);
  assert.match(app, /tplId: _offTplRoll \? _offTplRoll\.id : null, offline: true/);
  assert.match(eng, /session\.stateExtraSpec \? "\\n【extra·上面输出形状的追加项】"/);
  assert.match(eng, /extra: \(parsed\.extra && typeof parsed\.extra === "object"/);
});
test("界面：开关默认关、开了每拍附卡且不重复那行灰字；群线下群卡优先", () => {
  assert.equal((comp.match(/useState\(os\.stateCardInline === true\)/g) || []).length, 2);
  assert.match(comp, /\(!isUser && m\.thought && !hideThought && !stateCardEl\)/);
  assert.match(app, /stateInline: !offlineIsRoom\(activeOfflineScopeKey\) && \(offlineSettings\[offlineChar\.id\] \|\| \{\}\)\.stateCardInline/);
  assert.match(app, /const tpl = gt && String\(gt\.html \|\| ""\)\.trim\(\) \? gt : /);
  assert.match(app, /setStateCardChar\(offlineChar \|\| null\)/);
});
