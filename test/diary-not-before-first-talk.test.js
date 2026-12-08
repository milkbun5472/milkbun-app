// 第一次跟他说话之前的日子，自动写的永远不写；补漏单子照列（她 2026-12-04）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = app.indexOf("const firstTalkTs = id => {"), j = app.indexOf("\n  const neverTalked", i);
const mk = (chats, dias) => new Function("chatsRef", "offlinesRef", "groupsRef", "groupChatsRef", "diariesRef", app.slice(i, j) + "; return beforeFirstTalk;")({ current: chats }, { current: {} }, { current: [] }, { current: {} }, { current: dias || {} });
const D = 86400000, today = new Date(); today.setHours(12, 0, 0, 0); const T = today.getTime();
let b = mk({ a: [{ role: "user", ts: T }] });
assert.equal(b("a", T - D), true, "今天才第一次说话：昨天不写");
assert.equal(b("a", T), false, "今天照写");
assert.equal(mk({})("a", T - D), true, "一句没说过：哪天都不写");
assert.equal(mk({ a: [{ role: "user", ts: T }] }, { a: [{ ts: T - 10 * D }] })("a", T - 3 * D), false, "聊天清过的老人：写过日记的最早那天起照写");
assert(/if \(diaryWroteFor\(c\.id, targetTs\)\) continue;[^]{0,200}if \(beforeFirstTalk\(c\.id, targetTs\)\) continue;/.test(app), "每天自动写的那条拦住");
assert(!/!beforeFirstTalk\(charId, d\.getTime\(\)\)/.test(app) && !/char\.npc && beforeFirstTalk/.test(app), "补漏单子照列，她点了照写");
console.log("ok");
