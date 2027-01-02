// 她 2027-01-02「别册记忆库带着日期的了吧」
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8"), bc = R("js/biece.js"), e = R("js/engine.js");
const a = bc.indexOf('  const MEM = ["memory"'), pick = new Function(bc.slice(a, bc.indexOf("\n  }", bc.indexOf("function pickCtx", a)) + 4) + "; return pickCtx;")();
const i = e.indexOf("function formatMemLib("), fmt = new Function("window", "memExpired", e.slice(i, e.indexOf("\n}", i) + 2) + "; return formatMemLib;")({ TemporalAnchor: { anchor: () => "", stamp: () => "〔记于 2026年12月1日〕" } }, () => false);
const show = ctx => fmt([{ id: 1, text: "一起看海", ts: 1 }], { noClock: ctx.timeAware === false && !ctx.memDates });
test("执笔人的记忆带日期，此刻几点照旧不带", () => { const c = pick({ timeAware: true }, {}); assert.equal(c.timeAware, false); assert.match(show(c), /记于 2026年12月1日/); });
test("TA 自己关了时间感知：不带日期，也不说末尾有日期", () => { assert.doesNotMatch(show(pick({ timeAware: false }, {})), /记于/); });
test("引擎认这一格", () => { assert.equal(e.split("ctx.timeAware === false && !ctx.memDates").length, 3); });
