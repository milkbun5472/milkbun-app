const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("给自己「生成我的自拍」走完整那条：drawChatSelfie 里认「给自己」不再先读 profile", () => {
  const a = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  const b = a.slice(a.indexOf("const drawChatSelfie = async"), a.indexOf("const drawChatSelfie = async") + 1500);
  assert.ok(b.includes('name: userName(profileFor(charId)), persona: "", isSelf: true'));
  const line = b.split("\n").find(l => l.includes("const realChar = "));
  assert.ok(line && !line.includes("userName(profile)"), "这一句在 const profile 之前，不许读 profile");
  const sc = a.slice(a.indexOf('screen === "selfchat" && activeChar'), a.indexOf('screen === "sim") body'));
  assert.ok(!sc.includes("window.__selfDrawNow(\"self\", w)"), "不再绕路");
});
test("给自己的照片面板不显示「叫 TA 拍」", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  assert.ok(c.includes('...(selfMode ? [] : [["ask", "叫 TA 拍"]])'));
});
