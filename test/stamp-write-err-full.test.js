// 邮票册写卡失败：原因整段留着，不截到 60 字（她 2026-12-12）
const assert = require("assert");
const fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
assert.ok(/const stampErrText = e =>/.test(app), "公共的那一个");
const a = app.indexOf("const stampErrText = e =>");
const body = app.slice(a, a + 200);
const fn = new Function("return " + body.slice(body.indexOf("e =>"), body.indexOf(";\n")))();
const long = "上游返回 500 " + "x".repeat(200) + "〔某模型｜等了 3 秒〕";
assert.ok(fn(new Error(long)).includes("〔某模型｜等了 3 秒〕"), "诊断那段不能被截掉");
assert.ok(!/err: "没写出来：" \+ String\(e && e\.message \|\| e\)\.slice\(0, 60\)/.test(app), "写卡不再截 60 字");
assert.ok(/模型只交回了/.test(app), "缺张时说清楚缺了几张");
console.log("ok stamp-write-err-full");
// 只有卡名没有正文的不算写好
global.window = global.window || {};
const core = fs.readFileSync(path.join(__dirname, "../js/stamps-core.js"), "utf8");
assert.ok(/function hasBody\(tx, rarity\)/.test(core));
assert.ok(/StampsCore\.hasBody\(/.test(app), "写卡那里用上了");
const hb = new Function(core.slice(core.indexOf("function hasBody"), core.indexOf("  // 领聊天里那封")) + "; return hasBody;")();
assert.strictEqual(hb({ name: "雨夜" }, "R"), false);
assert.strictEqual(hb({ name: "雨夜", narration: "他把伞往你那边偏了一点" }, "R"), true);
assert.strictEqual(hb({ name: "雨夜", line: "" }, "SR"), false);
console.log("ok stamp-has-body");
assert.strictEqual(hb({ name: "x", sections: [] }, "SSR"), false);
assert.strictEqual(hb({ name: "x", sections: [{ narr: "他站在门口等了很久很久" }] }, "SSR"), true);
const st = fs.readFileSync(path.join(__dirname, "../js/stamps.js"), "utf8");
// 2026-12-14 起只标原因、不清字：卡名和画面描述留着；「一起重写」照「没正文」认
assert.ok(/C\(\)\.hasBody\(c\.text, c\.rarity\)\) return c; n\+\+; return Object\.assign\(\{\}, c, \{ err: "这一张只写出了卡名/.test(st), "旧的空卡打开册子时标成没写好");
assert.ok(!/hasBody\(c\.text, c\.rarity\)\) return c; n\+\+; return Object\.assign\(\{\}, c, \{ text: null/.test(st), "不再把卡名一起清掉");
assert.ok(/const bad = \(st\.cards \|\| \[\]\)\.filter\(c => \(!c\.text \|\| \(C\(\)\.hasBody && !C\(\)\.hasBody\(c\.text, c\.rarity\)\)\)/.test(st), "一起重写认得出没正文的");
console.log("ok stamp-blank-repair");
// 前一次还在写就不放重写；晚到的结果不盖新的
assert.ok(/const WRITE_STALE_MS = 660000/.test(core));
assert.ok(!/1800000 : 180000/.test(st), "邮票册界面不再自己写 3 分钟");
assert.ok((app.match(/c0\.writeTok && c0\.writeTok !== tok \? c0/g) || []).length >= 2, "批量和 SSR 都看凭条");
console.log("ok stamp-write-token");
