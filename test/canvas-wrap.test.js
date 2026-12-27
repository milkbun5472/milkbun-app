// 群友 2026-12-21：存长图（还有相机、时刻那几张图）英文被从单词中间劈开——画布折行改成一份按词折的
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const e = R("engine.js");
const i = e.indexOf("const CANVAS_NO_HEAD"), j = e.indexOf('if (typeof window !== "undefined") window.canvasWrap', i);
const canvasWrap = new Function(e.slice(i, j) + "\nreturn canvasWrap;")();
// 假画布：英文字母宽 1，中文宽 2
const ctx = { measureText: s => ({ width: Array.from(s).reduce((n, c) => n + (/[\u4e00-\u9fff，。]/.test(c) ? 2 : 1), 0) }) };
test("英文按词折，不劈单词", () => {
  const ls = canvasWrap(ctx, "guys who ask u over when their parents are out", 14);
  ls.forEach(l => assert.ok(l.length <= 14, l));
  assert.equal(ls.join(" "), "guys who ask u over when their parents are out");
});
test("中文一个字一个字排，句末标点不打头；超长单词按字切", () => {
  assert.deepEqual(canvasWrap(ctx, "我知道了。", 8), ["我知道了。"]);
  assert.deepEqual(canvasWrap(ctx, "abcdefghij", 4), ["abcd", "efgh", "ij"]);
  assert.deepEqual(canvasWrap(ctx, "a\nb", 9), ["a", "b"]);
});
test("存长图、相机、旅行、查手机、时刻、照影都接上这一份", () => {
  for (const f of ["chat-longshot.js", "camera.js", "camera-trip.js", "phone-ui.js", "shike.js", "zhaoying-core.js"]) assert.match(R(f), /canvasWrap\(/, f);
});
