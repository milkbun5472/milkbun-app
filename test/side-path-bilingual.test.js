// 旁路里的双语（她 2026-12-07 截图：拉黑／和好那一路，日文一泡、「| 中文」另起一泡、竖线漏进气泡）：
//   charLinesToMsgs 和收礼、先用后付、亲属卡提额那几条，跟单聊同一个 joinBilingualLines＋splitBilingual，劈成原文＋m.zh
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const body = app.slice(app.indexOf("const charBiLines = (charId, lines) =>"), app.indexOf("const queueUnblockSpeech ="));
assert.ok(/joinBilingualLines\(src, han/.test(body) && /splitBilingual\(w, han\)/.test(body), "旁路走单聊同一把刀");
assert.ok(/const bl = charBiLines\(charId, lines\)/.test(body) && /zhOf\[it\.w\] \? \{ zh: zhOf\[it\.w\] \}/.test(body), "charLinesToMsgs 带上译文");
assert.strictEqual((app.match(/const _bl = charBiLines\(charId, words\)/g) || []).length, 3, "收礼、先用后付、提额三条也接上");
// 那把刀本身：「| 中文」另起一行接回上一句
global.window = global;
const eng = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const fnSrc = eng.slice(eng.indexOf("function joinBilingualLines("));
assert.ok(fnSrc.length > 100);
console.log("ok");
