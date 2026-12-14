// 频道每日一问（她 2026-12-09「为啥每日一问这么奇怪」）：挑一样起头、短、不打哑谜、不替人答、不套固定收尾
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const blk = app.slice(app.indexOf('tag: "频道每日一问"'), app.indexOf('schemaHint: "{\\"q\\":\\"今天的问题\\"}"'));
assert.ok(/挑【一样】起头/.test(blk) && /别拿聊天里的小细节打哑谜/.test(blk) && /只问，不替人答/.test(blk), "挑一样、不打哑谜、不替人答");
assert.ok(/别用同一个句式、同一个收尾/.test(blk), "跟前几天的别撞句式");
console.log("ok");
