// 拉黑、删好友的记录和顶上那条写名字，不写「TA」（她 2026-12-07）
const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/const blkName = id =>/.test(a));
for (const t of ['"你删除了好友 TA"', '"你把 TA 加回了好友"', '"你拉黑了 TA"', '"TA 把你删了"', '"TA 把你拉黑了"']) { assert(!a.includes(t), t); }
assert(/"你删了 " \+ blkName\(charId\) \+ " 的好友"/.test(a));
for (const t of ['"你已删除 TA"', '"你已拉黑 TA"', '"TA 把你删了"', '"TA 把你拉黑了"']) assert(!c.includes(t), t);
console.log("ok block-lines-name");
