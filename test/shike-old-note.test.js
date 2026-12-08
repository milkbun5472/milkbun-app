// 偶尔想起的旧照片：写明多久以前、另起标题，不挂在【快到的日子】底下（她 2026-12-06「这个都两个月了」）
const assert = require("assert"), fs = require("fs"), path = require("path");
const sk = fs.readFileSync(path.join(__dirname, "..", "js/shike-core.js"), "utf8"), eng = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
assert.ok(/是 " \+ agoZh \+ "的事/.test(sk) && /这是过去的事，不是最近、也不是快到的日子/.test(sk), "写明多久以前");
assert.ok(/"【偶尔想起的旧事】" : "【快到的日子】"/.test(eng), "另起标题");
console.log("ok");
