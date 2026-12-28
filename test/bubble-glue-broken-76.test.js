const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const s = fs.readFileSync("js/engine.js", "utf8"), app = fs.readFileSync("js/app.js", "utf8");
const f = new Function(s.slice(s.indexOf("const BUBBLE_DANGLE"), s.indexOf("function splitCardsAndLines")) + ";return bubbleGlueBrokenLines;")();
test("半句话断成两泡粘回去", () => {
  assert.deepEqual(f(["刚在健身会所做完核心", "训练", "两块全麦面包配了杯", "咖啡", "你呢？还没休息？", "还是", "又在做心理测试题？"]),
    ["刚在健身会所做完核心训练", "两块全麦面包配了杯咖啡", "你呢？还没休息？", "还是又在做心理测试题？"]);
});
test("能自己成句的短泡不粘", () => {
  assert.deepEqual(f(["到家了。", "晚安", "嗯", "好"]), ["到家了。", "晚安", "嗯", "好"]);
  assert.deepEqual(f(["今天好累啊😮‍💨", "抱抱"]), ["今天好累啊😮‍💨", "抱抱"]);
});
test("单聊群聊都接上", () => {
  assert.match(app, /if \(_splitOn && typeof bubbleGlueBrokenLines === "function"\) words = bubbleGlueBrokenLines\(words\)/);
  assert.match(app, /bubbleGlueBrokenLines\(_gLines\.map/);
});
test("「怎么」这种单发起下一句的不粘到上一句尾巴上（她 2026-11-25）", () => {
  assert.deepEqual(f(["而且他家牛排切得厚", "煎出来汁水多", "怎么", "嫌我买太勤了？"]), ["而且他家牛排切得厚", "煎出来汁水多", "怎么", "嫌我买太勤了？"]);
  assert.deepEqual(f(["刚在健身会所做完核心", "训练"]), ["刚在健身会所做完核心训练"], "真尾巴照粘");
});
test("递东西、叫人看的那一声自己成一泡（她 2026-11-28「……毛病看吧」）", () => {
  assert.deepEqual(f(["随便找一张都挑不出毛病", "看吧"]), ["随便找一张都挑不出毛病", "看吧"]);
  assert.deepEqual(f(["刚出炉的你尝尝这个", "喏"]), ["刚出炉的你尝尝这个", "喏"]);
  assert.deepEqual(f(["两块全麦面包配了杯", "咖啡"]), ["两块全麦面包配了杯咖啡"]);
});
test("一两个字、以语气词收尾的自己成一泡（她 2026-12-01「爱么」）：按样子认，不用再一个个加词", () => {
  assert.deepEqual(f(["看你跟别人在一块儿心里就不痛快", "爱么", "就是三年过到现在"]), ["看你跟别人在一块儿心里就不痛快", "爱么", "就是三年过到现在"]);
  assert.deepEqual(f(["今晚我在楼下等你很久", "好吗"]), ["今晚我在楼下等你很久", "好吗"]);
  assert.deepEqual(f(["那我先把灯给你关上", "睡了"]), ["那我先把灯给你关上", "睡了"]);
  assert.deepEqual(f(["两块全麦面包配了杯", "咖啡"]), ["两块全麦面包配了杯咖啡"], "半截名词照粘");
});

test("「得很」收尾是说完了，不把下一泡粘上来（她 2026-12-28「你倒好没断句」）", () => {
  const s = require("node:fs").readFileSync(require("node:path").resolve(__dirname, "..", "js/engine.js"), "utf8");
  const i = s.indexOf("const BUBBLE_DANGLE ="), j = s.indexOf("function splitCardsAndLines");
  const g = new Function(s.slice(i, j) + ";return bubbleGlueBrokenLines")();
  require("node:assert/strict").deepEqual(g(["脑子清白得很", "你倒好"]), ["脑子清白得很", "你倒好"]);
  require("node:assert/strict").deepEqual(g(["我离公寓就", "剩两条街了"]), ["我离公寓就剩两条街了"]);
});
