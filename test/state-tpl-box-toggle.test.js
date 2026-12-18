const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("心声卡盲盒有「启用」：关着时勾的留着、照上面那一套；存设置时一起存", () => {
  const cm = rd("js/components.js"), app = rd("js/app.js");
  const i = cm.indexOf("function stateTplBoxOf("), b = cm.slice(i, i + 600);
  assert.ok(/if \(charSettings && charSettings\.stateTplBoxOff\) return \[\];/.test(b));
  assert.ok(/"data-wk": "statetplboxon"/.test(cm) && /stateTplBoxOff: !!stateTplBoxOff,/.test(cm) && /boxOff: stateTplBoxOff, onBoxOff: setStateTplBoxOff,/.test(cm));
  assert.ok(/stateTplBoxOff: !!s\.stateTplBoxOff,/.test(app));
});
