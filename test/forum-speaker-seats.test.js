// 论坛身份只认座位（她 2026-12-06「就不能一劳永逸吗」）：四处出楼都走 forumSpeaker，名字撞层主/楼主的路人换名
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const body = n => { const i = s.indexOf("const " + n + " = "); assert(i > 0, n); return s.slice(i, s.indexOf("\n  };", i)); };
assert(/forumSpeaker\(/.test(body("buildForumFloorRaw")), "首批／再刷的楼和楼中楼");
assert(/forumSpeaker\(/.test(body("buildForumReplyObjBase")), "插进已有楼层的楼中楼");
assert(/const who = forumSpeaker\(x, \{ post, floor: respSeat/.test(s), "回她那一批");
const sp = body("forumSpeaker");
assert(/":not-seat"/.test(sp), "撞座位名的路人换名"); assert(/if \(!mix\) return null;/.test(sp) && /forumMixName\(/.test(sp), "没名字的路人从这层的名字里拼，不落代码名");
assert(!/looksOwner/.test(s), "不再按名字猜层主");
console.log("ok forum-speaker-seats");
