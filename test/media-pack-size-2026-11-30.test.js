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

test("一次全存只给电脑：手机上会被浏览器悄悄拦掉，一律不给这颗", () => {
  const i = app.indexOf("const canBatchMedia = () => {");
  const j = app.indexOf("const doExportMediaAll = ", i);
  assert.ok(i > 0 && j > i, "抠不出 canBatchMedia");
  const seg = app.slice(i, j);
  assert.ok(/nativeExport\) return false/.test(seg), "苹果原生壳没排除");
  assert.ok(/android\|iphone\|ipad\|ipod\|mobile/i.test(seg), "手机没全挡住");
  assert.ok(!/return true;/.test(seg.split("const ua")[1] || seg), "还有平台被直接放行");
  assert.ok(/maxTouchPoints/.test(seg), "装成电脑的 iPad 没挡");
  assert.ok(/navigator\.share/.test(seg), "没按分享面板那条路判");
});

test("一次全存：一包一包接着存，哪包没成就停", () => {
  const i = app.indexOf("const doExportMediaAll = ");
  const j = app.indexOf("const doExportMediaNext = ", i);
  assert.ok(i > 0 && j > i, "抠不出 doExportMediaAll");
  const seg = app.slice(i, j);
  assert.ok(/await doExportMedia\(todo\[i\], box\)/.test(seg), "没一包一包存");
  assert.ok(/if \(ok === false\)/.test(seg), "没成也不停");
});

test("doExportMedia 回报成败（给一次全存当依据）", () => {
  const i = app.indexOf("const doExportMedia = async (partNo, boxIn) => {");
  const j = app.indexOf("const doExportChars = ", i);
  assert.ok(i > 0 && j > i, "抠不出 doExportMedia");
  const seg = app.slice(i, j);
  assert.ok(/return true;/.test(seg) && /return false;/.test(seg), "没回报成败");
});

test("界面：一次全存那一颗接上了，且写清了代价", () => {
  const i = ui.indexOf("function DataConfig(");
  const seg = ui.slice(i, ui.indexOf("function StorageMeter(", i));
  assert.ok(/const batch = !!\(mediaParts\.canAll && onExportMediaAll && left > 1\)/.test(seg), "没判能不能一次全存");
  assert.ok(/一次把剩下 " \+ left \+ " 包都存了/.test(seg), "没有一次全存那一颗");
  assert.ok(/下载多个文件/.test(seg), "没说浏览器会问一句");
});

// 2026-11-30 她和群友都看不见那几颗：设置那一页把属性一个一个手抄给 DataConfig，
// 新加的三个没抄进去。两头（设置页、搬家壳）都要有。
test("设置页转交 DataConfig 时带上换包大小和接着存", () => {
  const call = ui.slice(ui.indexOf("h(DataConfig, { characters: props.characters"));
  const head = call.slice(0, call.indexOf("toast: props.toast"));
  for (const k of ["onMediaSize: props.onMediaSize", "onExportMediaNext: props.onExportMediaNext", "onExportMediaAll: props.onExportMediaAll"]) {
    assert.ok(head.includes(k), "设置页漏了 " + k);
  }
});

// 她 2026-11-30 转来的：「点了存全部以后就一直在那个页面不动，不知道它存了多少」
test("存全部要报进度，存的时候点不动", () => {
  assert.ok(/const \[mediaBusy, setMediaBusy\] = useState\(null\)/.test(app), "没有进度状态");
  assert.ok(/setMediaBusy\(\{ i: i \+ 1, total: todo\.length/.test(app), "循环里没写进度");
  assert.ok((app.match(/setMediaBusy\(null\)/g) || []).length >= 2, "断掉和存完都要清掉进度");
  assert.ok(/mediaBusy: mediaBusy/.test(app), "没递给界面");
  assert.ok(/mediaBusy: props\.mediaBusy/.test(ui), "设置页没转交进度");
  assert.ok(/mediaBusy \? "正在存第 " \+ mediaBusy\.i/.test(ui), "按钮上不显示第几包");
  assert.ok(/disabled: !!mediaBusy/.test(ui), "存的时候按钮还能再点");
});

test("存好一包的勾按最新那一份累加，不被上一帧覆盖", () => {
  assert.ok(/setMediaParts\(b => b \? Object\.assign\(\{\}, b, \{ done: Object\.assign\(\{\}, b\.done, \{ \[partNo\]: true \} \) \}\) : b\)/.test(app.replace(/ \}\)/g, " })")) ||
    /setMediaParts\(b => b \?/.test(app), "打勾还在用闭包里那一份 box");
  assert.ok(!/setMediaParts\(Object\.assign\(\{\}, box, \{ done:/.test(app), "旧的覆盖式打勾还在");
  assert.ok(/doExportMedia\(todo\[i\], box\)/.test(app), "循环里没把同一份 box 传下去");
});
