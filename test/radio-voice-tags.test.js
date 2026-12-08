// 电台写稿也教停顿、声音标签；屏幕上剥掉（她 2026-12-07「全部都加」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/radio.js", "utf8");
assert(/【念出来的语气】" \+ \(typeof VOICE_PAUSE_MARK === "string" \? VOICE_PAUSE_MARK : ""\) \+ \(typeof voiceSoundHint === "function" \? voiceSoundHint\(\) : ""\)/.test(s));
assert(/const tx = v => \(typeof transShow === "function" \? transShow\(unmark\(v\)\) : unmark\(v\)\);/.test(s));
console.log("ok radio-voice-tags");
