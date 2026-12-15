const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/study.js", "utf8");
const lib = new Function(s.slice(s.indexOf("  function shadowNorm(t)"), s.indexOf("  async function genShadowLines")) + "; return { shadowScore, shadowMiss };")();
assert.strictEqual(lib.shadowScore("おはようございます。", "おはようございます"), 100);
assert.ok(lib.shadowScore("I would like a coffee, please.", "I like coffee please") < 100);
const m = lib.shadowMiss("I would like a coffee.", "I like a coffee");
assert.ok(m.some(x => !x.ok && /[would]/.test(x.ch)), "没念到的字标出来");
assert(/bookOpen === "shadow"\) return h\(ShadowDrill/.test(s) && /"data-wk": "studyshadow"/.test(s));
console.log("ok");
