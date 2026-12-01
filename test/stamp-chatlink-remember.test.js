// 她 2026-12-01「那就俩开关吧」：集邮社「聊天时知道」和「记进记忆」分开
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8"), ui = fs.readFileSync(path.join(__dirname, "../js/stamp-duel-ui.js"), "utf8");
test("集邮社写记忆只看 remember，不看 know", () => {
  assert.equal((app.match(/StampChatLink\.of\(char\.id\)\.remember\) try \{ addMemEntry/g) || []).length, 6);
  assert.ok(!/StampChatLink\.of\(char\.id\)\.know\) try \{ addMemEntry/.test(app));
});
test("没单独设过 remember 的跟 know 走；设过就各管各", () => {
  const a = ui.indexOf("const ChatLink = {"), b = ui.indexOf("    // 只写跟 TA 本人有关的", a);
  let store = {};
  const CL = new Function("ld", "sv", "LINK_KEY", ui.slice(a, b) + "};\nreturn ChatLink;")(() => store, (k, v) => { store = v; }, "x");
  store = { c1: { know: true } };
  assert.equal(CL.of("c1").remember, true, "老用户开着知道的，记忆照旧");
  CL.set("c1", "remember", false);
  assert.equal(CL.of("c1").remember, false); assert.equal(CL.of("c1").know, true);
  CL.set("c2", "know", true);
  assert.equal(CL.of("c2").remember, false, "新开知道的不自动记");
  assert.match(ui, /rowOf\(c, "remember", "记进记忆"/);
});
