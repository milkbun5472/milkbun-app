// 第一次跟他说话之前的日子，日记永远不写（她 2026-12-04「前一天的日记也不要生成 ever」）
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
assert(/if \(!char\.npc && beforeFirstTalk\(charId, targetTs\)\) \{ if \(opts\.manual\) toast/.test(app), "拦在写日记的入口，自动、补写、补齐都过这里");
assert(/!diaryWroteFor\(charId, d\.getTime\(\)\) && !beforeFirstTalk\(charId, d\.getTime\(\)\)/.test(app), "补齐单子里不列");
console.log("ok");
