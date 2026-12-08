// 电台：选了答案，主持回的那句也念出来（她 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/radio.js", "utf8");
assert(/onClick: \(\) => \{ answerQuiz\(ep, x, k\); sayQuizBack\(x, k\); \}/.test(s));
assert(/const sayQuizBack = \(x, k\) =>/.test(s) && /tp\.toggle\("rdq" \+ i \+ "_" \+ k, line, voice/.test(s));
console.log("ok radio-quiz-say");
