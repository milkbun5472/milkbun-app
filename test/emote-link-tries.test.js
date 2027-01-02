// 她 2027-01-02：链接版的表情包，别的小手机显示得出来、我们的不行
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const e = R("js/engine.js"), i = e.indexOf("function emoteLinkCut("), j = e.indexOf("function resolveImg(v)");
const { emoteLinkLines: L, emoteLinkFix: F, emoteLinkTries: T } = new Function(e.slice(i, j) + "return { emoteLinkLines, emoteLinkFix, emoteLinkTries };")();
const pairs = t => L(t).map(x => [x.keyword, x.url]);
test("链接后面贴着的标点、括号、字不算进链接", () => {
  for (const tail of ["，", "。", ")", "）", "；", '"', "】", ",", "，开心", "开心"]) assert.equal(F("https://a.cn/x.jpg" + tail), "https://a.cn/x.jpg", tail);
  for (const u of ["https://a.cn/x.jpg?w=1&t=a.b", "https://a.cn/开心.png", "https://a.cn/滚！.png", "https://a.cn/x(1).png", "https://a.cn/p?url=https://b.cn/x.png", "https://a.cn/x.jpg!w200", "https://a.cn/id/123", "https://a.cn/x.jpg/webp", "https://a.cn/x.jpg,w_200.webp"]) assert.equal(F(u), u);
});
test("各种写法的清单都读得出名字和链接", () => {
  const A = "https://a.cn/1.jpg", B = "https://a.cn/2.gif";
  assert.deepEqual(pairs("开心：" + A + "，\n哭 " + B), [["开心", A], ["哭", B]]);
  assert.deepEqual(pairs("开心" + A + "，哭" + B), [["开心", A], ["哭", B]]);
  assert.deepEqual(pairs(A + " 开心\n" + B + " 哭"), [["开心", A], ["哭", B]]);
  assert.deepEqual(pairs("![开心](" + A + ")"), [["开心", A]]);
  assert.deepEqual(pairs('<img src="' + A + '" alt="哭">'), [["哭", A]]);
  assert.deepEqual(pairs('<img src="' + A + '">'), [["表情", A]]);
  assert.deepEqual(pairs("1.不开心\n" + A), [["不开心", A]]);
  assert.deepEqual(pairs("开心 a.cn/1.jpg"), [["开心", A]]);
  assert.deepEqual(pairs("开心(大笑)：" + A), [["开心(大笑)", A]]);
});
test("依次试：https 不带来源 → 带来源 → 原样 http", () => {
  assert.deepEqual(T("http://a.cn/1.jpg").map(x => [x.src.slice(0, 5), x.ref]), [["https", "no-referrer"], ["https", "strict-origin-when-cross-origin"], ["http:", "no-referrer"]]);
  assert.equal(T("blob:x").length, 1); assert.equal(T("").length, 1); assert.equal(T(undefined).length, 1);
});
test("表情图只从 StickerImg 出屏", () => {
  for (const f of ["js/components.js", "js/screens-ui.js"]) assert.doesNotMatch(R(f), /src: stickerSrc\([^\n]*referrerPolicy/, f);
});
