// 模拟器（她 2026-12-13）：挑角色写世界观，一段一段往前走；开局一次、每段一次、收尾一次，其余本地算
const assert = require("assert"), fs = require("fs"), path = require("path");
const mem = {};
global.loadJSON = (k, fb) => (k in mem ? JSON.parse(mem[k]) : fb);
global.saveJSON = (k, v) => { mem[k] = JSON.stringify(v); return true; };
global.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
global.CustomEvent = function () {};
global.React = { createElement() {}, useState() {}, useEffect() {} };
require(path.join(__dirname, "..", "js", "sim.js"));
const K = window.SimKit, src = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
// 关系：加减、夹在 -10..10、两头顺序不算
let rels = K.applyRels([], [{ a: "me", b: "甲", d: 3, note: "同门" }]);
rels = K.applyRels(rels, [{ a: "甲", b: "me", d: 9 }, { a: "甲", b: "乙", d: -2, note: "旧怨" }]);
assert.strictEqual(rels.find(r => r.note === "同门").v, 10);
assert.strictEqual(rels.find(r => r.note === "旧怨").v, -2);
// 数值：加减夹在 0..max，归零就结束的那项能认出来
const st = K.applyStats([{ k: "life", name: "寿元", v: 5, max: 100, end: true }, { k: "xiu", name: "修为", v: 90, max: 100 }], [{ k: "life", d: -9 }, { k: "修为", d: 30 }]);
assert.deepStrictEqual(st.map(s => s.v), [0, 100]);
assert.strictEqual(K.deadBy(st).name, "寿元");
// 抽牌不重复
const g = { deck: [{ t: "a" }, { t: "b" }], used: [0] };
assert.strictEqual(K.drawEvent(g), 1);
assert.strictEqual(K.drawEvent({ deck: [{ t: "a" }], used: [0] }), null);
// 说明：开局备齐料、每段把她排的事和抽到的牌都带上、角色自己行动
const g2 = { world: "修仙", unit: "年", maxTurns: 10, turn: 2, title: "青崖", stats: [{ name: "寿元", v: 40, max: 100, end: true }], people: [{ name: "甲", goal: "结丹", secret: "偷看禁书" }], rels: [{ a: "me", b: "甲", v: 3 }], segs: [{ gist: "后山异象", story: "很长" }], deck: [{ t: "大旱", desc: "三月无雨" }] };
const open = K.openInstruction(g2, { userName: "小U", castNames: ["甲"] });
assert.ok(/deck：三十张左右的事件牌/.test(open) && /goal/.test(open) && /end 写 true/.test(open));
const turn = K.turnInstruction(g2, { self: "闭关", meet: [{ name: "甲", text: "借书" }], give: "", stir: "", events: [0] }, { userName: "小U" });
assert.ok(/这一段自己：闭关/.test(turn) && /找甲：借书/.test(turn) && /大旱：三月无雨/.test(turn) && /后山异象/.test(turn) && /照自己想要的东西行动/.test(turn));
assert.ok(/小U—甲 3/.test(turn), "关系里她写成名字");
assert.ok(!/【小U这一段什么都没排/.test(turn));
assert.ok(/【小U这一段什么都没排/.test(K.turnInstruction(g2, { events: [] }, { userName: "小U" })));
// 接线
const app = src("js/app.js");
assert.ok(/screen === "sim"\) body = h\(window\.SimApp/.test(app) && /tag: "sim", logLabel: "模拟器·"/.test(app) && /prose: true, story: true, noBi: true, tag: "sim"/.test(app));
assert.ok(/data-lazy="sim"/.test(src("index.html")));
assert.ok(/sim: \{ kind: "app", zh: "模拟器"/.test(src("js/components.js")) && /joinAppOnce\("sim", "camera", "x_simJoinDo"\)/.test(src("js/components.js")));
assert.ok(/\{ key: "sim", zh: "模拟器", pre: \["模拟器"\] \}/.test(src("js/engine.js")) && /"x_sims"/.test(src("js/engine.js")));
assert.ok(/zh:"模拟器",pages:Object\.freeze\(\["sim"\]\)/.test(src("js/theme-studio.js")));
assert.ok(/id: "sim", app: "sim", zh: "模拟器"/.test(src("js/assistant-manual.js")));
console.log("sim ok");
// 韩剧式互动（她 2026-12-13）：每段同一次调用写好一场带三个选项的对话，选项后面怎么接、好感加减提前写好，点着走不调用；选了什么带进下一段
{
  const s = src("js/sim.js");
  assert.ok(/\\"scenes\\":\[\{\\"place\\"/.test(s) && /choices 是三个/.test(s) && /plant 是这么回会埋下的一件事/.test(s), "对话和选项跟正文同一次写");
  assert.ok(/chosenLog: \(x\.chosenLog \|\| \[\]\)\.concat/.test(s) && /上一段那几场对话/.test(K.turnInstruction({ world: "x", unit: "年", maxTurns: 5, turn: 1, chosenLog: [{ who: "甲", text: "好啊", plant: "答应保密" }], pending: [{ text: "后山起火" }], threads: [{ text: "答应保密", from: 1 }] }, { events: [] }, { userName: "小U" })), "选了什么带进下一段");
  { const ti = K.turnInstruction({ world: "x", unit: "年", maxTurns: 5, turn: 1, pending: [{ text: "后山起火" }], threads: [{ text: "答应保密", from: 1 }] }, { events: [] }, { userName: "小U" }); assert.ok(/这一段一定会发生的事[\s\S]*后山起火/.test(ti) && /还没了结的伏笔[\s\S]*答应保密/.test(ti) && /resolved/.test(ti), "点出的事必须发生、伏笔一直带着"); }
  assert.ok(/const relD = \(lead \? \[\{ a: ME, b: lead, d: dd/.test(s) && /stats: applyStats\(x\.stats, statD\), items: applyItems/.test(s) && /threads: \(x\.threads \|\| \[\]\)\.concat\(plant/.test(s), "好感、数值当场加减，埋下的记成伏笔");
  assert.ok(/drawScene: async \(g, o\) =>/.test(src("js/app.js")) && /画面里不要有人物/.test(src("js/app.js")), "画这一幕只画场景");
}
console.log("sim scene ok");
// 模型写的界面（她 2026-12-13「写了 prompt 让模型生成这种界面」）：开局后写一整页，往后只递数据；隔离小窗、只能调固定动作；出错退回内置
{
  const s = src("js/sim.js"), app = src("js/app.js");
  const ins = K.uiInstruction({ world: "修仙", title: "青崖", me: { role: "弟子" }, people: [{ name: "甲" }] }, { userName: "小U" });
  assert.ok(/render\(data\)/.test(ins) && /choose\(/.test(ins) && /不引用任何外部图片、字体、脚本或网址/.test(ins) && /textContent/.test(ins), "界面说明：render、动作、不外链、转义");
  assert.ok(/sandbox: "allow-scripts"/.test(s) && !/allow-same-origin/.test(s), "小窗隔离，不同源");
  assert.ok(/e\.source !== f\.contentWindow/.test(s), "只认自己那个小窗的消息");
  assert.ok(/failRef\.current\("界面十几秒没画出来"\)/.test(s) && /uiMode: "builtin", uiErr: msg/.test(s), "画不出来退回内置");
  assert.strictEqual(K.pickHtml("说明```html\n<!doctype html><html><body><div>x</div></body></html>\n```"), "<!doctype html><html><body><div>x</div></body></html>");
  assert.ok(/genUI: \(g, instruction\) =>/.test(app) && /logLabel: "模拟器·界面"/.test(app) && /\.\.\.LONG_WRITE, logLabel: "模拟器·界面"/.test(app), "界面走长文，不写 maxTokens");
}
console.log("sim ui ok");
assert.ok(/g\.wantUI && !g\.ui && !g\.uiTried/.test(src("js/sim.js")) && /"data-wk": "simwantui"/.test(src("js/sim.js")), "专属界面不强制，开局时自己选"); console.log("sim optional ui ok");
assert.ok(/ideasRule\(u\)/.test(src("js/sim.js")) && /"data-wk": "simidea"/.test(src("js/sim.js")) && /\\"ideas\\":\{\\"self\\"/.test(K.SCHEMA_TURN.replace(/"/g, "\\\"")) === false || /"ideas":\{"self"/.test(K.SCHEMA_TURN), "行事簿给现成的几样，跟这一段同一次写"); console.log("sim ideas ok");
assert.ok(/var fixRows=function\(\)/.test(src("js/sim.js")) && /try\{fixWide\(\);fixRows\(\);fixTall\(\)\}catch\(x\)\{\}\},60\)/.test(src("js/sim.js")) && /那一排自己要能左右滑/.test(K.uiInstruction({ world: "x", me: {}, people: [] }, {})), "横着放不下的那一排能滑"); console.log("sim rows ok");
assert.ok(/这几块都要在你这一页里做出来/.test(K.uiInstruction({ world: "x", me: {}, people: [] }, {})) && /history: \(g\.segs \|\| \[\]\)\.map/.test(src("js/sim.js")) && /drawn: \(plan\.events/.test(src("js/sim.js")), "对话、行事簿、日记、小报、人物、关系、结局都在专属界面里做"); console.log("sim panels ok");
// 结局分支＋图鉴（她 2026-12-13 可玩性第一样）
{
  const g = { stats: [{ k: "fame", name: "名声", v: 70 }], rels: [{ a: "me", b: "甲", v: 6 }], threads: [{ text: "你答应替甲保密" }], routes: [{ name: "A", aff: [{ name: "甲", op: ">=", v: 90 }] }, { name: "B", stats: [{ k: "fame", op: ">=", v: 60 }], threads: ["保密"] }] };
  const p = K.routeProgress(g, g.routes[1]); assert.strictEqual(p.done, true); assert.strictEqual(K.routeProgress(g, g.routes[0]).met, 0);
  assert.strictEqual(K.bestRoute(g).r.name, "B", "收尾照满足得最多的那条");
  const s = src("js/sim.js");
  assert.ok(/routes：这一局可能走到的四到六种结局/.test(s) && /这一局走到的结局/.test(s) && /saveJSON\(ACH,/.test(s) && /"data-wk": "simachieve"/.test(s), "开局定结局、收尾照它写、收进图鉴");
  assert.ok(/"x_simEndings"/.test(src("js/engine.js")), "图鉴跟着存档走");
}
console.log("sim routes ok");
// 存档点／读档（她 2026-12-13 可玩性第二样）
{
  mem.x_sims = JSON.stringify([]);
  const g0 = { id: "gs", turn: 0, segs: [], stats: [{ k: "a", name: "A", v: 10, max: 100 }], ui: "<html>界面</html>", uiMode: "gen" };
  g0.snaps = [{ n: 0, ts: 1, gist: "开局", state: K.snapOf(g0) }];
  K.save([g0]);
  K.patchOne("gs", x => ({ turn: 1, segs: [{ n: 1, gist: "第一段" }], stats: [{ k: "a", name: "A", v: 30, max: 100 }], end: { epilogue: "x" } }), true);
  let g = K.load()[0];
  assert.strictEqual(g.snaps.length, 2); assert.strictEqual(g.snaps[1].n, 1); assert.ok(!("ui" in g.snaps[1].state), "存档点不带界面");
  K.restoreSnap("gs", 0); g = K.load()[0];
  assert.strictEqual(g.turn, 0); assert.strictEqual(g.stats[0].v, 10); assert.ok(!g.end, "读回开局，结局没了"); assert.strictEqual(g.snaps.length, 3, "后面的存档点留着，另存一份读档前"); assert.ok(g.snaps[2].before && g.snaps[2].state.turn === 1, "读档前那份是读之前的进度");
  K.restoreSnap("gs", 2); g = K.load()[0]; assert.strictEqual(g.turn, 1, "读回读档前"); assert.ok(g.end, "读档前的结局也回来了");
  assert.strictEqual(g.ui, "<html>界面</html>", "专属界面留着");
}
console.log("sim saves ok");
assert.ok(/touched = !!g\.end \|\| scenesOf\(g\)\.some/.test(src("js/sim.js")) && /"data-wk": "simsaveload"/.test(src("js/sim.js")), "最新那份选过对话以后也能读回去重选"); console.log("sim resel ok");
// 背着她的戏（她 2026-12-13 可玩性第三样）
{
  const g = { rels: [{ a: "me", b: "甲", v: 6 }], threads: [{ text: "你偷看了账簿" }], stats: [{ k: "fame", name: "名声", v: 30 }] };
  assert.strictEqual(K.secretOpen(g, { gate: { type: "aff", name: "甲", v: 80 } }), true);
  assert.strictEqual(K.secretOpen(g, { gate: { type: "aff", name: "甲", v: 81 } }), false);
  assert.strictEqual(K.secretOpen(g, { gate: { type: "thread", word: "账簿" } }), true);
  assert.strictEqual(K.secretOpen(g, { gate: { type: "stat", name: "fame", v: 40 } }), false);
  const s = src("js/sim.js");
  assert.ok(/secrets：一到两段/.test(s) && /新窥见的事/.test(s) && /\{ n: x\.n, open: false, hint: x\.hint \|\| "", need: gateZh\(g, x\) \}/.test(s), "同一次写好先藏着；没解锁的不给专属界面看内容；看过的下一段算她知道");
}
console.log("sim secrets ok");
// 物品、危机、主动找她、掷骰子（她 2026-12-13「小的这种可以一次多做几个」）
{
  assert.deepStrictEqual(K.parseItem("沈家玉佩：刻着家徽"), { name: "沈家玉佩", desc: "刻着家徽" });
  const it = K.applyItems([{ name: "钥匙", desc: "" }], [{ name: "信", desc: "密信" }, { name: "钥匙", desc: "" }], ["钥匙"], 2);
  assert.deepStrictEqual(it.map(x => x.name), ["信"], "用掉的拿走、得到的加上、不重复");
  mem.x_sims = JSON.stringify([]);
  const sc = { who: "甲", lines: [{ who: "甲", text: "?" }], choices: [{ text: "硬闯", odds: 1, reply: [{ who: "甲", text: "成了" }], failReply: [{ who: "甲", text: "没成" }], d: 3, failD: -2, failPlant: "被巡夜看见了" }, { text: "用钥匙", need: "钥匙", reply: [], d: 1 }, { text: "走开", reply: [], d: 0 }] };
  K.save([{ id: "gd", turn: 1, scenes: [sc], rels: [], stats: [], items: [] }]);
  assert.strictEqual(K.applyChoice(K.load()[0], 1, 0), "", "没有那件东西不能选");
  const r = K.applyChoice(K.load()[0], 0, 0);
  const g = K.load()[0];
  assert.ok(/掷出 \d+ \/ 要 ≤ 1/.test(r));
  if (g.scenes[0].ok === false) { assert.strictEqual(g.rels[0].v, -2); assert.ok(g.threads.some(t => /巡夜/.test(t.text)), "没成走失败那一套"); }
  const ti = K.turnInstruction({ world: "x", unit: "年", maxTurns: 9, turn: 2, items: [{ name: "信", desc: "密信" }], crisis: { title: "大水", desc: "要淹城", fail: "城没了", due: 3, done: false }, people: [{ name: "甲" }], rels: [{ a: "me", b: "甲", v: 8 }] }, { events: [] }, { userName: "小U" });
  assert.ok(/身上的东西】信/.test(ti) && /眼下的危机】「大水」/.test(ti) && /会主动来找小U的人】甲/.test(ti), "东西、危机、主动找她都写进下一段");
  assert.ok(/危机到期了/.test(K.turnInstruction({ world: "x", unit: "年", maxTurns: 9, turn: 3, crisis: { title: "大水", fail: "城没了", due: 3, done: false } }, { events: [] }, { userName: "小U" })));
}
console.log("sim 4in1 ok");
// 长图回顾、同一个世界再开一局（她 2026-12-13 可玩性第八、九样）
{
  const s = src("js/sim.js");
  assert.ok(/choiceHist: \(x\.choiceHist \|\| \[\]\)\.concat/.test(s) && /"data-wk": "simkeychoices"/.test(s) && /h\(PhoneShotBtn, \{ color: P\.ink, name: \(g\.title \|\| "模拟器"\) \+ "·结局" \}\)/.test(s), "结局页排成长图、带关键选择、右上存图");
  assert.ok(/const replay = g =>/.test(s) && /"data-wk": "simreplay"/.test(s) && /"data-wk": "simlegend"/.test(s), "同一个世界再开一局，可选上一局当传说");
  const oi = K.openInstruction({ world: "修仙", legend: { title: "青崖山", route: "剑道大成", epilogue: "山还在", endings: "" } }, { userName: "小U", castNames: ["甲"] });
  assert.ok(/流传的旧事[\s\S]*青崖山[\s\S]*剑道大成/.test(oi) && /别把这一局写成那一局的重复/.test(oi));
}
console.log("sim last ok");
// 架子上删一局；叙事不八股（她 2026-12-13）
{
  const s = src("js/sim.js"), e = src("js/engine.js");
  assert.ok(/"data-wk": "simmanage"/.test(s) && /"data-wk": "simcarddel", onClick: \(\) => delGame\(x\)/.test(s), "架子右上管理，每局能删");
  assert.ok(/: probe\.narrate \? "你在讲一个有好几个人的故事/.test(e), "讲故事的开头，不是冷静推演");
  assert.ok(/\{ narrate: true, prose: true, story: true, noBi: true, tag: "sim"/.test(src("js/app.js")), "模拟器用讲故事的开头，反八股那几份照带");
}
console.log("sim del+narrate ok");
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/if\(typing\(\)\)\{held=d;return\}/.test(s) || !/'resize',function\(e\)\{if\(typing\(\)\)e\.stopImmediatePropagation/.test(s)) throw new Error("生成界面输入时不该重画"); console.log("sim typing hold ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/"data-part": "scene", onClick: \(\) => openScene\(\)/.test(s)) throw new Error("专属界面要能回到对话"); console.log("sim gen scene btn ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/文字不截成省略号/.test(s)) throw new Error("生成界面不该截省略号"); console.log("sim no ellipsis ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"), a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8");
  if (!/const bgOf = \(g, place\) => \(g\.bgs \|\| \{\}\)\[S\(place\)\]/.test(s)) throw new Error("场景按地点存");
  if (!/h\(Portrait, \{ g, props, name: other/.test(s)) throw new Error("对话页用画好的立绘");
  if (!/delete c\.portraits; delete c\.bgs/.test(s) || !/portraits: x\.portraits, bgs: x\.bgs/.test(s)) throw new Error("读档不该丢画好的图");
  if (!/\\"art\\":/.test(s) || !/g\.art/.test(a) || !/saveImg: k =>/.test(a)) throw new Error("画风和存图");
  console.log("sim pics ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"), a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8");
  if (!/withChat: !!cfg\.withChat/.test(s) || !/const tail = g\.withChat \?/.test(a) || !/里面的事是另一个世界的，不搬进这一局/.test(a)) throw new Error("带最近聊天的开关");
  console.log("sim withChat ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"), a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8");
  if (!/h\(Portrait, \{ g, props, name: MEPIC/.test(s) || !/if \(o\.me\) \{/.test(a)) throw new Error("我的立绘");
  console.log("sim me portrait ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8");
  if (!/play 写 timed/.test(s) || !/if \(k >= 0\) pick\(k, true\)/.test(s) || !/k === right \? "猜中了 · "/.test(s)) throw new Error("单场小玩法");
  console.log("sim play ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"), a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8");
  if (!/props\.remember \? h\("div", \{ "data-wk": "simremember"/.test(s) || !/remember: g => \{/.test(a) || !/一起玩过一局模拟器/.test(a)) throw new Error("结局记进记忆要她点");
  console.log("sim remember ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"), a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8");
  if (!/CameraKit\.keyGreen\(blob\)/.test(a) || !/objectPosition: "center bottom", borderRadius: 0/.test(s)) throw new Error("立绘抠图");
  console.log("sim cutout ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8");
  for (const k of ["drawWho", "drawMe", "drawPlace", "saveImg", "useItem", "remember"]) { if (s.indexOf("'" + k + "'") < 0 || s.indexOf('k === "' + k + '"') < 0) throw new Error("专属界面少了 " + k); }
  if (!/canDraw: !!props\.drawScene, drawing: drawing/.test(s)) throw new Error("画图状态递给专属界面");
  console.log("sim genui draw ok"); }
{ const a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8"); if (!/CameraKit\.regreen\(blob\)/.test(a)) throw new Error("立绘抠完再去一遍绿边"); console.log("sim regreen ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/const base = \{ position: "absolute", bottom: 0,/.test(s)) throw new Error("立绘贴底"); console.log("sim portrait bottom ok"); }
{ const a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8"); if (!/两边的肩膀、手臂和手都在画面里面/.test(a)) throw new Error("立绘不出画"); console.log("sim portrait frame ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/say\(has \? "不去" \+ pl/.test(s) || !/按钮字换成「已约」/.test(s)) throw new Error("专属界面点了要有回应"); console.log("sim act toast ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"), a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8"); if (!/maskId: cfg\.maskId/.test(s) || !/profile: meOf\("mk:" \+ g\.maskId\)/.test(a) || !/g\.maskId \? "mk:" \+ g\.maskId : lead0/.test(a)) throw new Error("一局挑面具"); console.log("sim mask ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/try\{fixWide\(\);fixRows\(\);fixTall\(\)\}catch\(x\)\{\}\},60\)/.test(s) || !/不写死像素宽度/.test(s)) throw new Error("专属界面不许比屏幕宽"); console.log("sim wide ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/"data-wk": "simscenefirst", onClick: \(\) => onJump\(0\)/.test(s) || !/const ended = chosen && i >= lines\.length/.test(s)) throw new Error("看完能从头重看"); console.log("sim rewatch ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (/note: S\(c\.text\)\.slice/.test(s)) throw new Error("选项原话不该当关系备注"); console.log("sim relnote ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/if\(o instanceof Blob\)\{var u=URL\.createObjectURL\(o\)/.test(s) || !/Date\.now\(\) - lastChoose\.current < 600/.test(s) || !/const ch = Number\(a\[0\]\) \|\| 0, tries = /.test(s)) throw new Error("专属界面不卡、不连选"); console.log("sim genui fast ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/key: g\.ui\.length \+ "_" \+ \(g\.turn \|\| 0\)/.test(s) || !/now: g\.end \? "终"/.test(s)) throw new Error("专属界面进度跟着走"); console.log("sim genui turn ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/const save = list => \{ _mem = list; _dirty = true;/.test(s) || !/release\(\); \}; \}, \[\]\);/.test(s)) throw new Error("存档走内存、离开写掉"); console.log("sim mem ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/const biOf = t =>/.test(s) || !/"data-wk": "simscenetr"/.test(s)) throw new Error("双语台词的译"); console.log("sim bi ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/这套界面这里出错了/.test(s)) throw new Error("专属界面画好以后出错要说"); console.log("sim genui err ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/if\(!window\.SIM\.ui\|\|typeof window\.SIM\.ui!=='object'\)window\.SIM\.ui=\{\}/.test(s) || !/全部存在 window\.SIM\.ui/.test(s)) throw new Error("界面状态存 SIM.ui"); console.log("sim ui state ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/var guard=function\(\)\{var f=window\.render;if\(f\.__sim\)return;var depth=0,again=null;/.test(s)) throw new Error("render 里套 render 不许爆栈"); console.log("sim guard ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/var a=again\[0\]!=null\?again:top;/.test(s)) throw new Error("补跑时没带数据用外面那份"); console.log("sim guard args ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"); if (!/srcDoc: withSafe\(withBridge/.test(s)) throw new Error("专属界面让开安全区"); console.log("sim genui safe ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"), K = (global.window && window.SimKit) || null;
  for (const re of [/const buy = nm =>/, /const sell = nm =>/, /const trade = i =>/, /const gift = \(nm, to\) =>/, /if \(!canPay\(g, Number\(c\.money\) \|\| 0\)\) return "";/, /\\"money\\":\{\\"name\\":\\"这个世界里钱叫什么\\"/, /'buy','sell','trade','gift'/]) if (!re.test(s)) throw new Error("钱和商店：" + re);
  console.log("sim shop ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8");
  for (const re of [/const regionsOf = g =>/, /const walk = pl =>/, /function SimMap\(/, /\\"regions\\":\[\{\\"name\\":\\"区域名\\"/, /spots: normSpots\(d\.spots\), walked: \[\]/, /'walk'/, /const spotRule = u =>/]) if (!re.test(s)) throw new Error("地图：" + re);
  console.log("sim map ok"); }
{ const K2 = window.SimKit, s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8");
  const lv = { name: "境界", stages: ["练气", "筑基", "金丹"], i: 0, xp: 80 };
  let r = K2.addXp(lv, 30); if (r.lv.i !== 1 || r.lv.xp !== 10 || r.up !== "筑基") throw new Error("升级算错 " + JSON.stringify(r));
  r = K2.addXp({ name: "x", stages: ["a", "b"], i: 1, xp: 90 }, 50); if (r.lv.i !== 1 || r.lv.xp !== 100) throw new Error("顶级封顶");
  if (K2.sysOn({}, "money") !== true || K2.sysOn({}, "level") !== false || K2.sysOn({ systems: ["level"] }, "money") !== false) throw new Error("旧局照旧有钱、新局照挑的");
  const q = K2.normQuests([{ title: "送信", from: "乙", reward: { money: 5, d: 9 } }], 2); if (q[0].reward.d !== 3 || q[0].status !== "open") throw new Error("委托规整");
  for (const re of [/const sysRule = u =>/, /const takeQuest = id =>/, /const setDate = \(name, place, idea\) =>/, /questFold: \{ m: mD/, /'takeQuest','date'/, /scenes 的第一场就写成这次约会/]) if (!re.test(s)) throw new Error("系统：" + re);
  console.log("sim systems ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8");
  for (const re of [/const SLOTS = 4;/, /const applyFactions = /, /const findCollect = /, /const setWeek = \(i, nm\) =>/, /'takeQuest','date','week'/, /sheet === "faction"/, /sheet === "collect" && g\.collect/, /stats 里别再重复算它们/]) if (!re.test(s)) throw new Error("日程阵营收集：" + re);
  console.log("sim systems2 ok"); }
{ const K3 = window.SimKit, s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8");
  const full = K3.schemaTurn({ systems: ["level", "quests", "dates", "money", "factions"], level: { stages: ["a", "b"] }, factions: [{ name: "x" }], money: { name: "钱", v: 1 } }), slim = K3.schemaTurn({});
  if (!(slim.length < full.length) || /questResults|\"xp\"|dateIdeas|incomeWhy/.test(slim) || !/questResults/.test(full)) throw new Error("没开的玩法不进格式");
  for (const re of [/const navMain = /, /const navMore = /, /function recapOf\(a, b\)/, /function helpLines\(g\)/, /setSheet\("recap"\)/, /helpSeen: true/]) if (!re.test(s)) throw new Error("整理：" + re);
  console.log("sim tidy ok"); }
{ const K4 = window.SimKit, s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"), a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8");
  const t = K4.storyText({ title: "青崖", unit: "年", world: "修仙", intro: "山门开了。", segs: [{ n: 1, story: "第一年的事。" }], choiceHist: [{ n: 1, who: "甲", text: "一起走" }], end: { route: { name: "同归" }, epilogue: "后来。", endings: [{ name: "甲", end: "成仙" }], me: "回家", chronicle: [{ when: "第一年", line: "入门" }] } }, "小U");
  for (const w of ["《青崖》", "山门开了。", "第一年的事。", "对甲，小U选了：一起走", "结局 · 同归", "甲：成仙", "小U：回家", "· 第一年  入门"]) if (t.indexOf(w) < 0) throw new Error("整理成一篇少了 " + w);
  if (!/toBiece: \(g, body\) =>/.test(a) || !/sheet === "story"/.test(s)) throw new Error("整理成一篇的按钮");
  console.log("sim story ok"); }
{ const K5 = window.SimKit; if (K5.affV(18) !== 90 || K5.affV(5) !== 75 || K5.affV(70) !== 70 || K5.affV(-10) !== 0) throw new Error("好感门槛折算 " + [K5.affV(18), K5.affV(5), K5.affV(70)]); console.log("sim affV ok"); }
{ const K6 = window.SimKit, s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8");
  const q = K6.fillReward([{ title: "x", reward: { money: 0, item: "", d: 0 } }, { title: "y", reward: { money: 5, item: "", d: 0 } }], { money: { name: "钱", v: 40, start: 200 } });
  if (q[0].reward.money !== 50 || q[1].reward.money !== 5) throw new Error("委托补报酬 " + JSON.stringify(q));
  if (K6.qKey("「找回 灵鹤」") !== K6.qKey("找回灵鹤")) throw new Error("委托名对得上");
  if (!/\(Number\(d\.income\) \|\| 0\) - Math\.max\(0, Number\(d\.spend\) \|\| 0\)/.test(s)) throw new Error("收入和开销分开算");
  console.log("sim money balance ok"); }
{ const s = require("fs").readFileSync(__dirname + "/../js/sim.js", "utf8"), a = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8");
  for (const re of [/k: "时", zh: "一小时"/, /const segUnitOf = /, /unit: x\.segUnit \|\| x\.unit, story/, /function applyCustom\(g, si, text\)/, /这句是她自己说的/, /sheet === "endnow"/, /const sa = g\.startAff/, /if \(g\.startAff\) Object\.keys/, /sheet === "edit"/, /刚改了这一局的设定/, /'say','segUnit'/, /挑这一段里最要紧的一两个场面写细/]) if (!re.test(s)) throw new Error("许愿七条：" + re);
  if (!/const simLore = g =>/.test(a) || !/simLore\(g\) \+ ins/.test(a)) throw new Error("另外挂的世界书带进去");
  console.log("sim wishes ok"); }
