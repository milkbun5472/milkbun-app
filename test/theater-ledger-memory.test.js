const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/theater.js"), "utf8");
test("小剧场前情：做过的事单独一栏、她记下的不挤、账本放宽", () => {
  assert.ok(/const LEDGER_KEYS = \["pinned", "done", "timeline", "facts", "openThreads", "objects"\]/.test(src));
  assert.ok(/const LEDGER_EVICT = \["timeline", "facts", "objects", "openThreads", "done"\]/.test(src), "pinned 不进淘汰名单");
  assert.ok(/shrinkLedger\(next, 5000\)/.test(src) && /done: 60/.test(src));
  assert.ok(/k === "pinned" \? pinned\.slice\(\)/.test(src), "压缩不动她记下的");
});
test("压缩失败不丢、会提示；长按能记进前情；账本能看能改", () => {
  assert.ok(/const HIST_CAP = 150;/.test(src) && /\.slice\(-HIST_CAP\)/.test(src));
  assert.ok(/catch \(e\) \{ sumFailed\(lineId\); \}/.test(src) && /n === 2\) props\.toast\("前情账本这几次没整理成/.test(src));
  assert.ok(/\["记进前情", \(\) =>/.test(src) && /"data-part": "user", "data-me": "1", key: m\.id, onPointerDown: \(\) => pressMsg\(m\)/.test(src));
  assert.ok(/"data-wk": "thrledgersave"/.test(src));
});
