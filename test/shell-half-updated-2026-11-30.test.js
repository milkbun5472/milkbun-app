// 她 2026-11-30：「531 又突然能打开了，不知道是不是其实部分拿到了 532」。
// index.html 和 js 各带一个版本号，壳里可能拿到两个版本的组合：新页面调旧脚本里
// 还没有的东西 → 主屏画着、什么都点不动，而且随缓存飘忽。开机要自己对一下。
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const idx = fs.readFileSync(path.join(root, "index.html"), "utf8");

const seg = app.slice(app.indexOf('const APP_VERSION = '), app.indexOf("const contextAllowsMessage"));

test("开机把页面和脚本的版本号对一下", () => {
  assert.ok(/meta\[name="app-version"\]/.test(seg), "没去读页面上那个版本号");
  assert.ok(/want === APP_VERSION/.test(seg), "没跟脚本自己的版本号比");
  assert.ok(/location\.reload\(\)/.test(seg), "对不上不重来");
});

test("对不上要会升级手段，而且不许无限转圈", () => {
  assert.ok(/sessionStorage/.test(seg), "没记着试过几次");
  assert.ok(/tried === 0/.test(seg) && /tried === 1/.test(seg), "第一次和第二次不是两种做法");
  assert.ok(/window\.__hardReload/.test(seg), "第二次没去清壳缓存");
  assert.ok(/window\.__bootCard/.test(seg), "第三次没把话摆给人看");
  assert.ok(/sessionStorage\.removeItem\("qq_shellMix"\)/.test(seg), "对上了不清计数，下次会从第二步起跳");
});

test("index.html 把那张卡交出来给 app.js 用", () => {
  assert.ok(/window\.__bootCard = function/.test(idx), "index 没挂 __bootCard");
  assert.ok(/window\.__hardReload = nuke/.test(idx), "index 没挂 __hardReload");
});
