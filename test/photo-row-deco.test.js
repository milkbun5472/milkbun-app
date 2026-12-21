const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("单聊照片、文件、天气卡那几行也挂 cardrow，头像框照样套得上", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  assert.ok(c.includes('"data-wk": "cardrow", "data-me": mine ? "1" : "0", "data-kind": "photo"'));
  assert.ok(c.includes('"data-wk": "cardrow", "data-me": fMine ? "1" : "0"') && c.includes('"data-kind": "weathercard"'));
});
test("群聊照片那一行也挂 cardrow、用 mAvatar／gMeAvEl，头像框套得上", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  assert.ok(c.includes('"data-wk": "cardrow", "data-sid": (!pMine && m.senderId) || undefined, "data-me": pMine ? "1" : "0", "data-kind": "photo"'));
  assert.ok(c.includes("!pMine && pCh ? mAvatar(pCh, 36) : null,") && c.includes("pMine ? gMeAvEl(36, 10) : null);"));
});
