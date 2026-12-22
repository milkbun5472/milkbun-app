// 群友 2026-12-23「选了亲属卡，自动送给我了」：给TA点外卖、送礼也能刷亲属卡
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8"), app = R("app.js"), ui = R("screens-ui.js");
const cut = (s, a, b) => { const i = s.indexOf(a); assert.ok(i > 0, a); return s.slice(i, s.indexOf(b, i)); };
test("外卖「给TA点一份」能挑卡，刷卡走同一处 kinCharge，刷不成就停住", () => {
  assert.match(ui, /k === "forchar" \? h\("div"[^\n]*KinPayPick, \{ value: kin/);
  assert.match(ui, /kin: mode === "forchar" \? kin : ""/);
  assert.match(cut(app, "      forchar: () => {", "    if (!byMode[mode])"), /if \(opts && opts\.kin\) \{ if \(!kinCharge\(opts\.kin, total,[^\n]*return false; \}/);
});
test("购物送礼两处（单人、群里）都带着挑的那张卡", () => {
  assert.equal((ui.match(/pick: pickN, kin: giftKin/g) || []).length, 2);
  assert.match(cut(app, '} else if (mode === "gift") {', '} else if (mode === "paylater") {'), /if \(!kinCharge\(opts\.kin, total,[^\n]*\) return; \}/);
});
test("额度不够：外卖的单子、购物车里的东西都还在", () => {
  assert.match(app, /return payWithKinship\(target\.id, \[item\], total\);/);
  assert.match(app, /if \(!payWithKinship\(target\.id, items, total\)\) return;/);
});
