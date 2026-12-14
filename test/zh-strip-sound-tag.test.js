const fs = require("fs"), assert = require("assert");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/ttsHasSoundTag\(zhReady\)\) zhReady = ttsMarkStrip\(zhReady\)\.trim\(\);/.test(c));
const e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
assert(/const TTS_MARK_TAGS = \[[^\]]*"chuckle"/.test(e), "chuckle 在标签表里");
console.log("ok");
