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
  // ⚠️只认本机那个戳：新人第一次开机就把库建出来了，第二次开机「库早就在」照样成立，
  //   拿它当判据会把红条拍在一个还没建过角色的人脸上（她 2026-12-01 抓到）。
  assert.match(s, /if \(empty && stamped\) showNotNewBanner\(/);
  assert.ok(!/!fresh \|\| stamped/.test(s), "不许再拿「库早就在」当判据");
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

test("新人不许被拍：戳只在真有角色的那次开机才写", () => {
  const s = read("app.js");
  const i = s.indexOf("qq_hadData");
  const body = s.slice(Math.max(0, i - 900), i + 400);
  // 写戳的条件必须是【仓库好着且不空】
  assert.match(body, /if \(vaultOk && !empty\) \{ try \{ localStorage\.setItem\("qq_hadData"/);
});
