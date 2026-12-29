// 群友 2026-12-29：查手机某个对话框里他自己的话也在左边
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.resolve(__dirname, "..", "js/phone-ui.js"), "utf8");
const i = src.indexOf("const selfNames = new Set("), j = src.indexOf("// 联系人的脸", i);
const mk = (char, meName) => new Function("char", "d", "meName", src.slice(i, j) + "; return isSelfFrom;")(char, {}, meName);
test("单聊：不是对面那个人说的就是他；群里名字差一点也认得", () => {
  const f = mk({ name: "白濑理律", remark: "" }, "Lisa");
  assert.equal(f({ from: "理律" }, { type: "private", name: "澄" }), true);
  assert.equal(f({ from: "澄" }, { type: "private", name: "澄" }), false);
  assert.equal(f({ from: "小澄" }, { type: "private", name: "澄" }), false);
  assert.equal(f({ from: "白瀬 理律" .replace("瀬","濑") }, { type: "group", name: "工作群" }), true);
  assert.equal(f({ from: "部长" }, { type: "group", name: "工作群" }), false);
});
