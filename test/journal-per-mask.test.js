// 她 2026-12-27：翻手机看到了别张面具写的手记——手记按面具分开
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const app = R("js/app.js"), ui = R("js/screens-ui.js");
test("写手记记下是哪张面具", () => {
  assert.match(app, /\.\.\.\(data\.mask \? \{ mask: String\(data\.mask\) \} : \{\}\)/);
  assert.match(app, /onAddMyEntry: addMyDiaryEntry, myMasks: payMaskList\(\)/);
  assert.match(ui, /onAddMyEntry\(masksOn \? Object\.assign\(\{\}, data, \{ mask: meMask \}\) : data\)/);
});
test("翻手机只看认的那张面具写的（她点了全部面具的照旧全给）", () => {
  assert.match(app, /\(allMasks \|\| String\(e\.mask \|\| ""\) === maskKeyOf\(viewerId\)\)/);
  assert.match(app, /\(allMasks \|\| String\(e\.mask \|\| ""\) === maskKeyOf\(c\.id\)\)/);
  assert.match(app, /peekPhoneMaterial\(charId, allow, hideIds, maskIds, allMasks\)/);
});
test("我的手记一张面具一本", () => {
  assert.match(ui, /data-wk": "dimaskbar"/);
  assert.match(ui, /diaries: diariesV/);
});

test("最后是文件的那一轮重来也留着能翻", () => {
  assert.match(app, /REROLL_LIGHT_KIND = \{[^}]*file: 1/);
});
