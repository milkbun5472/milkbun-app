// 秋秋小窝（她 2026-10-08）：大家传、大家导；第一版不收图、没有举报键、不能有她的名字。
//   这一份钉三件事：接线（真的点得到）、打包（不带记忆和绑定）、导入（各回各的库、id 不撞她自己的）。
//   桩照【写存档的那段】写（施工规则/stub-from-the-writer.md）：
//     世界书词条 ← screens.js WorldBookEntryPage 的 base；文风 ← components.js importStyleFile；
//     预设 ← style-presets.js importBundle 落盘的形状。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const nest = R("js/nest.js"), app = R("js/app.js"), comp = R("js/components.js"), html = R("index.html"),
  screens = (R("js/screens.js") + "\n" + R("js/screens-ui.js")), ts = R("js/theme-studio.js"), tsui = R("js/theme-studio-ui.js"), engine = R("js/engine.js");

function loadNest(store) {
  const g = { StylePresets: null };
  const saved = {};
  const loadJSON = (k, d) => (k in store ? JSON.parse(JSON.stringify(store[k])) : d);
  const saveJSON = (k, v) => { saved[k] = v; store[k] = v; return true; };
  new Function("window", "React", "h", "Svg", "loadJSON", "saveJSON", "localStorage", require("fs").readFileSync(require("path").join(__dirname, "..", "js", "nest-watch.js"), "utf8") + "\n" + nest)(   // 2026-10-18 起地址和管理口令在 nest-watch.js，先装它
    g, { useState: () => [], useEffect: () => {}, useRef: () => ({}) }, () => null, () => null, loadJSON, saveJSON, { getItem: () => null });
  return { N: g.Nest, g, saved };
}

