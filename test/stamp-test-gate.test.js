const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
assert(/const blockNow = S\.opt && S\.opt\.testInf \? "" : C\(\)\.gateBlocked\(card, lv\)/.test(s), "测试券开着时升级页的按钮不被「先发给他」拦");
console.log("ok");
assert(/albumRar === "unread" \? !!\(c\.unread && c\.text\)/.test(s), "稀有度里能筛没看过");
assert(/\(st\.opt \|\| \{\}\)\.testInf && byChar\.some\(c => c\.unread && c\.text\) \? \[\["unread", "没看过"\]\]/.test(s), "只在测试券开着时出现");
