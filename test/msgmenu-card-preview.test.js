// 长按一张卡（群友 2026-12-07 截图：邮票册「今天的信」长按，上面端出来的是「〔从邮票册给你寄了…〕」原文）：
//   分享卡端那张卡本身，别的卡去掉外面那层〔〕
const assert = require("assert"), fs = require("fs"), path = require("path");
const c = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
const body = c.slice(c.indexOf("function MsgMenu("), c.indexOf("// ---- state card"));
assert.ok(/const Card = message && message\.kind && typeof shareCardOf === "function" \? shareCardOf\(message\.kind\) : null;/.test(body), "认得出是卡");
assert.ok(/h\(Card, \{ m: message, isU: !!isMine, preview: true \}\)/.test(body) && /pointerEvents: "none"/.test(body), "端那张卡、点不动");
assert.ok(/txt\.replace\(\/\^〔\(\[\^〕\]\*\)〕\/, "\$1"\)/.test(body) && /WebkitBoxOrient: "vertical" \} \}, shown\)/.test(body), "别的卡去掉〔〕");
assert.ok(/"stampletter"\) return window\.StampLetterCard/.test(c), "今天的信是分享卡那一类");
console.log("ok");
// 按卡旁边空白不弹（群友 2026-12-07）
{ const fn = new Function(c.slice(c.indexOf("function cardPressOnRowGap("), c.indexOf("function cardPressRow(")) + "; return cardPressOnRowGap;")();
  const row = {}, card = {}, wrap = { firstElementChild: row };
  assert.strictEqual(fn({ target: row, currentTarget: wrap }), true, "按在这一行的空白上");
  assert.strictEqual(fn({ target: card, currentTarget: wrap }), false, "按在卡上照常长按");
  assert.ok(/onTouchStart: o\.selMode \? undefined : e => \{ if \(!cardPressOnRowGap\(e\)\) o\.startPress\(i\); \}/.test(c), "触摸接上");
  console.log("ok2"); }
