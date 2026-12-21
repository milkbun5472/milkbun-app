const test = require("node:test"), assert = require("node:assert");
const app = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "app.js"), "utf8");
test("相机没挑衣服：摘掉固定服装锁、衣柜和此刻那身，照场景配", () => {
  assert.match(app, /const camDress = [^\n]*: \{ \.\.\.c, outfit: "", photoOutfit: "", _closet: "", _sceneWear: true \}/);
  assert.match(app, /const st = \(o\.costume \|\| lead\._sceneWear\)/);
  assert.match(app, /closet: lead\.id !== "me" && !lead\._sceneWear \? closetTextFor/);
});
