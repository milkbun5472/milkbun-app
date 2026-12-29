// 她 2026-12-29：礼物盒补挂点，不想要盒子也能用 CSS 拆成一张卡
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const comp = fs.readFileSync(path.resolve(__dirname, "..", "js/components.js"), "utf8");
const ts = fs.readFileSync(path.resolve(__dirname, "..", "js/theme-studio.js"), "utf8");
test("礼物盒每层一个挂点，默认样子在 :where 里，元素上不写死", () => {
  const i = comp.indexOf("function GiftCard("), b = comp.slice(i, comp.indexOf("function giftStyleOnce"));
  for (const k of ["giftcard", "giftpack", "giftbody", "giftlid", "giftribbon", "giftbow", "gifttag", "giftname", "giftnote", "giftstatus"]) {
    assert.ok(b.includes('"data-wk": "' + k + '"'), k);
    assert.ok(comp.includes(':where([data-wk="' + k + '"])'), k + " 默认样式");
    assert.ok(ts.includes('["' + k + '", '), k + " 登记");
  }
  assert.ok(!/"data-wk": "gift(pack|body|lid|tag|name)"[^)]*style:/.test(b), "又写回了行内样式");
});
