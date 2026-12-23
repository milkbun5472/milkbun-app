const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
test("购物：在某一栏里搜，那一栏也带上；随便逛逛只带关键词", () => {
  const i = app.indexOf("  const genShop = async (cat, keyword, append) => {"); assert.ok(i > 0);
  const seg = app.slice(i, i + 1600);
  assert.ok(seg.includes('cat && cat !== "recommend" ? "用户在「" + catZh + "」这一栏里搜索关键词「"'));
  assert.ok(seg.includes('"用户搜索关键词「" + keyword.trim() + "」"'));
});
