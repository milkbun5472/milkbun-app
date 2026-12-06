// 群友 2026-12-06「购物生出来的图只有点进去有，外面没有」：首页卡片、购物车、想要、已买的小图都用同一张商品图
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
test("购物外面那几格小图接上 GoodsPic", () => {
  assert.match(ui, /const goodsPic = name => goodsImgOf && goodsImgOf\(name\) \? h\(GoodsPic,/);
  const n = (ui.match(/goodsPic\((it|w)\.name\)/g) || []).length;
  assert.ok(n >= 4, "首页卡片、购物车、想要、已买四处都要有，现在 " + n);
});
