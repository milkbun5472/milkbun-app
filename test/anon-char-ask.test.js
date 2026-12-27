const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/const brewCharAnonQs = async \(char, nAsk\) =>/.test(a) && /by\[q\] = char\.id/.test(a), "角色出题记下是谁出的");
assert((a.match(/qBy\[q\] !== char\.id/g) || []).length >= 2, "抽题时筛掉他自己出的（补批前后都筛）");
assert(/byName: /.test(a) && /r\.byName \? r\.byName \+ " 出的题"/.test(c), "答完那条标是谁出的");
assert(/onCharAsk: brewCharAnonQs/.test(a) && /"data-part": "charask"/.test(c), "题库那栏有角色出题");
console.log("ok");
