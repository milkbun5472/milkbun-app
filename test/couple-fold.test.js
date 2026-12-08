// 情侣空间首页那几块能收起来、记住（她 2026-12-05）
const assert = require("assert"), fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert.ok(/loadJSON\("x_usFold", \{\}\)/.test(s) && /saveJSON\("x_usFold", n\)/.test(s), "收起状态存进 x_usFold，下次进来还在");
for (const k of ["today", "recent", "wall", "kept"]) assert.ok(s.includes("usFold." + k + " ? null"), k + " 那块收起时不画");
assert.ok(s.includes('foldBtn("today"') && s.includes('foldBtn("recent"') && s.includes('eyebrow("墙上", "贴着的", "wall")') && s.includes('eyebrow("收着的", "一本一本翻", "kept")'), "四个标题旁都有收起键");
for (const k of ["plaque", "things", "light"]) assert.ok(s.includes('folded("' + k + '") ? null'), k + " 那块（下面只有一样的）也能收");
console.log("ok");
