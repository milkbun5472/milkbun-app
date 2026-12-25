// 半句话被断成两泡（2026-10-28 截图）：停在「只要」这种说不完的词上、下一泡一两个字接逗号，粘回去
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const a = src.indexOf("const BUBBLE_DANGLE"), b = src.indexOf("function splitCardsAndLines");
const ctx = {}; vm.createContext(ctx); vm.runInContext(src.slice(a, b) + ";this.glue = bubbleGlueBrokenLines;", ctx);
const g = l => ctx.glue(l);

test("停在「只要」上：粘下一泡", () => {
  assert.deepEqual(g(["要是忙完了给我回个字，哪怕发个表情也行，只要", "让我知道你在看手机就行"]), ["要是忙完了给我回个字，哪怕发个表情也行，只要让我知道你在看手机就行"]);
});
test("下一泡一个字接逗号：粘回上一句", () => {
  assert.deepEqual(g(["我这会儿去买虾，等会儿直接去你公司楼下堵", "人，免得你下班挤车受冻"]), ["我这会儿去买虾，等会儿直接去你公司楼下堵人，免得你下班挤车受冻"]);
});
test("自己能起头的不粘", () => {
  assert.deepEqual(g(["我这会儿去买虾等会儿过去找你", "嗯，你先忙"]), ["我这会儿去买虾等会儿过去找你", "嗯，你先忙"]);
  assert.deepEqual(g(["我这会儿去买虾", "等会儿去你公司楼下"]), ["我这会儿去买虾", "等会儿去你公司楼下"]);
});
test("停在「就／才／都／太」这种副词上：粘下一泡（2026-12-22「我离公寓就」「剩两条街了」）", () => {
  assert.deepEqual(g(["我离公寓就", "剩两条街了 马上到家"]), ["我离公寓就剩两条街了 马上到家"]);
  assert.deepEqual(g(["今天真的太", "累了"]), ["今天真的太累了"]);
});
test("单独一泡就是完整一句的不粘：「我也」「我会」", () => {
  assert.deepEqual(g(["我也", "想你了"]), ["我也", "想你了"]);
  assert.deepEqual(g(["我会", "早点回来"]), ["我会", "早点回来"]);
  assert.deepEqual(g(["好", "那就"]), ["好", "那就"]);
});
test("「有啊，」「真的，」是下一句自己起的头，不粘；断在词里的照旧粘（2026-12-25）", () => {
  for (const x of ["有啊，我十三岁进京前住的那个院子一直给我留着呢", "真的，不骗你", "会吗，我怎么不觉得"]) assert.deepEqual(g(["十二年没见了，这回确实能多待一阵", x]), ["十二年没见了，这回确实能多待一阵", x]);
  assert.equal(g(["我今天早上把那一整套核心训", "练，做完了"]).length, 1);
  assert.equal(g(["我今天早上把那一整套动作都做完", "了，累得不行"]).length, 1);
});
test("「走，去沙发那边」是招呼一声起的头，不粘；「往前／走」照旧粘（2026-12-25）", () => {
  for (const x of ["走，去沙发那边，现在就开始算", "走"]) assert.equal(g(["晚上客厅靠窗那边有点漏风我把毛毯抱着了", x]).length, 2);
  assert.equal(g(["毯子和枕头我都已经给你拿好", "来，坐这儿"]).length, 2);
  for (const p of ["你牵着我的手咱们慢慢往前", "等会儿吃完饭了我们一起", "外面下着这么大雨你先别"]) { assert.equal(g([p, "走，别着急"]).length, 1); assert.equal(g([p, "走"]).length, 1); }
});
