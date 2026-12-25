// 造物集的 app 往主屏摆一个能直接戳的摆件（她 2026-12-25）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), hands = R("js/maker-hands.js"), comp = R("js/components.js"), maker = R("js/maker.js");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };
const clean = new Function("S", "pics", cut(hands, "  const POKE_MAX", "  const LIFE = {") + "return cleanPoke;")(v => v == null ? "" : String(v), v => v.filter(x => /^data:image\/png;base64,/.test(x || "")));
test("只收图和字：没有图、网址图都不行，位置压在 0 到 1，话截短", () => {
  assert.throws(() => clean({ image: "https://x/y.png" }), /要给一张图片/); assert.throws(() => clean({ image: "data:image/png;base64," + "a".repeat(900001) }), /太大/);
  const p = clean({ image: "data:image/png;base64,aa", fit: "stand", name: "甲", spots: [{ x: 5, y: -1, lines: ["好".repeat(300), "", null] }], lines: "别戳" });
  assert.equal(p.stand, true); assert.deepEqual([p.spots[0].x, p.spots[0].y, p.spots[0].lines.length, p.spots[0].lines[0].length], [1, 0, 1, 120]); assert.deepEqual(p.lines, ["别戳"]);
});
test("主屏那头：没有脚本小窗；箭头放过去打开 app，编辑主屏时不戳；戳了几下能读、删 app 时清掉", () => {
  const f = cut(comp, "function HomePokeFace(", "function HomeMakerWidget("); assert.doesNotMatch(f, /iframe|innerHTML|srcDoc/); assert.match(f, /if \(editMode \|\| !img\.current\) return;/); assert.match(f, /closest\("\[data-wk=decorpokeopen\]"\)\) return;/);
  assert.match(R("js/gen-frame.js"), /pokes:function\(\)/); assert.match(maker, /pokes: async/); assert.match(maker, /WK\(id\), "x_mkPoke_" \+ id\]\.forEach\(drop\)/); assert.ok(maker.includes("qiu.pokes()"));
  for (const k of ["decorpoke", "decorpokesay", "decorpokeopen"]) assert.ok(R("js/theme-studio.js").includes('["' + k + '"'), k);
});
test("戳的位置能给一整块（框），压在 0 到 1，没给宽高的照旧是一个点", () => {
  const p = clean({ image: "data:image/png;base64,aa", spots: [{ x: .5, y: .5, w: 3, h: .2 }, { x: .1, y: .1 }] });
  assert.deepEqual([p.spots[0].w, p.spots[0].h, "w" in p.spots[1]], [1, .2, false]); assert.match(comp, /if \(boxed && d > \.06\) return;/);
});
