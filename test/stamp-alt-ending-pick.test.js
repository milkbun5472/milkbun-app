// 满级卡面画哪个结局：从看过的结局里随机挑，不给她挑（她 2026-12-04）；整段送最多 1200
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), st = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
assert(!/stampaltend|altEnd/.test(st + app), "不给她挑");
const i = app.indexOf("const _seen = card.seen || {}, _ends"); assert(i > 0);
const code = app.slice(i, app.indexOf('.slice(-1200) : "";', i) + 19);
const pick = seen => new Function("card", "tx", code + "; return [endSec && endSec.id, endWhat.length];")({ seen }, { sections: [
  { id: "a", end: true, beats: [{ text: "甲".repeat(2000) }] }, { id: "b", end: true, beats: [{ text: "乙" }] }, { id: "c", end: true, beats: [{ text: "丙" }] }, { id: "h", end: true, hidden: true, beats: [] }, { id: "s1", beats: [] }] });
const got = new Set(); for (let k = 0; k < 200; k++) got.add(pick({ a: 1, b: 1, h: 1 })[0]);
assert.deepStrictEqual([...got].sort(), ["a", "b", "h"], "只在看过的里随机，看过的隐藏结局也算");
const all = new Set(); for (let k = 0; k < 200; k++) all.add(pick({})[0]);
assert.deepStrictEqual([...all].sort(), ["a", "b", "c"], "一个都没看过：明着的结局里随机，没找到的隐藏路不剧透");
for (let k = 0; k < 50; k++) { const [id, n] = pick({ a: 1 }); assert.equal(id, "a"); assert.equal(n, 1200); }
console.log("ok");
