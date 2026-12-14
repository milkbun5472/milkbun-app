// 朋友圈能配表情包，她和角色都可以（她 2026-12-09）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), comp = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert.ok(/window\.__momentEmotes = \(\) =>/.test(app), "她那几份表情包递给发朋友圈那一页");
assert.ok(/"data-wk": "moemotebtn"/.test(comp) && /emote: emote \? \{ url: emote\.url, keyword: emote\.keyword \|\| "" \} : null,/.test(comp));
assert.equal((comp.match(/"data-wk": "momemote"/g) || []).length, 2, "朋友圈两处都显示");
assert.ok(/\.\.\.\(emote && emote\.url \? \{ emote: \{ url: String\(emote\.url\)/.test(app), "她发的存下来");
assert.ok(/_momEmSpec/.test(app) && /\.\.\.\(_emHit \? \{ emote: \{ url: _emHit\.url/.test(app), "他发的也能配");
assert.ok(/const momMusicLine = m => \(m && m\.emote && m\.emote\.url \? "（配了一个表情包"/.test(app), "来评论的人知道配了哪张");
console.log("ok");
