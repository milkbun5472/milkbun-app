// 电台投信能挑拿哪张面具写（群友 2026-12-09）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/radio.js", "utf8");
assert.ok(/const mailLine = m => m\.mask && S\(m\.mask\.name\) \? "· 署名「"/.test(s));
assert.equal((s.match(/mail\.map\(mailLine\)/g) || []).length, 2, "私人点播和普通一期都用署名那一行");
assert.ok(/mk \? \{ mask: \{ name: S\(mk\.name\), persona: S\(mk\.persona\) \} \} : \{\}/.test(s));
assert.ok(/"data-wk": "radiomailas"/.test(s));
console.log("ok");
