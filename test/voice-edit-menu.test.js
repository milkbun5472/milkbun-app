// 群友 2026-10-20：「许愿一个可以改单句语音回复的功能」——语音长按也有「编辑」
const assert = require("node:assert/strict");
const src = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "components.js"), "utf8");
const fn = src.slice(src.indexOf("function menuItemsForKind("), src.indexOf("// 编辑消息弹层"));
const menu = new Function("const msgSaveRef = () => null;\n" + fn + "; return menuItemsForKind;")();
const v = menu({ kind: "voice", role: "assistant", content: "嗯" }, true).flat();
assert.ok(v.includes("edit"), "语音没有编辑");
assert.ok(v.includes("copy") && v.includes("del"));
assert.ok(v.includes("reroll"), "TA 的语音能重 Roll");
assert.ok(!menu({ kind: "voice", role: "user", content: "嗯" }, true).flat().includes("reroll"), "她自己的语音不给重 Roll");
// 合成读的就是 m.content：改了字再点就照新字念，不用另外清缓存
assert.match(src, /await (?:ttsSpeak|ttsPlayStream)\((?:aud, )?vText, speaker\.voiceId/);   // 2026-11-24 起长的边放边合成，走 ttsPlayStream
console.log("ok");
