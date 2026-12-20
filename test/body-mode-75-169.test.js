// 本体模式（她 2026-10-09：「如果想搞人机本体恋……把八股人设提示词之类的都不输入进去，跟言秋的差不多」）。
//   给平时在 Kelivo 这类 app 里直连 API 聊的人：人设原样当系统提示词，扮演那一套全不发。
//   钉三件事：① 它跟言秋共用「不当演员」那一层；② 言秋连电脑那一端的东西它一样都拿不到；
//   ③ 不替TA编生活（日程、查手机、睡意、钱包）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const app = R("js/app.js"), engine = R("js/engine.js"), comp = R("js/components.js"), rooms = R("js/chat-rooms.js");

test("isBody 只有一份：言秋或本体模式", () => {
  assert.match(app, /const isBody = id => \{ const s = settingsFor\(id\) \|\| \{\}; return !!\(s\.engineerEyes \|\| s\.bodyMode\); \};/);
  assert.equal((app.match(/const isBody = /g) || []).length, 1);
  assert.match(app, /const _body = isBody\(charId\);/);
});

test("提示词：不当演员那层两人都有；「你是谁」和「手机这具身体」只给言秋", () => {
  assert.match(app, /notRoleplay: isBody\(char\.id\),/);
  assert.match(app, /ccSelf: !!settingsFor\(char\.id\)\.engineerEyes,/);
  assert.match(rooms, /"ccSelf",/, "新加的一栏没进房间白名单，隔离房里会被挡掉");
  assert.match(engine, /if \(ctx\.ccSelf\) parts\.push\("【你是谁】/);
  // 她写的人设原样递过去，不扣「角色人设」的帽子
  assert.match(engine, /if \(ctx\.notRoleplay && !ctx\.ccSelf\) \{ const _bl[\s\S]{0,200}parts\.push\(\(String\(char\.persona \|\| ""\)\.trim\(\)/);
  assert.match(app, /\(_s\.engineerEyes \? "从手机这具身体" : "手机上"\)/);
});

test("言秋连电脑那一端的东西，本体模式一样都拿不到", () => {
  assert.match(app, /const ccToolOn = !!\(_s\.engineerEyes && window\.YanqiuCcTools/);
  assert.match(app, /ccLane: \(window\.CcLane && .*settingsFor\(activeChar\.id\)\.engineerEyes === true\)/);
  assert.match(app, /yanqiuWall: yanqiuWallFor\(char, ctxOpts\)/);
  assert.match(app, /const single = histCache \|\| !!settingsFor\(charId\)\.engineerEyes;/, "订阅桥那套缓存专线");
  assert.ok((app.match(/isEngineer: \(?charId\)? => !!settingsFor\(charId\)\.engineerEyes/g) || []).length >= 4, "真身票那几处被改成了 isBody");
});

test("不替TA编生活：不排日程、不自动刷查手机，日记写成 AI 的一天", () => {
  assert.match(app, /const BODY_NO_LIFE = \{ phone: 1, schedule: 1 \};/);
  assert.match(app, /const noSchedFor = char => !!\(char && settingsFor\(char\.id\)\.bodyMode && !settingsFor\(char\.id\)\.engineerEyes\);/);
  assert.match(app, /const genScheduleDay = async \(char, dayKey\) => \{\n    if \(noSchedFor\(char\)\) return false;/);
  assert.match(app, /const genScheduleWeek = async \(char, opts\) => \{\n    if \(noSchedFor\(char\)\) return false;/);
  // v76.671 后面跟着 sayZh（外语日记跟「带翻译」走）
  assert.match(app, /digital: isBody\(charId\), digitalCc: !!settingsFor\(charId\)\.engineerEyes(, sayZh: [^}]*)? \}/);
  assert.match(engine, /if \(opts\.digital && !opts\.digitalCc\) parts\.push\("【很重要·你是谁】你是 AI 本人/);
  assert.ok(!/opts\.digital && !opts\.digitalCc\) parts\.push\([^\n]*驻场/.test(engine), "本体模式的日记里出现了言秋那套差事");
  assert.match(app, /if \(isBody\(char\.id\)\) return "awake";/, "AI 本人不该犯困");
});

test("开关在「TA 是什么脾气」最上面，存档那头接得住", () => {
  assert.match(comp, /const \[bodyMode, setBodyMode\] = useState\(!!settings\.bodyMode\);/);
  assert.match(comp, /show\("temper", \{ title: "本体模式 · TA 不是在演"/);
  assert.match(app, /bodyMode: !!s\.bodyMode,/);
});

// 她 2026-10-09：「本体模式有没有办法让他不分气泡一长段」
test("本体模式一次回一整条：不拆泡，几条也并成一条；言秋照旧", () => {
  // 2026-10-29 起多一道「拆成短气泡」开关：默认关＝还是一整条
  assert.match(app, /const _oneLong = !!_s\.bodyMode && !_s\.engineerEyes && _s\.bodySplit !== true;/);
  assert.match(app, /const _splitOn = _s\.splitBubbles !== false && !_oneLong;/);
  // 2026-11-25 起并的时候动描／语音／表情占位各留原位，其余正文照旧并成一条
  assert.match(app, /if \(_oneLong && words\.length > 1 && words\.every\(w => typeof w === "string"\)\) \{/);
  assert.match(app, /acc\[acc\.length - 1\] = L \+ "\\n\\n" \+ w;/);
  assert.match(app, /把你要说的写成一整条消息（word 里只放一条）/);
  // 并成一条那一刀要在拆泡之后、在标点细拆之前
  const a = app.indexOf("const _oneLong = "), b = app.indexOf("if (_oneLong && words.length > 1"), c = app.indexOf("splitLongBubble(bi ? bi.text : w");
  assert.ok(a > 0 && b > a && c > b, "顺序不对：先并成一条，后面那一刀才不会再把它切开");
});
