// 她 2026-12-29：近在指尖打扮·表情，画好的格子上直接露小图
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.resolve(__dirname, "..", "造物集作品/近在指尖.html"), "utf8");
const built = fs.readFileSync(path.resolve(__dirname, "..", "js/fingertip-app.js"), "utf8");
// 第二版：小图撤了，上面一张大图，点哪格看哪格，看中了再挂
test("表情：上面一张大图预览，点哪格看哪格，「就挂这个」才挂上", () => {
  assert.match(src, /const bigOf=\(l,f\)=>/);
  assert.match(src, /h\("div\.fprev",null/);
  assert.match(src, /fPrev=fPrev===f\?"":f;/);
  assert.match(src, /"不挂了":"就挂这个"/);
  assert.ok(built.includes("fprev"), "没重新打包 js/fingertip-app.js");
});

test("画表情像抓拍不像摆拍，不再逼它「一眼看出不一样」", () => {
  // 2026-12-29 又改了一次：连「抓拍」那一大段也撤了，直说「在笑」「有点惊讶」就行
  assert.match(src, /"惊讶":"有点惊讶"/); assert.match(src, /别的都松着，不挤眉弄眼/);
  assert.ok(!src.includes("动得小也要一眼看出跟图里的表情不一样"));
  assert.ok(built.includes("别的都松着，不挤眉弄眼"));
});

test("表情描述能挑几条只重写那几条", () => {
  assert.match(src, /function askFcSome\(keys\)/);
  assert.match(src, /if\(job\.fcSome\)\{/);
  assert.match(src, /"让TA重写选中的 "\+fcSel\.length\+" 条"/);
  assert.ok(built.includes("askFcSome"));
});

test("表情描述的勾跟名字在同一行", () => {
  assert.match(src, /h\("b",\{style:"display:flex;align-items:center;gap:8px"\},h\("button\.fcck"/);
});

test("点格子预览不把页面拽回顶上，大图钉在上面", () => {
  assert.ok(!/if\(sh&&fPrev\)sh\.scrollTop=0/.test(src));
  assert.match(src, /\.fprev\{[^}]*position:sticky/);
});

test("换姿势：说清原图只认人和衣服，姿势不照它", () => {
  assert.match(src, /给的图只用来认人和衣服，姿势一点都不照它/);
  assert.ok(built.includes("姿势一点都不照它"));
});

test("换姿势里也有「TA自己想」", () => {
  assert.match(src, /"TA自己想",h\("small",null,"去画"\)/);
});
