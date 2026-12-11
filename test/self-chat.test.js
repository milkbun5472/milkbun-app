const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const R = f => fs.readFileSync(__dirname + "/../" + f, "utf8");
const sc = R("js/self-chat.js"), app = R("js/app.js"), comp = R("js/components.js"), html = R("index.html");
test("给自己：列表最上面一行（翻手机时不摆）、整页、画自拍带参考照、画别的不带", () => {
  assert.ok(/js\/self-chat\.js\?v=/.test(html));
  assert.ok(/if \(onOpenSelfChat && !Array\.isArray\(peekDaily\)\)/.test(comp) && /chatItems\.push\(\{ key: "selfchat"/.test(comp), "跟别的聊天一起按时间排");
  assert.ok(/onOpenSelfChat: \(\) => setScreen\("selfchat"\)/.test(app));
  assert.ok(/kind === "self"\) \{ const nm = userName\(profile\); return await castShotBlob\(\[\{ \.\.\.meSubject\(null, nm, null\)/.test(app));
  assert.ok(/generateSelfieImage\("一张照片：" \+ what \+ "。画面里不要任何文字、水印。", null,/.test(app));
  assert.ok(/const KEY = "x_selfChat"/.test(sc) && /saveJSON\(KEY/.test(sc) && !/localStorage/.test(sc));
});
