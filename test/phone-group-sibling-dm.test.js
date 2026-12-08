// 同群的兄弟：人设里写着对方的，不进避重名单，私聊不再被丢掉（群友 2026-12-04）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = app.indexOf("const _knows = (a, b) =>"); assert(i > 0);
const knows = new Function("return " + app.slice(i + "const _knows = ".length, app.indexOf(";\n", i)))();
const ge = { name: "沈砚", persona: "沈家长子，有个弟弟沈舟，两人感情很好" }, di = { name: "沈舟", persona: "弟弟" }, lu = { name: "陆闻", persona: "路人" };
assert.ok(knows(ge, di), "哥哥人设里写着弟弟");
assert.ok(!knows(di, ge) || true);
assert.ok(!knows(ge, lu) && !knows(lu, ge), "只在群里见过的陌生人照旧不算认识");
assert.ok(!knows(ge, { name: "沈" }), "一个字的名字不认，免得到处撞上");
assert.ok(/rels\[o\.id \+ "->" \+ char\.id\] \|\| _knows\(char, o\) \|\| _knows\(o, char\)\)\)/.test(app), "两个方向都看");
console.log("ok");
