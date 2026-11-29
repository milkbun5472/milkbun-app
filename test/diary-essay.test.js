// 随记（群里 2026-11-29 许愿：日记多分出来一个 char 的随记，像随笔一样）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("随记：引擎有 generateEssay，走日记同一套 ctx 和解析", () => {
  const eng = R("js/engine.js");
  assert.match(eng, /async function generateEssay\(p, ctx, opts/);
  assert.match(eng, /window\.generateEssay = generateEssay/);
});
test("随记存进日记本、带 kind:essay，不占日记那一天", () => {
  const app = R("js/app.js");
  assert.match(app, /const genEssay = async charId/);
  assert.match(app, /kind: "essay"/);
  assert.match(app, /const diaryWroteFor = \(id, dayTs\) => \(diariesRef\.current\[id\] \|\| \[\]\)\.some\(e => e\.kind !== "essay"/);
  assert.match(app, /onGenEssay: genEssay/);
});
test("日记页分两页：日记／随记，各翻各的", () => {
  const scr = R("js/screens-ui.js");
  assert.match(scr, /"data-wk": "dibooktabs"/);
  assert.match(scr, /const entriesOf = \(id, which\)/);
  assert.match(scr, /entriesOf\(curId, book\)/);
  const ts = R("js/theme-studio.js");
  ["dibooktabs", "dibooktab", "diessaynote", "diessaypen"].forEach(k => assert.ok(ts.includes('["' + k + '", "'), k + " 没登记"));
});
test("随记全文：题目在上，日子收成小字", () => {
  const scr = R("js/screens-ui.js");
  assert.match(scr, /const essay = entry\.kind === "essay";/);
  assert.match(scr, /"data-wk": "diessayhead"/);
  assert.ok(R("js/theme-studio.js").includes('["diessayhead", "'));
});
