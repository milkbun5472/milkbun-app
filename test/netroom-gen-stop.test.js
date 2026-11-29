// 联机房里中途掐断（群里 2026-11-29）：跟单聊同一个开关 x_genStopOn
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/netroom.js"), "utf8");
test("单人说、一起说都挂断点，点叉不再发剩下的", () => {
  assert.equal((src.match(/signal: ac\.signal/g) || []).length, 2);
  assert.equal((src.match(/if \(ac\.signal\.aborted\) break;/g) || []).length, 2);
  assert.match(src, /loadJSON\("x_genStopOn", false\)/);
  assert.match(src, /h\(GenStopX, \{ onStop: \(\) => stopSpeak\(k\) \}\)/);
});
