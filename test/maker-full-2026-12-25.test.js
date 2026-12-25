// 造物集：写了 qiu-full 的 app 铺满整屏，顶栏换成两颗浮着的钮（她 2026-12-25）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("要铺满才撤顶栏；工作间里照旧；返回、重开都还在；占到哪儿告诉 app", () => {
  const m = R("js/maker.js"), b = R("js/gen-frame.js");
  assert.match(m, /full = wantFull && !inDesk;/); assert.match(m, /inDesk \|\| full \? null : h\(Head, \{ zh: app\.name/);
  const seg = m.slice(m.indexOf('"data-wk": "makerfull"'), m.indexOf("inDesk || full ? null")); assert.match(seg, /"back", "返回", onBack/); assert.match(seg, /"reload"/); assert.match(seg, /这次用了/); assert.match(seg, /pointerEvents: "none"[\s\S]*pointerEvents: "auto"/);
  assert.match(b, /init && init\.full \? "calc\("/); assert.match(b, /--qiu-top:" \+ topPx/); assert.ok(m.includes("qiu-full")); assert.ok(R("js/theme-studio.js").includes('["makerfull"'));
});
