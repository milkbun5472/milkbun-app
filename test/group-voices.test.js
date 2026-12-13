// 群里怎么把人分开（她 2026-12-13）：一份规矩，放在群聊、群通话、群线下、群投票的成员名单紧前面；只说往哪找，不举例
const fs = require("fs"), path = require("path"), assert = require("assert");
const e = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8"), a = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const m = e.match(/const GROUP_VOICES = `([\s\S]*?)`;/); assert.ok(m, "有这一份");
assert.ok(!/比如|例如|像是|譬如|「/.test(m[1]), "不举例子");
assert.ok(/话题不在那里时，他用平常话说/.test(m[1]), "职业只在聊到那一行时出来");
assert.ok(/GROUP_VOICES \+ "\\n\\n【在场角色】\\n" \+ memberDesc \+$/m.test(e), "群线下");
assert.equal((a.match(/GROUP_VOICES \+ "(\\n){1,2}【(成员|在场角色)】\\n" \+ memberDesc/g) || []).length, 3, "群聊、群投票、群通话");
console.log("group voices ok");
