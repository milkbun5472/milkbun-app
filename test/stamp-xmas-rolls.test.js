const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), core = fs.readFileSync(__dirname + "/../js/stamps-core.js", "utf8");
test("限定池：每张掷一个场合，同一期写过的那几张摘给他换开", () => {
  const x = core.slice(core.indexOf('id: "xmas26"'), core.indexOf('id: "newyear27"'));
  assert.ok(/rolls: \[/.test(x));
  assert.strictEqual((core.match(/\n      rolls: \[/g) || []).length, (core.match(/\{ id: "[a-z0-9]+", series: "/g) || []).length, "每一期限定都要有场合");
  assert.ok(!/一大家子|聚会上|家人或老朋友/.test(core), "单人卡池不放一群人的场合");
  assert.ok(/Math.random\(\) < 0.5/.test(app.slice(app.indexOf("const stampRollLine"))), "只给一半起头");
  assert.ok(/rolls: Array\.isArray\(x\.rolls\) \? x\.rolls : \[\]/.test(app));
  assert.ok(app.includes("+ stampRollLine(card) + stampSamePeriod(card, char.id)"));
  assert.ok(/x\.limited === card\.limited/.test(app.slice(app.indexOf("const stampSamePeriod"), app.indexOf("const stampRollLine"))));
});

// 她 2026-12-11「现在出来的都是这种动作」：圣诞那一期有自己的一副场合，主题话写的是正在发生的事，同批几张是节里不同的时候
require("node:test")("圣诞场合不再是通用那副、主题话不再引向静物", () => {
  const fs = require("fs"), path = require("path"), assert = require("node:assert");
  const core = fs.readFileSync(path.join(__dirname, "..", "js/stamps-core.js"), "utf8");
  const x = core.slice(core.indexOf('id: "xmas26"'), core.indexOf('id: "newyear27"'));
  assert.match(x, /"平安夜", "圣诞当天"/);
  assert.doesNotMatch(x, /一个瞬间、一个神情、一个姿态/);
  assert.match(fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8"), /不是同一个场面里换一样东西摆弄/);
});
