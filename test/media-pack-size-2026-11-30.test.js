// 一包多大 + 接着存（群友 2026-11-30：六十多包「一直点点点到厌倦」）
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const ui = fs.readFileSync(path.join(root, "js/screens-ui.js"), "utf8");

test("分包大小是可选的，不再写死一个常量", () => {
  assert.ok(/const MEDIA_PART_MB = \[/.test(app), "没有可选的包大小");
  assert.ok(!/const MEDIA_PART = /.test(app), "写死的 MEDIA_PART 还在");
});

test("planMedia 按选中的大小切包", () => {
  const i = app.indexOf("const planMedia = async (mb) => {");
  const j = app.indexOf("const mediaSavedSet = ", i);
  assert.ok(i > 0 && j > i, "抠不出 planMedia");
  const seg = app.slice(i, j);
  assert.ok(/const LIMIT = \(mb \|\| mediaPartMB \|\| 30\) \* 1024 \* 1024;/.test(seg), "没按选中的大小算上限");
  assert.ok(/size \+ n > LIMIT/.test(seg), "切包还在用旧常量");
  assert.ok(/partMB: mb \|\| mediaPartMB \|\| 30/.test(seg), "没把这一份用的包大小带出来");
});

test("换包大小会重新分包，勾过的清掉", () => {
  const i = app.indexOf("const setMediaSize = async mb => {");
  const j = app.indexOf("const doExportMediaNext = ", i);
  assert.ok(i > 0 && j > i, "抠不出 setMediaSize");
  const seg = app.slice(i, j);
  assert.ok(/await planMedia\(mb\)/.test(seg), "换大小没重新分包");
  assert.ok(/mode: keep/.test(seg), "换大小把「只存新加的」丢了");
});

test("接着存：挑第一个还没存好的包", () => {
  const i = app.indexOf("const doExportMediaNext = ");
  const j = app.indexOf("\n  };", i);
  assert.ok(i > 0 && j > i, "抠不出 doExportMediaNext");
  const seg = app.slice(i, j);
  assert.ok(/if \(!box\.done\[i\]\) return doExportMedia\(i\)/.test(seg), "没挑第一个没存的");
});

test("两处界面都接上了（设置页和搬家页）", () => {
  const n = (app.match(/onMediaSize: setMediaSize, onExportMediaNext: doExportMediaNext/g) || []).length;
  assert.strictEqual(n, 2, "接上的不是两处，是 " + n);
});

test("界面上有包大小那一排和「接着存」那一颗", () => {
  const i = ui.indexOf("function DataConfig(");
  const j = ui.indexOf("function StorageMeter(", i);
  assert.ok(i > 0, "抠不出 DataConfig");
  const seg = ui.slice(i, j > i ? j : undefined);
  assert.ok(/onMediaSize && mediaParts\.sizes/.test(seg), "没有包大小那一排");
  assert.ok(/"一包 " \+ mb \+ "MB"/.test(seg), "包大小按钮没写清多大");
  assert.ok(/接着存第 " \+ next \+ " 包（还剩 " \+ left \+ " 包）/.test(seg), "没有「接着存」那一颗");
  assert.ok(/包越大要点的次数越少/.test(seg), "没在旁边说清大包是什么代价");
});
