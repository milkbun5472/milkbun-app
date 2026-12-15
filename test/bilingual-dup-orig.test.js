const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/engine.js"), "utf8");
const sb = new Function(src.slice(src.indexOf("function splitBilingual("), src.indexOf("function joinBilingualLines")) + "\nreturn splitBilingual;")();
test("原文抄了两遍（韩文 | 同一句韩文 | 中文）也劈得开", () => {
  const r = sb("아, 추워... 보여 줄까? | 아, 추워... 보여 줄까? | 啊，好冷……给你看好不好？", false);
  assert.deepStrictEqual(r, { text: "아, 추워... 보여 줄까?", zh: "啊，好冷……给你看好不好？" });
  assert.deepStrictEqual(sb("Hi | 你好", false), { text: "Hi", zh: "你好" });
});
