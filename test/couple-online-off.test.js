// 线上选了「无」：情书、悄悄话、时间胶囊这几样自发的也停；情书失败两小时内不再试（群友 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/const onlineStopped = charId => onlineOff\(\) && !routePicked\(\(chatSettings\[charId\] \|\| \{\}\)\.apiId\);/.test(s));
assert(/if \(onlineStopped\(c\.id\)( \|\| friendCut\(c\.id\))?\) continue;/.test(s), "情书");
assert(/\(type === "whisper" \|\| type === "capsule"\) && \(?onlineStopped\(/.test(s), "悄悄话、胶囊");
assert(/autoRefreshOn\("capsule", char\.id\) \|\| onlineStopped\(char\.id\)/.test(s));
assert(/saveJSON\("x_letterTried"/.test(s) && /const lastAt = Math\.max\(lastChar \? lastChar\.createdAt : 0, tried\);/.test(s), "失败当这一轮写过，顺延到下一轮");
console.log("ok couple-online-off");
// 朋友圈：线上「无」时自发的停；每天至少几条那一路，没发成也算今天一条，不再半小时打一枪
assert(/momOpts\.manual \|\| momOpts\.zy\)\) && onlineStopped\(char && char\.id\)/.test(s));
assert(/x_quotaTried/.test(s) && /const tried = ok =>/.test(s));
console.log("ok moments-online-off");
