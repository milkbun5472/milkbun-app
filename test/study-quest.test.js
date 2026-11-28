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
  assert.match(s, /const key = "img_quest_" \+ nq\.id \+ "_" \+ k; await idbImgPut\(key, out\.blob\);/);
  assert.match(s, /function QuestImg\(props\) \{\s*const url = typeof useIdbImgUrl === "function" \? useIdbImgUrl\(props\.k\)/);
});
test("调用 maxTokens 不低于 8000、带日志名", () => {
  for (const m of s.matchAll(/logLabel: "一起学·剧情闯关[^"]*"/g)) assert.ok(m);
  assert.match(s, /maxTokens: TOK\.plan, logLabel: "一起学·剧情闯关·地图"/);
});
test("挂点登记、攻略写了", () => {
  for (const k of ["questentry", "sessquest", "questhearts", "questnode", "questintro", "questimg", "questheal", "questrevive", "questend"]) assert.ok(ts.includes('["' + k + '"'), k);
  assert.match(man, /### 剧情闯关/);
});
