const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const r = fs.readFileSync(__dirname + "/../js/radio.js", "utf8");
test("主持回她的那几句：同一个人连着说的并成一口气，先合成下一口", () => {
  const seg = r.slice(r.indexOf("const sayLines = (ls, run) =>"), r.indexOf("const sendCall"));
  assert.ok(/g\.voice === v\) g\.text \+= " " \+ ln\.text/.test(seg));
  assert.ok(/ttsWarm\(nx\.text, nx\.voice\)/.test(seg));
});
