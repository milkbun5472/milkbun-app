// 电台听力台 ↔ 一起学（她 2026-12-07「学习台怎么做更多和一起学的联动」「都可以做吧」）
//   到期的复习题带 key 进节目；她在节目里点答案推那张复习卡（错的进错题本）；这一期听过什么写进那门课的「学到哪了」
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const store = {};
globalThis.loadJSON = (k, d) => (k in store ? JSON.parse(JSON.stringify(store[k])) : d);
globalThis.saveJSON = (k, v) => { store[k] = JSON.parse(JSON.stringify(v)); };
const SC = require("../js/study-core.js");
const now = Date.now();
store.x_curricula = [{ id: "c1", subject: "日语", teacher_id: "t1", character_ids: ["t1"], updated_at: now, memory: { summaries: [],
  review_items: [{ key: "k1", type: "choice", prompt: "「猫」怎么读", options: [{ id: "A", label: "ねこ" }, { id: "B", label: "いぬ" }], answer: "A", stage: 1, nextReviewAt: now - 1000 }] } }];
store.x_study_sessions = [{ id: "s1", curriculum_id: "c1", subject: "日语", outline: { units: [{ vocab: ["猫", "犬"] }] } }];

const b = SC.radioStudyBrief("", ["t1"]);
assert.equal(b.curId, "c1", "主持是老师：自动挑到那门课");
assert.ok(/key=k1/.test(b.text) && /ねこ/.test(b.text) && /猫、犬/.test(b.text), "到期的题带 key 和答案、最近的词都进节目");

SC.radioAnswer("c1", { id: "q1", key: "k1", q: "x", opts: ["a", "b"], ans: 0 }, true);
let it = SC.findCurriculum("c1").memory.review_items.find(x => x.key === "k1");
assert.equal(it.stage, 2, "答对：那张卡往后推一格");
assert.ok(it.nextReviewAt > now + 86400000, "下次复习排到后面");

SC.radioAnswer("c1", { id: "q2", q: "新题", opts: ["a", "b", "c"], ans: 2 }, false);
it = SC.findCurriculum("c1").memory.review_items.find(x => x.key === "radio_q2");
assert.ok(it && it.inBook === true && it.answer === "C" && it.options.length === 3, "节目里新出的题答错：新开一张卡进错题本");

SC.radioWriteback("c1", { id: "e1", title: "一期", vocab: [{ w: "猫", zh: "cat" }], answers: { g1: 1 }, segs: [{ id: "g1", quiz: { q: "问", opts: ["a", "b"], ans: 0 } }] });
SC.radioWriteback("c1", { id: "e1", title: "一期", vocab: [], answers: {}, segs: [] });
const sums = SC.findCurriculum("c1").memory.summaries.filter(x => x.sessionId === "radio_e1");
assert.equal(sums.length, 1, "同一期再写是覆盖");

const radio = R("js/radio.js"), app = R("js/app.js"), study = R("js/study.js");
assert.ok(/seg\.quiz = \{/.test(radio) && /function answerQuiz/.test(radio) && /radioAnswer\(/.test(radio), "电台：收题、点答案写回");
assert.ok(/radioStudyBrief\(/.test(app) && /_curId: studyCur/.test(app), "radioGen 走 StudyCore 那份料，并把课带回去");
assert.ok(/window\.radioListenFor = /.test(app) && /radioListenFor\(cur\.id\)/.test(study), "课页一键出一期听力");
assert.ok(/【这一期往下学新的】/.test(radio) && /"radiolesson"/.test(radio) && /电台里已经讲过的/.test(R("js/study-core.js")), "纯听力往下学新的：接着电台讲过的往下");
assert.ok(/【上一期《/.test(radio), "下一期能接着上一期来信来电的人");
{ const K = (globalThis.window = globalThis.window || {}, null); }
assert.ok(/function voteWinner/.test(radio) && /function AfterShow/.test(radio) && /seg\.dedic = /.test(radio) && /【上一期节目页底下的留言】|节目页底下的留言】/.test(radio) && /【老听众】/.test(radio), "收听的人：投票、留言、点歌、老听众");
console.log("ok");
