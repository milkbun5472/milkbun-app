// 她 2027-01-02：表情包有人一直加载不出来——图库那一下不回话就一直转
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
test("取本机图最多等 10 秒", () => {
  assert.match(R("js/engine.js"), /Promise\.race\(\[idbVaultGet\(ref\), new Promise\(r => setTimeout\(\(\) => r\(null\), 10000\)\)\]\)/);
});
test("表情图裂了点一下再取", () => {
  const c = R("js/components.js");
  assert.match(c, /"data-wk": "emotebroken", onClick: e => \{ e\.stopPropagation\(\); setOwn\(""\); setTries\(0\); setBroken\(false\); setAgain\(n => n \+ 1\); \}/);
  assert.match(c, /\}, \[raw, url, again\]\);/);
});
