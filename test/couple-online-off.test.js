// 线上选了「无」：情书、悄悄话、时间胶囊这几样自发的也停；情书失败两小时内不再试（群友 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/const onlineStopped = charId => onlineOff\(\) && !routePicked\(\(chatSettings\[charId\] \|\| \{\}\)\.apiId\);/.test(s));
assert(/if \(onlineStopped\(c\.id\)\) continue;/.test(s), "情书");
assert(/\(type === "whisper" \|\| type === "capsule"\) && onlineStopped\(/.test(s), "悄悄话、胶囊");
assert(/autoRefreshOn\("capsule", char\.id\) \|\| onlineStopped\(char\.id\)/.test(s));
assert(/autoLetterFailRef\.current \|\| \{\}\)\[c\.id\] \|\| 0\) < 2 \* 3600000/.test(s), "失败退避");
console.log("ok couple-online-off");
