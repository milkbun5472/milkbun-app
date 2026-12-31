// 她 2026-09-05：「增加装饰那一页整理一下吧，越加越多有点难看宝宝」。
// 病灶不是哪一栏难看，是【什么都摊在一条长长的半窗里】：类型 7 格、相框 24 格、
// 两个输入框、底 9 色＋放图、材质 4、边线 3、强调色 6＋自选、对齐、角标、印字、
// 倾斜 5、版式 6，最后才是按钮——半窗先扣掉半屏，剩下的全靠滚。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
const bare = s => s.split("\n").filter(l => !/^\s*(\/\/|\*)/.test(l)).join("\n");
const cut = (from, to) => comp.slice(comp.indexOf(from), comp.indexOf(to, comp.indexOf(from)));
// ⚠️锚点和口径都改了（v63.82，她：「放了的装饰的重新设置页面还是乱。然后设置的时候
//   没有选大小」）：这一页现在【新建和重改共用】，所以开头多了 styleKey 那一支，
//   页内不再直接读 decorDraft*，一律走适配器 A.*。钉的仍是同一件事。
// v65.08：这一页又多收了【普通组件】那一档（她：「普通组件没跟上还是用的旧版还缺了很多
//   功能，你把组件的也连上去吧」），所以锚点里多了 kind === "widget" 那一支。
const PAGE = cut('(showDecorLibrary || (styleKey && REG[styleKey] && (REG[styleKey].kind === "decor" || REG[styleKey].kind === "widget"))) && (function () {', "\n}\n// 主页名片");

