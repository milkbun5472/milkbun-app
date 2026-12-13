const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const R = f => fs.readFileSync(__dirname + "/../" + f, "utf8");
const app = R("js/app.js"), comp = R("js/components.js"), html = R("index.html");
test("给自己：就是平常那个聊天框（selfMode），按时间排，画自拍带参考照、画别的不带，不叫模型", () => {
  assert.ok(!/self-chat\.js/.test(html), "不另起一页");
  assert.ok(/if \(onOpenSelfChat && !Array\.isArray\(peekDaily\)\)/.test(comp) && /chatItems\.push\(\{ key: "selfchat"/.test(comp));
  assert.ok(/screen === "selfchat" && activeChar && activeChar\.id === SELF_CHAT_ID\) body = mkThread\(\{/.test(app));
  const seg = app.slice(app.indexOf('screen === "selfchat" && activeChar'), app.indexOf('screen === "biece"'));
  assert.ok(/selfMode: true/.test(seg) && /onReply: extra => \{ const x = String\(extra \|\| ""\)\.trim\(\); if \(x\) pushUser\(SELF_CHAT_ID/.test(seg));
  assert.ok(/const blob = await selfDrawBlob\(kind, what\);/.test(seg));
  const dr = app.slice(app.indexOf("const selfDrawBlob = async"), app.indexOf("const blobToVaultRef"));
  assert.ok(/kind === "self"\) \{ const nm = userName\(profile\); return await castShotBlob\(\[\{ \.\.\.meSubject\(null, nm, null\)/.test(dr));
  assert.ok(/generateSelfieImage\("一张照片：" \+ what \+ "。画面里不要任何文字、水印。", null,/.test(dr));
  assert.ok(/!selfMode \|\| \["voice", "video", "calllog", "transfer", "packet", "ask", "mykin", "pat", "peekphone", "dateinvite", "topics"\]\.indexOf\(key\) < 0/.test(comp));
});
test("给自己里画的那张长按能「只重拍这张图」，照原句原种类再画", () => {
  assert.ok(/if \(m && m\.selfDrawn && m\.role === "user" && !g\.some\(x => x\.indexOf\("reshoot"\) >= 0\)\)/.test(comp));
  assert.ok(/if \(act === "reshoot" && m && m\.selfDrawn\) \{ selfRedraw\(threadKey, idx\); return; \}/.test(app));
  assert.ok(/const selfRedraw = async \(threadKey, idx\) =>/.test(app) && /selfDrawBlob\(m\.selfDrawn,/.test(app));
});
