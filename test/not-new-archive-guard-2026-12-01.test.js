// 「看着像新档」的开机闸（她 2026-12-01 群里：卡了一下之后存档、线路、API 全没了，
//   「直接开了一个新档一样」）。仓库打开成功但读回来是空的时候，原来一条提示都没有。
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");

test("core：库是这一次才建出来的，记一笔 __idbFresh", () => {
  const s = read("core.js");
  assert.match(s, /rq\.onupgradeneeded = \(ev\) =>/);
  assert.match(s, /ev\.oldVersion === 0/);
  assert.match(s, /window\.__idbFresh\[name\] = true/);
});

test("开机闸：仓库好好的却一个角色都没有，摆一条赖着不走的横条", () => {
  const s = read("app.js");
  assert.match(s, /function showNotNewBanner/);
  // 判据：读同一处「有没有角色」（cloud 的 localMeaningful），不另写一份
  assert.match(s, /Cloud\.localMeaningful/);
  assert.match(s, /__idbFresh && window\.__idbFresh\.x_txtvault/);
  assert.match(s, /if \(!fresh \|\| stamped\) showNotNewBanner\(fresh\)/);
});

test("横条说的话：先别动手，别建角色别导入别云端恢复别退出登录", () => {
  const s = read("app.js");
  const i = s.indexOf("function showNotNewBanner");
  const body = s.slice(i, i + 2200);
  for (const w of ["别建角色", "别导入", "别点从云端恢复", "别退出登录", "地址栏"]) assert.ok(body.includes(w), w);
  // 点掉才走：不许只飘一下
  assert.ok(body.includes("我知道了"));
});

test("戳住 localStorage：它要在 IDB 空的时候还活着，所以不许搬进 IDB", () => {
  const s = read("app.js");
  assert.match(s, /localStorage\.setItem\("qq_hadData", "1"\)/);
  assert.match(s, /localStorage\.getItem\("qq_hadData"\)/);
});
