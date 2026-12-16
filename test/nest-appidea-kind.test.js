// 小窝「查手机」一格（她 2026-12-15）：应用商店的 app 点子只传三格字，带回去照自己的 TA 生成
const fs = require("fs"), path = require("path"), assert = require("assert");
const nest = fs.readFileSync(path.join(__dirname, "../js/nest.js"), "utf8");
const pc = fs.readFileSync(path.join(__dirname, "../js/phone-custom.js"), "utf8");
assert.ok(/key: "appidea", zh: "查手机"/.test(nest), "KINDS 里有查手机");
assert.ok(/if \(kind === "appidea"\) \{\s*const d = appIdeaOf\(payload\); try \{ localStorage\.setItem\(APPIDEA_KEY/.test(nest), "导入记在这台手机上");
assert.ok(/JSON\.stringify\(\{ name: n\.slice\(0, 12\), desc: d\.slice\(0, 200\), want:/.test(nest), "上传只打三格字");
assert.ok(/kind !== "topic" && kind !== "appidea"\) \{ try \{ payload = await shrinkImages/.test(nest), "不走压图");
assert.ok(/"data-wk": "phonestoreidea"/.test(pc) && /localStorage\.removeItem\(IDEA_KEY\)/.test(pc), "商店顶上接点子，用了就清");
assert.ok(/__nestPending = \{ kind: "appidea", title: S\(x\.name\), text: S\(x\.desc\), want: S\(x\.want\) \}/.test(pc), "传到小窝只带三格字");
assert.ok(!/ui: x\.ui|data: x\.data/.test(pc.slice(pc.indexOf("const share = "), pc.indexOf("const share = ") + 300)), "界面不带");
console.log("nest-appidea-kind ok");
