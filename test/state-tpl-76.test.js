// 心声卡自己写：模板填空、自己加的栏只收定过的、每轮格式要求只在加了栏时出现（群里 2026-10-18）
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const comp = read("components.js"), app = read("app.js");
const slice = (src, a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const helpers = slice(comp, "const STATE_TPL_MAX_FIELDS", "function StateTplCard");
const api = new Function("loadJSON", helpers + "; return { stateTplHtmlFields, cleanStateTpl, stateTplFor, pickStateExtra, stateExtraSpec, stateTplVars, stateTplFill };")(() => null);

test("只收她定过的栏，多的、空的扔掉；最多 10 栏", () => {
  const tpl = api.cleanStateTpl({ html: "", fields: [{ name: "小算盘", desc: "心里在打的算盘" }, { name: "小算盘", desc: "重复" }, { name: "", desc: "x" }] });
  assert.equal(tpl.fields.length, 1);
  assert.deepEqual(api.pickStateExtra(tpl, { 小算盘: " 想约她 ", 别的: "不要" }), { 小算盘: "想约她" });
  assert.equal(api.pickStateExtra(tpl, { 小算盘: "null" }), null);
  const many = api.cleanStateTpl({ fields: Array.from({ length: 14 }, (_, i) => ({ name: "f" + i })) });
  assert.equal(many.fields.length, 10);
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
  assert.match(app, /tpl: roomCard \|\| typeof stateTplFor !== "function" \? null : \(\(\) => \{ const own = stateTplFor\(settingsFor\(scc\.id\)\);/);
  assert.match(comp, /h\(StateTplCard, \{ tpl, character, state, mood: dm, affinity: aff, history: hist \}\)/);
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
  assert.match(ed, /const takeHtml = txt => \{ const d = group \? null : stateTplHtmlFields\(txt\)/);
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
