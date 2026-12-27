// 秋秋能看也能改：心声卡 HTML、虚拟时间（她 2026-12-23「秋秋能看到虚拟时间设置吗 还有心声卡 html」→「做吧 让秋秋也能改时间」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/assistant.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
function load() {
  const i = src.indexOf("(function () {\n  const useState = React.useState;");
  const j = src.indexOf("// ============================================================\n// 界面：");
  const store = {};
  const sb = { React: { useState: () => [] }, h: () => null, Svg: null,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    loadJSON: (k, d) => { try { return k in store ? JSON.parse(store[k]) : d; } catch (e) { return d; } },
    saveJSON: (k, v) => { store[k] = JSON.stringify(v); },
    cleanStateTpl: t => t && t.html ? { html: t.html, fields: t.fields || [] } : null,
    callAI: async () => "", parseJSONLoose: t => JSON.parse(t), extractJSON: () => ({}), window: {} };
  new Function(...Object.keys(sb), src.slice(i, j))(...Object.values(sb));
  return { T: sb.window.Assistant.TARGETS, store };
}
test("虚拟时间：读出每只钟现在几点；写进去从这一刻起照新的走，走同一个 setVClockFor", () => {
  const { T } = load(); let got = null;
  const ctx = { vclocksOf: () => ({ main: { on: false } }), masksOf: () => ({ list: [{ id: "m2", name: "副" }], primary: "" }), onSetVClock: (k, v) => { got = { k, v }; } };
  const rows = T.vclock.read(ctx);
  assert.deepEqual(rows.map(r => r.id), ["main", "m2"]);
  T.vclock.write("m2", { text: JSON.stringify({ 开着: true, 现在: "2031-05-01 20:30", 倍速: 0 }) }, ctx);
  assert.equal(got.k, "m2"); assert.equal(got.v.on, true); assert.equal(got.v.speed, 0);
  const d = new Date(got.v.base); assert.equal(d.getFullYear(), 2031); assert.equal(d.getHours(), 20); assert.equal(d.getMinutes(), 30);
  assert.throws(() => T.vclock.write("main", { text: JSON.stringify({ 开着: true, 现在: "明天" }) }, ctx));
  assert.ok(app.includes("onVClock: v => setVClockFor(") && app.includes("vclocksOf: allVClocks, onSetVClock: setVClockFor"));
});
test("心声卡：角色／全局／群三处都改得动，自己加的栏照原来留着", () => {
  const { T, store } = load(); const patched = {};
  store.x_chatSettings = JSON.stringify({ c1: { stateTpl: { html: "<i>旧</i>", fields: [{ name: "脑内" }] } } });
  const ctx = { allChars: [{ id: "c1", name: "甲" }], groups: [{ id: "g1", name: "群" }], onPatchChatSetting: (id, p) => { patched[id] = p; }, onPatchGroupSetting: (id, p) => { patched["g:" + id] = p; } };
  assert.deepEqual(T.statetpl.read(ctx).map(r => r.id), ["c1", "global", "g:g1"]);
  T.statetpl.write("c1", { text: "<b>新</b>" }, ctx);
  assert.equal(patched.c1.stateTpl.html, "<b>新</b>"); assert.equal(patched.c1.stateTpl.fields[0].name, "脑内");
  T.statetpl.write("global", { text: "<p>全局</p>" }, ctx);
  assert.equal(JSON.parse(store.x_stateTplGlobal).html, "<p>全局</p>");
  T.statetpl.write("g:g1", { text: "<p>群</p>" }, ctx);
  assert.equal(patched["g:g1"].stateTpl.html, "<p>群</p>");
});
