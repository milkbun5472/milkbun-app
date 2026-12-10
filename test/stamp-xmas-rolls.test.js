const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), core = fs.readFileSync(__dirname + "/../js/stamps-core.js", "utf8");
test("限定池：每张掷一个场合，同一期写过的那几张摘给他换开", () => {
  const x = core.slice(core.indexOf('id: "xmas26"'), core.indexOf('id: "newyear27"'));
  assert.ok(/rolls: \[/.test(x));
  assert.strictEqual((core.match(/\n      rolls: \[/g) || []).length, 6, "每一期限定都要有场合");
  assert.ok(/rolls: Array\.isArray\(x\.rolls\) \? x\.rolls : \[\]/.test(app));
  assert.ok(app.includes("+ stampRollLine(card) + stampSamePeriod(card, char.id)"));
  assert.ok(/x\.limited === card\.limited/.test(app.slice(app.indexOf("const stampSamePeriod"), app.indexOf("const stampRollLine"))));
});
