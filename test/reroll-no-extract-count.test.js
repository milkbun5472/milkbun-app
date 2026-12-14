const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/if \(!\(opts && opts\.rerollAvoid\)\) setTimeout\(\(\) => maybeAutoExtract\(charId\), 300\);/.test(a), "单聊");
assert(/if \(!rgOpts\.rerollAvoid\) setTimeout\(\(\) => \{ if \(!autoCancelled\(\)\) maybeAutoExtractGroup\(groupId\); \}, 260\);/.test(a), "群聊");
assert(/if \(!\(workSess && workSess\.rerollAvoid\)\) setTimeout\(\(\) => maybeAutoExtractOffline\(scopeKey\), 200\);/.test(a), "线下");
assert(/if \(!\(effectiveSess && effectiveSess\.rerollAvoid\)\) setTimeout\(\(\) => maybeAutoExtractGroupOffline/.test(a), "群线下");
console.log("ok");
