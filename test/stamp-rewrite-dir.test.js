const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8"), st = fs.readFileSync(path.join(__dirname, "../js/stamps.js"), "utf8");
test("带方向重写：两处入口、方向只跟这一次", () => {
  assert.ok(/stamprewritedir/.test(st) && /stampregodir/.test(st));
  assert.ok(/reDir: dir/.test(st));
  assert.ok(/stampHe\(char, o\.instruction\) \+ stampDirLine\(cards\)/.test(app));
});
test("查重：同主题先全给，最多 60 句", () => {
  const i = app.indexOf("const stampPrev = ");
  const b = app.slice(i, i + 900);
  assert.ok(/slice\(-60\)/.test(b) && /theme/.test(b));
});
