const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/if \(!cm\[SELF_CHAT_ID\]\) cm\[SELF_CHAT_ID\] = loadJSON\("x_chat:" \+ SELF_CHAT_ID, \[\]\);/.test(a), "开机把给自己的记录读进来");
assert(/if \(!Array\.isArray\(chatsRef\.current\[SELF_CHAT_ID\]\)\) \{ const saved = loadJSON\("x_chat:" \+ SELF_CHAT_ID/.test(a), "进给自己时内存没有就先读存档，不拿空的去盖");
console.log("ok");
