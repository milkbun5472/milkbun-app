// 群线下总结回私聊：单独额度、最近那场不看时间窗（群友 2026-12-04）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = app.indexOf("groupOfflineEcho: (() => {"); const seg = app.slice(i, app.indexOf("}).filter(Boolean).join(\"\\n\\n\"); })(),", i));
assert(/const _lastSum = [^\n]*s\.endTs && s\.endTs >= _sumKeep && String\(s\.summary/.test(seg), "最近那场有总结的，七天内不看时间窗也带");
assert(/const GOFF_SUM_MAX = 3000;/.test(seg), "总结单独 3000 字");
assert(/offlineBeatsText\(msgs, Math\.max\(0, _left\)/.test(seg), "原文那几拍才吃跨情境预算");
assert(!/_left - sumTxt\.length/.test(seg), "总结不再跟原文抢那 800 字");
assert(/if \(!sess\.length && !sumSess\.length\) return "";/.test(seg));
assert(/const _sumKeep = Date\.now\(\) - Math\.max\(crossMs, 7 \* 86400000\);/.test(seg) && /s\.endTs >= _sumKeep/.test(seg), "最近那场总结七天后不再挂着");
console.log("ok");
