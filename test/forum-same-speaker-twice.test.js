// 同一个人在一层楼里连着两条：后一条丢掉（群友 2026-12-06）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = s.indexOf("const forumSameAsPrev = "), f = eval("(" + s.slice(i + "const forumSameAsPrev = ".length, s.indexOf(";\n", i)) + ")");
assert.strictEqual(f({ authorId: "c1", authorType: "character_alt" }, { authorId: "c1", authorType: "character_alt" }), true);
assert.strictEqual(f({ authorId: "c1", authorType: "character_alt" }, { authorId: "n2", authorType: "npc" }), false);
assert.strictEqual(f({ authorId: "", authorType: "npc" }, { authorId: "", authorType: "npc" }), false);
assert.strictEqual((s.match(/forumSameAsPrev\(/g) || []).length, 4, "首批楼中楼、插进已有楼层、回她那一批都过它");
assert.strictEqual((s.match(/floorByNum\.set\(tf, \{ \.\.\.floorByNum\.get\(tf\), replies:/g) || []).length, 2, "同一批塞进同一层的看得见前面刚塞的");
console.log("ok forum-same-speaker-twice");
