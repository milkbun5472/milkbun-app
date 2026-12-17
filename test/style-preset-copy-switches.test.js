const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const SL = fs.readFileSync(path.join(__dirname, "../js/style-lab.js"), "utf8"), SP = fs.readFileSync(path.join(__dirname, "../js/style-presets.js"), "utf8");
test("导入的预设做了副本，还是一整列开关（认 srcCat，旧副本从勾着的块倒推）", () => {
  assert.ok(/id: "sp_pl_" \+ tag, srcCat: cat,/.test(SP));
  assert.ok(/const tag = cur\.srcCat \?/.test(SL) && /um_pl_\(\[\^_\]\+\)_\\d\+\$/.test(SL));
});
