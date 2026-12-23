// 秋秋新出的两种卡：心声卡架子和盲盒、世界书一批一起改（她 2026-12-23「13吧」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/assistant.js"), "utf8");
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
test("心声卡架子：存进架子、挪夹子、勾进盲盒；撤回整份写回", () => {
  const { T, store } = load(); const patched = {};
  store.x_chatSettings = JSON.stringify({ c1: { stateTpl: { html: "<i>甲的</i>", fields: [] } } });
  const ctx = { allChars: [{ id: "c1", name: "甲" }], groups: [], onPatchChatSetting: (id, p) => { patched[id] = Object.assign({}, patched[id], p); } };
  const prev = T.statetplshelf.before({}, ctx);
  T.statetplshelf.write("all", { text: JSON.stringify([{ 动作: "存", 谁的: "c1", 名字: "雨夜" }, { 动作: "挪", 卡: ["雨夜"], 夹子: "冬天" }]) }, ctx);
  const shelf = JSON.parse(store.x_stateTpls);
  assert.equal(shelf.length, 1); assert.equal(shelf[0].name, "雨夜"); assert.equal(shelf[0].folder, "冬天"); assert.equal(shelf[0].tpl.html, "<i>甲的</i>");
  T.statetplshelf.write("all", { text: JSON.stringify({ 动作: "盲盒", 给谁: "c1", 勾: ["雨夜"], 启用: true }) }, ctx);
  assert.deepEqual(patched.c1.stateTplBox, [shelf[0].id]); assert.equal(patched.c1.stateTplBoxOff, false);
  assert.throws(() => T.statetplshelf.write("all", { text: JSON.stringify({ 动作: "删", 卡: ["没这张"] }) }, ctx));
  T.statetplshelf.write("all", { text: prev }, ctx);   // 撤回
  assert.deepEqual(JSON.parse(store.x_stateTpls), []); assert.deepEqual(patched.c1.stateTplBox, []);
});
test("世界书一批：盖章去章、挪夹子、停用；读法照 loreScopeOn（聊天线下没写＝盖着）；撤回整份写回", () => {
  const { T } = load(); let list = [{ id: "l1", title: "雾港", payload: "x" }, { id: "l2", title: "别的", payload: "y", scope: { creative: true } }];
  const ctx = { loreList: () => list, onSaveLore: l => { list = l; } };
  assert.deepEqual(JSON.parse(T.lorebatch.read(ctx)[0].text)[0].章, ["聊天线下"]);
  const prev = T.lorebatch.before({}, ctx);
  T.lorebatch.write("all", { text: JSON.stringify({ 条目: ["雾港", "l2"], 盖章: ["创作"], 去章: ["聊天线下"], 夹子: "地图", 启用: false }) }, ctx);
  assert.deepEqual(list[0].scope, { creative: true, chat: false }); assert.equal(list[0].folder, "地图"); assert.equal(list[0].enabled, false);
  assert.equal(list[1].scope.creative, true); assert.equal(list[1].payload, "y", "正文不动");
  assert.throws(() => T.lorebatch.write("all", { text: JSON.stringify({ 条目: ["雾港"], 盖章: ["乱写"] }) }, ctx));
  T.lorebatch.write("all", { text: prev }, ctx);
  assert.equal(list[0].scope, undefined); assert.equal(list[0].folder, undefined); assert.equal(list[0].enabled, true);
});
