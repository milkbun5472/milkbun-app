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
test("立绘单独一页：首页有入口，生在同一摞抠图库里，实景相机从那摞拿；在立绘页生的不往实景画面里塞", () => {
  assert.match(cam, /\["lihui", "立绘",/);
  assert.match(cam, /if \(mode === "lihui"\) \{/);
  assert.match(cam, /if \(modeNow\.current !== "lihui"\) addCut\(j\.meta\.pid, j\.v\)/);
  assert.match(cam, /btn\("拿去拍照", \(\) => \{ addCut\(cutFor, shown\.k\)/);
  assert.doesNotMatch(cam, /Q版立绘"/, "不再往「拍过的」多存一份");
});
