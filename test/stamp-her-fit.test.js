// 邮票双人卡面里她也照这一期穿（她 2026-12-09「为什么我泡温泉还穿着长袖」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert.ok(/const stampHerFree = card => !!\(card && \(card\.limited \|\| card\.kind === "if"/.test(s), "限时池、IF 也给她换");
assert.equal((s.match(/stampHerFree\(card\) \? \{ outfit: stampHerFit\(card\), closet: "" \} : \{\}/g) || []).length, 1, "卡面那处");
// 番外插图：番外是卡外面的另一天，只有 IF 留主题打扮（她 2026-12-12）
assert.ok(/\{ outfit: exIF \? stampHerFit\(card\) : "", closet: "" \}/.test(s), "番外插图那处");
assert.ok(!/outfit: card\.kind === "mybday" \|\| card\.kind === "anniv" \? stampDayFit\(card, "她"\)/.test(s), "不许再只认生日纪念日");
assert.ok(/参考照里" \+ w \+ "穿的那身这张不出现/.test(s));
console.log("ok");
