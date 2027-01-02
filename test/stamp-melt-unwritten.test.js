// 留言板 2027-01-01：没写的 R、SR 卡直接融
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8"), co = R("js/stamps-core.js"), st = R("js/stamps.js");
const a = co.indexOf("  const WRITE_STALE_MS"), b = co.indexOf("  function meltValue(c)");
const ok = new Function("window", co.slice(a, b) + "; return meltable;")({ __stampBoot: 1 });
test("攒着没写的 R、SR 能融；正在写的、SSR 不能", () => {
  for (const rarity of ["R", "SR"]) { assert.ok(ok({ rarity, held: true, writing: false })); assert.ok(!ok({ rarity, writing: true, writingBoot: 1, writingTs: Date.now() })); }
  assert.ok(!ok({ rarity: "SSR", held: true }));
});
test("一张写好的都没有，「融卡」也在", () => {
  assert.match(st, /some\(c => c\.rarity === "R" \|\| c\.rarity === "SR"\) \? h\("button", \{ "data-wk": "stampmeltbtn"/);
});
