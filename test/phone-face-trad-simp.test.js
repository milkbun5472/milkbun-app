const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("查手机认头像：简繁两位同名时先认一字不差的那位", () => {
  const seg = app.slice(app.indexOf("const _phoneFaceChar"), app.indexOf("window.__phoneFaceOf = "));
  assert.ok(/const literal = exacts\.filter\(x => x\.name === n \|\| x\.remark === n\);/.test(seg));
  assert.ok(/literal\.length === 1 \? literal\[0\]/.test(seg));
});
