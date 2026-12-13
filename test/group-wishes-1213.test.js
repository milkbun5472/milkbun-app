const fs = require("fs"), assert = require("assert");
const r = f => fs.readFileSync(__dirname + "/../js/" + f, "utf8");
const app = r("app.js"), eng = r("engine.js"), ui = r("screens-ui.js"), bc = r("biece.js"), ts = r("theme-studio.js");
// 论坛认脸
assert(/c\.name === x\.authorName \|\| c\.remark === x\.authorName/.test(app));
// 小时候
assert(/youngLook: youngLook\.trim\(\)/.test(ui) && /youngRef: youngRef \|\| null/.test(ui));
assert(/onGenYoung: async draft =>/.test(app));
const m = eng.match(/const YOUNG_REF_MAP = \{\};\nfunction youngRefSwap[\s\S]*?\n\}/)[0];
const f = new Function("PHOTO_YOUNGER_MARK", m + "; YOUNG_REF_MAP.iv_a = 'iv_kid'; return youngRefSwap;")("【小】");
assert.deepStrictEqual(f("【小】画", ["iv_a"]), ["iv_kid"]);
assert.deepStrictEqual(f("画现在", ["iv_a"]), ["iv_a"]);
assert.deepStrictEqual(f("【小】这张合照里", ["iv_a"]), ["iv_a"]);
assert(/"refPhoto", "youngRef"\]/.test(r("cloud.js")));
// 别册存封面
assert(/"data-wk": "biececoversave"/.test(bc));
["biececoversave", "youngbox", "younggen"].forEach(k => assert(ts.indexOf('["' + k + '"') >= 0, k));
console.log("ok");