test("整页，不是半窗（no-half-sheet）", () => {
  assert.ok(bare(PAGE).indexOf("h(Sheet") < 0, "又掀回半窗了");
  assert.match(PAGE, /ReactDOM\.createPortal\(h\("div", \{ className: "flex flex-col"/);
  assert.match(PAGE, /"data-page": "1", ref: pageShellPin, style: pageShellStyle\(240, Object\.assign\(\{\}, \(typeof pageSkin === "function" \? pageSkin\("paper", t\) : \{ background: t\.bg2 \}\), \{ overflow: "hidden" \}\)\) \}/);   // 2026-10-22 整页外壳收成 pageShellStyle
  assert.match(PAGE, /document\.body\)/);
  // 顶栏走公共的紧凑标题栏，别自己再写一条（mobile-ui-layout §1）
  assert.match(PAGE, /h\(Head, \{ zh: A\.isWidget \? "摆这个组件" : A\.isNew \? "做一件装饰" : "改这件装饰"/);
  assert.match(PAGE, /bg: "transparent"/, "底纹要从外壳透上来，不然顶上横一道平色带");
  // 正文一个主滚动容器，顶栏/预览/底栏都 shrink-0
  assert.match(PAGE, /className: "flex-1 min-h-0 overflow-y-auto"/);
  assert.equal((PAGE.match(/className: "shrink-0"/g) || []).length, 2, "预览条和底栏得钉住，不许跟着滚");
});

test("一次只摊开一段，收起来还看得见自己选了什么", () => {
  assert.match(comp, /const \[decorStep, setDecorStep\] = useState\("what"\)/);
  assert.match(PAGE, /var section = function \(id, no, name, summary, body\)/);
  assert.match(PAGE, /setDecorStep\(open \? "" : id\)/, "点开着的那一段应该能收起来");
  // 三段各一次
  // v65.08：组件那一档没有「是什么／写什么」（组件自己画自己的内容），所以段号跟着档走
  ["section(\"what\", \"1\", \"是什么\"", "section(\"words\", \"2\", \"写什么\"",
   "section(\"look\", A.isWidget ? \"1\" : \"3\", \"什么样子\""]
    .forEach(x => assert.ok(PAGE.indexOf(x) > 0, "少了一段：" + x));
  assert.match(PAGE, /A\.isWidget \? null : section\("what"/, "组件档不该出现「是什么」");
  assert.match(PAGE, /A\.isWidget \|\| A\.type === "spacer" \|\| A\.type === "mkapp" \? null : section\("words"/, "组件和纯留白档不该出现「写什么」");
  // decorStep 初值是 "what"，组件档没有那一段——不折回来就会三段全收着，看着像坏了
  assert.match(PAGE, /var step = A\.isWidget && \(decorStep === "what" \|\| decorStep === "words"\) \? "look" : decorStep;/);
  // ⚠️收起来还显示当前选的是什么——只收不显等于把东西藏了
  assert.match(PAGE, /marginLeft: "auto", fontFamily: F_BODY, fontSize: 11, opacity: \.68/);
  assert.match(PAGE, /meta\.name \+ \(A\.type === "photo" && frameName \? " · " \+ frameName : ""\)/);
  assert.match(PAGE, /A\.isWidget \? presetName : presetName \+ " · 底" \+ groundName/);
  assert.match(PAGE, /\|\| "（还没写）"/);
});

test("顶上钉一张实时预览，画的就是等会儿真放上去的那一份", () => {
  // ⚠️草稿对象只造一份：各造一份的话，预览里好看的和落到桌面上的迟早对不上，
  //   而且不会有任何报错。
  assert.match(comp, /function decorItemOf\(A, id\) \{/);
  assert.match(PAGE, /var PV = decorItemOf\(A, "__preview"\);/);
  assert.match(comp, /var item = decorItemOf\(decorAdapter\("new"\), id\);/, "真放上去那一处没用同一份");
  // 预览要连壳带材质一起画，不然看到的和桌面上的还是两回事
  assert.match(PAGE, /homeWidgetPresetStyle\(A\.preset, t, A\.type\)/);
  assert.match(PAGE, /homeDecorMaterialStyle\(PV, t, A\.preset\)/);
  assert.match(PAGE, /h\(HomeDecorItem, \{ item: PV, preset: A\.preset, now: now, editMode: true \}\)/);   // 2026-12-30 预览当编辑态画，能点的那件在预览里不吞点击
  // 竖着的那几款按竖的比例摆，别塞进一个横台子里
  assert.match(PAGE, /width: tallOne \? 96 : 208/);
});

test("可选相框先过滤退役款，再默认只露八种", () => {
  assert.match(comp, /const \[decorFrameAll, setDecorFrameAll\] = useState\(false\)/);
  assert.match(PAGE, /var pickableFrames = homePhotoFramePickable\(\);/);
  assert.match(PAGE, /var frames = decorFrameAll \? pickableFrames : pickableFrames\.slice\(0, 8\);/);
  assert.match(PAGE, /h\(HomePhotoFrameGrid, \{ value: A\.frame, list: frames/);
  assert.match(PAGE, /"全部 " \+ pickableFrames\.length \+ " 种 ›"/);
  assert.match(PAGE, /!decorFrameAll \?/, "展开之后那个按钮该自己走掉");
  // 网格自己要认这个子集；不传就照旧全画（别的调用点不受影响）
  const grid = cut("function HomePhotoFrameGrid(", "function HomePhotoSlotEditor(");
  assert.match(grid, /\{ value, onChange, list \}/);
  assert.match(grid, /\(list \|\| HOME_PHOTO_FRAMES\)\.map/);
});

test("按钮钉在底下，不用把整页滚到尽头才够得着", () => {
  const foot = PAGE.slice(PAGE.indexOf("// 按钮钉在底下"));
  assert.match(foot, /style: Object\.assign\(\{\}, typeof pageSkin === "function" \? pageSkin\("paper", t\)/, "保存栏连底部留白共用整页纸底");
  assert.match(foot, /paddingBottom: "calc\(env\(safe-area-inset-bottom\) \* 0\.4 \+ 14px\)"/,
    "底部安全区只吃 0.4 条（mobile-ui-layout §2）");
  // 新建按「放到桌面上」，重改按「保存」——同一颗键，两种活
  assert.match(foot, /if \(A\.isNew\) addDecoration\(\); else \{ saveStyleDecoration\(\); setStyleKey\(null\); setDecorStep\("what"\); \}/);
  assert.match(foot, /A\.isNew \? "放到桌面上" : "保存"/);
});

test("退出这一页要把草稿和摊开的那一段一起清干净", () => {
  assert.match(PAGE, /if \(A\.isNew\) \{ setShowDecorLibrary\(false\); resetDecorDraft\(\); \} else setStyleKey\(null\);/);
  assert.match(PAGE, /setDecorStep\("what"\); setDecorFrameAll\(false\);/);
});
