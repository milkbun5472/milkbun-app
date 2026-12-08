// 拉黑／删好友持续了多久：从开始到解除，不是到现在（群友 2026-12-04：拉黑一天写成 23 天）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = app.indexOf("const span = (a, b2) =>"); assert(i > 0);
const DAY = 86400000, now = Date.now();
const span = new Function("now", "return " + app.slice(i + "const span = ".length, app.indexOf(";\n", i)))(now);
assert.equal(span(now - 23 * DAY, now - 22 * DAY), "约 24 小时", "删了一天就是一天");
assert.equal(span(now - 5 * DAY, now - 2 * DAY), "约 3 天");
assert.ok(!/gap\(b\.sinceTs\)/.test(app), "「在那之前多久」不许再从开始算到现在");
assert.ok(app.includes('"；在那之前你被她删了" + span(b.sinceTs, b.endedTs)'));
assert.ok(app.includes('"Ta 把你拉黑了") + span(b.sinceTs, b.endedTs)'));
console.log("ok");
