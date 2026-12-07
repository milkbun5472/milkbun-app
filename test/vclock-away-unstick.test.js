// 离开时停住：人在看的时候 awayAt 一定会被接上（群友 2026-12-07 主屏钟停在昨天）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/const onBack = \(\) => \{ if \(document\.visibilityState !== "hidden"\) touch\(false\); \};/.test(s));
assert(/window\.addEventListener\("pageshow", onBack\)/.test(s) && /window\.addEventListener\("focus", onBack\)/.test(s));
assert(/const iv = setInterval\(onBack, 30000\);/.test(s));
console.log("ok vclock-away-unstick");
