// 今天第一项之前不一律算睡着：昨天以睡觉收尾才算（群友 2026-12-07「晚上11点到早上7点默认睡觉」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/return typeof schedSleepCarry === "function" && schedSleepCarry\(y0, p\) \? "asleep" : "awake";/.test(s), "醒没醒");
assert(/if \(!carry\) return null;/.test(s), "此刻在干嘛不编「睡着」");
assert(!/if \(first != null && nowMin < first\) return "asleep";/.test(s));
console.log("ok sched-no-default-night");
