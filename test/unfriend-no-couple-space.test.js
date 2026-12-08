// 删了好友：情侣空间那几样他不再自己放（她 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/settingsFor\(cid\)\.dongnianMsgOnly !== true && !friendCut\(cid\)/.test(s), "想你的出口：愿望板、情侣空间");
assert(/if \(onlineStopped\(c\.id\) \|\| friendCut\(c\.id\)\) continue;/.test(s), "情书");
assert(/onlineStopped\(char && char\.id\) \|\| friendCut\(char && char\.id\)/.test(s), "悄悄话、胶囊");
assert(/onlineStopped\(char\.id\) \|\| friendCut\(char\.id\)\) return;/.test(s), "埋胶囊");
assert(/FridgeKit\.due\(c\.id\) \|\| friendCut\(c\.id\)/.test(s), "冰箱");
assert(/status === "together" && !friendCut\(c\.id\) && !onlineStopped\(c\.id\)/.test(s), "四小时那一路的悄悄话");
console.log("ok unfriend-no-couple-space");
