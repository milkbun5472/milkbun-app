// 模型写反成「中文 | 外语」也认得出、对调过来（她 2026-12-02）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const eng = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(eng.slice(eng.indexOf("function splitBilingual("), eng.indexOf("// 一段里好几对")), ctx);
test("写反了就对调", () => {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.splitBilingual("你睡了吗？ | Are you asleep?"))), { text: "Are you asleep?", zh: "你睡了吗？" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.splitBilingual("你好呀。 | 안녕"))), { text: "안녕", zh: "你好呀。" });
  const j = ctx.splitBilingual("我刚起来 | うん、今起きたとこ"); assert.equal(j.text, "うん、今起きたとこ"); assert.equal(j.zh, "我刚起来");
});
test("正着写的照旧", () => {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.splitBilingual("Hello | 你好"))), { text: "Hello", zh: "你好" });
  // 两边都是中文：不当双语
  assert.equal(ctx.splitBilingual("今天 | 明天"), null);
  // 短短一个汉字词（可能是日文）不当写反
  assert.equal(ctx.splitBilingual("日本語 | japanese"), null);
});
