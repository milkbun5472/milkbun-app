// 她 2026-12-17「都做吧」：摸底、月度回顾、错题归类、模拟卷、背诵默写、今天的时长条
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const st = fs.readFileSync(path.join(__dirname, "..", "js", "study.js"), "utf8");
const ts = fs.readFileSync(path.join(__dirname, "..", "js", "theme-studio.js"), "utf8");
const J = x => JSON.parse(JSON.stringify(x));
const fn = name => { const i = st.indexOf("function " + name + "("); assert.ok(i > 0, name); return st.slice(i, st.indexOf("\n  }\n", i) + 4); };

test("背诵：中文两字一块、英文按词、标点不遮；同一档每次遮的一样", () => {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fn("reciteTokens") + fn("reciteMask") + "\nthis.t = reciteTokens; this.m = reciteMask;", ctx);
  const tk = ctx.t("床前明月光，hello world");
  assert.deepEqual(J(tk.map(x => x.t)), ["床前", "明月", "光", "，", "hello", " ", "world"]);
  assert.deepEqual(J(tk.map(x => x.mask)), [true, true, true, false, true, false, true]);
  assert.deepEqual(J(ctx.m(tk, 0.6, "a:2")), J(ctx.m(tk, 0.6, "a:2")));
  assert.ok(ctx.m(tk, 1, "x").every((v, i) => v === tk[i].mask));
  assert.ok(ctx.m(tk, 0, "x").every(v => !v));
});

test("默写比对：不算标点空格，漏写标红、多写划掉", () => {
  const ctx = { Uint16Array, Array, String, Math }; vm.createContext(ctx);
  vm.runInContext(fn("reciteDiff") + "\nthis.d = reciteDiff;", ctx);
  assert.equal(ctx.d("床前明月光，疑是地上霜。", "床前明月光 疑是地上霜").acc, 100);
  const r = ctx.d("床前明月光", "床前月亮光");
  assert.deepEqual(JSON.parse(JSON.stringify(r.segs)).map(s => s.kind + ":" + s.t), ["ok:床前", "miss:明", "ok:月", "extra:亮", "ok:光"]);
  assert.ok(r.acc < 100 && r.acc > 50);
});

test("错题本分堆：按错因时没标的排最后；按知识点认标签", () => {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext("const MISTAKE_CAUSE = { concept: { zh: '概念没懂', tone: '#a' }, careless: { zh: '粗心', tone: '#b' } };\n" + fn("bookGroups") + "\nthis.g = bookGroups;", ctx);
  const items = [{ key: 1, cause: "careless", pointId: "p1" }, { key: 2, pointId: "p1" }, { key: 3, cause: "careless", pointId: "p2" }, { key: 4, cause: "concept", pointId: "mock" }];
  assert.deepEqual(J(ctx.g(items, "cause").map(g => g.title + g.list.length)), ["粗心2", "概念没懂1", "还没标错因1"]);
  assert.deepEqual(J(ctx.g(items, "point", { p1: "て形" }).map(g => g.title)), ["て形", "其他", "模拟卷"]);
  assert.equal(ctx.g(items, "time").length, 1);
});

test("模拟卷按分值折算；摸底不进错题本、写进课程记忆", () => {
  const ctx = { Math, Number }; vm.createContext(ctx);
  vm.runInContext(fn("mockScore") + "\nthis.s = mockScore;", ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.s([{ quiz: { score: 5 }, result: "correct" }, { quiz: { score: 10 }, result: "partial" }, { quiz: { score: 5 }, result: "incorrect" }]))), { got: 10, full: 20 });
  const rp = fn("recordPlacement");
  assert.doesNotMatch(rp, /updateCurriculumReview/);
  assert.match(rp, /pushCurriculumSummary\(curId, "placement"/);
  assert.match(st, /摸底里已经会的那些点，known 写 true/);
});

test("今天：时长和连续天数；月度回顾有上个月", () => {
  assert.match(st, /"data-wk": "studytodaytime"/);
  assert.match(st, /prevMonth: within\(pm\.getTime\(\), mo\.getTime\(\)\)/);
  assert.match(fn("monthReport"), /back \? tm\.prevMonth : tm\.month/);
});

test("新钩子都登记了", () => {
  ["studytodaytime", "studyplacement", "studymock", "studybookgroup", "studybookautocause", "studyrecite", "studyrecitestep", "studyrecitediff", "studymonthstats", "studymonthnote"].forEach(k => assert.ok(ts.includes('["' + k + '"'), k));
});
