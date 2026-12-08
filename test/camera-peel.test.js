// 相机 · 撕拉片（她 2026-12-06「就留在相机里，做吧」）：盖着的相纸＋倒计时，往左拖到底撕开；撕早偏淡、撕晚偏暗；正片负片各一张，都进「拍过的」
const assert = require("assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/camera.js"), "utf8");
assert.ok(/async function peelApart\(blob, sec\)/.test(src) && /const PEEL_BEST = 12;/.test(src), "有撕拉片的画法和最佳秒数");
assert.ok(/return \{ pos: await out\(pos\), neg: await out\(neg\), e \};/.test(src), "一次出正片和负片两张");
assert.ok(/const pk = await toRoll\(r\.pos/.test(src) && /nk = await toRoll\(r\.neg/.test(src), "两张都进拍过的");
assert.ok(/big\("撕拉片"/.test(src) && /"看负片" : "看正片"/.test(src) && /function PeelView\(/.test(src), "成片页能撕、撕完能翻正负片");
assert.ok(!/fetch\(|callAI|runProbe/.test(src.slice(src.indexOf("── 撕拉片"), src.indexOf("// 穿什么（她 2026-11-26"))), "撕拉片不花调用");
// 撕早撕晚的成色：早了亮、淡、冷；晚了暗、浓、偏棕
const e = sec => Math.max(-1, Math.min(1, (sec - 12) / 12));
assert.ok(e(2) < -0.35 && e(30) > 0.35 && Math.abs(e(12)) < 0.01, "12 秒正好，早晚两头分得开");
console.log("ok");
