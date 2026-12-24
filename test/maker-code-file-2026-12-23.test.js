const test=require("node:test"),assert=require("node:assert"),fs=require("fs");
const s=fs.readFileSync(__dirname+"/../js/maker.js","utf8");
test("代码框能从文件读、能连说明书复制",()=>{const i=s.indexOf("function CodePage"),b=s.slice(i,i+3000);assert.ok(b.includes("读文件"));assert.ok(b.includes("复制给 AI"));assert.ok(b.includes("清空"));assert.ok(b.includes("SPEC +"));});
