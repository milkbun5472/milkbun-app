// 群友 Arlota 2026-12-26：锁屏通知和进聊天看到的不是同一段。
// 被另一个窗口顶下来、停写的那一份，后台照样调模型、弹通知，却一个字都不存。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");

test("停写的那一份不发调用", () => {
  const e = R("js/engine.js");
  const i = e.indexOf("async function callAI(p, system, messages, opts) {");
  assert.match(e.slice(i, i + 600), /qqFrozen\(\)\) throw/);
});
test("停写的那一份不弹通知", () => {
  const n = R("js/notify.js");
  const i = n.indexOf("async function push(opts)");
  assert.match(n.slice(i, i + 400), /if \(window\.__qqFrozen\) return false;/);
});

// 只开一份也会：聊天整份只异步写 IDB，iOS 一切后台就冻住页面，通知弹了、那一笔没落
function loadTail(visible) {
  const e = R("js/engine.js");
  const i = e.indexOf("const CHAT_TAIL_MS"), j = e.indexOf("function loadJSON(k, fb)");
  const store = new Map(), writes = [];
  const lsRaw = { get: k => store.has(k) ? store.get(k) : null, set: (k, v) => store.set(k, v), del: k => store.delete(k) };
  const doc = { visibilityState: visible ? "visible" : "hidden" };
  const f = new Function("lsRaw", "document", "txtWrite", e.slice(i, j) + "; return { chatTailNote, chatTailDone, chatTailMerge };");
  return { api: f(lsRaw, doc, (k, s) => writes.push([k, s])), store, writes, doc };
}
test("后台写的那几条记进小账，开机补回聊天", () => {
  const t = loadTail(false), now = Date.now();
  const old = [{ role: "user", content: "在吗", ts: now - 60000 }];
  const full = old.concat([{ role: "assistant", content: "随时听候差遣", ts: now }]);
  t.api.chatTailNote("x_chat:a", JSON.stringify(full));
  const got = t.api.chatTailMerge("x_chat:a", old);
  assert.equal(got.length, 2);
  assert.equal(got[1].content, "随时听候差遣");
  assert.equal(t.writes.length, 1, "补回来以后要存回去");
  assert.equal(t.store.size, 0, "用过就撤");
});
test("那一笔落了就撤；前台不记；聊天里都有就不动", () => {
  const t = loadTail(false), now = Date.now();
  const full = JSON.stringify([{ role: "assistant", content: "x", ts: now }]);
  t.api.chatTailNote("x_chat:a", full); t.api.chatTailDone("x_chat:a", full);
  assert.equal(t.store.size, 0);
  t.api.chatTailNote("x_chat:a", full);
  const same = JSON.parse(full);
  assert.equal(t.api.chatTailMerge("x_chat:a", same), same);
  assert.equal(t.writes.length, 0);
  const v = loadTail(true); v.api.chatTailNote("x_chat:a", full); assert.equal(v.store.size, 0);
});
