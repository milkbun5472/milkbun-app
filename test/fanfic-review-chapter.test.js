// 书评评的是正在读的那一章，不是永远第一章开头（群里 2026-12-08）
const fs = require("fs"); const assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/fanfic-core.js", "utf8");
const src = s.match(/  function ficReviewExcerpt[\s\S]*?\n  }\n/)[0];
const ex = new Function(src + "return ficReviewExcerpt;")();
const fic = { chapters: [{ content: "一章正文", endHook: "雨夜分手" }, { content: "二章正文", endHook: "重逢" }, { content: "三章正文" }] };
const r = ex(fic, 2, 100);
assert.strictEqual(r.text, "三章正文"); assert.ok(r.label.includes("第3章"));
assert.ok(r.prior.includes("雨夜分手") && r.prior.includes("重逢"));
assert.strictEqual(ex(fic, null, 100).text, "三章正文");
assert.strictEqual(ex({ body: "短篇" }, 0, 100).text, "短篇");
assert.ok(!/\(\(fic\.chapters \|\| \[\]\)\[0\] \|\| \{\}\)\.content/.test(s), "书评、回评都不许再钉死第一章");
const ui = fs.readFileSync(__dirname + "/../js/fanfic.js", "utf8");
assert.ok(/genReviews\([^\n]*, chapIdx\)/.test(ui) && /genReplyToUser\([^\n]*ctx, chapIdx(, props\.characters)?\)/.test(ui));
console.log("ok");
// tag 上的人是谁递给读者和作者（她 2026-12-09：角色有两个名字被说打错 tag，设定安到别人头上）
assert.ok(/function cpWhoBlock\(fic, characters\)/.test(s) && /"）。" \+ cpLine \+ cpWho \+/.test(s));
assert.ok(/threadCtx \+ "\\n" : ""\) \+ cpWhoBlock\(fic, characters\) \+/.test(s));
assert.ok(/genReplyToUser\([^\n]*ctx, chapIdx, props\.characters\)/.test(ui));
console.log("ok2");
