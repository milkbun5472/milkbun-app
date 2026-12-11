const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
test("卡册筛了某个人：没写的只数他的、只写他的", () => {
  assert.ok(/&& \(albumChar === "all" \|\| c\.charId === albumChar\)\);/.test(s));
  assert.ok(/who \? "只写这几张" : "一起写"/.test(s));
});
