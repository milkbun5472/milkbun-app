// 她 2026-12-18：心声卡 HTML 也能跟 CSS（聊天美化我的几套）一样分夹子
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const c = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
test("我存的心声卡：每张记 folder，夹子从卡上数出来；存的时候停在哪个夹子就放进哪个；盲盒也能按夹子筛", () => {
  const i = c.indexOf("const stateTplDirs = "); assert.ok(i > 0);
  const dirs = new Function("return " + c.slice(i + "const stateTplDirs = ".length, c.indexOf(";\n", i)))();
  assert.deepEqual(dirs([{ folder: "粉" }, {}, { folder: " 粉 " }, { folder: "黑" }]), ["粉", "黑"]);
  assert.match(c, /dir \? \{ folder: dir \} : \{\}/);
  assert.match(c, /"data-wk": "statetplmovebtn"/);
  assert.match(c, /function StateTplBoxPick[\s\S]{0,400}stateTplDirs\(all\)/);
});
