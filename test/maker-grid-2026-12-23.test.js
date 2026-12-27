const test=require("node:test"),assert=require("node:assert"),fs=require("fs");
const s=fs.readFileSync(__dirname+"/../js/maker.js","utf8");
test("造物集两列不被长字撑宽",()=>{assert.ok(s.includes('gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)"'));assert.ok(/makertag[^\n]*minWidth: 0/.test(s));});
