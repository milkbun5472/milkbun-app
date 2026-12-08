// 三视图参考图：告诉模型最左那格是正面、别照抄侧面角度（她 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
assert(/const _sheetAt = refs\.map\(\(r, i\) => r !== _refIn\[i\] \? i \+ 1 : 0\)/.test(s));
assert(/【拼起来的参考图】/.test(s) && /最左边那格是正面/.test(s));
console.log("ok ref-sheet-note");
