const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const i = s.indexOf("function looseJSONRepair"), j = s.indexOf('if (typeof window !== "undefined") window.looseJSONRepair');
const f = new Function(s.slice(i, j) + ";return looseJSONRepair")();
test("正文里没转义的英文引号、裸换行也解得开；runProbe 在补打之前先试它", () => {
  assert.deepStrictEqual(f('{"since":"他说"别管我"然后\n走了","cards":[{"slot":"sleep"}]}'), { since: '他说"别管我"然后\n走了', cards: [{ slot: "sleep" }] });
  assert.strictEqual(f("不是 JSON"), null);
  const rp = s.slice(s.indexOf("async function runProbe("));
  assert.ok(rp.indexOf("looseJSONRepair(raw)") > 0 && rp.indexOf("looseJSONRepair(raw)") < rp.indexOf("【⚠️上一次的输出没能解析】"));
});
