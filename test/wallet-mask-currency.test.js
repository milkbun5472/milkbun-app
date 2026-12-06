// 钱包每张面具各自的币种（她 2026-12-06）：键 __me__:面具id，没单独设就跟主面具；钱包页里所有换算都走正在看的那一个
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8"), ui = fs.readFileSync(path.join(__dirname, "..", "js/screens-ui.js"), "utf8");
assert.ok(/onSetMyCur: c => setCharCurrency\(walletPocket \? "__me__:" \+ walletPocket : "__me__", c\)/.test(app), "设币种只设正在看的那张面具");
assert.ok(/myCurKey: walletPocket && charCur && charCur\["__me__:" \+ walletPocket\] \? "__me__:" \+ walletPocket : "__me__"/.test(app), "没单独设的面具跟主面具");
const seg = ui.slice(ui.indexOf("function MyWallet("), ui.indexOf("\nfunction ", ui.indexOf("function MyWallet(") + 20));
assert.ok(!/"__me__"\)/.test(seg.replace('const CK = myCurKey || "__me__";', "")) && /M\.fmt\(n, CK\)/.test(seg), "钱包页里的换算都走 CK");
console.log("ok");
