"use strict";
// 她 2026-11-29：「不用开新格，导入选聊天窗可以知道是线上还是线下」。
// 上传时把来处写成 CSS 第一行的一句注释带走；导入那头照它先翻到对的那一格，三格照旧都能放。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const nest = fs.readFileSync("js/nest.js", "utf8");

test("没有新开一个类别：CSS 还是那一格", () => {
  const kinds = nest.match(/const KINDS = \[[\s\S]*?\];/)[0];
  assert.equal((kinds.match(/key: "css"/g) || []).length, 1);
  assert.doesNotMatch(kinds, /key: "cssoffline"|key: "offcss"/);
});

test("来处写在 CSS 注释里，不动 payload 的格式", () => {
  const line = nest.match(/const cssFromLine = slot =>.*/)[0];
  assert.match(line, /CSS_FROM_MARK/);
  assert.ok(line.indexOf('"/* "') > 0, "来处要写成一句 CSS 注释");
  // packCss 的返回值要带上这一行
  const fn = nest.match(/async function packCss\([\s\S]*?\n  \}/)[0];
  assert.match(fn, /return cssFromLine\(src\.slot\) \+ css/);
  // CSS 仍然是纯文本：导入那头照旧不 JSON.parse
  assert.match(nest, /kind === "css" \? null : JSON\.parse\(payload\)/);
});

test("挑哪一格就记哪一格", () => {
  const fn = nest.match(/function cssSources\([\s\S]*?\n  \}/)[0];
  assert.match(fn, /slot: slot \|\| "all"/);
  assert.match(fn, /"只给 TA 写的 CSS"[^;]*"chat"\)/);
  assert.match(fn, /"线下自己写的 CSS"[^;]*"offline"\)/);
  assert.match(fn, /"群里自己写的 CSS"[^;]*"group"\)/);
});

test("读来处：先认注释，老纸条才看挂点", () => {
  const fn = nest.match(/function cssSlotOf\([\s\S]*?\n  \}/)[0];
  assert.match(fn, /CSS_FROM_MARK/);
  assert.match(fn, /offcard\|offline/);
  assert.match(fn, /bubble\|msg\|chatinput\|chathead/);
  assert.match(fn, /return "";/);   // 猜不出来就不标，照旧让她自己挑
});

test("导入：先翻到来处那一格，但三格都还在", () => {
  assert.match(nest, /const placeSlots = cssFrom && cssSlots\.indexOf\(cssFrom\) >= 0/);
  assert.match(nest, /\[cssFrom\]\.concat\(cssSlots\.filter\(k => k !== cssFrom\)\) : cssSlots/);
  // 心声卡的 HTML 只放聊天窗和群，在它前面先分一岔（她 2026-12-14「就是css那格」）
  assert.match(nest, /slots: isStateCard \? \["chat", "group"\] : it\.kind === "css" \? placeSlots/);
  // 说清来处，并说明想放别处也行（施工规则/explain-in-place.md）
  assert.match(nest, /那一格传出来的，已经先翻到这一格。想放到别处也行/);
});
