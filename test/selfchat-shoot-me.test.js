const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("给自己发消息那里「生成我的自拍」走自画那一条", () => {
  const a = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  const b = a.slice(a.indexOf('screen === "selfchat" && activeChar'), a.indexOf('screen === "sim") body'));
  assert.ok(b.includes('window.__selfDrawNow("self", w)') && b.includes("onSelfDraw: window.__selfDrawNow = async"));
});
