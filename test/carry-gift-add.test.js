// 群友 2026-12-02「随身物的收到的礼物可以自己手动添加吗？线下送了几样东西想加在上面」
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const ui = fs.readFileSync(path.join(__dirname, "../js/screens-ui.js"), "utf8"), app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
test("收到的礼物能自己添一件：一路递到那一格，落盘走 recordGiftReceived，来历进写想法那一枪", () => {
  assert.match(ui, /function Carry\(\{ onAddGift,/);
  assert.match(ui, /char, data, gifts, busyKey, giftBusy, closetBusy, carryPins, onAddGift,/);
  assert.match(ui, /onWear, onAddGift, onBack\n/);
  assert.match(ui, /function CarrySection\(\{ char, sectionKey, data, gifts, onAddGift,/);
  assert.match(ui, /"data-wk": "carrygiftaddbtn"/);
  assert.match(ui, /onAddGift\(char\.id, giftAdd\.name\.trim\(\), giftAdd\.note\.trim\(\)\)/);
  assert.match(app, /onAddGift: \(charId, name, note\) => \{ recordGiftReceived\(charId,/);
  assert.match(app, /\.\.\.\(g\.note \? \{ note: g\.note \} : \{\}\), receivedTs/);
  assert.match(app, /const _gNote = /);
});
