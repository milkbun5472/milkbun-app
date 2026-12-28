// 她 2026-12-29：近在指尖打扮·表情，画好的格子上直接露小图
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.resolve(__dirname, "..", "造物集作品/近在指尖.html"), "utf8");
const built = fs.readFileSync(path.resolve(__dirname, "..", "js/fingertip-app.js"), "utf8");
test("画好的表情格子带小图，源文件和打包那份一致", () => {
  assert.match(src, /const thumbOf=\(l,f\)=>/);
  assert.match(src, /th\?h\("img\.fthumb",\{src:th,alt:""\}\):null/);
  assert.ok(built.includes("fthumb"), "没重新打包 js/fingertip-app.js");
});

test("画表情像抓拍不像摆拍，不再逼它「一眼看出不一样」", () => {
  assert.match(src, /不是对着镜头摆出来、演出来的/);
  assert.ok(!src.includes("动得小也要一眼看出跟图里的表情不一样"));
  assert.ok(built.includes("不是对着镜头摆出来"));
});

test("表情描述能挑几条只重写那几条", () => {
  assert.match(src, /function askFcSome\(keys\)/);
  assert.match(src, /if\(job\.fcSome\)\{/);
  assert.match(src, /"让TA重写选中的 "\+fcSel\.length\+" 条"/);
  assert.ok(built.includes("askFcSome"));
});
