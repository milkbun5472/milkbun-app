// 两个人的打卡（她 2026-12-05）：TA 那格照真发生的事算，不花调用；连着几天都来了；都到了那天 +0.5 一次
const fs = require("fs"), assert = require("assert"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8"), ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
const i = app.indexOf("  const hisVisitDays = cid => {"), j = app.indexOf("  // 情侣空间·甜蜜值每日打卡", i);
const store = {}; let sweetState = null;
const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const mk = (chats, offs) => new Function("chatsRef", "offlinesRef", "loadJSON", "saveJSON", "setCoupleSweet", "ymd", "isOocMsg",
  app.slice(i, j) + "; return { sweetDuoOf, settleSweetBoth, hisVisitDays };")({ current: chats }, { current: offs || {} },
  (k, d) => (k in store ? JSON.parse(JSON.stringify(store[k])) : d), (k, v) => { store[k] = v; }, v => { sweetState = v; }, ymd, () => false);
const D = 86400000, now = Date.now(), day = n => ymd(new Date(now - n * D));
store.x_coupleSweet = { c1: { value: 1, last: day(0), days: [day(2), day(1), day(0)] } };
let K = mk({ c1: [{ role: "assistant", ts: now - 2 * D }, { role: "assistant", ts: now - 1 * D }, { role: "user", ts: now }] });
let duo = K.sweetDuoOf("c1");
assert.equal(duo.meToday, true); assert.equal(duo.hisTs, 0, "今天 TA 还没说过话：没来"); assert.equal(duo.streak, 2, "今天没凑齐，从昨天往回数：前天、昨天");
assert.equal(K.settleSweetBoth("c1"), false, "没凑齐不给");
const t0 = now - 60000;
K = mk({ c1: [{ role: "assistant", ts: now - 2 * D }, { role: "assistant", ts: now - 1 * D }, { role: "assistant", ts: t0 }, { role: "assistant", kind: "system", ts: now - 120000 }] });
duo = K.sweetDuoOf("c1");
assert.equal(duo.hisTs, t0, "系统提示不算 TA 来过，记最早真说话那一下"); assert.equal(duo.bothToday, true); assert.equal(duo.streak, 3);
assert.equal(K.settleSweetBoth("c1"), true); assert.equal(store.x_coupleSweet.c1.value, 1.5, "都到了 +0.5");
assert.equal(K.settleSweetBoth("c1"), false, "一天只给一次");
// 线下见过也算
K = mk({}, { c2: [{ msgs: [{ role: "char", ts: t0 }] }] });
assert.equal(K.hisVisitDays("c2")[ymd(new Date(t0))], t0);
// 接线：首页那一条、两个人都到了中间亮、不让 TA 知道她打没打（她说第 4 条不要）
assert.ok(/"data-wk": "usduo"/.test(ui) && /side\("ta", paChar/.test(ui) && /side\("me", myChar/.test(ui));
assert.ok(/onCheckinSweet: checkinSweet, sweetDuoOf: sweetDuoOf, onSettleSweetBoth: settleSweetBoth,/.test(app));
assert.ok(!/还没来打卡|今天还没打卡/.test(app.slice(app.indexOf("const ctxFor = "), app.indexOf("const ctxFor = ") + 60000)), "聊天里不告诉 TA 她打没打");
console.log("ok");
