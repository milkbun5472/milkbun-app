// 她 2026-11-30：「问题是我的壳怎么输入新网站」——装成 App 的壳没有地址栏，
// 主屏一卡就连救援页都打不开。版本号那一块是主屏上永远在的，长按一秒当后门。
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");

const i = app.indexOf('const base = { position: "absolute", top: "calc(env(safe-area-inset-top)');
const j = app.indexOf("hideBat ? null :", i);
const seg = app.slice(i, j);

test("版本号长按一秒进救援页", () => {
  assert.ok(i > 0 && j > i, "抠不出顶上那条细状态栏");
  assert.ok(/setTimeout\(go, 1000\)/.test(seg), "不是长按一秒");
  assert.ok(/location\.href = "rescue\.html"/.test(seg), "没去救援页");
  assert.ok(/clearTimeout\(tm\)/.test(seg), "松手不取消，轻轻一点也会跳走");
  assert.ok(/pointercancel/.test(seg), "滑走了不算取消");
});

test("只给版本号那一块开点击，别的照旧不挡", () => {
  assert.ok(/pointerEvents: "auto"/.test(seg), "版本号自己没开点击");
  assert.ok(/pointerEvents: "none"/.test(app.slice(i, i + 400)), "那条浮层的默认不挡点击被改掉了");
  assert.ok(/padding: "6px 8px", margin: "-6px -8px"/.test(seg), "按下去的地方太小，手指点不中");
});
