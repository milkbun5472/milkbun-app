// 提醒要「到点自己响」，不是「下次打开 app 时告诉你已经过期了」。
//
// 原来只有 app.js 早晚安 tick 那一条路：它在【打开 app 的那一刻】才扫到期。
// 不开 app 就永远不响——备忘录里设的提醒等于白设。
// 现在把时间点提前交给系统（原生壳的 UNCalendarNotificationTrigger），
// app 关着也会响；排不了的设备（网页 / 主屏 PWA）行为一个字都不变。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function boot(withBridge) {
  const calls = [], store = new Map();
  const handler = { postMessage: async p => { calls.push(p); 
    if (p.action === "permission") return { permission: "granted" };
    if (p.action === "status") return { permission: "default" };   // 开机问的那一下:还没点过「开启通知」
    if (p.action === "scheduled") return { ids: ["sched:a", "sched:b"] };
    return { ok: true }; } };
  const win = { location: { href: "https://fixture.test/" }, history: { replaceState() {} } };
  if (withBridge) win.webkit = { messageHandlers: { nativeNotify: handler } };
  const ctx = { URL, setTimeout, document: { visibilityState: "hidden" },
    localStorage: { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    navigator: {}, window: win };
  vm.runInNewContext(fs.readFileSync("js/notify.js", "utf8"), ctx);
  return { api: ctx.window.Notify, calls };
}

test("多退少补：过去的不排、按时间排、最多 48 条、统一前缀", async () => {
  const b = boot(true);
  await b.api.enable();
  const now = Date.now();
  const list = [{ id: "past", at: now - 60000, title: "已经过去" }];
  for (let i = 60; i >= 1; i--) list.push({ id: "r" + i, at: now + i * 3600000, title: "第" + i });
  assert.equal(await b.api.scheduleMany(list), true);

  const sent = b.calls.filter(c => c.action === "schedule").pop();
  assert.ok(sent, "没把名单递给壳");
  assert.equal(sent.prefix, "sched:");
  assert.equal(sent.items.length, 48, "iOS 只排得下 64 条，必须自己截");
  assert.ok(!sent.items.some(x => x.id === "sched:past"), "过去的时间点不该排");
  assert.equal(sent.items[0].id, "sched:r1", "最近的排在最前");
  for (let i = 1; i < sent.items.length; i++) {
    assert.ok(sent.items[i].at >= sent.items[i - 1].at, "必须按时间排好再截，不然截掉的是最近的");
  }
});

test("没授权、没 id 的不排；排不了的设备如实返回 false，不假装成功", async () => {
  const yes = boot(true);
  // 还没 enable()，授权状态是 default
  assert.equal(await yes.api.scheduleMany([{ id: "x", at: Date.now() + 99999 }]), false);
  await yes.api.enable();
  assert.equal(await yes.api.scheduleMany([{ at: Date.now() + 99999 }]), true);
  const sent = yes.calls.filter(c => c.action === "schedule").pop();
  assert.equal(sent.items.length, 0, "没 id 的排了也撤不掉，不许排");

  const no = boot(false);
  assert.equal(no.api.canSchedule(), false);
  assert.equal(await no.api.scheduleMany([{ id: "x", at: Date.now() + 99999 }]), false);
  assert.equal((await no.api.scheduled()).length, 0);
  assert.equal(no.calls.length, 0, "没有桥就别发消息");
});

test("问系统还排着哪些，拿回来的是去掉前缀的 id", async () => {
  const b = boot(true);
  assert.equal((await b.api.scheduled()).join(","), "a,b");
});

test("桩钉在写入方：提醒存的是 anchor + startTime，字段名改了这条就红", () => {
  const memo = fs.readFileSync("js/memo.js", "utf8");
  assert.match(memo, /repeat: repeat, anchor: anchor, startTime: startTime/,
    "写入方字段名变了 —— remindFireTs 读的那几个得跟着改");
  assert.match(memo, /function remindFireTs\(r\)/);
  assert.match(memo, /nextOccur\(r, todayMid\(\)\)/, "算下一次发生只许有一份，别另写一套日期算法");
  assert.match(memo, /d\.setHours\(hm \? Math\.min\(23, Number\(hm\[1\]\)\) : 9/, "没填时刻的按 9:00，不许半夜响");
});

test("存一次就对一次账；tick 里也补一次（重复提醒响过要排下一次）", () => {
  const memo = fs.readFileSync("js/memo.js", "utf8");
  const app = fs.readFileSync("js/app.js", "utf8");
  assert.match(memo, /function saveData\(d\) \{ saveJSON\("x_memo", d\); syncSchedules\(d\); \}/,
    "增删改提醒都从 saveData 过，闸要挂在这一处");
  assert.equal((memo.match(/N\.scheduleMany\(/g) || []).length, 1, "只许有一处往外递名单");
  assert.match(memo, /window\.memoSyncReminders = function/);
  assert.match(app, /window\.memoSyncReminders\(\);/, "tick 里要补一次，否则重复提醒只响第一回");
  assert.match(memo, /screen: "memo"/, "点开通知要落回备忘录");
});

test("壳那头：按日历排、只动自己前缀那批、不碰聊天气泡", () => {
  const sw = fs.readFileSync("tools/ios-shell/LisaPhone/LisaPhone/AppDelegate.swift", "utf8");
  assert.match(sw, /case "schedule":/);
  assert.match(sw, /case "scheduled":/);
  assert.match(sw, /UNCalendarNotificationTrigger\(dateMatching: parts, repeats: false\)/,
    "要用日历触发器：按秒数倒数的那种手机一重启就没了");
  assert.match(sw, /\$0\.hasPrefix\(prefix\) && !want\.contains\(\$0\)/,
    "撤的时候只许撤自己前缀那批，聊天气泡那条路一个都不能碰");
});
