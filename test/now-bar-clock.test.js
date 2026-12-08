// 聊天顶上 NOW 那一格显示他那边此刻几点，照他那只钟（她 2026-12-08）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/const schedNowShowFor = char =>/.test(s) && /characterFrame\(char, Date\.now\(\)\)\.minute/.test(s));
assert.strictEqual((s.match(/\? schedNowShowFor\(/g) || []).length, 2, "单聊、线下那一格都换成此刻几点");
console.log("ok now-bar-clock");
