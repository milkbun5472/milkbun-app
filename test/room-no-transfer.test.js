// 她 2026-12-21：小房间里他说发了红包却看不到，回主房间发现四个全落在那儿——房里不该有转账
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("房里：能力清单不带 transfer/redPacket、明说转不了；回来的也丢掉，不往主聊天落", () => {
  assert.match(app, /\.concat\(sideRoom \? \[\] : \["transfer", "redPacket"\]\)/);
  assert.match(app, /if \(sideRoom\) capState\.push\("这间房里转不了账、也发不了红包/);
  assert.match(app, /if \(!sideRoom\) capState\.push\("transfer：/);
  assert.match(app, /if \(sideRoom\) \{ parsed\.transfer = null; parsed\.redPacket = null; \}\n\s+if \(parsed\.transfer && Number\(parsed\.transfer\.amount\) > 0\) \{ postCharTransfer\(/);
});
