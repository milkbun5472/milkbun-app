// 她 2026-12-17：相机抠图人能选真人或者Q版
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const cam = fs.readFileSync(path.join(__dirname, "..", "js", "camera.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("抠图人：真人／Q版一排，Q版不分景别、换一条画法、照样画在绿幕上", () => {
  assert.match(cam, /\[\["real", "真人"\], \["chibi", "Q版"\]\]/);
  assert.match(cam, /cutStyle === "chibi" \? null : h\("div"/);
  assert.match(cam, /style: cutStyle \}/);
  const i = app.indexOf('if (o && o.style === "chibi")'); assert.ok(i > 0);
  const blk = app.slice(i, i + 1600);
  assert.match(blk, /二到三头身/); assert.match(blk, /#00FF00/); assert.match(blk, /who\.refPhoto \? \[who\.refPhoto\] : null/);
});
test("立绘真人、Q版各自存进「拍过的」，能按类筛", () => {
  assert.match(cam, /ROLL_DESC = \{ s: "拍的", g: "画的", r: "立绘", q: "Q版立绘" \}/);
  assert.match(cam, /await toRoll\(png, cutStyle === "chibi" \? "Q版立绘" : "立绘", \[pid\], pose\)/);
  assert.match(cam, /\[\["", "全部"\], \["照片", "照片"\], \["立绘", "立绘"\], \["Q版立绘", "Q版立绘"\]\]/);
});
