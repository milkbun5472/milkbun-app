// 长期准则说成写这个角色时照着做的规矩，不说成角色「亲口答应过」——不然心声里会一条条复述（她 2026-12-08）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const i = s.indexOf("function directivesBlock(dirs)"), b = s.slice(i, s.indexOf("\n}", i));
assert(!/亲口答应过/.test(b));
assert(/这些是用户立下的写法和规矩，写这个角色时照着做/.test(b));
assert(/不是说好了吗/.test(b), "当面问起时承认记得那句留着");
console.log("ok directives-not-promise");
