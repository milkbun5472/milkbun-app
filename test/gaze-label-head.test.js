// 印象卡：栏名不许抄在正文前面（她 2026-12-25 截图「我们的相处方式(us.how)：…」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const store = {}, w = { addEventListener() {} }; const ctx = { window: w, React: { useState() {}, useEffect() {}, useRef() {}, createElement() {} }, console, setTimeout, localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } }; ctx.globalThis = ctx;
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/gaze.js"), "utf8"), ctx); const G = w.Gaze, nm = G.KEYS["us.how"];
const now = () => JSON.parse(store.x_gaze).a.blocks["us.how"].text;
test("写进来时削掉；各种写法都认；正文里正常提到的不动", () => {
  for (const h of [nm + "(us.how)：", nm + "（us.how）: ", "【" + nm + "】：", "us.how：", "**" + nm + "**："]) { delete store.x_gaze; assert.ok(G.apply("a", "us", "how", h + "没法按部就班")); assert.equal(now(), "没法按部就班", h); }
  delete store.x_gaze; G.apply("a", "us", "how", nm + "变了很多：她先开口"); assert.equal(now(), nm + "变了很多：她先开口");
  delete store.x_gaze; assert.equal(G.apply("a", "us", "how", nm + "(us.how)："), false);
});
test("已经存下的现版和旧版，读出来就是干净的；换回旧版照样认得", () => {
  store.x_gaze = JSON.stringify({ a: { blocks: { "us.how": { text: nm + "(us.how)：现在", ts: 5 } }, hist: [{ k: "us.how", old: nm + "(us.how)：从前", ts: 3 }] } });
  assert.ok(!G.text("a", "她").includes("(us.how)：现在")); assert.ok(G.text("a", "她").includes("现在"));
  assert.ok(G.useVersion("a", "us.how", 3, "从前")); assert.equal(now(), "从前");
});
