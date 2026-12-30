// 审美审计（AUDIT-AESTHETIC-2026-09-04）还债⑤：记忆库。
//
// 审计的更正：装修工单 D 节把这一页记成「已经有底子，别重做」——不属实。
// 外壳（无 style）、顶栏（自刷 t.bg）、滚动区，三层【一层底都没有】；
// 有底的只是那三张索引卡 tab，那是装饰不是底。
// 主题这一页自己早就定好了（注释写着「记忆库是一盒卡片」），底顺着同一样东西铺。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = (fs.readFileSync(path.join(__dirname, "..", "js", "screens.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8"));
const MEM = src.slice(src.indexOf("function MemoryLib({"), src.indexOf("function MemCfgSheet("));
const CODE = MEM.split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");

test("外壳是一只卡片盒，铺在最外层、顶栏透上来", () => {
  assert.match(CODE, /className: "h-full flex flex-col", style: Object.assign\(\{ position: "relative" \}, boxSkin\)/, "底纹没铺在最外那层外壳上");   // 2026-12-30 外壳加了 position:relative，给深秋夜那一层垫底
  assert.match(CODE, /zh: "记忆库", bg: "transparent", onBack: onBack/, "顶栏没让底透上来");
  assert.match(CODE, /className: "flex-1 min-h-0 overflow-y-auto px-5 pb-10"/);
  // 盒壁：左右两侧压深，页面才不是一张平纸，是往里看的一只盒子
  assert.match(CODE, /linear-gradient\(90deg," \+ t\.ink \+ "14 0," \+ t\.ink \+ "00 26px/, "盒壁没了");
  // 卡纸的纹：两套斜的，跟设置那张工程格纸（正交）、日记那块布纹分得开
  assert.equal((CODE.match(/repeating-linear-gradient\((?:115|25)deg/g) || []).length, 2, "卡纸的纹不是两套斜纹");
  // ⚠️深色/自定义主题下 t.ink 未必是六位色号，拼透明度后缀会拼出废值、整层静默消失
  assert.match(CODE, /const _hex6m = \/\^#\[0-9a-f\]\{6\}\$\/i\.test\(String\(t\.ink \|\| ""\)\)/);
  assert.match(CODE, /const boxSkin = !_hex6m \? \{ background: t\.bg \}/, "验不过没退回纯色");
  assert.doesNotMatch(CODE, /backgroundAttachment/, "底跟着滚了");
});

test("每一条是墙上的一张便签（2026-12-25 便签墙）：样子对着召回真用的数", () => {
  assert.match(CODE, /"data-wk": "memwall"/, "便签墙没了");
  // 褪色＝保持率，跟召回打分是同一个 memRetentionOf
  assert.match(CODE, /memRetentionOf\(e, now\)\.retention/, "褪色不是按召回那套算的");
  // 常驻贴胶带、未了钉图钉；tab 上那三张的横线没被动
  assert.match(CODE, /e\.pinned \? h\("span", \{ "aria-hidden": "true", style: \{ position: "absolute", left: "50%", top: -7/);
  assert.match(CODE, /e\.open \? h\("span", \{ "aria-hidden": "true", style: \{ position: "absolute", left: "50%", top: -5/);
  assert.match(CODE, /bottom: 7, height: 1, background: t\.line/, "tab 上那三张的横线被动了");
});

test("英文眉标清掉，而且没有硬翻", () => {
  // 「MEMORY INDEX」和「INDEX / N」都是 no-english-titles 点名的那种。
  // 换的时候不是把英文译回来：眉标该说这一栏在干嘛——
  // 顶上说这一盒里此刻真有几张，列表上说这一摞抽出来几张。
  assert.doesNotMatch(CODE, /"MEMORY INDEX"/);
  assert.doesNotMatch(CODE, /"INDEX \/ "/);
  assert.doesNotMatch(CODE, /"索引"[^卡]/, "把 INDEX 硬翻成「索引」了");
  assert.match(CODE, /sub: activeTotal \? "在册 " \+ activeTotal \+ " 张" : null/);
  assert.match(CODE, /"这一摞 " \+ list\.length \+ " 张"/);
});

test("便签墙四样工具：只读试召回（touch:false + onReceipt）、快淡了、查重、太长", () => {
  const ALL = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "screens-ui.js"), "utf8");
  assert.match(ALL, /retrieveMemories\(entries, charId, q\.trim\(\), \{ touch: false, source: "probe", onReceipt:/);
  assert.match(ALL, /chip\("probe", "他会想起什么"\), chip\("fading", "快淡掉的", fading\.length\), chip\("dup", "重复的"\), chip\("long", "太长的", long\.length\)/);
  const eng = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "engine.js"), "utf8");
  assert.match(eng, /function memRetentionOf\(entry, now\)/);
  assert.match(eng, /const \{ retention, idleDays \} = memRetentionOf\(entry, now\);/, "召回打分和墙上的褪色得是同一个保持率");
  assert.match(eng, /if \(typeof opts\.onReceipt === "function"\)/);
});

test("记忆开头不再是「关于角色「X」自己的，」：提示词不给这几个字，新抽的剥掉，墙上显示也剥", () => {
  const eng = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "engine.js"), "utf8");
  assert.ok(!eng.includes("关于角色「\" + charName + \"」自己的"));
  const i = eng.indexOf("function memStripAboutLead"), f = new Function(eng.slice(i, eng.indexOf("\n}", i) + 2) + "; return memStripAboutLead;")();
  assert.equal(f("关于角色「江识」自己的，江识在深夜整理词典"), "江识在深夜整理词典");
  assert.equal(f("关于「他俩之间」的，Lisa 向江识发送"), "Lisa 向江识发送");
  assert.equal(f("她关于工作的想法，很多"), "她关于工作的想法，很多");
  const ALL = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "screens-ui.js"), "utf8");
  assert.ok((ALL.match(/memStripAboutLead\(e\.text\)/g) || []).length >= 2);
});

test("太长的能让模型拆成几条：跟导入旧长期记忆同一个拆条，原条进归档", () => {
  const app = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "app.js"), "utf8");
  const i = app.indexOf("const splitLongMemEntries"), seg = app.slice(i, i + 2600);
  assert.ok(i > 0 && seg.includes("splitMemoriesBatch(bgActive, ctxFor(char)") && seg.includes("archived: true"));
  assert.ok(app.includes("onSplitLong: splitLongMemEntries,"));
  // 群总结先拆再存
  const g = app.slice(app.indexOf("const maybeSummarizeGroup = "), app.indexOf("const maybeSummarizeGroup = ") + 3500);
  assert.ok(g.includes("splitMemoryToEntries(bgActiveRef.current, ctxFor(ch), summary.trim())") && g.includes("isDupMem(x.text, owners"));
});

test("按标签分区能只看一个标签", () => {
  assert.match(CODE, /"data-wk": "memtagpick"/);
  assert.match(CODE, /wallBy === "tag" && tagPick \? list\.filter/);
});

test("便签墙能按情绪浓度排", () => {
  assert.match(CODE, /\["emo", "按情绪浓度"\]/);
  assert.match(CODE, /wallBy === "emo" \? byEmo\(list\)\.slice\(0, memShown\)/);
});
