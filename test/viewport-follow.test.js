// 她 2026-12-24：群友的安卓浏览器里整页上下跳（地址栏一收一弹把页面顶上去）。
// 根节点的 100vh 是 iOS 装成桌面应用时不露白边的解法（施工规则/home-screen-layout.md，勿改），
// 所以不改默认，只加一个默认关的开关：开了才在【浏览器里】换成 dvh。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const rd = f => fs.readFileSync(path.join(root, "js", f), "utf8");
const eng = rd("engine.js"), scr = rd("screens-ui.js"), app = rd("app.js");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

test("默认那条 100vh 一个字没动（iOS 桌面应用的底部白边靠它）", () => {
  assert.match(html, /html, body \{ width: 100%; height: 100vh; overflow: hidden; overscroll-behavior: none; \}/);
});

test("dvh 只在【浏览器里 + 开关开着】时生效：媒体查询排掉桌面应用，规则挂在类名上", () => {
  const i = html.indexOf("@media not all and (display-mode: standalone)");
  assert.ok(i > 0, "抠不出那条媒体查询");
  const block = html.slice(i, html.indexOf("}", html.indexOf("100dvh", i)) + 1);
  assert.match(block, /html\.vp-follow, html\.vp-follow body, html\.vp-follow #root \{ height: 100dvh; \}/);
});

test("类名只有 engine.js 一处在写，名字和 CSS 对得上", () => {
  assert.match(eng, /const VIEWPORT_FOLLOW_CLASS = "vp-follow";/);
  assert.match(eng, /function setViewportFollow\(on\) \{/);
  assert.match(eng, /classList\.toggle\(VIEWPORT_FOLLOW_CLASS, v\)/);
  // 写进 CSS 的那个名字就是这一个，改了一头另一头当场红
  assert.ok(html.includes("html.vp-follow"), "CSS 里的类名跟 engine 对不上");
});

test("开机读存档、设置里能开关，两头用的是同一把键，默认关", () => {
  assert.match(app, /setViewportFollow\(loadJSON\("x_viewportFollow", false\) === true\)/);
  assert.match(scr, /saveJSON\("x_viewportFollow", v\)/);
  assert.match(scr, /loadJSON\("x_viewportFollow", false\) === true/);
  assert.match(scr, /"跟着地址栏走"/);
});

test("开关那一格写清了做什么、什么时候生效、桌面图标打开的人不受影响", () => {
  const i = scr.indexOf('"跟着地址栏走"');
  const note = scr.slice(i, i + 600);
  assert.match(note, /只在浏览器里管用/);
  assert.match(note, /桌面图标/);
  assert.match(note, /h\(Toggle, \{ on: vpFollow, onChange: flipVpFollow \}\)/);
});
