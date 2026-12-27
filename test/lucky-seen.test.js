const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("幸运字符：重选时翻过不要的记进「见过」，新抽一套有机会混进来，选中就从见过里拿掉", () => {
  const a = rd("js/app.js"), c = rd("js/components.js");
  assert.ok(a.includes("seen: luckySeenAdd(st0.seen, st0.word)") && a.includes("cards: luckyMixSeen(cards, now)") && a.includes("seen: (st.seen || []).filter(x => x !== w)"));
  assert.ok((a.match(/cards: luckyMixSeen\(cards, now\)/g) || []).length === 2, "群和单聊两处都混");
  assert.ok(c.includes('"data-wk": "gluckyseen"'));
});
