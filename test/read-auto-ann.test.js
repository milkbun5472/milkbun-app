// 一起读的自动批（她 2026-12-12）：就是替她按「批注」那颗按钮，同一套条数和范围，一次一调用
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "js/read.js"), "utf8");
test("自动和手动走同一个 doAnnotate，范围从起点页算", () => {
  assert.match(s, /const doAnnotate = async function \(from, auto\)/);
  assert.match(s, /const endP = Math\.min\(totalPages - 1, startP \+ span - 1\)/);
  assert.match(s, /onClick: function \(\) \{ doAnnotate\(\); \}/);
});
test("停满 4 秒才批；这页没批过就从这页起，批过就先批下一段；记在 annDone", () => {
  assert.match(s, /if \(!had\(pageIdx\)\) doAnnotate\(pageIdx, true\);\n        else if \(pageIdx \+ 1 < totalPages && !had\(pageIdx \+ 1\)\) doAnnotate\(pageIdx \+ 1, true\);/);
  assert.match(s, /\}, 4000\);/);
  assert.match(s, /annDone: doneNow\(b\)/);
  assert.match(s, /if \(!book\.annAuto \|\| !partner \|\| isYanqiu/);
});
test("开关在范围旁边", () => {
  assert.match(s, /"data-wk": "readannauto"/);
});
