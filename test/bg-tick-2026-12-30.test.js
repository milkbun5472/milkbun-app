// 她 2026-12-30:「就开着后台该来就来呗」——角色主动找你这件事,原来【只在 app 打开时】
// 才判断（js/app.js 那句注释写得很清楚:「只在 app 打开时跑（静态站无后台推送）」）。
// 关掉 app,他就永远不会想起你。
//
// 修法不是另写一套后台引擎,是给原来那一轮一个被叫醒的机会:
// 壳在系统给的后台窗口里叫一下 window.__bgTick(),那套判断照原样跑一遍。
// ⚠️判断只许有一份。壳里一个字都不许写「谁想说话」,否则站内改了壳不跟,两边各长各的。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const app = fs.readFileSync("js/app.js", "utf8");
const sw = fs.readFileSync("tools/ios-shell/LisaPhone/LisaPhone/AppDelegate.swift", "utf8");
const plist = fs.readFileSync("tools/ios-shell/LisaPhone/LisaPhone/Info.plist", "utf8");

test("叫的是原来那一轮，不是另写的一份", () => {
  const i = app.indexOf("window.__bgTick = ");
  assert.ok(i > 0, "没挂出来，壳叫不动");
  // 挂的必须就是那个 45 秒跑一次的 tick 本人
  assert.match(app.slice(i, i + 160), /window\.__bgTick = \(\) => \{ try \{ tick\(\); return true; \}/);
  const timer = app.indexOf("const timer = setInterval(tick, 45000);");
  assert.ok(timer > i, "__bgTick 要和那个 45 秒的定时器在同一个闭包里，否则叫的不是同一个 tick");
  assert.equal((app.match(/window\.__bgTick = /g) || []).length, 1, "只许挂一处");
});

test("组件走了就摘掉，别留个指向死闭包的钩子", () => {
  assert.match(app, /delete window\.__bgTick;/);
});

test("壳只负责叫醒，不许自己判断谁想说话", () => {
  assert.match(sw, /func runBackgroundTick\(_ task: BGAppRefreshTask\)/);
  assert.match(sw, /window\.__bgTick && window\.__bgTick\(\)/);
  // 壳里不许出现任何「挑一个角色/算思念」的痕迹
  assert.equal(/好感|思念|charId.*pick|selectChar/.test(sw.slice(sw.indexOf("func runBackgroundTick"))), false,
    "判断谁想说话只许有一份，在 js/app.js 里");
});

test("跑完先排下一次，否则这一次就是最后一次", () => {
  const i = sw.indexOf("func runBackgroundTick");
  const body = sw.slice(i, i + 1400);
  assert.match(body, /BGAppRefreshTaskRequest\(identifier: AppDelegate\.bgTaskId\)/);
  assert.ok(body.indexOf("submit(next)") < body.indexOf("evaluateJavaScript"),
    "要在干活之前就把下一次排上：这一轮超时被掐掉也不会断链");
  assert.match(body, /task\.expirationHandler = \{ finish\(false\) \}/, "系统收回窗口时要收尾，不然下次不给了");
});

test("Info.plist 两样缺一不可：缺 fetch 不给窗口，缺白名单 register 当场崩", () => {
  assert.match(plist, /<string>fetch<\/string>/);
  assert.match(plist, /<key>BGTaskSchedulerPermittedIdentifiers<\/key><array><string>com\.lisa\.xiaoshouji\.tick<\/string><\/array>/);
  // 白名单里那个 id 必须跟代码里那个一字不差
  assert.match(sw, /static let bgTaskId = "com\.lisa\.xiaoshouji\.tick"/);
});
