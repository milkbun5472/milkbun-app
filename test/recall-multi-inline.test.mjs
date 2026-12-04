import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8"), c = fs.readFileSync(new URL("../js/components.js", import.meta.url), "utf8");
assert.match(a, /const recalls = \(Array\.isArray\(parsed\.recall\) \? parsed\.recall : \[parsed\.recall\]\)\.filter\(.+\)\.slice\(0, 5\);/, "一轮最多撤 5 条");
assert.match(a, /想一次撤好几条就写成一组/);
assert.match(c, /function RecallPeek\(/); assert.match(c, /h\(RecallPeek, \{ m, center: true, label: cName \+ " 撤回了一条消息"/, "单聊点开在底下摊开");
assert.match(c, /h\(RecallPeek, \{ m, label: \(isU \? "你" : m\.senderName \|\| "对方"\) \+ " 撤回了一条消息"/, "群聊也是");
console.log("ok recall-multi-inline");
