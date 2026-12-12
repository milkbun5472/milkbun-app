const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("导出这几个人：存的是打好的那一包，不再引用没定义的 text", () => {
  const seg = app.slice(app.indexOf("const doExportChars = async ids =>"), app.indexOf("打包好了", app.indexOf("const doExportChars = async ids =>")));
  assert.ok(/saveTextFile\(name, JSON\.stringify\(charPack\), "application\/json"\)/.test(seg));
  assert.ok(!/saveTextFile\(name, text,/.test(seg));
});
