// 心声卡自己写：模板填空、自己加的栏只收定过的、每轮格式要求只在加了栏时出现（群里 2026-10-18）
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const comp = read("components.js"), app = read("app.js");
const slice = (src, a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const helpers = slice(comp, "const STATE_TPL_MAX_FIELDS", "function StateTplCard");
const api = new Function("loadJSON", helpers + "; return { stateTplHtmlFields, cleanStateTpl, stateTplFor, pickStateExtra, stateExtraSpec, stateTplVars, stateTplFill };")(() => null);

test("只收她定过的栏，多的、空的扔掉；最多 30 栏", () => {
  const tpl = api.cleanStateTpl({ html: "", fields: [{ name: "小算盘", desc: "心里在打的算盘" }, { name: "小算盘", desc: "重复" }, { name: "", desc: "x" }] });
  assert.equal(tpl.fields.length, 1);
  assert.deepEqual(api.pickStateExtra(tpl, { 小算盘: " 想约她 ", 别的: "不要" }), { 小算盘: "想约她" });
  assert.equal(api.pickStateExtra(tpl, { 小算盘: "null" }), null);
  const many = api.cleanStateTpl({ fields: Array.from({ length: 34 }, (_, i) => ({ name: "f" + i })) });
  assert.equal(many.fields.length, 30);
  assert.equal(api.cleanStateTpl({ html: "  ", fields: [] }), null);
});

test("没加栏就不往每轮格式里塞东西；加了就点名每一栏", () => {
  assert.equal(api.stateExtraSpec(null), "");
  assert.equal(api.stateExtraSpec({ html: "<b>x</b>", fields: [] }), "");
  assert.match(api.stateExtraSpec({ fields: [{ name: "小算盘", desc: "心里的算盘" }] }), /extra: object[\s\S]*「小算盘」＝心里的算盘/);
});

test("填空会转义，window.STATE 不会把 script 提前关上", () => {
  const vars = api.stateTplVars({ name: "莫弈" }, { thought: "<i>想她</i>", extra: { 小算盘: "a&b" } }, { label: "平静" }, 60);
  const out = api.stateTplFill("<p>{{心声}}|{{小算盘}}|{{好感}}|{{没这栏}}</p>", vars, { now: vars, history: [{ 心声: "</script>" }] });
  assert.ok(out.includes("<p>&lt;i&gt;想她&lt;/i&gt;|a&amp;b|60|</p>"));
  assert.ok(!/<\/script>"/.test(out));
});

test("接线：设置存得住、每轮要、回来存、卡上用", () => {
  assert.match(app, /stateTpl: typeof cleanStateTpl === "function" \? cleanStateTpl\(s\.stateTpl\) : null/);
  assert.match(app, /stateExtraSpec\(stateTplFor\(settingsFor\(charId\)\)\)/);
  assert.match(app, /st\.extra = pickStateExtra\(_tp, parsed\.extra\)/);
  assert.match(app, /tpl: typeof stateTplFor !== "function" \? null : roomCard \? [^\n]*?: \(\(\) => \{ const own = typeof stateTplForTurn === "function" \? stateTplForTurn\(settingsFor\(scc\.id\), \(statesRef\.current\[scc\.id\] \|\| \{\}\)\.tplId\) : stateTplFor\(settingsFor\(scc\.id\)\);/);
  assert.match(comp, /h\(StateTplCard, \{ tpl, character, state, mood: dm, affinity: aff, history: hist, meAvatar, onAct: onSong /);
  assert.match(comp, /stateTpl: cleanStateTpl\(stateTpl\),/);
});

test("一张 HTML 就能装：<!--栏 --> 里写的栏就是自己加的栏，写了就以它为准", () => {
  const html = "<!--栏\n状态 ｜ 两到四个状态效果\n任务|一个小任务\n体力\n-->\n<div>{{状态}}</div>";
  assert.deepEqual(api.stateTplHtmlFields(html), [{ name: "状态", desc: "两到四个状态效果" }, { name: "任务", desc: "一个小任务" }, { name: "体力", desc: "" }]);
  const tpl = api.cleanStateTpl({ html, fields: [{ name: "旧栏", desc: "x" }] });
  assert.deepEqual(tpl.fields.map(f => f.name), ["状态", "任务", "体力"]);
  assert.equal(api.stateTplHtmlFields("<div>没写栏</div>"), null);
  assert.deepEqual(api.cleanStateTpl({ html: "<div>没写栏</div>", fields: [{ name: "旧栏" }] }).fields.map(f => f.name), ["旧栏"]);
  assert.match(api.stateExtraSpec(tpl), /「状态」＝两到四个状态效果/);
});

test("设置页：贴进带栏的 HTML 当场把栏换上，手填那一格收起来", () => {
  const ed = slice(comp, "function StateTplEditor(", "function dateTapTs(");
  assert.ok(ed.length > 100, "抠不出 StateTplEditor");
  assert.match(ed, /const takeHtml = txt => \{ const d = stateTplHtmlFields\(txt\)/);
  assert.match(ed, /!declared && fields\.map/);
});

test("心声卡能从文件导入，读文件跟 CSS 框共用一份；贴进显示出来的字会当场说", () => {
  const ed = slice(comp, "function StateTplEditor(", "function dateTapTs(");
  assert.match(ed, /"data-wk": "statetplimport"/);
  assert.match(ed, /readTextFileGuarded\(f, /);
  assert.match(ed, /"data-wk": "statetplnotsource"/);
  assert.match(comp, /function readTextFileGuarded\(f, bad\)/);
  const css = slice(comp, "  const importCSS = e => {", "  const btn = (label, fn, dis)");
  assert.match(css, /readTextFileGuarded\(f, /);
  assert.ok(!/f\.text\(\)/.test(css), "CSS 框不许再自己读一份");
});

test("双语一格劈开：{{心声}} 放原文、{{心声译}} 放译文；没劈开的原样", () => {
  const split = t => { const i = t.indexOf("|"); return i > 0 ? { text: t.slice(0, i).trim(), zh: t.slice(i + 1).trim() } : null; };
  const f = new Function("loadJSON", "splitBilingual", helpers + "; return stateTplVars;")(() => null, split);
  const v = f({ name: "江识" }, { thought: "うわ、最悪 | 哇，糟透了", action: "躺着", extra: { 状态: "+醒了：精神 +1" } }, "慌", 70);
  assert.equal(v.心声, "うわ、最悪"); assert.equal(v.心声译, "哇，糟透了");
  assert.equal(v.动作, "躺着"); assert.equal(v.动作译, undefined);
});

test("外框样式从 HTML 里摘出来挂在页面上，卡里不留；翻旧的那颗还在", () => {
  const card = slice(comp, "function StateTplCard(", "function StateTplEditor(");
  assert.match(card, /stateTplOuterCss\(tpl\.html\)/);
  assert.match(card, /replace\(STATE_TPL_OUTER_RE, ""\)/);
  const re = new Function(slice(comp, "const STATE_TPL_OUTER_RE", "function StateTplCard(") + "; return STATE_TPL_OUTER_RE;")();
  assert.equal(re.exec('<style 外框>[data-wk="statecard"]{color:red}</style><div>x</div>')[1], '[data-wk="statecard"]{color:red}');
  assert.match(comp, /h\(StateTplCard, \{ tpl, character, state, mood: dm, affinity: aff, history: hist, meAvatar, onAct: onSong [\s\S]{0,160}?\}\), h\("div", \{ style: \{ padding: "0 15px 12px" \} \}, histBtn\(false\)\)/);
});

test("头像递进心声卡：{{头像像素}}／{{头像}}／{{我的头像}}，画在这边、只递 data: 进框，模板用到才画", () => {
  const card = slice(comp, "function useCardAvatar(", "function StateTplEditor(");
  assert.ok(card.length > 100, "抠不出 useCardAvatar");
  assert.match(card, /c\.toDataURL\(k \? "image\/png" : "image\/jpeg", 0\.88\)/);
  assert.match(card, /const pix = useCardAvatar\(.*头像像素.*\? raw : "", 40, 12\);/);
  assert.match(card, /const big = useCardAvatar\(.*\? raw : "", 240, 0\);/);
  assert.match(card, /const mine = useCardAvatar\(\/我的头像\/\.test\(html\) \? meAvatar : "", 240, 0\);/);
  assert.match(card, /\{ 头像像素: pix, 头像: big, 我的头像: mine \}/);
  // 「我」的头像从写聊天窗那一处的同一个顺序来：这个聊天单独设的，没有就是资料／面具那张
  assert.match(app, /meAvatar: meChatAvatarOf\(scc\.id\),/);
  assert.match(comp, /h\(StateTplCard, \{ tpl, character, state, mood: dm, affinity: aff, history: hist, meAvatar, onAct: onSong /);
});

test("我存的心声卡：存在 x_stateTpls，点一张把 HTML 和栏一起换上", () => {
  const sh = slice(comp, "function stateTplShelf(", "function StateTplEditor(");
  assert.ok(sh.length > 200, "抠不出 StateTplShelf");
  assert.match(sh, /loadJSON\("x_stateTpls", \[\]\)/);
  assert.match(sh, /saveJSON\("x_stateTpls", list\)/);
  assert.match(sh, /tpl: c, at: Date\.now\(\)/);
  const ed = slice(comp, "function StateTplEditor(", "function dateTapTs(");
  assert.match(ed, /h\(StateTplShelf, \{ cur: v, onApply: tpl => onChange\(\{ html: tpl\.html \|\| "", fields:/);
});

test("自己加的栏过心声守卫：「收拾她」那一句拿掉，别的留着；称呼照换", () => {
  const G = require("../js/thought-voice-guard.js");
  global.window = { ThoughtVoiceGuard: G };
  try {
    const f = new Function("loadJSON", helpers + "; return pickStateExtra;")(() => null);
    const tpl = { fields: [{ name: "脑内剧场" }, { name: "欲望" }] };
    const out = f(tpl, { 脑内剧场: "她软软地靠过来，我脑子一下就空了。这女人真会撩。待会儿回去看我怎么收拾她。", 欲望: "80" });
    assert.ok(!/收拾/.test(out.脑内剧场), out.脑内剧场);
    assert.match(out.脑内剧场, /^她软软地靠过来，我脑子一下就空了。/);
    assert.ok(!/这女人/.test(out.脑内剧场));
    assert.equal(out.欲望, "80");
  } finally { delete global.window; }
});

test("{{TA}} 照性别给代词，跟状态卡顶上同一个出处", () => {
  global.window = { PhonePronoun: { ta: c => c && c.gender === "female" ? "她" : "他" } };
  try {
    const f = new Function("loadJSON", helpers + "; return stateTplVars;")(() => null);
    assert.equal(f({ name: "张山河", gender: "female" }, {}, "", 0).TA, "她");
    assert.equal(f({ name: "顾朝" }, {}, "", 0).TA, "他");
  } finally { delete global.window; }
});

test("心声卡能导出成一个 .html；手填的栏补成 <!--栏 --> 一起带走", () => {
  const ed = slice(comp, "function StateTplEditor(", "function dateTapTs(");
  assert.match(ed, /"data-wk": "statetplexport"/);
  assert.match(ed, /saveTextFile\(\(fileBase \|\| "心声卡"\) \+ "-心声卡\.html", txt, "text\/html"\)/);
  assert.match(ed, /"<!--栏\\n" \+ c\.fields\.map/);
});

test("整张接管：<!--整张--> 才接管；卡里写了 card.xxx 的那样 app 让出，没写的照样补上", () => {
  assert.match(comp, /function stateTplWhole\(html\) \{ return \/<!--\\s\*整张\\s\*-->\/\.test/);
  assert.match(comp, /const HTML_CARD_API = tok =>/);
  assert.match(comp, /\["close","gaze","history","setWearing","delThought","play","pause","next"\]/);
  assert.match(comp, /\(api \? HTML_CARD_API\(tok\) : ''\)/);
  assert.match(comp, /srcDoc: htmlCardDoc\(html, tok, !!onAct\)/);
  const sc = slice(comp, "function StateCard(", "function readOfflineStyleDocument(");
  assert.ok(sc.length > 500, "抠不出 StateCard");
  assert.match(sc, /stateTplWhole\(tplHtml\) && page === "now" && !showHist/);
  assert.match(sc, /has\("close"\) \? null : h\("button", \{ "data-wk": "statewholeclose"/);
  assert.match(sc, /needGaze = gazeOn && window\.GazePage && !has\("gaze"\), needHist = hist\.length > 0 && !has\("history"\)/);
  assert.match(sc, /onSetWearing\(String\(a\)\.trim\(\)\.slice\(0, 80\)\)/);
});

test("别人说话的那一格，腔调不许漏进他回她的话；整张接管时聊天皮肤盖不回外框", () => {
  assert.match(comp, /格子里要是有一格写的是别人（别的人、别的软件）说的话，那个腔调只留在那一格/);
  // 聊天皮肤的 CSS 带好几层范围，样式表压不过：外框用行内 + important；伪元素靠叠属性压
  assert.match(comp, /ref: bare \? \(el => \{ if \(el\) BARE_CARD_STYLE\.forEach\(kv => el\.style\.setProperty\(kv\[0\], kv\[1\], "important"\)\); \}\)/);
  assert.match(comp, /\["position", "relative"\], \["top", "auto"\], \["bottom", "auto"\]/);
  assert.match(comp, /'\[data-bare="1"\]'\.repeat\(6\)/);
});

test("守卫只拿掉「定性记账」那一族：别人在说话的那格（建议怎么回）留着", () => {
  const G = require("../js/thought-voice-guard.js");
  global.window = { ThoughtVoiceGuard: G };
  try {
    const f = new Function("loadJSON", helpers + "; return pickStateExtra;")(() => null);
    const advice = "她这样说可能是想让你多关心她。建议你先回应她的情绪，再问问她今天怎么了。";
    const out = f({ fields: [{ name: "AI答" }] }, { AI答: advice });
    assert.equal(out.AI答, advice);
  } finally { delete global.window; }
});

test("心声卡能清空：先问一句，HTML 和栏一起清", () => {
  const ed = slice(comp, "function StateTplEditor(", "function dateTapTs(");
  assert.match(ed, /"data-wk": "statetplclear", onClick: \(\) => requestAppConfirm\("清空这张心声卡？"/);
  assert.match(ed, /\(\) => onChange\(\{ html: "", fields: \[\] \}\), "清空"\)/);
});

test("整张接管的卡比屏幕高时，框只开到一截、里面自己滑", () => {
  assert.match(comp, /scrolling: maxH && hgt > maxH \? "yes" : "no"/);
  assert.match(comp, /height: \(maxH \? Math\.min\(hgt, maxH\) : hgt\) \+ "px"/);
  assert.match(comp, /onAct, maxH: whole && typeof window !== "undefined" \? Math\.round\(\(window\.innerHeight \|\| 700\) \* 0\.74\) : 0/);
});

test("心声卡能放歌：card.play/pause/next 走 app 自己的播放器（跟 TA 切歌同一个口子）", () => {
  assert.match(comp, /\["close","gaze","history","setWearing","delThought","play","pause","next"\]/);
  assert.match(comp, /else if \(k === "play" \|\| k === "pause" \|\| k === "next"\) \{ if \(onSong\) onSong\(k, a\); \}/);
  assert.match(app, /onSong: \(k, a\) => \{ if \(k === "play"\) \{ if \(a != null && String\(a\)\.trim\(\)\) \{ const _c = resolveSong\(/);
  // 正在放的就是这首 → 不打断（自动播放的卡重开时不从头来）
  assert.match(app, /player\.playing && String\(a\)\.includes\(_c\.title\)\)\) taSwitchSong\(/);
  // 不整张接管的卡也能放
  assert.match(comp, /meAvatar, onAct: onSong \? \(k, a\) => \{ if \(k === "play" \|\| k === "pause" \|\| k === "next"\) onSong\(k, a\); \} : undefined \}\)/);
});

test("心声卡点歌按歌名+歌手挑，不只取搜索第一条", () => {
  assert.match(app, /const neteaseSearchBest = async \(kw, opts\) =>/);
  assert.match(app, /const s = await neteaseSearchBest\(want, \{ throwOnError: true \}\); if \(s\) playSong\(/);
});

test("切歌查歌单不拿短标题去套「歌名 歌手」", () => {
  assert.doesNotMatch(app, /want\.includes\(s\.title\)\)\) \|\| null;/);
  assert.match(app, /const hit = SongPick\.own\(lib, want\);/);   // 2026-12-30 起跟邀请那张卡同一套挑法
});
