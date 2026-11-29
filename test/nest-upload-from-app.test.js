// 秋秋小窝 · 主题和聊天美化不用先导出（她 2026-10-16：「老师们上传是不是不能直接上传还得先弄成文件」）。
//   上传页直接挑：主题＝手机上正用着的那套，美化＝「我存的美化」、每个聊天窗、每个群正用着的。
//   钉三件：挑得出来、打出来的包服务端认（kind 对、assets 空）、自己传的图不带（背景图拿掉，CSS 里有图就不收）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const nest = fs.readFileSync(path.resolve(__dirname, "..", "js/nest.js"), "utf8");
const comps = fs.readFileSync(path.resolve(__dirname, "..", "js/components.js"), "utf8");

// chatLookClean 原样从 components.js 切出来（不另写一份）
const cleanSrc = comps.slice(comps.indexOf("const CHAT_LOOK_KEYS"), comps.indexOf("async function exportChatLook"));
const chatLookClean = new Function(cleanSrc + "; return chatLookClean;")();

function load(store, extra) {
  const g = Object.assign({}, extra || {});
  const loadJSON = (k, d) => (k in store ? store[k] : d);
  // 桩照 nest.js 真用到的写：保险箱取图 imgVaultFetchBlob(ref)→Blob、FileReader 读成 dataURL、打包 packChatLook（components.js 那份）
  const vault = (extra && extra.__vault) || {};
  const imgVaultFetchBlob = async ref => vault[ref] ? new Blob([vault[ref]], { type: "image/png" }) : null;
  class FileReader { readAsDataURL(b) { b.arrayBuffer().then(ab => { this.result = "data:" + b.type + ";base64," + Buffer.from(ab).toString("base64"); this.onload(); }); } }
  const packChatLook = async (look, name) => {
    const clean = chatLookClean(look), assets = {};
    for (const ref of [...new Set(JSON.stringify(clean).match(/iv_[A-Za-z0-9_-]+/g) || [])]) { const b = await imgVaultFetchBlob(ref); if (b) assets[ref] = "data:image/png;base64," + Buffer.from(await b.arrayBuffer()).toString("base64"); }
    return { kind: "chat-look", v: 1, name, look: clean, assets };
  };
  new Function("window", "React", "h", "Svg", "loadJSON", "saveJSON", "localStorage", "fetch", "qqDeviceId", "chatLookClean", "chatLookShelf", "bubbleSkinSnapshot", "imgVaultFetchBlob", "FileReader", "packChatLook", require("fs").readFileSync(require("path").join(__dirname, "..", "js", "nest-watch.js"), "utf8") + "\n" + nest)(   // 2026-10-18 起地址和管理口令在 nest-watch.js，先装它
    g, { useState: () => [], useEffect: () => {}, useRef: () => ({}) }, () => null, () => null, loadJSON, () => true,
    { getItem: () => null, setItem() {}, removeItem() {} }, async () => ({}), () => "dev-1",
    chatLookClean, () => (store.x_chatLooks || []), () => ({ ai: { bg: "#fff" } }), imgVaultFetchBlob, FileReader, packChatLook);
  return g.Nest;
}

test("美化能挑的：存过的、聊天窗、群；没动过美化的聊天窗不列", () => {
  const N = load({
    x_chatLooks: [{ id: "lk1", name: "粉的", look: { skin: "pink" } }],
    x_chatSettings: { a: { skin: "mint", remark: "阿明" }, b: { remark: "空的", layout: {} } },
    x_groups: [{ id: "g1", name: "宿舍", customCSS: ".x{color:red}" }]
  });
  const rows = N.lookSources([{ id: "a", name: "明" }, { id: "b", name: "白" }]);
  assert.deepEqual(rows.map(r => r.id), ["s:lk1", "c:a", "g:g1"]);
  assert.equal(rows[1].name, "阿明的聊天窗");
});

