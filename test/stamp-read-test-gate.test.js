// 邮票：正文翻到底才算看过；测试券开着时 30 级以后的坎不用先发给他，还能手动标看过（她 2026-12-15）
const fs = require("fs"), path = require("path"), assert = require("assert");
const st = fs.readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8"), core = fs.readFileSync(path.join(__dirname, "..", "js", "stamps-core.js"), "utf8");
assert.ok(!/useEffect\(\(\) => \{ if \(!card\.unread\) return; const st0 = C\(\)\.load\(\); st0\.cards = st0\.cards\.map\(c => c\.id === card\.id \? Object\.assign\(\{\}, c, \{ unread: false \}\) : c\); C\(\)\.save\(st0\); \}, \[card\.id\]\);/.test(st), "点开就算看过的那句拿掉了");
assert.ok(/el\.scrollTop \+ el\.clientHeight >= el\.scrollHeight - 60/.test(st) && /ref: readRef, onScroll: readCheck/.test(st), "翻到底才算看过");
assert.ok(/"data-wk": "stampreadmark"/.test(st) && /\.testInf && card\.text \? h\("div"/.test(st), "测试券开着才有手动标");
assert.ok(/const block = st\.opt && st\.opt\.testInf \? "" : gateBlocked\(card, card\.lv\)/.test(core), "测试券开着时坎也跳过");
assert.ok(/"data-wk": "stampunreadall"/.test(st) && /if \(!c\.text \|\| c\.unread\) return c; n\+\+; return Object\.assign\(\{\}, c, \{ unread: true \}\)/.test(st), "小点能一次全放回来");
console.log("stamp read/test gate ok");
