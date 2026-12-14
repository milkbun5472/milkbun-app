const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = a.indexOf("const emoteSetItems = d => {"), j = a.indexOf("\n  };", i) + 5;
const f = new Function(a.slice(i, j) + "; return emoteSetItems;")();
const r = f({ items: [{ name: "산하 왔어 | 山河来了", look: "x" }, { name: "칫 | 哼唧", look: "y" }, { name: "一个很长很长的中文表情名字", look: "z" }] });
assert.strictEqual(r[0].name, "산하 왔어 | 山河来了");
assert.strictEqual(r[1].name, "칫 | 哼唧");
assert.strictEqual(r[2].name, "一个很长很长的中");
console.log("ok");
