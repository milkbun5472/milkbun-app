// 礼物签收（她 2026-12-25）：聊天里的礼物盒跟购物「我的」里那一单是同一单
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return app.slice(i, j); };
function rig(o = {}) {
  const st = { chat: o.chat || [], orders: o.orders || [], inv: o.inv || [], spent: 0 };
  const env = { characters: [{ id: "c", name: "甲" }], profileFor: () => ({}), userName: () => "她", giftPrice: () => 10, wishRef: { current: [] }, saveJSON: () => {}, setWish: () => {},
    ordersRef: { get current() { return st.orders; } }, inventoryRef: { get current() { return st.inv; } }, chatsRef: { get current() { return { c: st.chat }; } },
    deliverMsForCat: () => 60000, walletSpend: () => { st.spent++; }, pChat: (id, fn) => { st.chat = fn(st.chat); }, addOrder: x => { st.orders = [{ status: "shipping", ts: Date.now(), ...x }, ...st.orders]; } };
  const src = cut("  const markGiftCard = ", "  const addOrder = o => {") + cut("  const postCharGift = ", "  // 角色给她点外卖");
  return { st, ...new Function(...Object.keys(env), src + "return { markGiftCard, postCharGift };")(...Object.values(env)) };
}
test("盒子和订单同一个单号、同一个送达时刻；签收记回盒子", () => {
  const { st, postCharGift, markGiftCard } = rig(); postCharGift("c", "灰色围巾");
  assert.equal(st.chat[0].orderId, st.orders[0].id); assert.equal(st.chat[0].arriveTs, st.orders[0].arriveTs);
  markGiftCard(st.orders[0], "signed"); assert.equal(st.chat[0].fate, "signed"); assert.equal(st.chat[0].opened, true);
  markGiftCard({ id: "iv", orderId: st.orders[0].id, fromCharId: "c", name: "灰色围巾" }, "returned"); assert.equal(st.chat[0].fate, "returned");
});
test("签收以后（订单里没了）一小时内不再送同一件", () => {
  const now = Date.now();
  for (const o of [{ inv: [{ name: "灰色围巾", fromCharId: "c", addedTs: now }] }, { chat: [{ kind: "gift", dir: "toMe", item: { name: "灰色围巾" }, ts: now }] }]) {
    const { st, postCharGift } = rig(o); postCharGift("c", "灰色围巾"); assert.equal(st.spent, 0); }
});
test("拿 TA 手机一次买几件：每盒各拆各的，买过的也照买", () => {
  const { st, postCharGift } = rig(); ["帽子", "帽子", "手套"].forEach(n => postCharGift("c", n, 1, "", { byUser: true }));
  assert.equal(st.chat.length, 3); assert.equal(new Set(st.chat.map(m => m.turnId)).size, 3); assert.equal(st.orders.length, 3);
});
test("TA 知道礼物走到哪一步、自己随盒子写了什么；旧盒子不瞎说", () => {
  const f = new Function("gapPhrase", cut("  const giftStateForModel = ", "  const transferLineForModel = ") + "return giftStateForModel;")(() => "一小时");
  const m = { dir: "toMe", item: { note: "天冷" }, opened: false, arriveTs: Date.now() + 9e5 };
  assert.match(f(m, "她"), /天冷.*还在路上，大约还有 一小时到.*还没拆/);
  assert.match(f({ ...m, opened: true, arriveTs: 1 }, "她"), /还没签收.*拆开看过/);
  assert.match(f({ ...m, fate: "signed" }, "她"), /签收了/);
  assert.equal(f({ dir: "toMe", item: {} }, "她"), ""); assert.equal(f({ dir: "toChar" }, "她"), "");
});
test("TA 存心再送一件一样的（again）就真的寄", () => {
  const { st, postCharGift } = rig(); postCharGift("c", "灰色围巾"); postCharGift("c", "灰色围巾"); assert.equal(st.spent, 1);
  postCharGift("c", "灰色围巾", 1, "", { again: true }); assert.equal(st.spent, 2); assert.equal(st.chat.length, 2);
  assert.match(app, /就在 gift 里加 again:true/); assert.match(app, /String\(parsed\.gift\.again\) === "true"/);
});
test("过了一小时，TA 送一样的照寄", () => {
  const { st, postCharGift } = rig({ orders: [{ name: "灰色围巾", fromCharId: "c", ts: Date.now() - 3700000 }] }); postCharGift("c", "灰色围巾"); assert.equal(st.spent, 1);
});
