"use strict";
// 她 2026-11-29：「整个界面重画……整体看起来再清爽一点，然后点进去的页面也弄好看点」。
// 她拍板：顶上不要热门块、只留分类条；卡片有图的占整行、没图的两列。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const nest = fs.readFileSync("js/nest.js", "utf8");

test("分类改成横着滑的一条，不再是占三行高的方阵", () => {
  assert.match(nest, /function KindStrip/);
  const fn = nest.match(/function KindStrip\([\s\S]*?\n  \}/)[0];
  assert.match(fn, /overflow-x-auto/);
  assert.match(fn, /whiteSpace: "nowrap"/);
  // 墙那一页用横条；传东西、放哪儿那几处照旧用格子
  assert.match(nest, /h\(KindStrip, \{ t, kind, onPick: setKind \}\)/);
  assert.doesNotMatch(nest, /h\(Cubbies, \{ t, kind, onPick: setKind, fold: true \}\)/);
});

test("顶上没有热门排行：没有按导入数、按热度排的东西", () => {
  assert.doesNotMatch(nest, /热门|sort=hot|byImports/);
});

test("搜索框自己占一行，排序和「我」收成小圆按钮", () => {
  const row = nest.match(/data-wk": "nestsearch"[\s\S]*?nestme"[\s\S]*?\}\),/)[0];
  assert.match(row, /borderRadius: 999/);
  assert.match(nest, /"data-wk": "nestsort"[\s\S]{0,400}width: 38, height: 38/);
  // 没登录时「登录」两个字塞不进圆里
  assert.match(nest, /width: me \? 38 : "auto"/);
});

test("墙：有图的占整行、没图的两列，落单那张不撑满", () => {
  const fn = nest.match(/function wallRows\([\s\S]*?\n  \}/)[0];
  assert.match(fn, /if \(it\.thumb\) \{ flush\(\); rows\.push\(\{ k: "wide"/);
  assert.match(fn, /buf\.push\(it\); if \(buf\.length === 2\) flush\(\);/);
  // 落单那张自己铺满整行，不留半行空白（她 2026-11-29 第二张截图）
  assert.match(fn, /buf\.length === 1 \? \{ k: "wide", it: buf\[0\]/);
  assert.doesNotMatch(nest, /r\.pair\.length === 1/);
});

test("点进去那一页：横幅不再是放大的纸条", () => {
  assert.match(nest, /function DetailHead/);
  assert.match(nest, /h\(DetailHead, \{ t, it, me, follow, onFollow: doFollow, onUser \}\)/);
  // Slip 只剩墙上那一种，big/foot 那条岔路拆掉了
  const slip = nest.match(/function Slip\([\s\S]*?\n  \}/)[0];
  assert.match(slip, /function Slip\(\{ t, it, onOpen, wide \}\)/);
  assert.doesNotMatch(slip, /\bbig\b/);
});

test("正文和预览块左边一道这一类的色：card 先铺、自己的后盖", () => {
  // ⚠️card(t) 带 border 简写，放在 borderLeft 后面会把那道色盖掉。
  //   原来数的是「两处各写一份」；2026-12-02 起正文和预览共用 LongBody 一处，
  //   所以改成钉那一处里的先后（施工规则/anchor-on-code：钉函数名，别钉当时的写法）。
  const i = nest.indexOf("function LongBody("), j = nest.indexOf("function DetailHead(", i);
  assert.ok(i > 0 && j > i, "抠不出 LongBody");
  const seg = nest.slice(i, j);
  const c = seg.indexOf("card(t)"), b = seg.indexOf('borderLeft: "3px solid "');
  assert.ok(c > 0 && b > c, "card(t) 要排在 borderLeft 前面，不然左边那道色被 border 简写盖掉");
});

test("留言簿跟上面隔开", () => {
  assert.match(nest, /borderTop: "1px dashed " \+ t\.line \} \},\s*\n\s*h\(Guestbook/);
});

test("墙上那张预览图高度封顶：竖图不许占掉一整屏", () => {
  // 她 2026-11-29：「有图的一个就占了一整屏很难刷」
  const slip = nest.match(/function Slip\([\s\S]*?\n  \}/)[0];
  assert.match(slip, /maxHeight: wide \? 200 : 150/);
  assert.match(slip, /objectFit: "cover"/);
});
