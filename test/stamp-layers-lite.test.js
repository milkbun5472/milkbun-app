const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("邮票册小邮票不开滤镜图层、光晕只亮一次（她 2026-11-29 苹果壳邮票册崩）", () => {
  const s = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
  assert.match(s, /filter: w >= 180 \? "drop-shadow\(0 2px 3px rgba\(0,0,0,\.18\)\)" : "none"/);
  assert.match(s, /animation: "stHalo 4s ease-in-out 1"/);
  assert.ok(!/stHalo 4s ease-in-out infinite/.test(s));
});
