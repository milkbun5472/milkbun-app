// 2026-11-29 她苹果壳：开屏→加载中→闪一下又回开屏，进不去。
// autoPull 那一支的收尾是 apply + location.reload()；重开之后判据要是还成立就再走一遍，
// 无限循环，每转一圈还拿云端那份盖一次本机。判据算错过一次，往后也可能再算错——
// 所以这道闸不看判据对不对：自动恢复隔十分钟才许一次。
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs");
const cloud = fs.readFileSync(__dirname + "/../js/cloud.js", "utf8");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");

test("开机那句重载确实挂在 autoPull 的 applied 上", () => {
  assert.match(app, /Cloud\.autoPull\(\)\.then\(r => \{ if \(r && r\.applied\) location\.reload\(\)/);
});

test("autoPull：盖本机之前先看上一次是什么时候，十分钟内不许再来一次", () => {
  const i = cloud.indexOf("async autoPull()"), j = cloud.indexOf("\n    },", i);
  assert.ok(i > 0 && j > i, "抠不出 autoPull");
  const seg = cloud.slice(i, j);
  const mark = seg.indexOf("PULL_MARK"), pull = seg.indexOf("this.pull()")   /* 2026-12-01 起包了一层 withTimeout：梯子吞请求时别卡死 */, apply = seg.indexOf("await this.apply(");
  assert.ok(mark > 0 && pull > 0 && apply > pull, "顺序不对");
  assert.ok(mark < pull, "闸要立在真去拉云端之前");
  assert.match(seg, /Date\.now\(\) - last < 600000/);
  // 记时间必须在 apply 之前：apply 后面跟着 reload，写在后面就永远写不上
  assert.ok(seg.indexOf("lsRaw.set(PULL_MARK") < apply, "记时间要写在 apply 之前，否则 reload 一来就白记");
});
