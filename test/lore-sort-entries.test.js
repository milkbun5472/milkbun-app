// 世界书同一个数字里自己排（她 2026-12-23）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8"), eng = R("engine.js"), ui = R("screens-ui.js");
const i = eng.indexOf("function loreCmp("), cmp = new Function(eng.slice(i, eng.indexOf("\n}\n", i) + 3) + "return loreCmp;")();
const ord = l => l.slice().sort(cmp).map(e => e.id).join("");
test("数字大的在前；同数字照排过的，没排过的按先后跟在后面", () => {
  assert.equal(ord([{ id: "b", priority: 5, ts: 2 }, { id: "a", priority: 5, ts: 1 }, { id: "c", priority: 3, ts: 0 }]), "abc");
  assert.equal(ord([{ id: "a", priority: 5, ts: 1, ord: 1 }, { id: "b", priority: 5, ts: 2, ord: 0 }, { id: "n", priority: 5, ts: 0 }]), "ban");
  assert.equal(ord([{ id: "x", ts: 1 }, { id: "y", priority: 4, ts: 9, ord: 7 }]), "yx", "排过的不许越过数字");
});
test("页面和发出去用的是同一个比较", () => {
  assert.match(eng, /hit\.sort\(loreCmp\);/);
  assert.equal((ui.match(/priority \|\| 3\) - \(a\.priority/g) || []).length, 0);
  assert.ok((ui.match(/sort\(loreCmp\)/g) || []).length >= 4);
});
test("改旧的一条不会掉到最后；换数字才重新排", () => {
  assert.match(ui, /ts: \(entry && entry\.id && entry\.ts\) \|\| Date\.now\(\)/);
  assert.match(ui, /priority: v, ord: undefined/);
});
