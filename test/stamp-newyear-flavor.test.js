// 新年卡池年味加足（她 2026-12-26）：说清是公历新年；画面要有一眼认得出的新年东西或时刻；场合只属于新年；补跨年穿的一身
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js", "stamps-core.js"), "utf8");
test("新年那期：公历的年、认得出的新年线索、新年的场合、过年那身", () => {
  const i = src.indexOf('id: "newyear27"'), seg = src.slice(i, src.indexOf('id: "spring27"')).split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
  assert.ok(seg.includes("公历的新年") && seg.includes("中式的年在后面「年前」那一期"));
  assert.ok(!seg.includes("不把常见的跨年意象直接套进来") && !seg.includes("不靠堆道具"));
  assert.ok(seg.includes("fit:") && seg.includes('"零点那一刻"') && seg.includes('"新年第一天的仪式"'));
});

test("新年池：古代、架空的人照自己那个年代过年，不搬到现代（她 2026-12-29）", () => {
  const s = require("node:fs").readFileSync(require("node:path").resolve(__dirname, "..", "js/stamps-core.js"), "utf8");
  const i = s.indexOf('{ id: "newyear27"'), b = s.slice(i, s.indexOf("rolls:", i));
  require("node:assert/strict").match(b, /不把你搬到现代来/);
  require("node:assert/strict").match(b, /没有钟表、现代烟花派对、现代衣服和建筑/);
  require("node:assert/strict").match(b, /不穿现代衣服/);
});
