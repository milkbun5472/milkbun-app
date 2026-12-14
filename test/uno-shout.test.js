const fs = require("fs"), assert = require("assert");
const g = fs.readFileSync(__dirname + "/../js/games.js", "utf8");
const f = new Function(g.match(/function unoShouted[^\n]*/)[0] + "; return unoShouted;")();
assert(f("UNO！") && f("uno~") && f("乌诺") && !f("") && !f("这把我赢定了"));
assert(/uno: unoShouted\(a\.say\)/.test(g));
assert(!/\\"uno\\":true/.test(g), "示例里不再写死 uno:true");
console.log("ok");
