// 电台出题时上面的台词不被题挡住：台词和题在同一块里一起滚（她 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/radio.js", "utf8");
const i = s.indexOf('"data-wk": "radiostage"'), j = s.indexOf('"data-wk": "radioflip"'), k = s.indexOf('"data-wk": "radioquizwrap"');
assert(i > 0 && j > i && k > j, "台词（radioflip）和题（radioquizwrap）都在 radiostage 里");
assert(/"radiostage", className: "flex-1 flex flex-col", style: \{ minHeight: 0, overflowY: "auto" \}/.test(s));
assert(/margin: flip \? "0" : "auto 0"/.test(s), "居中用 auto 外边距");
console.log("ok radio-quiz-line-visible");
