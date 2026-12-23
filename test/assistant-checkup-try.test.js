// 秋秋：体检、先看看（试穿）、一键全部应用（她 2026-12-23「123可以」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/assistant.js"), "utf8");
function load(extra) {
  const i = src.indexOf("(function () {\n  const useState = React.useState;");
  const j = src.indexOf("// ============================================================\n// 界面：");
  const store = {};
  const sb = Object.assign({ React: { useState: () => [] }, h: () => null, Svg: null,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    loadJSON: (k, d) => { try { return k in store ? JSON.parse(store[k]) : d; } catch (e) { return d; } },
    callAI: async () => "", parseJSONLoose: t => JSON.parse(t), extractJSON: () => ({}), window: {} }, extra || {});
  new Function(...Object.keys(sb), src.slice(i, j))(...Object.values(sb));
  return { A: sb.window.Assistant, store };
}
test("体检：查得出没配 API、图像 API、空人设、没盖章／绑了不在的人的世界书；没毛病就是空的", () => {
  const { A } = load({ imgApiReady: () => false });
  const lore = [{ id: "l1", title: "没章", scope: { chat: false } }, { id: "l2", title: "孤儿", charIds: ["gone"] }, { id: "l3", title: "好的" }];
  const out = A.checkup({ characters: [{ id: "c1", name: "甲", persona: "" }], allChars: [{ id: "c1" }], loreList: () => lore });
  const all = out.join("\n");
  assert.match(all, /文字 API 还没配/); assert.match(all, /图像 API 没配好/); assert.match(all, /人设是空的.*甲/);
  assert.match(all, /一枚章都没盖.*没章/); assert.match(all, /绑的人都已经不在了.*孤儿/); assert.ok(!/好的/.test(all));
  const { A: A2 } = load({ imgApiReady: () => true });
  assert.deepEqual(A2.checkup({ active: { id: "a" }, apiProfiles: [{ id: "a" }], characters: [{ id: "c1", name: "甲", persona: "有" }], loreList: () => [] }).filter(x => !/API/.test(x)), []);
});
test("试穿记在存档里、只认美化那几种；界面：先看看、放弃＝撤回、全部应用", () => {
  const { A } = load();
  A.setTry({ pid: "p1", title: "x" }); assert.equal(A.getTry().pid, "p1"); A.setTry(null); assert.equal(A.getTry(), null);
  assert.ok(A.TRY_OK.chatcss && A.TRY_OK.statetpl && !A.TRY_OK.persona && !A.TRY_OK.memory);
  assert.ok(src.includes('"data-part": "try", onClick: props.onTry') && src.includes('"data-wk": "qqapplyall", onClick: () => C.applyAll(m)'));
  assert.ok(src.includes("if (e) A.undo(e.uid, ctx); A.markPatch(tr.pid, \"\"); A.setTry(null);"));
  assert.ok(src.includes("if (!cfg.ballOn) return h(TryBar, { C: C });"), "小球关了试穿那条也得在");
});
