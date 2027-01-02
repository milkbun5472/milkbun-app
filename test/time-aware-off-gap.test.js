// 她 2027-01-01：关了时间感知就不该知道过了多久
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const eng = R("js/engine.js"), app = R("js/app.js");
test("记忆不挂几天前、主动开口不报几小时", () => {
  assert.equal((eng.match(/formatMemLib\(ctx\.memLib, \{ noClock: ctx\.timeAware === false && !ctx\.memDates \}\)/g) || []).length, 2);
  assert.match(eng, /const dateStamp = !noClock && window\.TemporalAnchor/);
  assert.match(app, /\(timeAwareFor\(charId\) \? "\\n\\n【隔了约 "/);
});

test("关了时间感知：主动开口不分隔了一阵还是紧挨着", () => {
  assert.match(app, /const proactiveFreshStart = !!opts\.proactive && !_noClockPro/);
  assert.match(app, /你不看钟，不知道离上面最后一句过了多久/);
  assert.match(app, /const longGapHint = !_noClockPro/);
});
