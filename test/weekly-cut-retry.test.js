const fs = require("fs"), assert = require("assert");
const w = fs.readFileSync(__dirname + "/../js/weekly.js", "utf8");
const i = w.indexOf("async function genJSON("), j = w.indexOf("\n  }\n", i) + 4;
const src = w.slice(i, j);
let n = 0; const answers = [["cut", '{"a":"半'], ["stop", '{"a":"全"}']];
const callAI = async (a, s, m, o) => { const [r, t] = answers[n++]; o.onFinish(r); return t; };
const f = new Function("callAI", "extractJSON", "LONG_WRITE", src + "; return genJSON;")(callAI, t => JSON.parse(t), {});
f({}, "", "").then(d => { assert.strictEqual(d.a, "全", "断了就重写一遍"); assert.strictEqual(n, 2); console.log("ok"); }).catch(e => { console.error(e); process.exit(1); });
