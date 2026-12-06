// 群友 2026-12-05：朋友圈只剩自己那条——递手机时藏起来的那几格挂着没摘。现在只在录像真播着时算数
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8"), comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
test("__peekHide／__peekMask 只在 peekPlay 播着时生效，播完、没播成都摘掉", () => {
  assert.match(app, /window\.__peekLive = !!peekPlay; if \(!peekPlay\) \{ window\.__peekHide = null; window\.__peekMask = null; \}/);
  assert.match(comp, /if \(!window\.__peekLive\) return list;/);
  assert.match(comp, /window\.__peekLive && window\.__peekHide && window\.__peekHide\.has/);
});
