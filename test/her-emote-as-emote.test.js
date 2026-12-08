// 她发表情包，TA 别每次都去解读那张图（她 2026-12-08「为啥我发表情包他们一定要提一嘴它的意思」）：
//   「[表情] xx」里那段字只是图名；单聊、群聊都吃 ONLINE_CHAT_RULE_V2 这一份
const assert = require("assert"), fs = require("fs"), path = require("path");
const eng = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const rule = eng.slice(eng.indexOf("const ONLINE_CHAT_RULE_V2 = `"), eng.indexOf("`;", eng.indexOf("const ONLINE_CHAT_RULE_V2 = `")));
assert.ok(/【她发来的表情包】/.test(rule) && /是这张图在她包里的名字，不是她打出来的话/.test(rule) && /表情包是她说话的语气/.test(rule) && !/笑一声或者回一张/.test(rule), "写在线上那一份里");
assert.ok(/const groupOnlineRuntime = ONLINE_CHAT_RULE_V2\.replace/.test(app), "群聊也吃同一份");
console.log("ok");
