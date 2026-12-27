const test=require("node:test"),assert=require("node:assert"),fs=require("fs");
const s=fs.readFileSync(__dirname+"/../js/maker.js","utf8");
test("造物集能复制一份，存的东西不跟",()=>{const i=s.indexOf("function dupApp"),b=s.slice(i,i+700);assert.ok(b.includes("htmlOf(id)"));assert.ok(!/putData|dataOf/.test(b));assert.ok(s.includes('row("dup", "复制一份"'));});
