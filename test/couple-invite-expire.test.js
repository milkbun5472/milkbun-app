const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/const COUPLE_INVITE_TTL = 7 \* 86400000;/.test(a));
assert(/try \{ expireCoupleInvites\(\); \} catch \(e\) \{\}/.test(a), "定时那一拍里跑");
assert(/\{ \.\.\.m, status: "expired" \}/.test(a) && /setCoupleFor\(id, null\);\s*const c = characters/.test(a));
assert(/st === "expired" \? \{ label: "过了七天 "/.test(c), "卡上写作废");
console.log("ok");
