const fs = require("fs"); const assert = require("assert");
const src = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
for (const fn of ["function OfflineMode(", "function GroupOfflineMode("]) {
  const i = src.indexOf(fn); assert(i > 0, fn);
  const body = src.slice(i, src.indexOf("\nfunction ", i + 10));
  assert(/onMouseDown: e => e\.preventDefault\(\), onClick: fire/.test(body), fn + " 发送键要不抢焦点");
}
console.log("ok");
// 安卓重开输入法要在点击里当场聚焦回来，不能只靠 setTimeout
assert(/if \(reset\) \{ try \{ el\.blur\(\); el\.focus\(\{ preventScroll: true \}\); \}/.test(src), "安卓当场聚焦");
