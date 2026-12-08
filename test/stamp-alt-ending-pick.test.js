// 满级卡面画哪个结局：所有结局里随机，看没看过、隐不隐藏都算，不给她挑（她 2026-12-04）；整段送最多 1200
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), st = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
assert(!/stampaltend|altEnd/.test(st + app), "不给她挑");
const i = app.indexOf("const _pool = (tx.sections || [])"); assert(i > 0);
const code = app.slice(i, app.indexOf('.slice(-STAMP_END_MAX) : "";', i) + 28);
const pick = seen => new Function("card", "tx", code + "; return [endSec && endSec.id, endWhat.length];")({ seen }, { sections: [
  { id: "a", end: true, beats: [{ text: "甲".repeat(2000) }] }, { id: "b", end: true, beats: [{ text: "乙" }] }, { id: "h", hidden: true, beats: [{ text: "隐" }] }, { id: "s1", beats: [] }] });
for (const seen of [{}, { a: 1 }]) { const got = new Set(); for (let k = 0; k < 300; k++) got.add(pick(seen)[0]);
  assert.deepStrictEqual([...got].sort(), ["a", "b", "h"], "所有结局都会抽到，看没看过、隐藏的都算"); }
for (let k = 0; k < 300; k++) { const [id, n] = pick({}); if (id === "a") assert.equal(n, 1200); }
console.log("ok");
