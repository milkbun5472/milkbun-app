// 论坛发帖加号贴着底栏上沿，不压住「我」（群友 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
const i = s.indexOf('"data-wk": "fonav"'), j = s.indexOf('"data-wk": "fofab"');
assert(i > 0 && j > i, "加号是底栏里的一块");
assert(/"data-wk": "fonav", className: "shrink-0 flex", style: \{ position: "relative"/.test(s));
assert(/"fofab"[^\n]*bottom: "calc\(100% \+ 12px\)"/.test(s));
assert(!/58px \+ env\(safe-area-inset-bottom\) \* \.4/.test(s));
console.log("ok forum-fab-above-nav");
