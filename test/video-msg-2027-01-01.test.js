const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("视频消息：卡片、她发（单聊和群聊「+」里的视频）", () => {
  assert.ok(cp.includes("function VideoCard(") && cp.includes("function VideoCompose("));
  assert.strictEqual(cp.split('["vidmsg", "视频", "camcorder"]').length - 1, 2);
  assert.ok(cp.includes("h(VideoCard, { m: m, mine: isU, spk: character, tp") && cp.includes("h(VideoCard, { m: m, mine: isU, spk: c, tp"));
  assert.ok(cp.includes('h(VideoCompose, { t, onSend: sendRich, onClose: () => setVidOpen(false) })') && cp.includes('h(VideoCompose, { t, onSend: sendRich, onClose: () => setGVidOpen(false) })'));
});
test("TA 发视频：提示词、解析落聊天、上下文，单聊和群聊都有；念不念自己选，封面要配生图", () => {
  assert.ok(app.includes("digitalPhotoHint + vidHint + listenHint") && app.includes("gSelfieHint + gVidHint + gNudgeHint"));
  assert.ok(app.includes('if (parsed.video && typeof parsed.video === "object"') && app.includes('if (item.video && typeof item.video === "object"'));
  assert.ok(app.includes('m.kind === "video" ? (m.role === "user"') && app.includes(': m.kind === "video" ? "[发来一段视频] 画面：'));
  const vc = cp.slice(cp.indexOf("function VideoCard("), cp.indexOf("function VideoCompose("));
  assert.ok(vc.includes("useState(false)") && vc.includes('"videospeak"') && vc.includes("imgApiReady()") && vc.includes("window.__vidPatch"));
  assert.ok(app.includes("window.__vidPatch = (ts, patch) =>"));
});
test("照片入口也能挑真视频，走 sendVideoAsPhoto", () => {
  assert.ok(cp.includes('accept: onVideo ? "image/*,video/*" : "image/*"') && cp.split('sendVideoAsPhoto(f, sendRich, "').length - 1 >= 4);
});
test("视频卡的美化挂点都在，挂点清单里也写了", () => {
  const ts = fs.readFileSync(path.join(__dirname, "..", "js", "theme-studio.js"), "utf8");
  for (const k of ["videocard", "videoframe", "videoplay", "videoplaying", "videoline", "videotrack", "videoprogress", "videodur", "videofoot", "videolabel", "videospeak", "videocover", "videocompose", "videodurpick", "videosend"]) {
    assert.ok(cp.includes('"data-wk": "' + k + '"'), "组件里没有 " + k);
    assert.ok(ts.includes('["' + k + '",'), "清单里没有 " + k);
  }
});
