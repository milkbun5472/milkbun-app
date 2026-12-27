// 壳把系统电量按标准的 getBattery 递给网页（她 2026-12-27「苹果壳也行吧」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), vm = require("vm");
const S = fs.readFileSync(__dirname + "/../tools/ios-shell/LisaPhone/LisaPhone/AppDelegate.swift", "utf8");
test("量到之前不回假数字；变了才通知；撤得掉", async () => {
  const js = S.match(/static let batteryJS = """\n([\s\S]*?)\n  """/)[1], navigator = {}, window = {}; vm.runInNewContext(js, { navigator, window, Promise, Object });
  let got = null; navigator.getBattery().then(b => { got = b; }); await new Promise(r => setTimeout(r, 5)); assert.equal(got, null);
  window.__qqBattery(0.5, false); await new Promise(r => setTimeout(r, 5)); assert.equal(got.level, 0.5); const hit = [], f = () => hit.push(got.level), c = () => hit.push("充");
  got.addEventListener("levelchange", f); got.addEventListener("chargingchange", c); window.__qqBattery(0.5, false); assert.deepEqual(hit, []); window.__qqBattery(0.19, false); window.__qqBattery(0.19, true); assert.deepEqual(hit, [0.19, "充"]);
  got.removeEventListener("levelchange", f); window.__qqBattery(0.3, true); assert.deepEqual(hit, [0.19, "充"]);
});
test("壳开了监听，页面装好、电量变、回前台都递一次", () => { assert.match(S, /isBatteryMonitoringEnabled = true/); assert.match(S, /didFinish navigation: WKNavigation!\) \{ pushBattery\(\) \}/); assert.match(S, /batteryLevelDidChangeNotification, UIDevice\.batteryStateDidChangeNotification, UIApplication\.didBecomeActiveNotification/); });
