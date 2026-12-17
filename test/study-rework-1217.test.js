// 她 2026-12-17：一起学往别的方向想——今天首页、课本、技能树、考场；一起读收闪卡、电台错题广播
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const rd = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const st = rd("study.js"), core = rd("study-core.js"), radio = rd("radio.js"), read = rd("read.js"), app = rd("app.js"), ts = rd("theme-studio.js");
const fn = (src, name) => { const i = src.indexOf("function " + name + "("); assert.ok(i > 0, name); return src.slice(i, src.indexOf("\n  }\n", i) + 4); };

test("今天：第一个 tab、默认落在这；点卡片直接开那一样", () => {
  assert.match(st, /\["today", "今天"\], \["teach", "认真教"\]/);
  assert.match(st, /takeOpenSub\("study", \["today",[^)]*\)\) \|\| "today"\)/);
  assert.match(st, /useState\(props\.questFrom \? "quest" : \(props\.openTool \|\| false\)\)/);
});

test("技能树：前置都亮了才算能学；手动点亮和课上学会都算亮", () => {
  const ctx = { Object, Number }; vm.createContext(ctx);
  vm.runInContext(fn(st, "treeNodeLit") + fn(st, "treeState") + "\nthis.ts = treeState;", ctx);
  const cur = { id: "c", skillTree: { nodes: [{ id: "a", after: [] }, { id: "b", after: ["a"] }, { id: "c2", after: ["b"] }], lit: { a: 1 } } };
  const sess = [{ curriculum_id: "c", tree_node: "b", progress: { mastery: { p1: 2, p2: 3 } } }];
  const r = ctx.ts(cur, sess).map(n => n.id + (n.lit ? "L" : "") + (n.open ? "O" : ""));
  assert.deepEqual(r, ["aLO", "bLO", "c2O"]);
  const r2 = ctx.ts(cur, []).map(n => n.id + (n.lit ? "L" : "") + (n.open ? "O" : ""));
  assert.deepEqual(r2, ["aLO", "bO", "c2"]);
  assert.match(st, /tree_node: props\.treeNode \|\| null/);
});

test("技能树解析：丢掉空名字、指向不存在的前置", () => {
  const ctx = { Set, String, Array, extractJSON: r => JSON.parse(r) }; vm.createContext(ctx);
  vm.runInContext(fn(st, "parseSkillTree") + "\nthis.p = parseSkillTree;", ctx);
  const n = ctx.p(JSON.stringify({ nodes: [{ id: "a", label: "A" }, { id: "b", label: "B", after: ["a", "zz", "b"] }, { id: "c", label: "" }] }));
  assert.equal(n.length, 2); assert.deepEqual(Array.from(n[1].after), ["a"]);
});

test("课本：存在课页身上，导出整本", () => {
  assert.match(fn(st, "genTextbookPage"), /textbook: \{ body: body\.slice\(0, 20000\), made: Date\.now\(\) \}/);
  assert.match(st, /"-课本\.md", textbookMd\(cur, loadSessions\(\)\)/);
});

test("考场：限时到点把没做的算没做交卷；整门课一张卷", () => {
  assert.match(st, /answer: "（没来得及做）", result: "incorrect"/);
  assert.match(st, /key: "__all", title: "整门课"/);
  assert.match(st, /x_studyExamLimit/);
});

test("一起读划线直接收闪卡；电台错题广播只改这一期", () => {
  assert.match(read, /"data-wk": "readselflash"[^\n]*toFlash\(\{ quote: q \}\)/);
  assert.match(radio, /\["mistakes", "错题广播"\]/);
  assert.match(radio, /lessonOnce \? Object\.assign\(\{\}, show0, \{ lesson: lessonOnce \}\) : show0/);
  assert.match(core, /slice\(lesson === "mistakes" \? -12 : -4\)/);
  assert.match(app, /radioStudyBrief\(ex\.curId \|\| show\.curId, hosts\.map\(c => c\.id\), show\.lesson\)/);
  assert.match(st, /window\.radioListenFor\(cur\.id, "mistakes"\)/);
});

test("新钩子都登记了", () => {
  ["studytoday", "studytodaydue", "studytextbook", "studytextbookpage", "studytree", "studytreenode", "studyexamlimit", "studyexamclock", "studyradiomiss", "readselflash"].forEach(k => assert.ok(ts.includes('["' + k + '"'), k));
});
