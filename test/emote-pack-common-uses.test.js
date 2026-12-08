// 表情包：名字不撞、意思可以重来；每套掷几种常用用处，不再越画越偏（她 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(!/const EMOTE_USES = \[/.test(s) && /const emoteUseRoll = \(\) =>/.test(s), "只掷轴（情绪、强度、谁先发），不掷现成的意思");
assert(/情绪 " \+ r\(-5, 5\)/.test(s) && /强度 " \+ r\(0, 10\)/.test(s));
assert.strictEqual((s.match(/emoteAskLine\(_have, /g) || []).length, 2, "他的九宫格、她的九宫格都走这一句");
assert(!/名字和意思都别再重复/.test(s));
assert(!/比如「翻白眼」「偷笑」「委屈」/.test(s), "不给内容示范");
console.log("ok emote-pack-common-uses");
