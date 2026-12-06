// 论坛首批回帖：每批掷一个刚好在逛的角色，长世界观下角色不至于全缺席（群友 2026-12-06）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/const forumDropIn = pool =>/.test(s));
assert(/\+ forumDropIn\(poolChars\)/.test(s));
console.log("ok forum-char-dropin");
