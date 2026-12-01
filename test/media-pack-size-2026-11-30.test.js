// 一包多大 + 接着存（群友 2026-11-30：六十多包「一直点点点到厌倦」）
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const ui = fs.readFileSync(path.join(root, "js/screens-ui.js"), "utf8");

test("分包大小是可选的，不再写死一个常量", () => {
  assert.ok(/const MEDIA_PART_MB_ALL = \[/.test(app), "没有可选的包大小");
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
  assert.ok(/"一包 " \+ \(mb >= 1024 \? \(mb \/ 1024\) \+ "GB" : mb \+ "MB"\)/.test(seg), "包大小按钮没写清多大");
  assert.ok(/接着存第 " \+ next \+ " 包（还剩 " \+ left \+ " 包）/.test(seg), "没有「接着存」那一颗");
  assert.ok(/包越大要点的次数越少/.test(seg), "没在旁边说清大包是什么代价");
});

// 群友 2026-11-30 在公共版实测：安卓两个浏览器都一次存完了。另一位等十分钟没出文件，
// 是浏览器问「要下载多个文件吗」没点允许 —— 所以安卓给按钮＋提醒，只有苹果不给。
test("一次全存：苹果不给（每个都要亲手点面板），安卓和电脑给", () => {
  const i = app.indexOf("const canBatchMedia = () => {");
  const j = app.indexOf("const doExportMediaAll = ", i);
  assert.ok(i > 0 && j > i, "抠不出 canBatchMedia");
  const seg = app.slice(i, j);
  assert.ok(/nativeExport\) return false/.test(seg), "苹果原生壳没排除");
  assert.ok(/iphone\|ipad\|ipod/i.test(seg), "苹果没挡住");
  assert.ok(!/android/i.test(seg.split("maxTouchPoints")[0]), "安卓又被挡了（它是能一次存完的）");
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

// 她 2026-11-30：「我们是想一次性多存来着，就是懒得一次次弄」。
// 手机上连着自动下载走不通，但分享面板一次能收下一整组文件。
const engine = fs.readFileSync(path.join(root, "js/engine.js"), "utf8");

test("一次交好几包：分享面板收一整组，不是连着下载", () => {
  assert.ok(/async function shareFilesBatch\(files, opt\)/.test(engine), "没有一次交好几个的公共那一份");
  assert.ok(/navigator\.share\(\{ files: files \}\)/.test(engine), "没把一整组交给面板");
  assert.ok(/canShare\(\{ files: files \}\)/.test(engine), "没先问面板收不收这一组");
  assert.ok(/NotAllowedError/.test(engine), "备文件花了时间之后那一下没兜住");
  assert.ok(/window\.shareFilesBatch = shareFilesBatch/.test(engine), "没挂出去");
});

test("一次交几包：按内存卡预算，成了才打勾", () => {
  assert.ok(/const SHARE_BATCH_BYTES = /.test(app), "没有预算");
  assert.ok(/const canShareBatch = /.test(app) && /const shareBatchCount = /.test(app), "没算这回能交几包");
  const i = app.indexOf("const doExportMediaShareBatch = ");
  const j = app.indexOf("const MEDIA_FLUSH = ", i);
  assert.ok(i > 0 && j > i, "抠不出 doExportMediaShareBatch");
  const seg = app.slice(i, j);
  assert.ok(/if \(via !== "shared"\)/.test(seg), "面板没收下也当成存好了");
  assert.ok(seg.indexOf("markMediaSaved") > seg.indexOf('via !== "shared"'), "没等面板收下就记上存过");
  assert.ok(/shareN: canShareBatch\(\) \? shareBatchCount\(box\) : 0/.test(app), "界面拿不到这回能交几包");
});

// 她 2026-11-30：「我点存 300mb 的直接 crash 了」——整包拼成一条 JS 字符串，堆扛不住
// 她 2026-11-30 连崩两次：先是整包 stringify，再是「一数组字符串」——
// 数组里的字符串照样在堆上。只有边拼边甩成 Blob 才真的下得了内存。
test("大包边拼边甩：一张图写一张丢一张，攒够就封成 Blob", () => {
  assert.ok(/const MEDIA_FLUSH = /.test(app), "没有攒多少就落盘的闸");
  assert.ok(/blobs\.push\(new Blob\(buf/.test(app), "攒够了没封成 Blob");
  assert.ok(/bufLen >= MEDIA_FLUSH/.test(app), "攒多少没有上限");
  assert.ok(/d = await blobToDataUrl\(x\.b\)/.test(app) && /\n\s*d = null;/.test(app), "读出来的那张没当场丢掉");
  assert.ok(!/JSON\.stringify\(out\)/.test(app), "还在整包 stringify");
  assert.ok(!/const chunks = \[JSON\.stringify\(head\)/.test(app), "还在攒一数组字符串");
  assert.ok(!/bags\[x\.src\]\.push/.test(app), "还在先把整包的图全读出来");
  assert.ok(/new File\(blobs, name/.test(app), "最后没拿这些 Blob 拼成文件");
  assert.ok((app.match(/kind: "media", version: 1/g) || []).length === 1, "做包的写法又抄了第二份");
});

test("大文件落地走 saveBigFile：原生桥按切片喂，切片从文件上读", () => {
  assert.ok(/async function saveBigFile\(file\)/.test(engine), "没有存大文件那一份");
  assert.ok(/await file\.slice\(i, Math\.min\(i \+ CHUNK, file\.size\)\)\.text\(\)/.test(engine), "切片不是从文件上读的");
  assert.ok(/return saveFile\(file\)/.test(engine), "没有退回分享面板／普通下载那条");
  assert.ok(/window\.saveBigFile = saveBigFile/.test(engine), "没挂出去");
  assert.ok(/window\.saveBigFile \? window\.saveBigFile\(file\)/.test(app), "一包一包存没走它");
});

test("手机上「一次交几包」是主按钮，「接着存」退成次要", () => {
  assert.ok(/onExportMediaShare: props\.onExportMediaShare/.test(ui), "设置页没转交");
  assert.ok(/const shareN = !batch && onExportMediaShare && mediaParts\.shareN > 1/.test(ui), "没按能不能交一组来给按钮");
  assert.ok(/"一次交 " \+ shareN \+ " 包（还剩 " \+ left \+ " 包）"/.test(ui), "按钮上不写这回交几包");
  assert.ok(/\(batch \|\| shareN\) \? t\.ink : t\.bg2/.test(ui), "「接着存」没退成次要");
});

// 她 2026-11-30：iPhone 的分享面板一次只收一个文件，「一次交几包」出不来——
// 那边省点击次数只剩「包更大、包更少」，而且没有那颗按钮时要就地说清为什么
test("iPhone 那条退路：包能开到 1GB，没有「一次交几包」时就地说清", () => {
  // 她 2026-11-30 实测：300MB 存得下来，1GB 当场崩 → 手机封顶 300MB，1GB 只留给电脑
  assert.ok(/const MEDIA_PART_MB_ALL = \[30, 100, 300, 1024\]/.test(app), "包大小没开到 1GB");
  assert.ok(/phone \? MEDIA_PART_MB_ALL\.filter\(mb => mb <= 300\)/.test(app), "手机上没把 1GB 收掉");
  assert.ok(/这台手机的分享面板一次只收一个文件/.test(ui), "没有那颗按钮时什么都不说");
  assert.ok(/!batch && !shareN && left > 1 && onExportMediaShare/.test(ui), "这句话出现的条件不对");
});
