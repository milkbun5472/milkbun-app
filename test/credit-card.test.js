const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), u = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert(/const spendableOf = mask => balanceOf\(mask\) \+ creditAvail\(\);/.test(a));
assert(/if \(d < 0 && !\/\^\(manual\|entry\|credit_repay\)\$\/\.test/.test(a), "余额不够的那截刷卡，手动和还卡不刷");
assert((a.match(/spendableOf\(/g) || []).length >= 10, "各处够不够都算上卡");
assert(/due: bd \+ 10 \* 86400000/.test(a) && /owe \* 0\.0005 \* days/.test(a), "出账十天还、逾期日息万五");
assert(/_cr\.taKnows && _cr\.used > 0\.005/.test(a), "让 TA 知道才说");
assert(/function CreditCardBox/.test(u) && /h\(CreditCardBox,/.test(u));
console.log("ok");
// 角色的卡
const a2 = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = a2.indexOf("  const charCardAuto = rec =>"), j = a2.indexOf("  const charCardSweep = ids =>");
const r2 = n => Math.round(Number(n) * 100) / 100;
const mk = new Function("r2", a2.slice(i, j) + "; return { charCardAuto, charCardStep, charCardOverdue };");
const K = mk(r2);
assert.strictEqual(K.charCardAuto({ monthlyIncome: 0 }).on, false, "没收入不开");
assert.strictEqual(K.charCardAuto({ monthlyIncome: 12000 }).limit, 24000);
// 余额负了刷卡
let rec = { init: true, balance: -300, monthlyIncome: 12000, ledger: [], card: { on: true, limit: 2000, used: 0, cycle: 0, bills: [], lastBill: Date.now() } };
let n = K.charCardStep(rec);
assert.strictEqual(n.balance, 0); assert.strictEqual(n.card.used, 300);
// 有钱先还账单
rec = { init: true, balance: 1000, ledger: [], card: { on: true, limit: 2000, used: 500, cycle: 0, bills: [{ id: "b", ts: Date.now(), amount: 500, paid: 0, due: Date.now() + 864e5 }], lastBill: Date.now() } };
n = K.charCardStep(rec);
assert.strictEqual(n.balance, 500); assert.strictEqual(n.card.used, 0);
// 逾期就不刷
rec = { init: true, balance: -100, ledger: [], card: { on: true, limit: 2000, used: 500, cycle: 0, bills: [{ id: "b", ts: 0, amount: 500, paid: 0, due: Date.now() - 864e5 }], lastBill: Date.now() } };
n = K.charCardStep(rec);
assert.ok(!n || n.balance === -100, "冻住了照旧透支");
console.log("char ok");
