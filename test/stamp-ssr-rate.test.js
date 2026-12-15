const test = require("node:test"), assert = require("node:assert");
global.window = global; require("../js/stamps-core.js");
const C = global.StampsCore;
const run = (rate, n) => { const st = { pulls: 0, sinceSSR: 0, sinceSR: 0, bday: {} }; let k = 0, maxGap = 0, gap = 0;
  for (let i = 0; i < n; i++) { const r = C.rollRarity(st, rate ? { ssrRate: rate } : undefined); gap++; if (r === "SSR") { k++; maxGap = Math.max(maxGap, gap); gap = 0; } } return { k, maxGap }; };
test("常驻池 SSR 档：概率升、保底缩", () => {
  const a = run(0, 20000), b = run(0.10, 20000), c = run(0.20, 20000);
  assert.ok(a.k < b.k && b.k < c.k);
  assert.ok(a.maxGap <= 60 && b.maxGap <= 30 && c.maxGap <= 15 && run(0.30, 2000).maxGap <= 15);
  assert.ok(!C.SSR_LEVELS.some(x => x.rate >= 1));
});
