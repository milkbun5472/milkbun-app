const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
function sameFn() {
  const i = app.indexOf("    const giftKey = x =>"), j = app.indexOf("    const _gDup =", i);
  assert.ok(i > 0 && j > i, "抠不出 giftSame");
  return new Function(app.slice(i, j) + "return giftSame;")();
}
test("名字差几个字也认成同一件；不相干的不认", () => {
  const same = sameFn();
  assert.ok(same("法式无钢圈半透几何蕾丝三角杯内衣套装", "法式半透几何蕾丝三角杯内衣套装"));
  assert.ok(same("草莓蛋糕", "草莓蛋糕"));
  assert.ok(!same("法式蕾丝内衣套装", "机械键盘"));
});
test("postCharGift：同一个人三天内送过的不再下单；送了就从心愿单拿掉", () => {
  const i = app.indexOf("  const postCharGift = (charId, name, rawPrice, rawNote, extra) => {"); assert.ok(i > 0);
  const seg = app.slice(i, i + 2600);
  assert.ok(seg.includes("o.fromCharId === charId") && seg.includes("3 * 86400000") && seg.includes("if (_gDup) return;"));
  assert.ok(seg.indexOf("if (_gDup) return;") < seg.indexOf("walletSpend("), "查重得在扣钱前面");
  assert.ok(seg.includes('saveJSON("x_shopWish", _left)'));
});
