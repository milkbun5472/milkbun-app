// 楼中楼正文开头的「回13楼：」「回复 @谁：」去掉（群友 2026-12-06）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = s.indexOf("const forumReplyBody = "), f = eval("(" + s.slice(i + "const forumReplyBody = ".length, s.indexOf(";\n", i)) + ")");
assert.strictEqual(f("回13楼：周末加不加班"), "周末加不加班");
assert.strictEqual(f("回复 @沙发不是我的：哈哈"), "哈哈");
assert.strictEqual(f("回@层主: 嗯"), "嗯");
assert.strictEqual(f("回复层主：好"), "好");
assert.strictEqual(f("回头看：真不错"), "回头看：真不错");
assert.strictEqual(f("我说：好的呀"), "我说：好的呀");
assert.strictEqual((s.match(/content: forumReplyBody\(/g) || []).length, 4, "楼中楼落地的四处都过它");
console.log("ok forum-reply-body-prefix");
