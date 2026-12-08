// 情侣空间的冰箱（她 2026-12-05）
const fs = require("fs"), assert = require("assert"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js", "fridge.js"), "utf8");
const store = {};
let probeReply = null, lastProbe = null;
global.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
global.CustomEvent = function (n, o) { this.type = n; this.detail = o && o.detail; };
global.loadJSON = (k, d) => (k in store ? JSON.parse(JSON.stringify(store[k])) : d);
global.saveJSON = (k, v) => { store[k] = JSON.parse(JSON.stringify(v)); };
global.runProbe = async (route, ctx, probe) => { lastProbe = probe; return probeReply; };
new Function(src)();
const K = global.window.FridgeKit;
const C = { id: "c1", name: "沈屿白" }, O = { route: {}, ctx: {}, uName: "Lisa", together: true };
(async () => {
  // 不定期：没有三天地板，设一天就一天
  // 她 2026-12-05：设置里的开关默认都关——没开过就不自己补
  assert.deepEqual([K.DEF_CFG.auto, K.DEF_CFG.freqRandom], [false, false], "默认两个开关都关");
  assert.equal(K.due("c1"), false, "默认关着：不自己补");
  K.patch("c1", c => ({ cfg: Object.assign({}, c.cfg, { auto: true }) }));
  assert.equal(K.due("c1"), true, "打开了、从没补过：该补了");
  K.patch("c1", () => ({ cfg: { auto: true, freqDays: 1, freqRandom: false }, lastRefresh: Date.now() - 1.1 * 86400000 }));
  assert.equal(K.due("c1"), true, "一天一回、过了一天多：该补（情书那条三天地板这里没有）");
  K.patch("c1", () => ({ lastRefresh: Date.now() - 0.5 * 86400000 }));
  assert.equal(K.due("c1"), false);
  K.patch("c1", c => ({ cfg: Object.assign({}, c.cfg, { auto: false }), lastRefresh: 0 }));
  assert.equal(K.due("c1"), false, "关了自动就不补");
  // 补货：已有的加减（减到 0 拿走）、新的放进来、「新的」其实已经有就并进去加数量（她 2026-12-05）
  K.patch("c1", () => ({ items: [{ id: "a", name: "牛奶", n: 2, unit: "盒", by: "char" }, { id: "b", name: "草莓", n: 1, unit: "盒", by: "me" }, { id: "c", name: "旧面包", by: "char" }] }));
  probeReply = { change: [{ name: "草莓", delta: -1 }, { name: "牛奶", delta: 1 }], eaten: ["旧面包"], add: [{ name: "鸡蛋", n: 6, unit: "个", note: "她上次说想吃蛋饼" }, { name: "牛奶", n: 2 }, { name: "" }], line: "补了鸡蛋" };
  assert.equal(await K.refresh(C, O), true);
  let f = K.one("c1");
  assert.deepStrictEqual(f.items.map(x => x.name + " " + K.qtyOf(x)), ["牛奶 5盒", "鸡蛋 6个"], "草莓吃光就拿走、牛奶 2+1+2、老格式整样吃光也认、空名字不收");
  assert.equal(f.items[1].by, "char"); assert.ok(f.lastRefresh > 0); assert.equal(f.lastLine, "补了鸡蛋");
  assert.equal(lastProbe.logFrom, "冰箱·补货"); assert.ok(/牛奶 2盒/.test(lastProbe.instruction) && /草莓 1盒（Lisa放的）/.test(lastProbe.instruction), "TA 看得见数量、看得出哪样是她放的");
  assert.ok(/数量照 TA 这个人来/.test(lastProbe.instruction), "买多少照人设");
  // 做饭：按用掉多少扣，TA 本人在写，记下是谁做的
  probeReply = { dish: "番茄炒蛋", use: [{ name: "鸡蛋", n: 3 }, "牛奶"], how: "蛋炒老了一点", quality: "有点糊", review: "下次我火小一点" };
  const d = await K.cook(C, O, "想吃蛋");
  f = K.one("c1");
  assert.deepStrictEqual(f.items.map(x => x.name + " " + K.qtyOf(x)), ["鸡蛋 3个"], "鸡蛋用掉 3 个，只写名字的整样用掉");
  assert.equal(f.dishes[0].name, "番茄炒蛋"); assert.equal(d.quality, "有点糊"); assert.equal(d.byName, "沈屿白");
  assert.equal(lastProbe.voice, true, "做饭是 TA 本人写"); assert.ok(/想吃：「想吃蛋」/.test(lastProbe.instruction));
  assert.ok(/会做饭的做得好，不太会的可能火候过了/.test(lastProbe.instruction), "做得好不好照手艺");
  // 自己 −／＋：减到 0 拿走
  K.patch("c1", cur => ({ items: K.bump(cur.items, "鸡蛋", -3) }));
  assert.equal(K.one("c1").items.length, 0);
  // 空冰箱不做
  K.patch("c1", () => ({ items: [] }));
  await assert.rejects(K.cook(C, O, ""), /冰箱是空的/);
  // 接线
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8"), ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
  assert.ok(/fridgeProps: \{ toast: toast, optsFor: fridgeOptsFor, routeFor: c => apiFor\(c\.id\), onSend: fridgeSendDish, onShareFridge: fridgeShare \}/.test(app));
  assert.ok(/是你做的/.test(app) && /byName: c\.remark \|\| c\.name/.test(app), "发回聊天让 TA 知道是 TA 自己做的，卡上写谁做的");
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(/kind === "dishshare"/.test(comp) && /kind === "fridgeshare"/.test(comp), "两张卡都认，没图也是卡");
  assert.ok(/if \(!autoRefreshOn\("fridge", c\.id\) \|\| !window\.FridgeKit\.due\(c\.id\)( \|\| friendCut\(c\.id\))?\) continue;/.test(app), "后台补货过总闸、按频率");
  assert.ok(/fridge: window\.FridgeOutside/.test(ui) && /ledger, fridge \? h\("div", \{ style: \{ marginTop: 14 \} \}, fridge\)/.test(ui) && !/spine\("fridge"/.test(ui) && /sub === "fridge" && typeof window !== "undefined" && window\.FridgeApp/.test(ui), "冰箱在「东西在谁那儿」底下、条子外面（不单开标题、不在书脊里），子页还在");
  assert.ok(fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8").includes('"x_spaceHome", "x_fridge"'), "随云同步");
  assert.ok(/<script src="js\/fridge\.js\?v=/.test(fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8")));
  assert.ok(!/" \+ tx\(/.test(fs.readFileSync(path.join(__dirname, "..", "js", "fridge.js"), "utf8")), "tx 是元素，不能跟字符串相加（[object Object]）");
assert.ok(/SHELF_SHOW = 6/.test(fs.readFileSync(path.join(__dirname, "..", "js", "fridge.js"), "utf8")), "东西多了每层只先摆 6 样");
console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
