// 她 2026-12-02「梦境为啥每一段都很短」
const test = require("node:test"), assert = require("node:assert/strict");
const src = require("fs").readFileSync(require("path").join(__dirname, "../js/dream.js"), "utf8");
test("梦每一幕写长：平常 400~700、挣扎 300~500、抵达直面 600~1000、梦碎 400~700", () => {
  assert.match(src, /用第二人称『你』，400~700 字。/);
  assert.match(src, /写梦变质的这一幕（300~500 字/);
  assert.match(src, /（arrive，600~1000字/); assert.match(src, /（face，600~1000字/); assert.match(src, /（collapse，400~700字/);
});
