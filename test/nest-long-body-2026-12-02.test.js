// 小窝长文先露一截、点「展开全文」才看整份（她 2026-12-02：
//   「这种小窝文档复制能不能弄短点预览 然后再展开长文」）
const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const src = fs.readFileSync(__dirname + "/../js/nest.js", "utf8");
const studio = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");

const a = src.indexOf("const LONG_ROWS"), b = src.indexOf("function LongBody(");
assert.ok(a > 0 && b > a, "抠不出长文块那一段");
const seg = src.slice(a, b);
const textRows = new Function(seg + "; return textRows;")();

test("短的不折：几行短句算不满八行", () => {
  assert.ok(textRows("第一行\n第二行\n第三行") <= 8);
  assert.ok(textRows("") <= 8);
});

test("长行按排版之后算：一行两百多字要算成十行，不能漏判成短的", () => {
  assert.ok(textRows("字".repeat(240)) > 8, "单行长句被当成一行了");
});

test("九行就折，八行不折", () => {
  assert.ok(textRows(Array(8).fill("短").join("\n")) <= 8);
  assert.ok(textRows(Array(9).fill("短").join("\n")) > 8);
});

test("只有收着的时候限高；展开了不许还留着 maxHeight", () => {
  const body = src.slice(b, src.indexOf("function DetailHead("));
  assert.ok(/shut \?[^]*?maxHeight/.test(body), "收起来没限高");
  assert.ok(body.indexOf("overflow: \"hidden\"") > 0, "限了高却没把溢出切掉");
  assert.ok(/long \? h\("button"/.test(body), "短的也出按钮了");
});

test("正文和预览共用这一处，不许再各写一份", () => {
  for (const wk of ["nestdocbody", "nesttopicbody", "nestpostbody", "nestpreview"]) {
    assert.ok(src.indexOf('wk: "' + wk + '"') > 0, wk + " 挂点名不是死字，全库那条「挂点真的挂着」会找不着");
  }
  assert.strictEqual(src.indexOf('maxHeight: "46vh"'), -1, "预览还是那个自己滚的框，没搬过来");
  const calls = src.match(/h\(LongBody, /g) || [];
  assert.strictEqual(calls.length, 2, "长文块的调用处不是两处：" + calls.length);
});

test("正文外面不许多包一层（别人的美化照 data-wk 写子选择器）", () => {
  assert.ok(/isPost \|\| isDoc \|\| isTopic \|\| isApp \? h\(LongBody, /.test(src), "正文被包进了一个新的 div");
});

test("复制走的是整份 payload，收着也复制全文", () => {
  const i = src.indexOf("const doCopy = async () => {");
  assert.ok(i > 0, "抠不出 doCopy");
  assert.ok(src.slice(i, i + 200).indexOf("copyText(it.payload)") > 0, "复制复制的不是整份");
});

test("「展开全文」那颗挂点登记在美化工作台里", () => {
  assert.ok(studio.indexOf('"nestlongmore"') > 0, "新挂点没登记，美化工作台里找不到它");
});
