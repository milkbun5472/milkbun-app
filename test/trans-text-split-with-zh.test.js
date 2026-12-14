// 带了译文的正文里还连着「原文 | 中译」也要劈开（群里 2026-12-08 朋友圈截图：译文摆两遍）
const fs = require("fs"); const assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert.ok(s.includes("if (_bi && _bi.text) { text = _bi.text; if (!zhReady) zhReady = _bi.zh; }"));
assert.ok(!/if \(!zhReady && !isU && typeof text === "string" && \(\/\[\|｜│︱┃\]\//.test(s), "不许再只在没带译文时才劈");
console.log("ok");
