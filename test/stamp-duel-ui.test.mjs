import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ui = readFileSync(new URL("../js/stamp-duel-ui.js", import.meta.url), "utf8");
const st = readFileSync(new URL("../js/stamps.js", import.meta.url), "utf8");
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const ts = readFileSync(new URL("../js/theme-studio.js", import.meta.url), "utf8");
const idx = readFileSync(new URL("../index.html", import.meta.url), "utf8");
test("邮票册右上「对局」进对局页；打完先选再来一把／结束，结束才问记不记", () => {
  assert.match(st, /tab === "duel"\) return !window\.StampDuelPage/);
  assert.match(st, /onRemember: props\.onDuelRemember, closeOf: props\.duelCloseOf/);
  assert.match(app, /onDuelRemember: \(charId, line\) =>/);
  assert.match(app, /duelCloseOf: charId =>/);
  assert.match(ui, /D\(\)\.addGame\(series, st\)/);
  assert.match(ui, /onRemember\(foeId, D\(\)\.memoryLine\(sr, foeName, meName\)\)/);
  assert.match(idx, /data-lazy="stamps" data-src="js\/stamp-duel-ui\.js/);
  for (const k of ["stampgoduel", "duelpage", "duelcell", "duelhand", "duelsend", "duelintent", "duelremember"]) assert.ok(ts.includes('"' + k + '"'), k);
});
test("票上放卡面（走邮票册那份缩略图）、写是谁的卡；有撤回键", () => {
  assert.match(st, /useThumb: useStampThumb \}\);/);
  assert.match(ui, /ownerOf = id => id && nameOf\(id\) \? nameOf\(id\) \+ "的卡"/);
  assert.match(ui, /"data-wk": "duelundo", onClick: back1, disabled: !D\(\)\.canUndo\(st\)/);
});
test("明牌摊开对面手牌、标要贴；寄出后照这一回合的记录放特效，放完才能再寄", () => {
  assert.match(ui, /!st\.blind && them\.hand\.length \? h\("div", \{ "data-wk": "duelfoehand"/);
  assert.match(ui, /const evs = st\.log\.slice\(n0\)/);
  assert.match(ui, /"data-wk": "duelsend", onClick: send, disabled: !!fx/);
});
test("没打完退出去留存档：开局页出「接着打／放弃」，打完或放弃才清", () => {
  assert.match(ui, /const SAVE_KEY = "x_stampDuelSave"/);
  assert.match(ui, /if \(x && !x\.over\) saveJSON\(SAVE_KEY/);
  assert.match(ui, /"data-wk": "duelresume"/);
  assert.match(ui, /setSeries\(null\); setSt\(null\); persist\(null\);/);
});
test("边打边聊：她发一句才叫一次 TA，带着眼下局面；聊天跟着这一局存", () => {
  assert.match(st, /onChat: props\.onDuelChat/);
  assert.match(app, /onDuelChat: async \(charId, d\) =>/);
  assert.match(app, /tag: "stampduel"/);
  assert.match(ui, /const lines = await onChat\(talkId, chal \? \{ mode: ask === "review" \? "coachreview" : "coach", text, board: coachBoard\(\), history: hist \} : \{ text, board: boardLine\(\), history: hist \}\)/);
  assert.match(ui, /st\.chat = st\.chat \|\| \[\]/);
});
test("带谁上场、长按看底细、她自己那一下也慢放", () => {
  assert.match(ui, /D\(\)\.deckFrom\(pool, s, D\(\)\.DECK_SIZE, core\)/);
  assert.match(ui, /newDuel\(me, them, s, \{ blind, bonds: bondsOf\(\), foeId, hard, rule/);
  assert.match(ui, /function useLongPress\(onLong, onTap\)/);
  assert.match(ui, /"data-wk": "duelinfo"/);
  assert.match(ui, /const doMine = fn =>/);
});
test("对局页里有人话版「怎么玩」：右上角随时点开，整页", () => {
  assert.match(ui, /const GUIDE = \[/);
  assert.match(ui, /if \(guide\) \{/);
  assert.ok((ui.match(/right: guideBtn/g) || []).length >= 3);
  assert.match(ts, /"duelguide"/);
});
test("跟 TA 聊时带上两边信封上的票和卡上那句；长按不弹系统菜单", () => {
  assert.match(ui, /"。你信封上贴着："/);
  assert.match(ui, /"。她信封上贴着："/);
  assert.match(ui, /WebkitTouchCallout: "none"/);
});
test("新手教学关：开局页能进、九步教练条、不存档；对面会说话、有打法；能跳过动画", () => {
  assert.match(ui, /const TUT = \[/);
  assert.match(ui, /"data-wk": "duelturorial", onClick: startTut/);
  assert.match(ui, /\(x && \(x\.tutorial \|\| x\.run \|\| x\.siege \|\| x\.raid \|\| x\.edict \|\| x\.shift \|\| x\.patrol \|\| x\.puzzle \|\| x\.relay \|\| x\.story \|\| x\.shopFight\)\) \|\| runBattle\) return;/);
  assert.match(ui, /"data-wk": "duelsay"/);
  assert.match(ui, /"data-wk": "duelskip", onClick: skip/);
  // 钩子不许放在提前 return 后面（React #310）
  const ret = ui.indexOf("if (guide) {");
  assert.ok(ui.indexOf("const lastBubble = useRef(0)") < ret && ui.indexOf("const [tut, setTut] = useState(-1)") < ret);
});
test("彩头、复盘、战绩、难度、规则局、快捷表情、动手那张拿起来", () => {
  assert.match(ui, /const WAGERS = \[/);
  assert.match(ui, /onChat\(foeId, \{ mode, wager: st\.wager, winner: over\.winner/);
  assert.match(app, /d\.mode === "wager"/);
  assert.match(app, /tags: \["邮票对局", "彩头"\]/);
  assert.match(ui, /const STATS_KEY = "x_stampDuelStats"/);
  assert.match(ui, /meHp: handi === "meMore"/);
  assert.match(ui, /const ruleOfWeek = \(\) =>/);
  assert.match(ui, /const EMOTES = \[/);
  assert.match(ui, /const liftOf = i =>/);
});
test("滑到下面点寄出不跳回顶上：寄出、贴票、回放那一阵守住她滑到的位置", () => {
  assert.match(ui, /const bodyEl = useRef\(null\), keepY = useRef\(0\), touchAt = useRef\(0\), guard = useRef\(0\)/);
  assert.match(ui, /guard\.current = Date\.now\(\) \+ 15000;/);
  assert.match(ui, /key: "bd", ref: bodyEl/);
});
const cmp = readFileSync(new URL("../js/components.js", import.meta.url), "utf8");
test("跟聊天连着：战报卡发进聊天、TA 发对局邀请、点卡带着对手和彩头进对局页", () => {
  assert.match(app, /kind: "duelreport"/);
  assert.match(app, /openCaps\.push\("duelAsk"\)/);
  assert.match(app, /kind: "duelask", say, wager, mode: _dm, state: "pending"/);
  assert.match(app, /openStamps\(\{ tab: "duel", preset: \{ foeId: charId, wager:/);
  assert.match(cmp, /if \(m\.kind === "duelask" \|\| m\.kind === "duelreport"\) return h\(DuelChatCard/);
  assert.match(st, /const \[tab, setTab\] = useState\(entry\.tab\)/);
  assert.match(ui, /"data-wk": "duelreportgo"/);
  // 战报卡点完不替 TA 开口（施工规则/wait-for-her.md）
  const i = app.indexOf("const duelReport = "), body = app.slice(i, i + 600);
  assert.doesNotMatch(body, /replyNow|runProbe|callAI/);
});
test("点对战先挑玩法：对局／远信／新手教学关，挑了对局再进设定；从聊天进来直接到对局", () => {
  assert.match(ui, /if \(!st && !mode\) return shell\(/);
  assert.match(ui, /useState\(\(\) => \(preset \|\| runBattle\) \? "duel" : initialMode === "siege" \? "siegepick" : \["shop", "puzzle", "patrol"\]\.includes\(initialMode\) \? initialMode : ""\)/);
  for (const k of ["duelmodeduel", "duelgorun", "duelturorial"]) assert.ok(ui.includes('"' + k + '"'), k);
});
test("明牌虚线和上手提示：对面要打哪儿画线、空格写贴这儿会打谁、手牌上一行现在能干嘛", () => {
  assert.match(ui, /function AimLayer\(/);
  assert.match(ui, /foeAims: st\.blind \? \[\] : D\(\)\.aims\(st, "foe"\)/);
  assert.match(ui, /D\(\)\.previewPlace\(st, "me", handSel, i\)/);
  assert.match(ui, /"data-wk": "dueltip"/);
  assert.match(ts, /"duelaims"/); assert.match(ts, /"dueltip"/);
});
test("明牌两边都标：每张票这回合干什么、你能打到的绿框", () => {
  assert.match(ui, /meActs: D\(\)\.actsOf\(st, "me"\)/);
  assert.match(ui, /"data-wk": "duelact"/);
  assert.match(ui, /const Seal = \(label/);
});
test("念台词：开关、勾哪些时候和哪一边、两边气泡、排队念", () => {
  assert.match(ui, /const VOICE_KEY = "x_stampDuelVoice"/);
  assert.match(ui, /function speakQ\(/);
  assert.match(ui, /const want = l\.line && voice\[l\.kind\] && voice\[l\.who === "foe" \? "foe" : "me"\]/);
  assert.match(ui, /"data-wk": "duelvoiceon"/);
  assert.match(ts, /"duelvoicebtn"/);
});
test("守城入口和页面：挑玩法页一张卡、波数条、打完再守一次、不进对局存档和战绩", () => {
  assert.match(ui, /modeTile\("duelmodesiege"/);
  assert.match(ui, /siege: true, siegeLv: lv, bonds: bondsOf\(\), siegeOpt: \{ endless: !!endless/);
  assert.match(ui, /"data-wk": "duelsiegetier"/);
  assert.match(ui, /"data-wk": "duelsiegewave"/);
  assert.match(ui, /x\.tutorial \|\| x\.run \|\| x\.siege/);
  assert.match(ui, /!st\.run && !st\.siege && !st\.raid && !st\.edict && !st\.shift && !st\.patrol && !st\.puzzle && !st\.relay && !st\.story && !st\.shopFight\) record\(st\)/);
});
test("信物只在远信：对局页没有材料与信物入口，远信路线图能做信物、带进这一站", () => {
  const ru = readFileSync(new URL("../js/stamp-run-ui.js", import.meta.url), "utf8"), rn = readFileSync(new URL("../js/stamp-run.js", import.meta.url), "utf8");
  assert.ok(!/duelmodekeeps/.test(ui)); assert.ok(!/keeps: Keeps\.forBattle/.test(ui));
  assert.match(ru, /onChat\(who, \{ mode: "keep", mats: kPick, fxList: fxs, fxZh \}\)/);
  assert.match(ru, /"data-wk": "runcraftgo"/);
  assert.match(rn, /const keeps = \(run\.keeps \|\| \[\]\)\.filter\(k => k\.on\)/);
  assert.match(app, /if \(d\.mode === "keep" \|\| d\.mode === "trinket"\) \{/);
  assert.match(ts, /"runkeepmake"/);
});
test("讨伐入口和页面：挑模式、伤害分、最高分、不进存档和战绩", () => {
  assert.match(ui, /modeTile\("duelmoderaid"/);
  assert.match(ui, /\{ raid: m, bonds: bondsOf\(\) \}/);
  assert.match(ui, /"data-wk": "duelraidscore"/);
  assert.match(ui, /x\.tutorial \|\| x\.run \|\| x\.siege \|\| x\.raid/);
  assert.match(ts, /"duelmoderaid"/);
});
test("封缄令页：勾难度、危险分、不进存档和战绩", () => {
  assert.match(ui, /modeTile\("duelmodeedict"/);
  assert.match(ui, /edict: tags, fair: false/);
  assert.match(ui, /x\.raid \|\| x\.edict \|\| x\.shift \|\| x\.patrol \|\| x\.puzzle \|\| x\.relay \|\| x\.story/);
  assert.match(ts, /"duelediccgo"/);
});
test("奖励：每天第一次赢、里程碑只给一次、钱进邮票册；远信送到也结算", async () => {
  const req = (await import("node:module")).createRequire(import.meta.url);
  globalThis.window = globalThis; req("../js/stamp-duel.js");
  globalThis.React = { createElement() {}, useState() {}, useRef() {}, useMemo() {}, useLayoutEffect() {}, useEffect() {} };
  const m = {}; globalThis.loadJSON = (k, d) => k in m ? m[k] : d; globalThis.saveJSON = (k, v) => { m[k] = v; };
  let S = { ink: 0, postage: 0 }; globalThis.StampsCore = { load: () => S, save: x => { S = x; } };
  req("../js/stamp-duel-ui.js"); const R = globalThis.StampRewards;
  assert.equal(R.settle({ win: true, siege: true, tier: 0 }).length, 2);
  assert.equal(R.settle({ win: true, siege: true, tier: 0 }).length, 0);
  assert.ok(S.ink > 0 && S.postage > 0);
  const ru = readFileSync(new URL("../js/stamp-run-ui.js", import.meta.url), "utf8");
  assert.match(ru, /window\.StampRewards\.settle\(\{ win: true, run: true, level: run\.level \|\| 1 \}\)/);
});
test("邮局值班页：柜台、值班卡组、开打、回柜台，进度存着，不进对局存档", () => {
  assert.match(ui, /modeTile\("duelmodeshift"/);
  assert.match(ui, /D\(\)\.shiftDeck\(sh\), D\(\)\.edictDeck\(s\), s, \{ foeLv: D\(\)\.shiftFoeLv\(sh\)/);
  assert.match(ui, /"data-wk": "duelshiftnext"/);
  assert.match(ui, /x\.edict \|\| x\.shift \|\| x\.patrol \|\| x\.puzzle \|\| x\.relay \|\| x\.story/);
});
test("挑战陪打：挑谁陪、聊天找陪打的人、帮我看看、打完评一把、值班柜台问买哪张；局面全给", () => {
  assert.match(ui, /"data-wk": "duelcoachpick"/);
  assert.equal((ui.match(/coachPick\(\),/g) || []).length, 8);
  assert.match(ui, /mateId = st\.story \? st\.story\.charId : st\.relay \? st\.relay\.ta : coachId;[\s\S]*talkId = chal \? mateId : foeId, talkName = chal \? \(nameOf\(mateId\)/);
  assert.match(ui, /mode: ask === "review" \? "coachreview" : "coach", text, board: coachBoard\(\)/);
  assert.match(ui, /"data-wk": "duelcoachask"/);
  assert.match(ui, /"data-wk": "duelshiftcoach"/);
  assert.match(app, /if \(d\.mode === "coach" \|\| d\.mode === "coachreview"\) \{/);
  assert.match(ts, /"duelcoachpick"/);
});
test("邮区巡查页：邮票墙一枚、每人一个随机数、地图格、打完回地图、陪打也能用", () => {
  assert.match(ui, /modeTile\("duelmodepatrol"/);
  assert.match(ui, /D\(\)\.patrolNew\(deck, new Date\(\), patrolSalt\(\), !!coachId\)/);
  assert.match(ui, /"data-wk": "duelpatrolcell"/);
  assert.match(ui, /"data-wk": "duelpatrolnext", onClick: patrolBack/);
  assert.match(ui, /st\.shift \|\| st\.patrol \|\| st\.puzzle \|\| st\.relay \|\| st\.story\)/);
});
test("TA 的小物：有人陪就掉包裹、小物册拆、去重带着以前做过的、名字来历不截；远信也掉", () => {
  assert.match(ui, /st\.parcels = Trinkets\.drop\(\[st\.shopFight \? .*: st\.story \? st\.story\.charId : chalNow \? coachId : foeId\]/);
  assert.match(ui, /onChat\(who, \{ mode: "trinket" \}\)/);
  assert.match(ui, /"data-wk": "dueltrinketgo"/);
  assert.match(app, /if \(d\.mode === "keep" \|\| d\.mode === "trinket"\) \{/);
  assert.match(app, /loadJSON\("x_stampKeeps", \[\]\) \|\| \[\], loadJSON\("x_stampTrinkets", \[\]\)/);
  assert.match(app, /const name = String\(\(r && r\.name\) \|\| ""\)\.trim\(\); if \(!name\) return null;/);
  const ru = readFileSync(new URL("../js/stamp-run-ui.js", import.meta.url), "utf8");
  assert.match(ru, /T\.drop\(\[run\.withId\], w, 0\)/);
  assert.match(ts, /"dueltrinketopen"/);
});
test("巡查 TA 的格子页面：带陪打的人开图、包裹进小物册、要不要听、明信片摊开", () => {
  assert.match(ui, /D\(\)\.patrolNew\(deck, new Date\(\), patrolSalt\(\), !!coachId\)/);
  assert.match(ui, /if \(res\.type === "tparcel" && p\.ta\) Trinkets\.drop\(\[p\.ta\], true, 0\)/);
  assert.match(ui, /onChat\(p\.ta, \{ mode: "patrolta", kind: p\.ask\.kind, board \}\)/);
  assert.match(app, /if \(d\.mode === "patrolta"\) \{/);
});
test("残局页：关卡格一关一关开、提示一步一步、重来、过了记下、下一关", () => {
  assert.match(ui, /modeTile\("duelmodepuzzle"/);
  assert.match(ui, /const startPuzzle = \(lv, daily\) => \{ const nd = daily \? D\(\)\.puzzleOf\(22,/);
  assert.match(ui, /"data-wk": "duelpuzzlehint"/);
  assert.match(ui, /"data-wk": "duelpuzzlenext", onClick: \(\) => startPuzzle\(st\.puzzle\.lv \+ 1\)/);
  assert.match(ui, /x\.patrol \|\| x\.puzzle \|\| x\.relay \|\| x\.story/);
});
test("接力页：挑人、双数回合 TA 自动下、底下写 TA 在下；残局无限关和每日残局", () => {
  assert.match(ui, /modeTile\("duelmoderelay"/);
  assert.match(ui, /const taTurn = !!\(st\.relay && !over && st\.turn % 2 === 0\)/);
  assert.match(ui, /D\(\)\.autoMe\(st, st\.relay\.style\)/);
  assert.match(ui, /"data-wk": "duelpuzzleendless"/);
  assert.match(ui, /"data-wk": "duelpuzzledaily"/);
});
test("派遣：挑地方、时长、最多三张、最多三队；在外的票别处用不了；回来花一次调用写见闻、带回一样进小物册", () => {
  assert.match(ui, /function StampDuelPage\(\{ characters, cards: cardsAll,/);
  assert.match(ui, /const cards = Dispatch\.filter\(cardsAll\);/);
  assert.match(ui, /onChat\(who, \{ mode: "dispatch", place: t\.place, hours: t\.hours/);
  assert.match(ui, /if \(r\.item\) Trinkets\.add\(/);
  assert.match(app, /if \(d\.mode === "dispatch"\) \{/);
  const ru = readFileSync(new URL("../js/stamp-run-ui.js", import.meta.url), "utf8");
  assert.match(ru, /window\.StampDispatch\.filter\(props\.cards\)/);
  assert.match(ts, /"dueldispatchgo"/);
});
test("剧情闯关：挑人挑开头、一章一写、迎战、回故事挑路、第五章写结局进故事集", () => {
  assert.match(ui, /modeTile\("duelmodestory"/);
  assert.match(ui, /onChat\(sv0\.charId, \{ mode: end \? "storyend" : "storych", hook: sv0\.hook/);
  assert.match(ui, /"data-wk": "duelstoryfight"/);
  assert.match(ui, /"data-wk": "duelstoryback"/);
  assert.match(app, /if \(d\.mode === "storych" \|\| d\.mode === "storyend"\) \{/);
});
const shopCore = readFileSync(new URL("../js/stamp-shop.js", import.meta.url), "utf8");
test("邮局小店两个界面共用经营写入，主动故事沿原宿主且不进记忆", () => {
  assert.match(ui, /zh: "集邮社"/);assert.match(ui, /window\.StampShop\.run/);assert.match(ui, /shopAct\('close'/);assert.match(ui,/shopAct\('meet'/);
  const i=app.indexOf('const stampShopChat ='),j=app.indexOf('const openStamps =',i);assert.ok(i>0&&j>i);assert.doesNotMatch(app.slice(i,j),/addMemEntry/);
});
test("小店橱窗、工牌与点名客人都问同一公共规则", () => {
  assert.match(ui,/"data-wk": "duelshopwindow"/);assert.match(ui,/"data-wk": "duelshopbadge"/);assert.match(shopCore,/c\.wantChar/);assert.match(shopCore,/D\.shopMul/);assert.match(shopCore,/s\.window\.map\(cardLine\)/);assert.match(app,/橱窗里摆着她抽到的这几张卡/);
});
test("现实日期、换批和半夜门禁收进公共层", () => {
  assert.match(shopCore,/s\.date!==date/);assert.match(shopCore,/period!=='半夜'&&s\.period!==period/);assert.match(shopCore,/D\.shopCustomers/);assert.match(shopCore,/半夜不开门/);
});
test("漏打烊的真实条子仍能补写，公共结果不重复请求", () => {
  assert.match(shopCore,/s\.missed=\{[^}]*day:s\.day/);assert.match(shopCore,/missed:true/);assert.match(app,/她那天忘了来打烊，是店里上班的这几个人自己把店关了/);
});
test("集邮社新页面统一样式：区块信纸、标题小票、数字格", () => {
  assert.match(ui, /const secBox = \(c, extra\) =>/);
  assert.match(ui, /const secTitle = \(c, glyph, title, note\) =>/);
  assert.match(ui, /const statRow = \(list, c\) =>/);
  assert.ok((ui.match(/statRow\(\[/g) || []).length >= 3);
});
test("橱窗和派遣挑卡共用一套筛选：搜卡名、按人和稀有度，选上的永远在前", () => {
  assert.match(ui, /h\(window\.StampShopFilters/);
  assert.match(ui, /window\.StampShop\.sortedCards/);
  assert.match(ui, /cardFilterBar\(dpF, setDpF, "dueldispatchfilter"\)/);
});

test("谁能在聊天里提：默认全关；关着不给近况，开了只写跟 TA 有关的", () => {
  assert.match(ui, /of: id => \{ const raw = ChatLink\.all\(\)\[id\] \|\| \{\}; return Object\.assign\(\{ know: false, invite: false \}/);
  assert.match(ui, /if \(!ChatLink\.of\(id\)\.know\) return "";/);
  assert.match(app, /_askedDuel \|\| \(_stampLink\.invite &&/);
  assert.match(app, /window\.StampChatLink\.of\(char\.id\)\.remember\) try \{ addMemEntry/);   // 2026-12-01 记忆单独一个开关
});
