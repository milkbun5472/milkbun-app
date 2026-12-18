const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("她自己「生成我的自拍」那张也能「只重拍这张图」（单聊、群聊）", () => {
  const cm = rd("js/components.js"), app = rd("js/app.js");
  assert.ok(/if \(k === "selfie" && m\.role === "user" && m\.sid\) return \[\["fav", "shike"\], m\.pending \? \[\] : \["reshoot"\]/.test(cm));
  assert.strictEqual((app.match(/\(m\.role !== "assistant" && m\.role !== "user"\) \|\| m\.pending \|\| !m\.sid\) return;/g) || []).length, 2);
  assert.ok(/const spk = m\.role === "user" \? \{ id: "me" \} :/.test(app));
});
