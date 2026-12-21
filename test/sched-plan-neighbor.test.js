// 群友 2026-12-21：今天没排日程，状态栏一直挂着昨天那段，再排后几天照着昨天抄
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "js", "screens.js"), "utf8");
const i = src.indexOf("function schedPlanOf("), body = src.slice(i, src.indexOf("\n}\n", i) + 2);
const mk = minute => {
  const window = { ScheduleClock: { planMinute: () => minute } };
  return new Function("window", "schedLocalDayKey", "schedShiftDayKey", "schedFollowOn", "schedDayKey", body + "\nreturn schedPlanOf;")(
    window, () => "2026-12-21", (k, d) => d === -1 ? "2026-12-20" : "2026-12-22", () => true, () => "2026-12-21");
};
test("白天今天没排：不借昨天、也不借明天", () => {
  const plans = { "2026-12-20": { seqs: [1] }, "2026-12-22": { seqs: [2] } };
  assert.equal(mk(621)(null === 0 ? null : { id: "a" }, plans), null);
});
test("凌晨借昨天、晚上借明天、今天排了照今天", () => {
  const plans = { "2026-12-20": { seqs: [1] }, "2026-12-22": { seqs: [2] } };
  assert.equal(mk(120)({ id: "a" }, plans), plans["2026-12-20"]);
  assert.equal(mk(1200)({ id: "a" }, plans), plans["2026-12-22"]);
  assert.equal(mk(621)({ id: "a" }, Object.assign({ "2026-12-21": { seqs: [0] } }, plans)).seqs[0], 0);
});
