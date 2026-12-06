// 程度字限额：「极」「极其」这一类全篇两三次（她 2026-12-06）。放在叙事反八股那一份里，线下、同人、别册、梦境这些写成段的一起吃
const assert = require("assert"), fs = require("fs"), path = require("path");
const eng = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
const i = eng.indexOf("const NARRATIVE_ANTI_CLICHE"), body = eng.slice(i, eng.indexOf("`;", i));
assert.ok(/【程度字限额】「极」「极其」/.test(body) && /最多两三次/.test(body), "叙事反八股里有程度字限额");
assert.ok(/【先否定再立论限额】/.test(body) && /【别给嗓音贴标签】/.test(body), "不是X是Y、嗓音标签也管");
assert.ok(/【段首别总是同一个主语】/.test(body), "段首别总是我你开头");
console.log("ok");
