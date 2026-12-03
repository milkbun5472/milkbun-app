import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
assert.match(a, /const _herWaiting = !!opts\.proactive && /, "主动开口先看最后一条是不是她的");
assert.match(a, /最后开口的是她，她没有很久没动静/);
assert.match(a, /: opts\.wx \? wxHint : _herWaiting \? herWaitingHint : \(opts\.proactive \|\| contMode\)/, "她在等的时候不走「隔了一阵新开场」；有特定由头的那几种照旧在前");
assert.match(a, /const pendHint = \(!roomClockOn \|\| \(opts\.proactive && !_herWaiting\)\) \? "" : herPendingAgoHint\(/, "主动时也说她那几条是多久前发的");
assert(a.indexOf("const _herWaiting = ") < a.indexOf("const pendHint = "), "先算再用");
console.log("ok proactive-her-waiting");
