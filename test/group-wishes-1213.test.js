const fs = require("fs"), assert = require("assert");
const r = f => fs.readFileSync(__dirname + "/../js/" + f, "utf8");
const app = r("app.js"), eng = r("engine.js"), ui = r("screens-ui.js"), bc = r("biece.js"), ts = r("theme-studio.js");
// 论坛认脸
assert(/c\.name === x\.authorName \|\| c\.remark === x\.authorName/.test(app));
// 小时候
assert(!/youngLook|youngRef/.test(ui + app + eng));
assert(/【小时候照世界书】/.test(eng));
// 别册存封面
assert(/"data-wk": "biececoversave"/.test(bc));
["biececoversave"].forEach(k => assert(ts.indexOf('["' + k + '"') >= 0, k));
console.log("ok");
