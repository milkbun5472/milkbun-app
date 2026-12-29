// 群友 2026-12-29：模型回了「[image](<https://…jpg>)」原样摆进气泡
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const e = R("js/engine.js"), app = R("js/app.js");
const i = e.indexOf("const MD_IMG_RE"), j = e.indexOf("function pullPhotoMarker(words)");
const pull = new Function(e.slice(i, j) + "; return pullMdImages;")();
test("markdown 图片链接摘出来当照片，正文里不留", () => {
  const r = pull(["!", "[image](<https://video.gemini429.com/assets/assets/25e0.jpg>)"]);
  assert.deepEqual(r.words, ["!"]);
  assert.deepEqual(r.urls, ["https://video.gemini429.com/assets/assets/25e0.jpg"]);
  const r2 = pull(["给你看 ![](https://x.com/a.png) 好看吗"]);
  assert.deepEqual(r2.words, ["给你看  好看吗"]);
  assert.equal(r2.urls.length, 1);
});
test("普通链接不动", () => {
  const r = pull(["看这个 [文章](https://x.com/post)"]);
  assert.deepEqual(r.words, ["看这个 [文章](https://x.com/post)"]);
  assert.equal(r.urls.length, 0);
});
test("单聊接上了：摘出来的发成照片", () => {
  assert.match(app, /const _mi = pullMdImages\(words\)/);
  assert.match(app, /role: "assistant", kind: "photo", imageRef: ref, content: "\[照片\]"/);
});
