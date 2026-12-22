const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs");
const src = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const a = src.indexOf("function splitBilingual("), b = src.indexOf("function joinBilingualLines"), c = src.indexOf("\nfunction ", b + 10);
const { sb, jl } = new Function(src.slice(a, c) + "\nreturn { sb: splitBilingual, jl: joinBilingualLines };")();
const EN = "better not be some other guy whose notes you're rating", ZH = "最好不是在给别的男生的笔记打分";
test("句尾多一根竖线、竖线连着写，照样劈得开", () => {
  for (const x of [`${EN} | ${ZH} |`, `${EN} ｜ ${ZH}｜`, `${EN} || ${ZH}`, `${EN} | | ${ZH} | |`, `${EN} | ${ZH}`]) assert.deepEqual(sb(x, false), { text: EN, zh: ZH }, x);
});
test("只写了竖线没写译文：摘掉竖线，留给「译」现翻", () => {
  assert.deepEqual(sb(EN + " |", false), { text: EN, zh: "" });
  assert.equal(sb("今天好冷 |", false), null);
});
test("竖线留在上一行、中译换行：接回来", () => {
  assert.deepEqual(jl([EN + " |", ZH], false, {}), [EN + " | " + ZH]);
  assert.deepEqual(jl(["hi |", "[表情] 可怜"], false, {}), ["hi |", "[表情] 可怜"]);
});
test("打头的竖线、好几对接着写，跟原来一样", () => {
  assert.equal(sb("| 你好", false), null);
  assert.deepEqual(sb("hello|你好 bye|再见|", false), { text: "hello\nbye", zh: "你好\n再见" });
});
