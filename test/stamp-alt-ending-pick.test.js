// 满级卡面画哪个结局（她 2026-12-04）：挑的 → 最近看完的 → 第一个；整段送最多 1200
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), st = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
assert(/\[sid\]: Date\.now\(\)/.test(st), "看过记时间");
assert(/"data-wk": "stampaltend"/.test(st) && /altEnd: x\.id/.test(st), "能挑结局");
const i = app.indexOf("const _seen = card.seen || {}, _ends"); assert(i > 0);
const code = app.slice(i, app.indexOf('.slice(-1200) : "";', i) + 19);
const pick = (seen, altEnd) => new Function("card", "tx", code + "; return [endSec && endSec.id, endWhat.length];")({ seen, altEnd }, { sections: [
  { id: "a", end: true, beats: [{ text: "甲".repeat(2000) }] }, { id: "b", end: true, beats: [{ text: "乙" }] }, { id: "h", end: true, hidden: true, beats: [] }, { id: "s1", beats: [] }] });
assert.deepStrictEqual(pick({}, ""), ["a", 1200], "都没看过：第一个，长的截到 1200");
assert.deepStrictEqual(pick({ a: 1, b: 1764800000000 }, ""), ["b", 1], "老卡的 1 也算看过，最近看完的优先");
assert.deepStrictEqual(pick({ a: 5, b: 9 }, "a"), ["a", 1200], "她挑了就照挑的");
assert.deepStrictEqual(pick({ a: 5 }, "b"), ["a", 1200], "挑的没看过不算");
console.log("ok");
