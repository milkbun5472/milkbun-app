const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), fr = fs.readFileSync(__dirname + "/../js/fridge.js", "utf8");
test("长按菜单里图片、表情包都有「保存图片」，单聊群聊都接上", () => {
  const body = c.slice(c.indexOf("function msgSaveRef"), c.indexOf("function menuItemsForKind0"));
  assert.ok(/k === "emote"\) return m\.url/.test(body));
  assert.strictEqual((app.match(/act === "saveimg"\) \{ const ref = window\.msgSaveRef/g) || []).length, 2);
});
test("冰箱的图底下有存图", () => { assert.ok(/fridgeimgsave/.test(fr) && /saveImgOriginal\(k,/.test(fr)); });
