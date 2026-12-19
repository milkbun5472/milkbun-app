const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const src = fs.readFileSync(__dirname + "/../js/games.js", "utf8");
test("你画我猜：等 TA 看图时笔不锁，只在揭晓后锁", () => {
  assert.ok(src.includes("ink: ink, disabled: !!result })"));
  assert.ok(!src.includes("disabled: !!(result || busy)"));
});
test("画板按下先拦住页面滚动，再看锁没锁", () => {
  assert.ok(src.includes("const onDown = function (e) { e.preventDefault(); if (props.disabled) return;"));
});
test("画纸挂原生 touchmove 非 passive 拦滚动", () => {
  const i = src.indexOf("function DrawPad"), seg = src.slice(i, i + 2500);
  assert.ok(seg.includes('addEventListener("touchmove", stop, { passive: false })'));
});
