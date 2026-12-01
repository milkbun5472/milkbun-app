// 群友 2026-12-01：「跟别的频道互动我没开……我只想让和 char 单聊的时候知道这个频道里聊了什么」
//   「跟别的频道互通」关着只挡别的群／频道；在场的人回到自己的单聊、单人线下照样知道
const test = require("node:test"), assert = require("node:assert/strict");
const app = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("关了跟别的频道互通：单聊照样带，别的群不带", () => {
  const a = app.indexOf("  const groupFlowsTo = ("), body = app.slice(a, app.indexOf("\n  };", a) + 4);
  const fn = new Function("gsFor", "groupMaskKey", "maskKeyOf", "return " + body.replace(/^\s*const groupFlowsTo = /, "").replace(/;\s*$/, ""))(() => ({ memoryInterop: true }), () => "", () => "");
  const g = { id: "g", memberIds: ["c1"], chSolo: true };
  assert.equal(fn(g, "c1"), true, "在场的人回到自己单聊要知道");
  assert.equal(fn(g, "c1", true), false, "别的频道不带");
  assert.equal(fn(g, "c2"), false, "不在场的人不知道");
  assert.equal(fn({ ...g, chShareMembers: true }, "c1", true), true, "只给这里的人知道：在场的人去了别的频道也记着");
  assert.match(app, /groupFlowsTo\(g, charId, "excludeGroup" in opts \|\| !!opts\.intoGroup\)/, "群里拼上下文（带 excludeGroup）算流去别的群");
  assert.equal((app.match(/crossRecentFor\(c\.id, \{ surfaces: \[[^\]]*"group"\][^}]*excludeGroup: opts\.groupId/g) || []).length, 2);
});
