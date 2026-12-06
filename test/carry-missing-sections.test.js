// 群友 2026-12-05「包内口袋珍藏小物一直刷不出来，衣柜却正常」：整页只缺几栏也要补，别一直转圈
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
test("随身物整页：缺几栏就一栏栏补；没在翻又没内容给按钮，不转圈", () => {
  assert.match(ui, /const miss = CARRY_SECTIONS\.filter\(x => !x\.gifts && !data\[x\.key\]\);/);
  assert.match(ui, /for \(const x of miss\) \{ if \(!alive\) return; try \{ await onGen\(char, x\.key\); \}/);
  assert.match(ui, /"data-wk": "carrysecgen"/);
});
