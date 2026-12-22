const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
test("论坛回声：告诉他小号叫什么、小号的帖写明、没人回的自己的帖也带", () => {
  const i = app.indexOf("    forumEcho: (() => {"), j = app.indexOf("    periodNote: (() => {", i);
  assert.ok(i > 0 && j > i, "抠不出 forumEcho");
  const seg = app.slice(i, j);
  // 小号身份照写入方：authorType "character_alt"、authorName = altName（forumIdentityFor 那一处）
  assert.ok(app.includes('return { authorType: "character_alt", authorName: m.altName, authorHandle: m.altHandle };'));
  assert.ok(seg.includes('p.authorType === "character_alt" ? "你用小号「"'));
  assert.ok(seg.includes('lines.unshift("你在论坛上还有个小号「" + altName'));
  assert.ok(seg.includes("yourPost(p) + \"「\" + p.title + \"」下，\"") && seg.includes("yourPost(p) + \"「\" + p.title + \"」里你那条"));
  assert.ok(seg.includes('"，还没人回"'));
  assert.ok(!seg.includes('"你发的帖「"') && !seg.includes('"你的帖「" + p.title'));
});
