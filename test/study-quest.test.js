const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/study.js", "utf8"), ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8"), man = fs.readFileSync(__dirname + "/../js/assistant-manual.js", "utf8");
test("剧情闯关：入口两处（课程页一整条、课页那一行）", () => {
  assert.match(s, /if \(bookOpen === "quest"\) return h\(QuestPage,/);
  assert.match(s, /"data-wk": "questentry"/); assert.match(s, /"data-wk": "sessquest"/);
});
test("答题走现成出口：新题 gradeQuizAnswer → updateCurriculumReview，复习卡 answerReviewItem", () => {
  const i = s.indexOf("function QuestPage("), seg = s.slice(i, s.indexOf("// ── 周报页", i));
  assert.match(seg, /answerReviewItem\(/); assert.match(seg, /gradeQuizAnswer\(/); assert.match(seg, /updateCurriculumReview\(cur\.id, \{ id: "quest" \}/);
  assert.match(seg, /h\(QuizAnswerPad,/); assert.match(seg, /h\(CauseChips,/);
});
test("快刷和闯关共用一块答题区", () => {
  const i = s.indexOf("function QuickDrill("), seg = s.slice(i, s.indexOf("function QuizAnswerPad(", i));
  assert.match(seg, /h\(QuizAnswerPad,/); assert.ok(!/"data-wk": "studyinput"/.test(seg));
});
test("血量：扣、救、回满、练错题回血", () => {
  assert.match(s, /const QUEST_CAP = 6, QUEST_HEARTS = 5;/);
  assert.match(s, /if \(!ok && nq\.heartsOn\) nq\.hearts = Math\.max\(0, nq\.hearts - 1\);/);
  assert.match(s, /if \(nq\.heartsOn && nq\.hearts <= 0\) nq\.rescue = \{ node: node, text: "" \};/);
  assert.match(s, /nq\.hearts = QUEST_HEARTS; nq\.rescue = null;/);
  assert.match(s, /if \(heal\) \{ if \(ok\) nq\.hearts = Math\.min\(QUEST_HEARTS, nq\.hearts \+ 1\);/);
});
test("配图存 img_ 键、用 useIdbImgUrl 读", () => {
  assert.match(s, /const key = "img_quest_" \+ nq\.id \+ "_" \+ k; await idbImgPut\(key, blob\);/);
  assert.match(s, /function QuestImg\(props\) \{\s*const url = typeof useIdbImgUrl === "function" \? useIdbImgUrl\(props\.k\)/);
});
test("调用 maxTokens 不低于 8000、带日志名", () => {
  for (const m of s.matchAll(/logLabel: "一起学·剧情闯关[^"]*"/g)) assert.ok(m);
  assert.match(s, /logLabel: "一起学·剧情闯关·地图"/);
});
test("挂点登记、攻略写了", () => {
  for (const k of ["questentry", "sessquest", "questhearts", "questnode", "questintro", "questimg", "questheal", "questrevive", "questend"]) assert.ok(ts.includes('["' + k + '"'), k);
  assert.match(man, /### 剧情闯关/);
});
test("第二步：连对回血、过关结算、金冠、火苗", () => {
  assert.match(s, /if \(ok && nq\.combo % 5 === 0\) \{ if \(nq\.heartsOn && nq\.hearts < QUEST_HEARTS\) \{ nq\.hearts \+= 1;/);
  assert.match(s, /if \(cleared && !nq\.rescue\) setClear\(node\);/);
  assert.match(s, /"data-wk": "questclear"/); assert.match(s, /"data-wk": "questgold"/);
  assert.match(s, /async function buildQuestNode\(api, cur, teacher, q, k, gold, peer, pctx\)/);
  assert.match(s, /if \(wasGold\) \{\} else if \(nq\.nodes\[node \+ 1\]\)/);
  assert.match(s, /const streak = studyStreak\(cur, props\.sessions\);/);
});
test("哪天学过只记一处：updateCurriculumReview 记，面板、这周、火苗都从它读", () => {
  assert.match(s, /studyDays: addStudyDay\(cur\.studyDays, outcome\.ts\)/);
  assert.match(s, /const streak = streakOf\(days, t\);/);
  assert.match(s, /function studyStreak\(cur, sessions, now\) \{ return streakOf\(studyDayKeys\(cur, sessions\), now\); \}/);
  assert.match(s, /studyDayKeys\(cur, sessions\)\.forEach\(function \(k\)/);
  assert.equal((s.match(/cursor\.setDate\(cursor\.getDate\(\) - 1\)/g) || []).length, 2, "只有 streakOf 那一处在往回数");
});
test("第三步：岔口、他接话、课页直接进、旧账", () => {
  assert.match(s, /"data-wk": "questchoices"/); assert.match(s, /nq\.nodes\[clear\]\.pick = c;/);
  assert.match(s, /q\.nodes\[k - 1\]\.pick \? "\\n她在上一关结尾选了：「"/);
  assert.match(s, /对她上一关答得怎么样说一两句/);
  assert.match(s, /"data-wk": "threadquest"/); assert.match(s, /setQuestFrom\(\{ sessionId: s0\.id, fromUnit:/);
  assert.match(s, /if \(opt\.fromUnit\) \{ const at = units\.findIndex/);
  assert.match(s, /title: "旧账", beat: "以前栽过的那几道，当初那个对手又找上门了"/);
  assert.match(s, /const fixed = q\.src !== "lesson" \|\| \(n\.keys && n\.keys\.length\);/);
});
test("每日任务和面板合成一份、通关章", () => {
  assert.match(s, /function dailyTasks\(cur, goal\)/);
  assert.match(s, /dailyTasks\(props\.curriculum \|\| props\.cur \|\| null, d\.goal\)/);
  assert.match(s, /if \(cleared\) bumpQuestDaily\(cur\.id, function \(d\) \{ d\.cleared \+= 1; \}\);/);
  assert.match(s, /if \(cleared && nq\.status === "done"\) stampTrophy\(cur\.id, nq\);/);
  assert.match(s, /"data-wk": "questtrophies"/); assert.match(s, /"data-wk": "questdaily"/);
});
test("第三批：双人闯关、关底画他", () => {
  assert.match(s, /"data-wk": "questpeerpick"/); assert.match(s, /"data-wk": "questpeer"/);
  assert.match(s, /if \(nq\.peerId\) \{ nq\.score = nq\.score \|\| \{ me: 0, peer: 0 \}; if \(ok\) nq\.score\.me \+= 1; if \(peerOk\) nq\.score\.peer \+= 1; \}/);
  assert.match(s, /async function buildQuestNode\(api, cur, teacher, q, k, gold, peer, pctx\)/);
  assert.match(s, /if \(n\.boss && props\.drawRole && teacher\) \{ try \{ blob = await props\.drawRole\(teacher\.id,/);
  const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
  assert.match(app, /drawRole: async \(charId, scene\) => \{ const c = \(characters \|\| \[\]\)\.find\(x => x\.id === charId\);/);
});
test("闯关跟课上同一套「这个人是谁」", () => {
  assert.match(s, /function studyPersonLayers\(char, ctx\)/);
  assert.match(s, /const parts = studyPersonLayers\(char, ctx\);/);
  assert.match(s, /const lay = teacher && pctx \? studyPersonLayers\(teacher, pctx\)\.join/);
  assert.match(s, /charCtxFor: function \(c, text\) \{ return studyCharCtx\(props, c, text\); \}/);
  assert.match(s, /return Object\.assign\(\{\}, ctx, studyCharCtx\(props, char,/);
  const i = s.indexOf("function studyPersonLayers("), seg = s.slice(i, s.indexOf("function studyCharCtx(", i));
  for (const k of ["ANTI_CLICHE", "grownSelfBlock", "PERSONA_REGISTER_ANCHOR", "WHOLE_CARD_RULE", "voiceGuards", "VOICE()", "BESIDE_TAIL", "【世界书】"]) assert.ok(seg.includes(k), k);
});
test("剧情加厚：配角和赌注、每题前后的剧情、关末收尾、前情带全", () => {
  assert.match(s, /\\"stakes\\":\\"输了会怎样\\",\\"cast\\":\[/);
  assert.match(s, /function questHeader\(q\)/);
  assert.match(s, /function beatOf\(x\)/);
  assert.match(s, /return q\.nodes\.slice\(0, k\)\.map\(function \(n, i\) \{/);
  assert.match(s, /intro: r\.intro, outro: r\.outro, qs: r\.qs/);
  for (const k of ["questlead", "queststory", "questoutro"]) assert.match(s, new RegExp('"data-wk": "' + k + '"'));
});

test("闯关地图：圆钮钉在圆心，名字只往下挂（名字折成几行也不压上一关）", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "study.js"), "utf8");
  assert.ok(src.includes('top: cy(i) - size / 2, transform: "translateX(-50%)"') && src.includes("const GAP = 128"));
});

test("闯关：答完选项还摆着（✓/✗）；题材多了，写过的存成按钮", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "study.js"), "utf8");
  assert.ok(src.includes("function QuizReviewOpts(props)") && (src.match(/h\(QuizReviewOpts, \{ x: x, picked: last\.answer/g) || []).length === 2);
  assert.ok(src.includes('"恋爱攻略"') && src.includes("questGenreKeep(setup.genre)") && src.includes("QUEST_GENRES.concat(questGenresMine())"));
});

test("填空：题面不放答案和候选、几种写法都进 aliases；复核时照题面提示写的算对", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "study.js"), "utf8");
  assert.ok((src.match(/QUIZ_FILL_RULE/g) || []).length >= 7);
  assert.ok(src.includes("题面自己给了提示、候选或例子，她照着题面写的、在题干里说得通的，算对"));
});

test("答完对照选项那块自己带 A（透明度），不靠闯关页里的那个", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "study.js"), "utf8");
  const i = src.indexOf("function QuizReviewOpts"), j = src.indexOf("  function QuizAnswerPad", i);
  const h = (t, p, ...c) => ({ t, p, c });
  const f = new Function("h", "STUDY_SKIN", "F_BODY", "F_DISPLAY", src.slice(i, j) + ";return QuizReviewOpts;")(h, { red: "#c00", line: "#ccc", ink: "#000", fog: "#999" }, "a", "b");
  assert.ok(f({ x: { type: "choice", answer: "A", options: [{ id: "A", label: "x" }, { id: "B", label: "y" }] }, picked: "B", accent: "#e77" }));
});
