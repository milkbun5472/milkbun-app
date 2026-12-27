const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const eng = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
function load() {
  const i = eng.indexOf("const CAP_NUDGE_GAP"), j = eng.indexOf("function onlineRerollHint(", i);
  assert.ok(i > 0 && j > i, "抠不出 capNudgePick");
  const store = {}, ctx = { loadJSON: (k, d) => (k in store ? JSON.parse(store[k]) : d), saveJSON: (k, v) => { store[k] = JSON.stringify(v); }, Date, Math, JSON };
  vm.createContext(ctx); vm.runInContext(eng.slice(i, j) + ";this.pick=(...a)=>JSON.parse(JSON.stringify(capNudgePick(...a)));", ctx);
  return ctx;
}
// 桩照写入方：角色消息 role:"assistant"，表情包 kind:"emote"，位置 kind:"geo"
const rows = (n, extra) => { const r = []; for (let i = 0; i < n; i++) r.push({ role: "assistant", content: "话" + i, ts: 1000 + i }); return (extra || []).concat(r); };
test("老角色从聊天记录里直接算：很久没用的提，一直在用的不提", () => {
  const c = load(), mine = m => m.role === "assistant";
  const r = rows(60); r.splice(55, 0, { role: "assistant", kind: "emote", ts: 1055.5 });
  assert.deepStrictEqual(c.pick("c1", r, mine, ["emote", "location"]), ["location"]);
});
test("提过不接就隔久一点；一用就作废", () => {
  const c = load(), mine = m => m.role === "assistant";
  const r = rows(60);
  assert.deepStrictEqual(c.pick("c1", r, mine, ["location"]), ["location"]);
  assert.deepStrictEqual(c.pick("c1", r, mine, ["location"]), []);
  const later = r.concat(Array.from({ length: 50 }, (_, i) => ({ role: "assistant", ts: Date.now() + 10 + i })));
  assert.deepStrictEqual(c.pick("c1", later, mine, ["location"]), [], "第二次要隔 80 条");
  later.push({ role: "assistant", kind: "geo", ts: Date.now() + 100 });
  const after = later.concat(Array.from({ length: 41 }, (_, i) => ({ role: "assistant", ts: Date.now() + 200 + i })));
  assert.deepStrictEqual(c.pick("c1", after, mine, ["location"]), ["location"], "用过以后回到正常间隔");
});
test("一次最多提两样；聊得少的不提", () => {
  const c = load(), mine = m => m.role === "assistant";
  assert.strictEqual(c.pick("c1", rows(60), mine, ["emote", "photo", "pat", "gift"]).length, 2);
  assert.deepStrictEqual(c.pick("c2", rows(10), mine, ["emote"]), []);
});
test("单聊、群聊都接上了这一份", () => {
  assert.ok(app.includes("capNudgePick(chatKey,"));
  assert.ok(app.includes('capNudgePick("g:" + groupId'));
  assert.ok(app.includes("+ gSelfieHint + gNudgeHint +"));
});