test("接线：主屏有图标、路由进得去、脚本先于 app.js 加载", () => {
  assert.match(comp, /nest: \{ kind: "app", zh: "秋秋小窝", G: window\.GNest/);
  // 2026-10-18 瘦身第八批：小窝整份点进去才加载，主屏图标搬到 components.js（开机就要画）
  assert.match(comp, /window\.GNest = /);
  assert.doesNotMatch(nest, /window\.GNest = /);
  assert.match(app, /screen === "nest"\) body = h\(window\.NestApp, \{/);
  assert.match(html, /<script type="text\/lazy" data-lazy="nest" data-src="js\/nest\.js\?v=/, "nest.js 没登记成点进去才加载");
});

test("走秋秋\u673a自己的前门：包里不许有 Worker 真地址、不许有她的名字", () => {
  // 2026-10-18 起地址写在 js/nest-watch.js（开机就加载，管理员提醒要用），nest.js 从那儿拿
  const watch = R("js/nest-watch.js");
  // 公共版用自己站的前门（location.origin）；家里那版借老地址那个站的前门（新地址一个字都不许写进 js）
  assert.match(watch, /const NEST = \(g\.location && [^\n]*pages\\\.dev[^\n]*g\.location\.origin : "https:\/\/qiuqiu-machine\.pages\.dev"\) \+ "\/nest";/);
  [nest, watch].forEach(src => {
    assert.ok(!/workers\.dev/.test(src), "Worker 真地址进了包——里头带着账号名");
    assert.ok(!/lisa/i.test(src), "小窝里出现了她的名字");
  });
  assert.ok(!/report|举报/.test(nest.replace(/^\s*\/\/.*$/gm, "")), "她说了不要举报键");
});

test("设备编号只有一份：礼物线和小窝都问 qqDeviceId 要", () => {
  assert.match(engine, /function qqDeviceId\(\) \{/);
  const gh = engine.slice(engine.indexOf("function giftHeaders"), engine.indexOf("function qqDeviceId"));
  assert.ok(gh.length > 0, "抠不出 giftHeaders");
  assert.match(gh, /const d = qqDeviceId\(\);/);
  assert.equal((engine.match(/localStorage\.setItem\("qq_giftDevice"/g) || []).length, 1, "编号又在第二处生成了");
  assert.match(nest, /qqDeviceId\(\)/);
});

test("主题包换了名字：导出写 qq-theme，老文件照样导得进来", () => {
  assert.match(ts, /const PACK_KIND = "qq-theme", PACK_KINDS_READ = \[PACK_KIND, \["lis", "a-theme"\]\.join\(""\)\];/);
  assert.match(ts, /kind: PACK_KIND, format: 1/);
  assert.match(ts, /PACK_KINDS_READ\.indexOf\(pkg\.kind\) < 0/);
  assert.match(tsui, /"qq-theme-" \+ new Date\(\)/);
  assert.match(screens, /"qq-bubble-" \+ new Date\(\)/);
});

test("主题工作台接得住小窝递过来的那一份，接完就清", () => {
  const i = tsui.indexOf("const ho = g.__nestHandoff;");
  assert.ok(i > 0, "主题工作台不接小窝的包");
  const seg = tsui.slice(i, i + 900);
  assert.match(seg, /g\.__nestHandoff = null;/, "不清掉的话，下次进工作台又导一遍");
  assert.match(seg, /applyPack\(ho\.text\)/, "主题／美化没走手动导入那条路");
  assert.match(seg, /patchDraft\(\{ globalCSS:/, "CSS 没进草稿");
});

test("世界书：传上去不带 id 和绑定的角色；导进来换新 id、一个角色都不绑", () => {
  const entry = { id: "le_1", title: "雾港", keyword: "雾", category: "世界观", charIds: ["c_mine"], payload: "港口终年起雾", regex: false, enabled: true, alwaysOn: true, ensemble: false, priority: 3, scope: { chat: true } };
  const { N } = loadNest({});
  const out = JSON.parse(N.packLore([entry]));
  assert.equal(out.kind, "qq-lore");
  assert.equal(out.entries[0].charIds, undefined, "把她的角色 id 传上去了");
  assert.equal(out.entries[0].id, undefined);
  assert.equal(out.entries[0].payload, "港口终年起雾");
  let got = null;
  N.importInto("lore", JSON.stringify({ kind: "qq-lore", entries: [Object.assign({}, entry)] }), "雾港", { onAddLore: l => { got = l; } });
  assert.deepEqual(got[0].charIds, [], "别人那份的绑定跟进来了");
  assert.match(got[0].id, /^le_nest_/);
});

test("文风：落进文风台当一条只有正文的预设（她 2026-12-06「能不能直接转到文风台当预设」）", () => {
  const { N, g, saved } = loadNest({ x_offlineStyles: [{ key: "custom_1", name: "旧的", prompt: "x", custom: true }] });
  let seed = null;
  g.StylePresets = { newPreset: s => { seed = s; return Object.assign({ id: "sp_new" }, s); } };
  const msg = N.importInto("style", JSON.stringify({ kind: "qq-style", name: "冷调", prompt: "短句" }), "冷调", {});
  assert.equal(seed.name, "冷调");
  assert.equal(seed.free, "短句", "正文没进「手写／导入」那一格，导进来的是条空预设");
  assert.match(msg, /文风台/, "没告诉她东西落在哪儿");
  assert.equal(saved.x_offlineStyles, undefined, "还在往线下那份文风库里写：同一条文风落两份");
  // 一条预设长什么样只许写在 newPreset 那一处（施工规则/one-public-mechanism.md）
  const sp = R("js/style-presets.js"), lab = R("js/style-lab.js");
  assert.match(sp, /function newPreset\(seed\) \{/);
  assert.match(sp, /newPreset: newPreset,/, "newPreset 没挂出去，别处拿不到");
  assert.match(lab, /const p = SP\.newPreset\(seed\);/, "文风台自己又抄了一份预设形状");
  assert.ok(!/id: rid2\("sp_"\)/.test(lab), "文风台还在自己起 sp_ 的 id");
});

test("小窝传文风：文风台里纯正文的那几条也能挑（勾着模块的不算）", () => {
  const i = nest.indexOf("const styles = (loadJSON(\"x_offlineStyles\"");
  assert.ok(i > 0, "抠不出「从 app 里挑文风」那一列");
  const seg = nest.slice(i, i + 600);
  assert.match(seg, /window\.StylePresets \? window\.StylePresets\.list\(\) : \[\]/, "只认线下库：导进来的文风挑不着");
  assert.match(seg, /!\(p\.mods \|\| \[\]\)\.length/, "勾着模块的预设也混进来了，传出去只有正文、模块全丢");
});

test("预设：id 全部换新，模块引用跟着换，内置模块不动", () => {
  const { N, g } = loadNest({});
  let bundle = null;
  g.StylePresets = { importBundle: b => { bundle = b; return { presets: b.presets.length, modules: b.modules.length }; } };
  N.importInto("preset", JSON.stringify({ modules: [{ id: "um_x", name: "我的", text: "t" }], presets: [{ id: "sp_a", name: "P", mods: ["um_x", "cam_hands"] }] }), "P", {});
  assert.notEqual(bundle.presets[0].id, "sp_a", "沿用别人的 id，会原地盖掉她自己那份同 id 的预设");
  assert.equal(bundle.presets[0].mods[0], bundle.modules[0].id, "模块换了 id，预设还指着旧的");
  assert.equal(bundle.presets[0].mods[1], "cam_hands", "内置模块被改名了");
});

test("人设：只带名字、简介、正文；导进来是新建一个角色", () => {
  const { N } = loadNest({});
  const out = JSON.parse(N.packPersona({ id: "c1", name: "沈", tagline: "医生", persona: "正文", longMem: "秘密", avatar: "iv_1" }));
  assert.deepEqual(Object.keys(out).sort(), ["kind", "name", "persona", "tagline"]);
  let made = null;
  N.importInto("persona", JSON.stringify(out), "沈", { onAddChar: o => { made = o; } });
  assert.deepEqual(made, { name: "沈", tagline: "医生", persona: "正文", lore: [], greeting: "", longMem: "", seeds: [] });
  assert.match(app, /onAddChar: o => \{ importCharCard\(o\); \}/);
});

// 她 2026-10-08：「如果想要 css 应用在单一个聊天怎么弄」——CSS 导入先问放哪儿，能只放给一个人／一个群／一个人的线下
test("CSS 只放一处：接在那一格后面，不顶掉原来的；写入口是设置自己那三个", () => {
  const { N, g } = loadNest({});
  const slots = { "chat:c1": { customCSS: "a{color:red}" } }, wrote = [];
  const props = { lookOf: (w, id) => slots[w + ":" + id] || {}, onPatchLook: (w, id, patch) => { wrote.push([w, id]); slots[w + ":" + id] = Object.assign({}, slots[w + ":" + id], patch); } };
  N.cssInto("chat", "c1", "b{color:blue}", "蓝", props);
  assert.match(slots["chat:c1"].customCSS, /^a\{color:red\}\n\n\/\* 小窝：蓝 \*\/\nb\{color:blue\}$/, "把她原来那格顶掉了");
  N.cssInto("group", "g1", "c{}", "x", props);
  assert.equal(slots["group:g1"].customCSS, "/* 小窝：x */\nc{}");
  g.ThemeStudio = { unsafeReason: () => "花括号不配对" };
  assert.throws(() => N.cssInto("offline", "c1", "d{", "坏", props), /放不进去/);
  assert.deepEqual(wrote, [["chat", "c1"], ["group", "g1"]], "不安全的也落盘了");
  assert.deepEqual(Object.keys(N.CSS_SLOTS), ["chat", "group", "offline"]);
  assert.match(app, /onPatchLook: \(where, id, patch0\) => \{ let patch = patch0;[\s\S]{0,400}return where === "chat" \? patchChatSetting\(id, patch\)/);   // 2026-12-20 多了只合头像框那一支
  assert.match(app, /saveGroupSettings\(id, patch\) : saveOfflineSettings\(id, patch\)/);
});

test("整套聊天美化放给一个群：只吃背景、排版、CSS，皮肤气泡字跳过", async () => {
  const look = { skin: "s", bubble: {}, font: {}, chatBg: "bg", layout: { a: 1 }, customCSS: "x{}" };
  const { N } = (() => { const r = loadNest({}); return r; })();
  // importChatLook 是 components.js 里聊天设置自己那份拆包，这儿换成桩
  global.importChatLook = async () => Object.assign({}, look);
  const got = {};
  const props = { onPatchLook: (w, id, patch) => { got[w] = patch; } };
  await N.lookInto("group", "g1", "{}", props);
  await N.lookInto("chat", "c1", "{}", props);
  delete global.importChatLook;
  assert.deepEqual(Object.keys(got.group).sort(), ["chatBg", "customCSS", "layout"]);
  assert.deepEqual(Object.keys(got.chat).sort(), Object.keys(look).sort());
  assert.match(comp, /async function importChatLook\(text\)/, "聊天设置那份拆包改名了，这边要跟着改");
});

test("详情页有复制；CSS 和整套美化点导入先问放哪儿", () => {
  assert.match(nest, /const ok = await copyText\(it\.payload\);/);
  assert.match(nest, /const needsPlace = !!\(it && \(it\.kind === "css" \|\| isChatLook\)\);/);
  assert.match(nest, /if \(needsPlace && !placing\) \{ setPlacing\(true\); return; \}/);
  assert.match(nest, /placing \? h\(Place, \{/);
});

// 她 2026-10-08：「为啥不能全部直接从自己手机的文件里面选」
test("每一类都能从手机文件里选，认 app 自己导出的那种", () => {
  const { N } = loadNest({});
  N.KINDS.filter(k => k.key !== "post" && k.key !== "topic" && k.key !== "appidea").forEach(k => assert.match(nest, new RegExp("    " + k.key + ": \"\\."), k.key + " 没有能选的文件类型"));   // 留言板、梗与话题只写字，没有文件
  assert.match(N.fromFile("theme", JSON.stringify({ kind: "qq-theme", profile: {} }), "a.json").note, /主题包/);
  assert.match(N.fromFile("theme", JSON.stringify({ kind: ["lis", "a-theme"].join(""), profile: {} }), "a.json").note, /主题包/, "老名字的主题包选不进来");
  // 2026-10-17 起收图：带图的主题包照收，只有字体文件不收
  assert.match(N.fromFile("theme", JSON.stringify({ kind: "qq-theme", profile: {}, assets: { iv_1: "data:image/png;base64,AA" } }), "a.json").note, /主题包/);
  assert.throws(() => N.fromFile("theme", JSON.stringify({ kind: "qq-theme", assets: { iv_1: "data:font/woff2;base64,AA" } }), "a.json"), /字体/);
  assert.match(N.fromFile("look", JSON.stringify({ kind: "chat-look", look: {} }), "b.json").note, /整套/);
  const lore = JSON.parse(N.fromFile("lore", "港口终年起雾", "雾港.txt").payload);
  assert.equal(lore.entries[0].title, "雾港");
  const st = JSON.parse(N.fromFile("style", "短句，冷", "冷调.md").payload);
  assert.deepEqual(st, { kind: "qq-style", name: "冷调", prompt: "短句，冷" });
  const pe = JSON.parse(N.fromFile("persona", "他是个医生", "沈.txt").payload);
  assert.equal(pe.name, "沈"); assert.equal(pe.persona, "他是个医生");
  assert.throws(() => N.fromFile("preset", "{}", "p.json"), /预设/);
  // 「文风」并进「文风预设」（她 2026-12-16）：预设那一格收一份纯文字，包成一条只有正文的预设
  const tp = JSON.parse(N.fromFile("preset", "短句，冷", "冷调.txt").payload);
  assert.equal(tp.presets.length, 1); assert.equal(tp.presets[0].name, "冷调"); assert.equal(tp.presets[0].free, "短句，冷"); assert.deepEqual(tp.presets[0].mods, []);
  assert.ok(N.KINDS.find(k => k.key === "style").hidden, "文风那一格还摆在格子柜里");
});

test("Word 里的 CSS：弯引号、长破折号、全角标点改回来，别的不动", () => {
  const { N } = loadNest({});
  assert.equal(N.unWord("[data-wk=“bubble”] ｛ color：red； --x: 1 ｝"), '[data-wk="bubble"] { color:red; --x: 1 }');
  assert.equal(N.unWord("a{ —w: 1 }"), "a{ --w: 1 }");
  assert.equal(N.fromFile("css", "a{ —w: 1 }", "x.docx").payload, "a{ --w: 1 }");
  assert.equal(N.fromFile("css", "a{ —w: 1 }", "x.css").payload, "a{ —w: 1 }", ".css 文件也被改了");
});

test("只按时间排：没有按导入数排这一档", () => {
  assert.match(nest, /setSort\(s => s === "new" \? "old" : "new"\)/);
  assert.ok(!/"hot"/.test(nest), "按导入数排又回来了");
});

// 文档（她 2026-10-19：「不能单独一个放各种文档可以下载复制的吗」）：不导进哪里，整份摆出来、复制、存成文件
test("文档一类：格子柜里有；传的时候能选 txt/md/docx 或整份贴；点进去没有「导入」，有复制全文和存成文件", () => {
  assert.match(nest, /\{ key: "doc", zh: "文档", seal: "档"/);
  assert.match(nest, /if \(kind === "doc"\) return \{ payload: t, title: base, note: t\.length \+ " 字的文档" \};/);
  assert.match(nest, /const pasteKind = kind === "theme" \|\| kind === "look" \|\| kind === "css" \|\| kind === "doc" \|\| kind === "widget";/);
  assert.match(nest, /isPost \? null : isDoc \? h\(Btn, \{ t, solid: true, wide: true, onClick: doCopy, wk: "nestdoccopy" \}, "复制全文"\)/);
  assert.match(nest, /isDoc \? h\(Btn, \{ t, onClick: doSave, wk: "nestdocsave" \}, "存成文件"\)/);
  assert.match(nest, /await saveTextFile\(name \+ "\.txt", it\.payload, "text\/plain"\)/);
  // 十格排 5×2、九格排 3×3：不留孤零零的一行
  assert.match(nest, /all\.length % 5 === 0 && all\.length > 5 \? 5/);
});

// 群里 2026-10-20：「卡主不动了我以为我出问题了」「有时候进去要加载好久」——小窝在海外，国内连过去时快时慢
test("小窝慢的时候不像坏了：请求有超时、墙记住上一次、拿不到给「再试一次」", () => {
  assert.match(nest, /setTimeout\(\(\) => ctl\.abort\(\), o\.body \? 60000 : 15000\)/, "请求没有超时，网一卡就一直转");
  assert.match(nest, /小窝那边太慢了，等了一会儿还没回/);
  assert.match(nest, /const WALL_KEY = \(kd, so\) => "qq_nestWall:"/, "墙没记住上一次");
  assert.match(nest, /if \(cacheable\) \{ const old = tryJSON\(lsGet\(ck\)\); if \(Array\.isArray\(old\) && old\.length\) \{ setItems\(old\); setStale\(true\); \} \}/);
  assert.match(nest, /网太慢，先给你看上次的。/);
  assert.equal((nest.match(/wk: "nestretry" \}, "再试一次"\)/g) || []).length, 3, "墙上两处、详情一处都要有「再试一次」");
});
