// 桌面组件「自己写」导入导出（她 2026-12-15「桌面组件也支持导入导出文档」）
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");

test("导入走公共读文件那一份，导出把 {{图N}} 换成图本身装进一个 .html", () => {
  const i = comp.indexOf('"data-wk": "decorcodeio"');
  assert.ok(i > 0, "编辑页没有导入导出那一排");
  const row = comp.slice(i, i + 1500);
  assert.match(row, /readTextFileGuarded\(f, /);
  assert.match(row, /exportDecorCode\(A\.detail, A\.photos, /);
  const a = comp.indexOf("async function exportDecorCode("), b = comp.indexOf("// 「自己写」里用到的图", a);
  assert.ok(a > 0 && b > a, "抠不出 exportDecorCode");
  const fn = comp.slice(a, b);
  assert.match(fn, /var key = "\{\{图" \+ \(i \+ 1\) \+ "\}\}"/);
  assert.match(fn, /txt\.split\(key\)\.join\(data\)/);
  assert.match(fn, /saveTextFile\(.*"-组件\.html", txt, "text\/html"\)/);
});
