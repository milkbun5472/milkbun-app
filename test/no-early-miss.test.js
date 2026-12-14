const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(!/你心里有点想她、想见面/.test(a), "不替 TA 定想她");
assert(/_askedInvite \|\| !_askedEver \? ""/.test(a));
assert(/主动发消息不等于想念 Ta/.test(a));
console.log("ok");
