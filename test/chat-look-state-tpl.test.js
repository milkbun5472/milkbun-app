const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
test("单聊美化导出／存架子／小窝都带心声卡模板；换一套时带了才换", () => {
  assert.ok(/const CHAT_LOOK_KEYS = \[[^\]]*"stateTpl"\]/.test(c));
  assert.ok(c.includes("getLook: () => ({ skin, bubble, font, chatBg, layout, customCSS, stateTpl: cleanStateTpl(stateTpl) })"));
  assert.ok(c.includes("if (L.stateTpl && cleanStateTpl(L.stateTpl)) setStateTpl(cleanStateTpl(L.stateTpl));"));
});
