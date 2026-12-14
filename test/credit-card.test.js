const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), u = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert(/const spendableOf = mask => balanceOf\(mask\) \+ creditAvail\(\);/.test(a));
assert(/if \(d < 0 && !\/\^\(manual\|entry\|credit_repay\)\$\/\.test/.test(a), "余额不够的那截刷卡，手动和还卡不刷");
assert((a.match(/spendableOf\(/g) || []).length >= 10, "各处够不够都算上卡");
assert(/due: bd \+ 10 \* 86400000/.test(a) && /owe \* 0\.0005 \* days/.test(a), "出账十天还、逾期日息万五");
assert(/_cr\.taKnows && _cr\.used > 0\.005/.test(a), "让 TA 知道才说");
assert(/function CreditCardBox/.test(u) && /h\(CreditCardBox,/.test(u));
console.log("ok");
