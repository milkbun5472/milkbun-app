// 主动消息走「动念」那条时，心理底色里的「惦记」「想找她」照两个人熟到哪一步来，刚认识的不写成想念（她 2026-12-26「为啥主动消息刚认识的还在 i miss u」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("动念那段心理状态后面说明：想联系的劲有多深照关系来，不熟就不是想念", () => {
  const s = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  const i = s.indexOf("【此刻你心里的真实状态"); const seg = s.slice(i, i + 900);
  assert.ok(i > 0 && seg.includes("还不熟的话，这股劲就是想起来了、想找 Ta 说说话，算不上想念"));
});
