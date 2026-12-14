const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), l = fs.readFileSync(__dirname + "/../js/chat-longshot.js", "utf8"), e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
assert(/if \(_vbi && typeof unwrapVoiceJson === "function"\)/.test(a) && /if \(_gvbi && typeof unwrapVoiceJson === "function"\)/.test(a), "劈开后再拆");
assert(/k === "voice" && typeof g\.unwrapVoiceJson === "function"/.test(l), "存图也拆");
const un = new Function(e.match(/function unwrapVoiceJson[\s\S]*?\n\}/)[0] + "; return unwrapVoiceJson;")();
assert.strictEqual(un('{"voice":" 반전이야? 이 목소리가 더 좋아?","emo":"happy"}').voice.trim(), "반전이야? 이 목소리가 더 좋아?");
console.log("ok");
