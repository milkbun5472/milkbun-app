// 她 2026-12-19：开了虚拟时间（日程没跟钟排），NOW 那格写虚拟的 10:30，挑的却是现实 11:42 那段
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const cl = fs.readFileSync(path.join(__dirname, "..", "js", "schedule-clock.js"), "utf8");
test("schedNowShowFor：钟是虚拟的、日程没跟钟排时，照虚拟分钟重挑那一段", () => {
  const i = app.indexOf("const schedNowShowFor = "), seg = app.slice(i, i + 1400);
  assert.match(seg, /if \(fr && fr\.virtual && !fr\.schedFollow\)/);
  assert.match(seg, /window\.ScheduleClock\.currentSeqIdx\(disp, fr\.minute\)/);
});
test("currentSeqIdx 按给的分钟挑：10:30 落在 09:30 那段，不是 11:30 那段", () => {
  const i = cl.indexOf("const currentSeqIdx = "), body = cl.slice(i, cl.indexOf("\n  };\n", i) + 5);
  const f = new Function(body + "\nreturn currentSeqIdx;")();
  const seqs = [{ time: "08:00" }, { time: "09:30" }, { time: "11:30" }, { time: "13:30" }];
  assert.equal(f(seqs, 630), 1);
  assert.equal(f(seqs, 702), 2);
});
