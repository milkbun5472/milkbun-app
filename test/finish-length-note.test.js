const fs = require("fs"), assert = require("assert");
const e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), a = fs.readFileSync(__dirname + "/../js/assistant.js", "utf8");
const i = e.indexOf("const _finishSay"), f = new Function(e.slice(i, e.indexOf("\n", i)) + "; return _finishSay;")();
let got = ""; f({ onFinish: r => { got = r; } }, "MAX_TOKENS"); assert.strictEqual(got, "length");
f({ onFinish: r => { got = r; } }, "stop"); assert.strictEqual(got, "stop");
assert.strictEqual((e.match(/_finishSay\(opts, /g) || []).length, 3, "三种方言都报");
assert(/if \(cutByLimit && reply\) reply \+=/.test(a), "秋秋被截断就说一声");
console.log("ok");
