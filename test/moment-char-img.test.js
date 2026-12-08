// TA 发的朋友圈生了图以后再刷评论，评论的人也看得到图（她 2026-12-06）
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
assert.ok(/"这是「" \+ author\.name \+ "」发的朋友圈：「" \+ mom\.content \+ "」" \+ momImgLine\(mom\)/.test(app), "TA 发的那条带配图那一句");
assert.ok(!/mom\.characterId\) return \[\{ role: "user", content \}\]/.test(app) && !/author \? \[\{ role: "user", content: more/.test(app), "TA 发的那条也把图送过去");
console.log("ok");
