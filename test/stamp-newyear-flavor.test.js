// 新年卡池年味加足（她 2026-12-26）：说清是公历新年；画面要有一眼认得出的新年东西或时刻；场合只属于新年；补跨年穿的一身
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js", "stamps-core.js"), "utf8");
test("新年那期：公历的年、认得出的新年线索、新年的场合、过年那身", () => {
  const i = src.indexOf('id: "newyear27"'), seg = src.slice(i, src.indexOf('id: "spring27"')).split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
  assert.ok(seg.includes("公历的新年") && seg.includes("中式的年在后面「年前」那一期"));
  assert.ok(!seg.includes("不把常见的跨年意象直接套进来") && !seg.includes("不靠堆道具"));
  assert.ok(seg.includes("fit:") && seg.includes('"零点那一刻"') && seg.includes('"新年第一天的仪式"'));
});
