// 直播间的「原文 | 中文」（群友 2026-12-08 截图：竖线原样摆在弹幕里，中文弹幕还写了两遍）
const assert = require("assert"), fs = require("fs"), path = require("path");
const live = fs.readFileSync(path.join(__dirname, "..", "js", "live.js"), "utf8");
const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
assert.ok(/transShow\(isHost \? capText\(ses, l\.text\) : l\.text\)/.test(live), "弹幕、主播那一行过 transShow");
assert.ok(/transShow\(capText\(ses, capNow\.line\.text\)\)/.test(live), "字幕卡过 transShow");
assert.ok(/"私信 · " \+ l\.name \+ "：", typeof transShow === "function" \? transShow\(l\.text\)/.test(live), "私信过 transShow");
// 公共出口：两边都是中文＝同一句写两遍，只留左边
const blk = comp.slice(comp.indexOf("本来就是中文、却也写成了「中文 | 中文」"), comp.indexOf("if (!zhReady && !isU && typeof text === \"string\" && (/[|｜│︱┃]/"));
const run = new Function("text", "isU", blk.replace(/^[^\n]*\n[^\n]*\n/, "") + "; return text;");
assert.strictEqual(run("草，刚才那下 | 草，刚才那下", false), "草，刚才那下");
assert.strictEqual(run("お前見とらんのか | 你小子看不看", false), "お前見とらんのか | 你小子看不看", "外语带中文的不动");
console.log("ok");
// 直播间存图（她 2026-12-08）
{ const cl = live.slice(live.indexOf("if (clean && bgSrc) return"), live.indexOf("return h(\"div\", { \"data-wk\": \"liveroom\", className")); assert.ok(/"data-wk": "livesaveimg"/.test(cl) && /saveImgOriginal\(bgSrc,/.test(cl) && /e\.stopPropagation\(\)/.test(cl), "清屏看大图那一屏能存图"); }
console.log("ok2");
