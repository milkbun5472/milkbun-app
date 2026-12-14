const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/const _momGate = 26 \+ /.test(a) && /Date\.now\(\) - _momLastAny >= 30 \* 60000/.test(a));
// 门槛真的散开
const gate = id => 26 + ([...String(id)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % 10);
const gs = new Set(["char_1", "char_2", "char_3", "char_4", "char_5"].map(gate));
assert.ok(gs.size >= 3, "五个人的门槛至少散成三档");
console.log("ok");
