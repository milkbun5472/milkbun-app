const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/groupPersonaText\(c && c\.persona, 1200\)/.test(a), "评论区别人的人设给到 1200 字");
assert(/const momVoiceOf = c =>/.test(a) && /momPersonaBrief\(c\) \+ \(typeof charLangLine === "function" \? charLangLine\(c\) : ""\) \+ momVoiceOf\(c\)/.test(a), "带上各自说话的口气和语种");
assert(/〔跟" \+ author\.name \+ "：" \+ _relTo\(c\) \+ "〕/.test(a), "带上跟发帖人的关系");
console.log("ok");