test("打出来的美化包：头像框、挂件、背景这些自己传的图一起装进 assets（她 2026-10-17「直接开放」）", async () => {
  const N = load({}, { __vault: { iv_frame: "PNG1", iv_bg: "PNG2" } });
  const r = await N.packLook({ name: "x", look: { skin: "pink", chatBg: "iv_bg", layout: { deco: { me: { frame: "iv_frame" } } } } });
  const d = JSON.parse(r.payload);
  assert.equal(d.kind, "chat-look"); assert.equal(d.look.chatBg, "iv_bg");
  assert.deepEqual(Object.keys(d.assets).sort(), ["iv_bg", "iv_frame"]);
});

test("主题直接用正用着的：图标、壁纸都勾上；只有自己传了字体文件才不勾字体", async () => {
  let got = null;
  const TS = { normalize: p => p, load: () => ({ icons: { chat: "iv_1" }, customFonts: [{ ref: "iv_f" }] }),
    exportPackage: async x => { got = x; return JSON.stringify({ kind: "qq-theme", assets: {} }); } };
  const N = load({ x_theme: { accent: "#123" }, x_wallpaper: "iv_w" }, { ThemeStudio: TS });
  assert.equal(JSON.parse(await N.packCurrentTheme()).kind, "qq-theme");
  assert.equal(got.pick.icons, true); assert.equal(got.pick.wall, true); assert.equal(got.wallpaper, "iv_w"); assert.equal(got.pick.fonts, false);
  assert.deepEqual(got.baseTheme, { accent: "#123" }); assert.ok(got.bubbleSkin);
});

