// 线下只念引号里的台词，但漏了收尾引号时会把几段旁白一起念（群友 2026-12-08「会全篇读」）
const assert = require("assert"), fs = require("fs"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const f = new Function(s.slice(s.indexOf("function speechSpans("), s.indexOf("function extractSpeech(")) + ";return speechSpans;")();
const got = f("他抬头“你来了。\n\n他走过去，把外套搭在椅背上，窗外下着雨。\n\n“嗯，”她说。").map(x => x.inner);
assert.deepStrictEqual(got, ["你来了。", "嗯，"], "没收口的那句只念到行尾，旁白不念");
assert.ok(!got.join("").includes("外套"), "旁白一个字都不进");
assert.deepStrictEqual(f("「好」『对』“行”\"ok\"").map(x => x.inner), ["好", "对", "行", "ok"], "成对的照旧");
console.log("ok");
