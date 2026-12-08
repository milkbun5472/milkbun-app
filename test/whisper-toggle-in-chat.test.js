// 「谁会自己动 → 悄悄话」关了，聊天里也不再顺手留（她 2026-12-08「我不给他主动发，他还是会发悄悄话」）
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
assert.ok(/const whisperOk = isCouple && !!\(window\.AutoRefreshPolicy && window\.AutoRefreshPolicy\.enabled\(autoRefreshRef\.current, "whisper", charId\)\);/.test(app), "看悄悄话那个开关");
assert.ok(/if \(whisperOk\) ambientBits\.push\("给 Ta 留一句悄悄话/.test(app) && /if \(whisperOk\) openCaps\.push\("whisper"\);/.test(app), "关了就不给这一格");
assert.ok(/couples\[charId\]\.status === "together" && whisperOk\) \{/.test(app), "填了也不落");
console.log("ok");
