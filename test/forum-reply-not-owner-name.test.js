// 楼中楼路人撞层主名字：换名，不顶着层主的号说话（群友 2026-12-06）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = s.indexOf("const buildForumFloorRaw"), b = s.slice(i, i + 9000);
assert(/rn = forumGuestOf\(\{[^}]*\}, idx \+ ":reply:not-owner"\)/.test(b));
console.log("ok forum-reply-not-owner-name");
