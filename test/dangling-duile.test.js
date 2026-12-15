const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const a = s.indexOf("const DANGLING_LEAD"), b = s.indexOf("function moveDanglingLeads"), e = s.indexOf("\n}\n", b) + 2;
const f = new Function(s.slice(a, s.indexOf("function glueLonePunct")) + s.slice(b, e) + ";return moveDanglingLeads;")();
assert.deepStrictEqual(f(["刚发出去我就觉得不对了", "……今天是我嘴笨"]), ["刚发出去我就觉得不对了", "……今天是我嘴笨"], "不对了不劈开");
assert.deepStrictEqual(f(["你先别急 对了", "今晚吃什么"]), ["你先别急", "对了，今晚吃什么"], "隔着空格的对了照旧挪");
console.log("ok");
