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
  assert.equal(K.due("c1"), true, "从没补过：该补了");
  K.patch("c1", () => ({ cfg: { auto: true, freqDays: 1, freqRandom: false }, lastRefresh: Date.now() - 1.1 * 86400000 }));
  assert.equal(K.due("c1"), true, "一天一回、过了一天多：该补（情书那条三天地板这里没有）");
  K.patch("c1", () => ({ lastRefresh: Date.now() - 0.5 * 86400000 }));
  assert.equal(K.due("c1"), false);
  K.patch("c1", c => ({ cfg: Object.assign({}, c.cfg, { auto: false }), lastRefresh: 0 }));
  assert.equal(K.due("c1"), false, "关了自动就不补");
  // 补货：吃掉的拿走、新的放进来
  K.patch("c1", () => ({ items: [{ id: "a", name: "牛奶", by: "char" }, { id: "b", name: "草莓", by: "me" }] }));
  probeReply = { eaten: ["草莓"], add: [{ name: "鸡蛋", note: "她上次说想吃蛋饼" }, { name: "" }], line: "补了鸡蛋" };
  assert.equal(await K.refresh(C, O), true);
  let f = K.one("c1");
  assert.deepStrictEqual(f.items.map(x => x.name), ["牛奶", "鸡蛋"], "她放的草莓被 TA 吃了，空名字的不收");
  assert.equal(f.items[1].by, "char"); assert.ok(f.lastRefresh > 0); assert.equal(f.lastLine, "补了鸡蛋");
  assert.equal(lastProbe.logFrom, "冰箱·补货"); assert.ok(/草莓（Lisa放的）/.test(lastProbe.instruction), "TA 看得出哪样是她放的");
  // 做饭：用掉的从冰箱里拿走，TA 本人在写
  probeReply = { dish: "番茄炒蛋", use: ["鸡蛋"], how: "蛋炒老了一点", quality: "有点糊", review: "下次我火小一点" };
  const d = await K.cook(C, O, "想吃蛋");
  f = K.one("c1");
  assert.deepStrictEqual(f.items.map(x => x.name), ["牛奶"]); assert.equal(f.dishes[0].name, "番茄炒蛋"); assert.equal(d.quality, "有点糊");
  assert.equal(lastProbe.voice, true, "做饭是 TA 本人写"); assert.ok(/想吃：「想吃蛋」/.test(lastProbe.instruction));
  assert.ok(/会做饭的做得好，不太会的可能火候过了/.test(lastProbe.instruction), "做得好不好照手艺");
  // 空冰箱不做
  K.patch("c1", () => ({ items: [] }));
  await assert.rejects(K.cook(C, O, ""), /冰箱是空的/);
  // 接线
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8"), ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
  assert.ok(/fridgeProps: \{ toast: toast, optsFor: fridgeOptsFor, routeFor: c => apiFor\(c\.id\), onSend: fridgeSendDish \}/.test(app));
  assert.ok(/if \(!autoRefreshOn\("fridge", c\.id\) \|\| !window\.FridgeKit\.due\(c\.id\)\) continue;/.test(app), "后台补货过总闸、按频率");
  assert.ok(/spine\("fridge"/.test(ui) && /sub === "fridge" && typeof window !== "undefined" && window\.FridgeApp/.test(ui), "情侣空间书架和子页");
  assert.ok(fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8").includes('"x_spaceHome", "x_fridge"'), "随云同步");
  assert.ok(/<script src="js\/fridge\.js\?v=/.test(fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8")));
  console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
