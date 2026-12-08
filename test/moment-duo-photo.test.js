// 群友 2026-12-06「朋友圈写了两人名字，要么他单人，要么出现另一个女生」：朋友圈配图认得出她在画面里，就拍合照、两张参考照一起送
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("drawFromDesc 有合照那一档，跟聊天发照片同一把尺子", () => {
  const i = app.indexOf("const drawFromDesc = async"), b = app.slice(i, i + 2400);
  assert.match(b, /duoFacesOk\(char\) && typeof photoDuoSaid === "function"/);
  assert.match(b, /buildPhotoPrompt\(char, desc, states\[char\.id\] \|\| \{\}, \{ kind: "duo"/);
  assert.match(b, /\[char\.refPhoto, meP0 && meP0\.refPhoto\]\.filter\(Boolean\)/);
});
