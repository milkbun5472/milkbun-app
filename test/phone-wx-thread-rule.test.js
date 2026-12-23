const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/phone.js"), "utf8");
test("查手机生成微信：三处都带「每一条都是在回前面某个人刚说的话」（只写一份）", () => {
  assert.strictEqual((src.match(/const WX_THREAD_RULE = /g) || []).length, 1);
  assert.strictEqual((src.match(/\+ WX_THREAD_RULE \+/g) || []).length, 3);
  assert.ok(src.indexOf("const WX_THREAD_RULE") < src.indexOf("const PHONE_APPS"));
});
