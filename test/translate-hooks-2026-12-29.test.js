// 翻译栏的挂点（她 2026-12-29「翻译栏不能多做点吗样式」）：原来只有四个，译文上面那行出处、
//   译文正文、还没翻时摆着的原文都裸着，只能拿 translatebody 一把刷下去。补三个，并登记进工作台。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const u = n => fs.readFileSync(new URL("../js/" + n, "file://" + __filename).pathname, "utf8");
const comp = u("components.js"), studio = u("theme-studio.js");
const NEW = ["translatesrc", "translatefrom", "translatetext"];
const OLD = ["translation", "translatebutton", "translatebody", "translateredo"];

test("三个新挂点真挂在元素上了", () => {
  for (const wk of NEW) assert.ok(comp.includes('"data-wk": "' + wk + '"'), wk + " 没挂上");
});

test("原来那四个一个都没丢", () => {
  for (const wk of OLD) assert.ok(comp.includes('"data-wk": "' + wk + '"'), wk + " 丢了");
});

test("译文正文带 data-part，好让「翻译中」和出错那句单独写", () => {
  const i = comp.indexOf('"data-wk": "translatetext"');
  assert.ok(i > 0);
  const seg = comp.slice(i, i + 160);
  assert.ok(seg.includes('"data-part"'), "没带 data-part");
  for (const v of ["err", "busy", "zh"]) assert.ok(seg.includes('"' + v + '"'), "data-part 缺 " + v);
});

test("七个都登记进主题工作台的挂点清单，她在 app 里查得到", () => {
  for (const wk of OLD.concat(NEW)) assert.ok(studio.includes('["' + wk + '", "'), wk + " 没写进挂点清单");
});
