const test=require("node:test"),assert=require("node:assert"),fs=require("fs");
const m=fs.readFileSync(__dirname+"/../js/maker.js","utf8"),a=fs.readFileSync(__dirname+"/../js/app.js","utf8");
test("工作间能选着把过程记进记忆",()=>{assert.ok(m.includes('"deskmem"'));assert.ok(m.includes("记下来"));assert.ok(a.includes("onDeskMem: makerDeskMem"));assert.ok(/const makerDeskMem[\s\S]{0,400}makerRoute\("bg"/.test(a));});
