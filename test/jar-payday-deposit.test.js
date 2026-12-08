// 存钱罐：发工资那天他自己存一笔——认「在不在一起」读 ref；存之前余额是发完工资的；这个月漏了的补一笔（她 2026-12-07「全部都没触发存钱」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(s.includes('const jarOpen = cid => { const cp = ((typeof couplesRef !== "undefined" && couplesRef.current) || couples || {})[cid];'), "在不在一起读 ref");
assert(/charWalletRef\.current = \{ \.\.\.charWalletRef\.current, \[char\.id\]: \{ \.\.\.c0, balance: bal/.test(s), "存之前 ref 已是发完工资的余额");
assert(/const jarPaydayCatchUp = char =>/.test(s) && /if \(!applyWalletMonthly\(c\)\) jarPaydayCatchUp\(c\);/.test(s));
console.log("ok jar-payday-deposit");