test("CSS 也能直接挑：全 App、每一页、聊天窗、线下、群；空的不列；本机图库的图换成图本身嵌进去", async () => {
  const TS = { PAGES: [["all", "全 App"], ["thread", "聊天页"]], normalize: p => p,
    load: () => ({ globalCSS: "body{}", pageCSS: { thread: ".b{}" } }) };
  const N = load({ x_chatSettings: { a: { customCSS: ".c{}" } }, x_offlineSettings: { a: { customCSS: "" } },
    x_groups: [{ id: "g1", name: "宿舍", customCSS: ".g{}" }] }, { ThemeStudio: TS, __vault: { iv_x: "PNG" } });
  const rows = N.cssSources([{ id: "a", name: "明" }]);
  assert.deepEqual(rows.map(r => r.id), ["t:all", "t:thread", "c:a", "g:g1"]);
  // 挑的是聊天窗那一格：第一行记着来处，导入那头照它先翻到聊天窗（她 2026-11-29）
  assert.equal(await N.packCss(rows[2]), "/* \u79cb\u79cb\u5c0f\u7a9d\u00b7\u6765\u5904\uff1a\u804a\u5929\u7a97 */\n.c{}");
  assert.equal(N.cssSlotOf(await N.packCss(rows[2])), "chat");
  assert.equal(N.cssSlotOf(await N.packCss(rows[0])), "all");
  // 贴进来的那种没有来处，不瞎标
  assert.equal(N.cssSlotOf(".c{}"), "");
  assert.match(await N.packCss({ css: "a{background:url(iv_x)}" }), /url\(data:image\/png;base64,/);
  await assert.rejects(() => N.packCss({ css: "a{background:url(iv_gone)}" }), /图库里找不到/);
});

test("留言板：最后一格、写帖子就是一段字、没有导入和复制、她能盖收到／修好", () => {
  const N = load({});
  assert.equal(N.KINDS[N.KINDS.length - 1].key, "post");
  assert.match(nest, /if \(isPost\) \{ const s = String\(text/);
  // 2026-10-19 起中间夹了文档那一支（复制全文），帖子照旧什么都不给
  // 2026-10-31 又夹了梗与话题那一支（放进聊天）
  assert.match(nest, /: isPost \? null : isDoc \? h\(Btn, [^\n]*\n\s*: isTopic \? h\(Btn, [^\n]*\n\s*: h\(Btn, \{ t, solid: true, wide: true, disabled: busy, onClick: importWithHeart/);
  assert.match(nest, /api\("\/admin\/status"/);
  assert.match(nest, /isPost && admin \?/);
});

// 2026-11-29 墙那一页换成横着滑的一条（KindStrip），格子柜只剩传东西、放哪儿、我的小窝在用，
// 「收起来 / 换一格 ▾」那条岔路跟着拆了。
test("传东西那页照旧整格摊开，没有「全部」那一格", () => {
  assert.match(nest, /h\(Cubbies, \{ t, kind, noAll: true, onPick: setKind \}\)/);
  // 「收起来 / 换一格 ▾」那条岔路没了（墙上那个「还连着贴了 N 件」的折叠是另一回事，还在）
  assert.doesNotMatch(nest, /nestcubbyfold/);
  assert.doesNotMatch(nest.match(/function Cubbies\([\s\S]*?\n  \}/)[0], /\bfold\b/);
});

test("编辑：同一页改；没碰内容就不发；截图原来的用 keep；图地址带改过的时间不吃旧缓存", () => {
  assert.match(nest, /if \(edit && !file && !chosen\.length && !String\(text \|\| ""\)\.trim\(\)\) return null;/);
  assert.match(nest, /api\("\/item\/" \+ edit\.id, \{ method: "PUT"/);
  assert.match(nest, /x\.keep != null \? \{ keep: x\.keep \} : x\.full/);
  assert.match(nest, /\(it\.edited \? "\?v=" \+ it\.edited : ""\)/);
  assert.match(nest, /top\.v === "edit"\) return h\(Upload, \{ t, props, edit: top\.item/);
});

test("退回和称号：管理模式才有退回键、要写原因；作者改好保存就清掉退回；称号印章跟着署名、留言、借书证走", () => {
  assert.match(nest, /admin && !it\.returned \? \(retOpen/);
  assert.match(nest, /api\("\/admin\/return", \{ method: "POST", body: \{ item: it\.id, reason \} \}\)/);
  assert.match(nest, /onDone\(edit\.id, kind, \{ returned: ""/);
  assert.match(nest, /self && adminToken\(\) \? h\(BadgeSet/);
  ["\"by \" + (it.nick || \"无名\"), h(Badge, { b: it.badge })", "c.name, h(Badge, { b: c.badge })", "d.user.name, h(Badge, { b: d.user.badge })"].forEach(x => assert.ok(nest.includes(x), x));
});

test("嵌进去的图：小 SVG、压得下的位图都能传；大 SVG、字体、张数超了拦下，说是哪种、在哪段后面", () => {
  const N = load({});
  const svg = 'url("data:image/svg+xml;utf8,<svg/>")';
  assert.equal(N.imgProblem('[data-wk="bubble"]::after{background:' + svg + '}'), "");
  assert.equal(N.imgProblem('.tail{background:url(data:image/png;base64,iVBOR=)}'), "");
  const big = N.imgProblem('.tail{width:8px;background:url("data:image/svg+xml,' + "x".repeat(9000) + '")}');
  assert.match(big, /KB 的矢量图（超过 8KB）/); assert.match(big, /「background:url\("?」后面/);
  assert.match(N.imgProblem("@font-face{src:url(data:font/woff2;base64,AA)}"), /字体/);
  // 张数那道闸只防离谱（一套 iOS 图标主题本来就二三十张，群里 2026-10-22 被 12 张挡过）——
  //   钉的是「超了会说」，不是钉那个数
  const cap = Number(require("node:fs").readFileSync(require("node:path").join(__dirname, "../js/nest.js"), "utf8").match(/ASSET_COUNT = (\d+)/)[1]);
  assert.ok(cap >= 30, "一套图标主题装不下");
  assert.match(N.imgProblem(Array.from({ length: cap + 1 }, () => "a{b:url(data:image/png;base64,AA)}").join("")), new RegExp("最多 " + cap + " 张"));
  // JSON 包里（主题、整套美化）引号是转义过的，也认得出
  assert.match(N.imgProblem(JSON.stringify({ look: { customCSS: 'a{b:url("data:image/tiff;base64,AAA=")}' } })), /tiff/);
});

test("整份超了先自己往小里压，压到放得下才拿去查（2026-10-28 桌面美化四五十张）", () => {
  const src = require("node:fs").readFileSync(require("node:path").join(__dirname, "../js/nest.js"), "utf8");
  const i = src.indexOf("async function fitTotal("), j = src.indexOf("function imgProblem(", i);
  assert.ok(i > 0 && j > i, "抠不出 fitTotal");
  const body = src.slice(i, j);
  assert.match(body, /text\.length <= PAYLOAD_ALL/);
  assert.match(body, /resizeImageFile\(/);
  assert.match(body, /sort\(\(a, b\) => b\[0\] - a\[0\]\)/, "从后往前换，位置不乱");
  assert.match(src, /return fitTotal\(text\);/, "shrinkImages 最后交给 fitTotal");
});

// 群友 2026-11-01：「我的人设加自带的世界书一万多字全部选择后只有 600 字」——卡里的世界书、开场白被丢了
test("人设卡自带的世界书、开场白跟着传，导入走档案馆那条", () => {
  globalThis.parseCharCard = t => { const d = JSON.parse(t); return { name: d.name, tagline: "", persona: d.description, lore: d.book, greeting: d.first_mes, longMem: "", seeds: [] }; };
  try {
    const N = load({});
    const got = N.fromFile("persona", JSON.stringify({ name: "阿白", description: "人设正文", first_mes: "你来了", book: [{ title: "宗门", payload: "设定", keyword: "宗门" }] }), "阿白.json");
    const d = JSON.parse(got.payload);
    assert.equal(d.persona, "人设正文");
    assert.equal(d.lore.length, 1);
    assert.equal(d.greeting, "你来了");
    assert.match(got.note, /1 条世界书/);
    let added = null;
    N.importInto("persona", got.payload, "阿白", { onAddChar: o => { added = o; } });
    assert.equal(added.lore[0].title, "宗门");
    assert.equal(added.greeting, "你来了");
  } finally { delete globalThis.parseCharCard; }
  const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
  assert.match(app, /onAddChar: o => \{ importCharCard\(o\); \}/);
});

// 群友 2026-11-01：好几份文件合并成一份传上来，单独那份世界书被当人设正文并进去了
test("合并上传时，整篇是世界书的那一份整份当世界书", () => {
  const nest = fs.readFileSync(path.join(__dirname, "..", "js", "nest.js"), "utf8");
  assert.match(nest, /c\.allLore && \(c\.lore \|\| \[\]\)\.length/, "单独一份世界书还是会被当人设正文");
});

// 早先传上来的包里没有世界书（打包那会儿还不会拆）：导入这头再拆一遍
test("导入小窝人设：包里没带世界书就现场从正文里拆", () => {
  const nest = fs.readFileSync(path.join(__dirname, "..", "js", "nest.js"), "utf8");
  const i = nest.indexOf("function importInto");
  const seg = nest.slice(nest.indexOf('if (kind === "persona") {', i), nest.indexOf('throw new Error("不认得的类别")', i));
  assert.match(seg, /!lore\.length && typeof parseCharCard/, "旧包没有补拆这一步");
  assert.match(seg, /!re\.allLore/, "整篇都是世界书的包不该被掏空人设");
});

// 她 2026-11-29：「你就不能把小窝支持一下吗」——从 app 里挑的人设，原来不带 TA 自己的世界书，
//   她手搭的角色得再传一条、对面还要自己绑；从文件读的角色卡那条路早就带了。
test("从 app 里挑人设：绑着 TA 的世界书一起走，长期记忆照旧不带", () => {
  const i = nest.indexOf("const build = async () => {");
  const j = nest.indexOf("const send = async () => {", i);
  assert.ok(i > 0 && j > i, "抠不出 build");
  const seg = nest.slice(i, j);
  assert.match(seg, /packPersonaCard\(\{ name: who\.name/, "还在走只带正文的 packPersona");
  assert.match(seg, /lore: personaLore\(who\)/, "没把绑着 TA 的世界书带上");
  assert.doesNotMatch(seg, /longMem: who|seeds: who/, "长期记忆和记忆种子是 TA 的私事，不许传出去");
  assert.match(nest, /const personaLore = c => c \? lore\.filter\(e => e && \(e\.charIds \|\| \[\]\)\.indexOf\(c\.id\) >= 0\) : \[\];/,
    "挑的是「绑着这个角色」的那几条");
  // 挑之前就看得见会带几条（施工规则/explain-in-place）
  assert.match(nest, /"连 " \+ n \+ " 条世界书一起传"/);
});
