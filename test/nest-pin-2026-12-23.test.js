const test=require("node:test"),assert=require("node:assert"),fs=require("fs");
const s=fs.readFileSync(__dirname+"/../js/nest.js","utf8");
test("留言板管理员能置顶，帖子上标「置顶」",()=>{assert.ok(s.includes('"/admin/pin"'));assert.ok(/isPost && admin[^\n]*"nestpin"/.test(s));assert.ok(s.includes("const PinChip"));});
