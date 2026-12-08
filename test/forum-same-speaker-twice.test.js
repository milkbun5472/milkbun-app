// 同一个人在一层楼里连着两条：后一条丢掉（群友 2026-12-06）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const grab = n => { const i = s.indexOf("const " + n + " = "); return s.slice(i, s.indexOf(";\n", i) + 2).replace(/^const /, "var "); };
eval(grab("forumReplyTo") + grab("forumSameAsPrev")); const f = forumSameAsPrev;
assert.strictEqual(f({ authorId: "c1", authorType: "character_alt" }, { authorId: "c1", authorType: "character_alt" }), true);
assert.strictEqual(f({ authorId: "c1", authorType: "character_alt" }, { authorId: "n2", authorType: "npc" }), false);
assert.strictEqual(f({ authorId: "", authorType: "npc" }, { authorId: "", authorType: "npc" }), false);
assert.strictEqual((s.match(/forumSameAsPrev\(/g) || []).length, 3, "首批楼中楼、插进已有楼层、回她那一批都过它");
assert.strictEqual((s.match(/floorByNum\.set\(tf, \{ \.\.\.floorByNum\.get\(tf\), replies:/g) || []).length, 2, "同一批塞进同一层的看得见前面刚塞的");
assert.strictEqual(f({ authorId: "c1", authorType: "a", _to: "蓝笔批注" }, { authorId: "c1", authorType: "a", _to: "野生脆脆角" }), false, "回两个不同的人：都留");
assert.strictEqual(f({ authorId: "c1", authorType: "a", toName: "蓝笔批注" }, { authorId: "c1", authorType: "a", _to: "@蓝笔批注" }), true, "回同一个人：丢后一条");
console.log("ok forum-same-speaker-twice");
