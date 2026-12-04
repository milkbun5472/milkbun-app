// 每日消费贴身份（群友 2026-12-04：人设里强调了身份，钱包流水还是普通人的样子）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = app.indexOf("const genDailySpend = async"); assert(i > 0);
const body = app.slice(i, app.indexOf('logFrom: "每日消费"', i));
assert(/\*\*身份第一\*\*/.test(body), "身份要排第一条");
assert(/rec\.notes && rec\.notes\.spending/.test(body), "要带上钱包档案里写好的花钱方式");
assert(!/一杯咖啡二三十|游戏内购|地铁几块钱/.test(body), "例子别写死现代都市");
console.log("ok");
