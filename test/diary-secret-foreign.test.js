// 日记里糊成墨的那句是外语：先化开，化开后才挂「译」（群友 2026-12-04）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert(s.includes('h(InkSecret, { text: String(p.text || ""), tx: !p.zh,'), "传进去的是纯文字");
assert(s.includes('}, open && tx ? STX(text) : text, open && zh ?'), "没化开前不挂翻译那颗（它会吃掉点击）");
console.log("ok");
