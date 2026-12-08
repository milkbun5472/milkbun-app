// 切在某个世界里点「请TA们发帖」：只请这个世界的人（群友 2026-12-08）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/!isBody\(c\.id\) && \(_cw === "\*" \|\| charWorldOf\(c\.id\) === _cw\)\);/.test(s));
assert(/这个世界里没有在逛论坛的 char——去论坛设置，把角色换进这个世界/.test(s));
console.log("ok forum-char-posts-world");
