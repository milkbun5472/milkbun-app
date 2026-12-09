// 批量重写只成一两张（她 2026-12-09）：告诉模型哪些名字用掉了；撞名留新内容用旧名；同批旧名不算占着
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert.ok(/stampPrevLine\(prev, ser && ser\.theme\) \+ stampTakenNames\(char\.id, list\.map\(c => c\.id\), ser && ser\.series\)/.test(s));
const taken = new Function("StampsCoreSafe", s.match(/  const stampNameTaken = \(charId, selfId, name, batch, skipIds\) => \{[\s\S]*?\};\n/)[0] + "return stampNameTaken;")(() => ({ cards: [{ id: "a", charId: "x", text: { name: "温泉夜话" } }, { id: "b", charId: "x", text: { name: "汤屋灯" } }] }));
assert.strictEqual(taken("x", "c", "温泉夜话", [], []), true);
assert.strictEqual(taken("x", "c", "温泉夜话", [], ["a"]), false, "同一批正在重写的旧名不算占着");
assert.ok(/old && !stampNameTaken\(char\.id, c\.id, old, seen, ids\)\) \{ seen\.push\(old\);/.test(s), "撞名留新内容、名字照旧");
console.log("ok");
// 画卡面那一刻：哪一栏空着就往下找，最后用 gist（她 2026-12-09「卡面描述很容易空」）
assert.ok(/const what = String\(_what0 \|\| ""\)\.trim\(\) \|\| String\(tx\.gist \|\| ""\)\.trim\(\) \|\| String\(tx\.shot \|\| ""\)\.trim\(\);/.test(s));
assert.ok(/\(tx\.open \|\| tx\.line \|\| tx\.rest \|\| tx\.sequel \|\| ""\)/.test(s));
console.log("ok2");
