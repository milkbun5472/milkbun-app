const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/schedInBatch\(char\.id, c\.id\) \|\| \(\(rels\[/.test(a), "一起排的这一批互相算身边的人，不看关系线");
assert(/onGenWeekMany: async \(list, wish\) =>/.test(a) && /finally \{ schedBatchRef\.current = null; \}/.test(a), "一个接一个排，排完收掉");
assert(/opts && opts\.batchNote \? "\\n【一起排】"/.test(a), "提示里说明是一起排的");
assert(/"data-wk": "calbatchgo"/.test(c) && /batch\.sel\.length < 2/.test(c), "至少勾两个");
console.log("ok");
