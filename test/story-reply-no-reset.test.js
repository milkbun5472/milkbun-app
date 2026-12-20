const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("回限时动态不清主动消息的进度（不算刚聊过、不清条子）", () => {
  const a = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.ok(a.includes('pChat(c.id, p => [...p, { role: "user", storyReply: true, content: tx,'));
  assert.ok(a.includes("if (ms[i] && !ms[i].storyReply) return ms[i].ts || 0;"));
  assert.ok(a.includes('m.kind === "system" || m.storyReply) continue;'));
});
