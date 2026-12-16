const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/const ls = byTurn\.filter\(x => x\.content\.length >= 300\)\.slice\(-2\)/.test(a), "按一轮拼起来认长段，拆成多条气泡的也算");
assert(/_rerollHint \+ _longEchoHint \+ _threatTailHint/.test(a), "进单聊这一轮的提示");
console.log("ok");
