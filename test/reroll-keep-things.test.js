// 她 2026-12-27：有图（转账、礼物）的那一轮重写，能选留着那些、只重写说的话
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const app = R("js/app.js"), comp = R("js/components.js"), eng = R("js/engine.js");
test("长按重写那一页有「留着…只重写说的话」，勾了才算，取一次就作废", () => {
  assert.match(comp, /check: "留着这一轮的照片、转账、礼物，只重写说的话"/);
  assert.match(comp, /setRerollKeep\(!!keep\)/);
  assert.match(comp, /onClick: \(\) => onOk\(v, ck\)/);
  const i = eng.indexOf("let REROLL_KEEP_THINGS"), j = eng.indexOf("\n", eng.indexOf("function takeRerollKeep()"));
  const f = new Function(eng.slice(i, j) + "; return { setRerollKeep, takeRerollKeep };")();
  f.setRerollKeep(true); assert.equal(f.takeRerollKeep(), true); assert.equal(f.takeRerollKeep(), false);
});
test("单聊重写：东西原样留着接回去，只撤说的话；告诉他已经发了；这次写出来的东西不发", () => {
  assert.match(app, /const _keepThings = typeof takeRerollKeep === "function" \? takeRerollKeep\(\) : false;/);
  assert.match(app, /\.concat\(_things\.length \? \(liveBranch\.removed \|\| \[\]\)\.filter\(_isThing\) : \[\]\)/);
  assert.match(app, /【这一轮你已经发出去的东西，留着不动】/);
  assert.match(app, /if \(opts && opts\.rerollKeep\) \{ parsed\.selfie = null; parsed\.photo = null; parsed\.transfer = null;/);
});

test("单聊长按菜单：这一轮里有东西才多一格「只重写说的话」", () => {
  const i = comp.indexOf("const REROLL_TALK_KIND"), j = comp.indexOf("function menuItemsForKind(m, canSpeak)");
  const f = new Function(comp.slice(i, j) + "; return rerollKeepItems;")();
  const items = [["copy"], ["edit", "reroll"], ["del"]];
  const withPic = [{ role: "user", content: "拍一张" }, { role: "assistant", content: "好" }, { role: "assistant", kind: "selfie", content: "[照片]" }];
  assert.deepEqual(f(items, withPic, 1)[1], ["edit", "reroll", "rerollkeep"]);
  const talk = [{ role: "user", content: "嗨" }, { role: "assistant", content: "嗨" }];
  assert.deepEqual(f(items, talk, 1)[1], ["edit", "reroll"]);
  assert.match(comp, /if \(act === "rerollkeep"\) \{[\s\S]{0,200}setRerollKeep\(true\);[\s\S]{0,60}onLongPress\("reroll", menu\);/);
});
