const test=require("node:test"),assert=require("node:assert"),fs=require("fs");
const s=fs.readFileSync(__dirname+"/../js/shike.js","utf8");
test("时刻封面能自己贴一张",()=>{assert.ok(s.includes("贴一张当封面"));assert.ok(/m === COVER_PICK\) setCover\(cur\.id, k\)/.test(s));});
