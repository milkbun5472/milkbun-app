// 记账按调用记录的名字归大类（她 2026-12-08「认真分一下类」）
const fs = require("fs"); const assert = require("assert");
const e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
assert.ok(e.includes("window.ApiMeter.note(opts._meter || callTagLabel(opts.tag) || opts.tag)"));
assert.ok(/o\._meter = \(\{ "聊天回复": "聊天" \}\)\[_m\] \|\| _m\.split\("·"\)\[0\]/.test(e));
// 早先的英文 tag 显示时翻成中文大类
const lab = new Function(e.match(/const CALL_TAG_LABEL = [^\n]*\n/)[0] + e.match(/function callTagLabel[\s\S]*?\n\}\n/)[0] + "return callTagLabel;")();
const ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
const famSrc = ui.match(/const fam = k => [^\n]*\n/)[0];
const fam = new Function("callTagLabel", famSrc + "return fam;")(lab);
assert.strictEqual(fam("astro"), "星盘"); assert.strictEqual(fam("集邮·小店"), "集邮"); assert.strictEqual(fam("其它"), "其它");
console.log("ok");
