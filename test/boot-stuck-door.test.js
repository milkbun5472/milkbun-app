const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("开机读存档卡住或出错不再一直转：摆原文、给急救台的门，不硬进去", () => {
  const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
  assert.match(app, /setLoadErr\(String\(\(e && \(e\.stack \|\| e\.message\)\) \|\| e\)\.slice\(0, 1200\)\);/);
  assert.match(app, /const tm = setTimeout\(\(\) => setLoadSlow\(true\), 20000\);/);
  assert.match(app, /if \(!loaded && \(loadErr \|\| loadSlow\)\) body = /);
  assert.match(app, /href: "rescue\.html"/);
});
