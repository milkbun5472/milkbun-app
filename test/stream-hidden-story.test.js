// 群友 2026-12-13：别册番外站子 4 分钟写完，App 90 秒判断线；切去别的 App 那段也被算成静默
const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const eng = fs.readFileSync("js/engine.js", "utf8");
test("写一整篇的没说等多久就按长文", () => {
  assert.match(eng, /if \(probe && probe\.story && !probe\.timeout\) probe = \{ \.\.\.probe, timeout: LONG_WRITE\.timeout/);
});
test("等的那一段里页面藏起来过，就再等一轮", () => {
  assert.match(eng, /else if \(hid && Date\.now\(\) - t0 <= TOTAL_MS\) resolve\(\{ again: true \}\)/);
  assert.match(eng, /while \(chunk && chunk\.again\)/);
});
