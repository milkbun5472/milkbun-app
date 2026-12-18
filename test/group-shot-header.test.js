const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/components.js"), "utf8");
test("群线下「这一幕」「大家的合影」卡头摆在场几位，不挂发起拍的那一个人", () => {
  assert.ok(/const groupShot = m\.kind === "selfie" && \(m\.third \|\| m\.photoKind === "group"\) && Array\.isArray\(members\) && members\.length > 1/.test(src));
  assert.ok(/"data-wk": "offshotcast"/.test(src) && /groupShot \? \(m\.third \? "这一幕" : "大家的合影"\)/.test(src));
});
