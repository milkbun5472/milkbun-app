const test=require("node:test"),assert=require("node:assert"),fs=require("fs");
const s=fs.readFileSync(__dirname+"/../js/maker.js","utf8");
test("造和改都能附图，图跟着去写代码",()=>{assert.ok(s.includes("function RefPics"));assert.ok(/startBuild\(props, app\.id, want\.trim\(\), "", pics\)/.test(s));assert.ok(/startBuild\(props, "", w, "", pics\)/.test(s));assert.ok(s.includes("buildInstruction(want, cur, images.length)"));});
