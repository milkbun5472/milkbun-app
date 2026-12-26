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
