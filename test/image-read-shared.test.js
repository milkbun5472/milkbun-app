// 读图收成一处（她 2026-11-29「做公共的跟聊天读图一起」）：取图 imageRefToDataUrl、挑图 freshImageDataUrls
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
test("取图只此一处：data:／iv_／img_ 都认", () => {
  const eng = R("engine.js");
  assert.match(eng, /async function imageRefToDataUrl\(ref\)/);
  assert.match(eng, /async function freshImageDataUrls\(list, refsOf, isReply, onDropped\)/);
  assert.match(eng, /const u = await imageRefToDataUrl\(ref\); if \(u\) imageDataUrls\.push\(u\);/);
});
test("群聊、线下、群线下、联机都走公共那一处，不再各写一份", () => {
  const app = R("app.js");
  assert.equal((app.match(/await freshImageDataUrls\(/g) || []).length, 3);
  assert.ok(!/imgVaultFetchBlob\(ref\); if \(blob\) (off|gOff)ImageDataUrls/.test(app));
  const nr = R("netroom.js");
  assert.match(nr, /freshImageDataUrls\(/);
  assert.match(nr, /runProbe\(p, ctx, \{ voice: true, tag: "netroom", images,/);
  assert.match(nr, /imageDataUrls: images/);
});
