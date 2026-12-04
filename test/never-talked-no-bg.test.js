// 还没跟他说过一句话，后台什么都不替他动（群友 2026-12-04）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/!shelvedChar\(charId\) && !neverTalked\(charId\) &&/.test(app), "挂在后台总闸上");
const i = app.indexOf("const neverTalked = id => {"); const body = app.slice(i, app.indexOf("\n  };\n", i) + 5);
const mk = (chars, chats, offs, groups, gchats, dias) => new Function("characters", "chatsRef", "offlinesRef", "groupsRef", "groupChatsRef", "diariesRef", body + "; return neverTalked;")(chars, { current: chats }, { current: offs }, { current: groups }, { current: gchats }, { current: dias || {} });
const C = [{ id: "a" }, { id: "n", npc: true }];
assert.equal(mk(C, {}, {}, [], {})("a"), true, "一句没聊");
assert.equal(mk(C, { a: [{ role: "assistant" }] }, {}, [], {})("a"), true, "只有他主动发的也不算聊过");
assert.equal(mk(C, { a: [{ role: "user" }] }, {}, [], {})("a"), false, "单聊说过");
assert.equal(mk(C, {}, { a: [{ msgs: [{ role: "user" }] }] }, [], {})("a"), false, "线下说过");
assert.equal(mk(C, {}, {}, [{ id: "g", memberIds: ["a"] }], { g: [{ role: "user" }] })("a"), false, "他在的群里说过");
assert.equal(mk(C, {}, {}, [], {})("n"), false, "配角不归这条");
assert.equal(mk(C, {}, {}, [], {}, { a: [{ ts: 1 }] })("a"), false, "聊天清过但写过日记的老人不算没聊过");
assert.ok(/neverTalked\(charId\) \? "你还没跟 TA 说过一句话/.test(app), "停着的原因说给人听");
console.log("ok");
