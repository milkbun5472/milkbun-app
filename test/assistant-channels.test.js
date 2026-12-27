// 秋秋分频道（她 2026-12-23「变成 duet 这种有好几个频道……每个负责不同的方向」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/assistant.js"), "utf8");
function load() {
  const i = src.indexOf("(function () {\n  const useState = React.useState;");
  const j = src.indexOf("// ============================================================\n// 界面：");
  const store = {};
  const sb = { React: { useState: () => [] }, h: () => null, Svg: null,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    loadJSON: (k, d) => { try { return k in store ? JSON.parse(store[k]) : d; } catch (e) { return d; } },
    callAI: async () => "", parseJSONLoose: t => JSON.parse(t), extractJSON: () => ({}), window: {} };
  new Function(...Object.keys(sb), src.slice(i, j))(...Object.values(sb));
  return { A: sb.window.Assistant, store };
}
test("原来那段对话就是「什么都管」，键不变；新频道各存各的；删频道连它的对话一起删", () => {
  const { A, store } = load();
  store.x_assistChat = JSON.stringify([{ role: "me", text: "老的", ts: 1 }]);
  assert.equal(A.loadChat()[0].text, "老的");
  const ch = A.addChannel("", "look");
  assert.equal(ch.name, "美化"); assert.deepEqual(A.loadChat(), []);
  A.saveChat([{ role: "me", text: "新的", ts: 2 }]);
  assert.ok(store["x_assistChat:" + ch.id]); assert.equal(JSON.parse(store.x_assistChat)[0].text, "老的");
  A.switchChannel("main"); assert.equal(A.loadChat()[0].text, "老的");
  assert.equal(A.delChannel("main"), false);
  A.delChannel(ch.id); assert.equal(store["x_assistChat:" + ch.id], undefined);
});
test("快照照方向收：美化只看 CSS 那几格，人设不带；什么都管原样", () => {
  const { A } = load();
  const snap = { 角色: [{ 名字: "甲", id: "c1", 人设: "很长", 聊天窗CSS: "a{}" }], 世界书: [1], 群: [], 自己塞的: 1 };
  const look = A.channelSnap(snap, { dir: "look" });
  assert.deepEqual(look.角色, [{ 名字: "甲", id: "c1", 聊天窗CSS: "a{}" }]);
  assert.equal(look.世界书, undefined); assert.equal(look.自己塞的, 1);
  assert.equal(A.channelSnap(snap, { dir: "all" }), snap);
  assert.equal(A.channelSnap(snap, { dir: "custom" }), snap);
});
test("新加的四个方向：问功能只留名字、生图只看出图那几格", () => {
  const { A } = load();
  ["guide", "offline", "group", "img"].forEach(k => assert.ok(A.CH_DIRS.some(x => x[0] === k), k));
  const snap = { 角色: [{ 名字: "甲", id: "c1", 人设: "长", 出图定妆: "黑发" }], 世界书: [1], 最近报错: ["x"], 攻略: "留着" };
  const g = A.channelSnap(snap, { dir: "guide" });
  assert.deepEqual(g.角色, [{ 名字: "甲", id: "c1" }]); assert.equal(g.世界书, undefined); assert.equal(g.攻略, "留着");
  const im = A.channelSnap(snap, { dir: "img" });
  assert.deepEqual(im.角色, [{ 名字: "甲", id: "c1", 出图定妆: "黑发" }]); assert.deepEqual(im.最近报错, ["x"]);
});
