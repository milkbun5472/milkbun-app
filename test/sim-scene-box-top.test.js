const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/sim.js", "utf8");
const box = s.match(/"data-wk": "simscenebox", style: \{[^}]*\}/)[0];
const z = Number((box.match(/zIndex: (\d+)/) || [])[1] || 0);
const pz = Math.max(0, ...[...s.matchAll(/zIndex: meTalk \? (\d+) : (\d+)/g)].map(m => Math.max(+m[1], +m[2])));
assert.ok(z > pz, "对话框要压在立绘上面");
console.log("ok");
assert(/async function trimAlphaUrl\(k\)/.test(s) && /url = useTrimmedUrl\(k\)/.test(s), "立绘显示前裁掉透明空边");
console.log("trim ok");
