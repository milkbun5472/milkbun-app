const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/function sortDiaryList[\s\S]{0,200}Number\(\(b && b\.ts\) \|\| 0\) - Number\(\(a && a\.ts\) \|\| 0\)/.test(a), "日记本是新的在前");
assert(/\.join\(" "\)\)\)\.slice\(0, 3\);/.test(a) && !/\.join\(" "\)\)\)\.slice\(-3\);/.test(a), "翻手机拿最新三篇");
assert(!/\["__me"\] \|\| \[\]\)\.slice\(\)\.reverse\(\)\.map\(e => String\(e\.title/.test(a), "能翻的标题新的在前");
console.log("ok");
