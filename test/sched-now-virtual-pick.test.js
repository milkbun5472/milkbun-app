// 她 2026-12-19：NOW 那格的「几点」跟挑那一段同一只钟——「日程照这只钟排」开着才照虚拟，关着照现实（规矩 2026-10-20）
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("schedNowShowFor 用 planMinute 显示几点，不再单独照虚拟钟重挑", () => {
  const i = app.indexOf("const schedNowShowFor = "), seg = app.slice(i, i + 600);
  assert.match(seg, /window\.ScheduleClock\.planMinute\(char, Date\.now\(\), -new Date\(\)\.getTimezoneOffset\(\)\)/);
  assert.doesNotMatch(seg, /characterFrame|currentSeqIdx\(disp, fr\.minute\)/);
});
