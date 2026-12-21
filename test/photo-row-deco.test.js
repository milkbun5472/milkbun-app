const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("单聊照片、文件、天气卡那几行也挂 cardrow，头像框照样套得上", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  assert.ok(c.includes('const PHOTO_SKIN') && c.includes('m.kind === "photo" ? h(PhotoCard'));
  assert.ok(c.includes('"data-wk": "cardrow", "data-me": fMine ? "1" : "0"') && c.includes('"data-kind": "weathercard"'));
});
test("照片走普通消息那一行（单聊、群聊都是），头像框、主题跟文字一样", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  assert.ok(c.includes('m.kind === "photo" && !m.recalled ? h(PhotoCard'));
  assert.ok(!c.includes('"data-kind": "photo"'));
});
