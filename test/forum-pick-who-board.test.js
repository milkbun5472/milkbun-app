// 论坛：吧里能指定谁来发；「让 TA 发一条」先挑吧，不写死日常吧（群友 2026-12-15）
const fs = require("fs"), path = require("path"), assert = require("assert");
const ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8"), app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
assert.ok(!/onGenCharPost\(c, "日常吧"\)/.test(ui), "不写死日常吧");
assert.ok(/"data-wk": "fogencharpost", onClick: \(\) => setBoardPick\(c\)/.test(ui), "主页那颗先挑吧");
assert.ok(/onGenCharPost\(c, b\)/.test(ui), "挑了哪个吧发哪个吧");
assert.ok(/\["指定谁来发"/.test(ui) && /onGenCharPosts\(tab, ids\)/.test(ui), "吧里能指定人");
assert.ok(/const genForumCharPosts = async \(tab, ids\) =>/.test(app) && /pool\.filter\(c => ids\.indexOf\(c\.id\) >= 0\)/.test(app), "按勾的人请");
assert.ok(/function ForumBatchStepper\(\)/.test(ui) && /saveJSON\("x_forumCharBatch", x\)/.test(ui) && /loadJSON\("x_forumCharBatch", FORUM_CHAR_BATCH\)/.test(app), "一次请几个能自己调");
console.log("forum pick who/board ok");
