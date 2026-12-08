// 更新前就写好、排着队的楼中楼开机照新规矩收一遍（群友 2026-12-06）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = s.indexOf("已经落下的楼中楼也照新规矩收一遍"), b = s.slice(i, i + 1200);
assert(i > 0);
assert(/forumReplyBody\(r\.content\)/.test(b), "去掉开头的回N楼");
assert(/forumMixName\(names,/.test(b), "网友xxxx 换成拼的名字");
console.log("ok forum-old-replies-tidy");
