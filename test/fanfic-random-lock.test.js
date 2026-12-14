const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const src = fs.readFileSync(__dirname + "/../js/fanfic.js", "utf8");
test("随机写谁：手动只填一边就锁住那一位", () => {
  const i = src.indexOf("function rollCP()"); const body = src.slice(i, i + 1200);
  assert.ok(src.includes("function rndLock()"));
  assert.ok(/rndLock\(\)/.test(body) && /lock\.concat\(/.test(body), "锁住的那一位要拼在抽到的前面");
  assert.ok(/lock\.indexOf\(id\) < 0/.test(body), "抽的池子里不能再抽到锁住的那位");
});
