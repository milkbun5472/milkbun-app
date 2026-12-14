// 相机那几页能改的格子里「原文 | 中文」（群友 2026-12-09 寻物截图）：框里只放原文，中文收成「译」；长的那几项不再一行看不全
const assert = require("assert"), fs = require("fs"), path = require("path");
const trip = fs.readFileSync(path.join(__dirname, "..", "js", "camera-trip.js"), "utf8");
const story = fs.readFileSync(path.join(__dirname, "..", "js", "camera-story.js"), "utf8");
assert.ok(/const inp = \(v, on, ph, part, rows\) => biWrap\(v, on,/.test(trip), "公共那个 inp 走 biWrap");
assert.ok(/window\.CameraTrip\.kit = \{ biWrap,/.test(trip), "给 camera-story 用");
assert.strictEqual((story.match(/const cell = \(v, on, ph, part, (?:strong|big2)\) => k\.biWrap\(v, on, \(v, on\) => h\("textarea"/g) || []).length, 4, "四处清单格子都接上、改成会长高的框");
// biWrap 本身：框里只给原文，改了以后中文跟着留着，清空就是真清空
const h = (t, p, ...k) => ({ t, p: p || {}, k });
global.React = { useState: v => [v, () => {}] };
global.splitBilingual = s => { const m = String(s).match(/^(.*?)\s*\|\s*(.+)$/); return m ? { text: m[1], zh: m[2] } : null; };
global.TransText = function TransText() {};
const biWrap = new Function("h", "SUB", "React", trip.slice(trip.indexOf("  function biWrap("), trip.indexOf("  function makeUI(")) + "; return biWrap;")(h, "#888", global.React);
assert.ok(/h\(TransText, \{ text: sp\.text, zhReady: sp\.zh, ink: o\.color \|\| SUB, btnOnly: true/.test(trip), "中文走全库那份 TransText");
let got = null, seen = null;
const el = biWrap("原文です | 中文", v => { got = v; }, (v, on) => { seen = v; return h("input", { onChange: on }); });
assert.strictEqual(seen, "原文です", "框里只有原文");
el.k[0].p.onChange("改过的原文"); assert.strictEqual(got, "改过的原文 | 中文", "中文留着");
el.k[0].p.onChange(""); assert.strictEqual(got, "", "清空就是清空");
let plain = null; biWrap("只有中文", v => {}, v => { plain = v; return null; }); assert.strictEqual(plain, "只有中文", "没竖线的照旧");
console.log("ok");
