const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("原文带声音标签时，译文里「（喘息）」这种短括号一起剥", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  const b = c.slice(c.indexOf("function TransText("), c.indexOf("function TransText(") + 1500);
  assert.ok(b.includes("ttsHasSoundTag(text)) zhReady = String(zhReady).replace(/[（(]\\s*[\\u4e00-\\u9fff]{1,6}\\s*[)）]\\s*/g"));
  assert.ok(b.indexOf("ttsHasSoundTag(text)) zhReady") < b.indexOf("text = showClean(text, isU)"), "要在原文剥掉标签之前看");
});
