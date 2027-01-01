// 等模型回话时切出去，这一枪由壳来收，不断（她 2027-01-01）。
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm");
const eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const cut = (a, b) => { const i = eng.indexOf(a), j = eng.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return eng.slice(i, j); };
const code = cut("function nativeHttpHandler()", "async function nativeProviderFetch(") + cut("function isNetFail(", "async function pumpSSE(") + cut("async function pumpSSE(", "function recordUsage(");
function world({ caps = { carry: true }, vis = "visible", reply, notif = true } = {}) {
  const sent = [], fetched = [];
  const window = { __qqShellCaps: caps, Notify: { isOn: () => notif }, webkit: { messageHandlers: { nativeHttp: { postMessage: async m => { sent.push(m); return reply; } } } } };
  const ctx = vm.createContext({ window, document: { visibilityState: vis, hidden: false, addEventListener() {}, removeEventListener() {} }, Response, AbortController, setTimeout, clearTimeout, TextDecoder, console,
    fetch: async u => { fetched.push(u); return new Response("{}"); } });
  vm.runInContext(code, ctx);
  return { ctx, sent, fetched };
}
const U = "https://x.test/v1/chat/completions", I = { method: "POST", headers: { A: "b" }, body: "{}" };

test("新壳：交给壳跑，流式整段也能照旧一行行读", async () => {
  const w = world({ reply: { status: 200, headers: { "Content-Type": "text/event-stream" }, text: "data: 一\n\ndata: 二\n\n" } });
  const r = await w.ctx.fetchT(U, I, 300000, { tag: "聊天" });
  assert.equal(w.fetched.length, 0); assert.equal(w.sent[0].carry, true); assert.equal(w.sent[0].timeoutMs, 300000); assert.ok(w.sent[0].fallback);
  assert.match(r.headers.get("content-type"), /event-stream/);
  const lines = []; await w.ctx.pumpSSE(r, {}, l => { if (l) lines.push(l); });
  assert.deepEqual(lines, ["data: 一", "data: 二"]);
});
test("这几种照旧走网页 fetch：旧壳、边收边念、http、没带 opts", async () => {
  for (const [o, url, opts] of [[{ caps: { camera: true } }, U, {}], [{}, U, { onDelta() {} }], [{}, "http://x.test/a", {}], [{}, U, undefined]]) {
    const w = world(o); await w.ctx.fetchT(url, I, 1000, opts);
    assert.equal(w.sent.length, 0); assert.equal(w.fetched.length, 1);
  }
});
test("没开通知、或不是聊天那一枪：不带兜底通知", async () => {
  const ok = { status: 200, headers: {}, text: "{}" };
  let w = world({ reply: ok, notif: false }); await w.ctx.fetchT(U, I, 1, { tag: "聊天" }); assert.equal(w.sent[0].fallback, undefined);
  w = world({ reply: ok }); await w.ctx.fetchT(U, I, 1, { tag: "日记" }); assert.equal(w.sent[0].fallback, undefined);
});
test("壳报超时、报断线、报状态码，各说各的", async () => {
  await assert.rejects(world({ reply: { error: "cancelled", timeout: true } }).ctx.fetchT(U, I, 1, {}), /请求超时/);
  await assert.rejects(world({ reply: { error: "offline" } }).ctx.fetchT(U, I, 1, {}), /连接中断了/);
  const r = await world({ reply: { status: 429, headers: {}, text: '{"error":{}}' } }).ctx.fetchT(U, I, 1, {});
  assert.equal(r.status, 429);
});
test("三种协议和云端代理都带上了 opts；壳挂了牌子也认 carry", () => {
  const once = cut("async function callAIOnce(", "\n}\n");
  assert.equal((once.match(/reqTimeout, opts\)/g) || []).length, 3);
  assert.match(once, /reqTimeout, "POST", opts\)/);
  const cloud = fs.readFileSync(__dirname + "/../js/cloud.js", "utf8");
  assert.equal((cloud.match(/= carried\(/g) || []).length, 2);
  const sw = fs.readFileSync(__dirname + "/../tools/ios-shell/LisaPhone/LisaPhone/AppDelegate.swift", "utf8");
  assert.ok(!/URLSessionConfiguration\.background\(/.test(sw), "系统后台传输会自己重发，按次计费会多扣");
  assert.match(sw, /__qqShellCaps=\{[^}]*carry:true/); assert.match(sw, /body\["carry"\] as\? Bool == true/);
});
test("请求还没出门（在备料）就锁屏：壳已经知道这一轮没完；写完再报 0，不重复报", async () => {
  const w = world({ caps: { carry: true, turns: true } }); const C = w.ctx.window.LlmCarry;
  C.early(1); C.turns(1); C.early(-1); C.turns(1); C.turns(0);
  assert.deepEqual(w.sent.map(m => m.carryTurns), [1, 2, 1, 0]);
  const old = world({}); old.ctx.window.LlmCarry.turns(1); assert.equal(old.sent.length, 0);
  const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
  assert.equal((app.match(/setBusyLanes\(/g) || []).length, (app.match(/setBusyLanes\([^)]*\); tellShellTurns\(\);/g) || []).length, "每处改 busyLanes 都要报给壳");
});
test("年末的信造 app：写着 onDelta 也交给壳整段收；每一枪都报没写完，报错也要收回来", async () => {
  const w = world({ caps: { carry: true, turns: true }, reply: { status: 200, headers: {}, text: "{}" } });
  await w.ctx.fetchT(U, I, 1000, { onDelta() {}, carryWhole: true });
  assert.equal(w.fetched.length, 0); assert.equal(w.sent[0].carry, true);
  const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
  assert.match(app, /carryWhole: true, noBi: true, tag: "maker", logLabel: "年末的信·造 app"/);
  const a = eng.indexOf("  const carry1 = d =>"), b = eng.indexOf("  const once0 = ", a);
  const seen = [], ctx = vm.createContext({ window: { LlmCarry: { early: d => seen.push(d) } } });
  const once = vm.runInContext("(once0 => {" + eng.slice(a, b) + "return once; })", ctx);
  await once(async () => 1)(); await assert.rejects(once(async () => { throw new Error("x"); })());
  assert.deepEqual(seen, [1, -1, 1, -1]);
});
test("优先苹果的继续处理任务：离开前就要、id 每次全新且在 plist 名单里；要不到或被收走才放无声", () => {
  const d = __dirname + "/../tools/ios-shell/LisaPhone/LisaPhone/", sw = fs.readFileSync(d + "AppDelegate.swift", "utf8");
  assert.match(fs.readFileSync(d + "Info.plist", "utf8"), /<string>\$\(PRODUCT_BUNDLE_IDENTIFIER\)\.carry\.\*<\/string>/);
  assert.match(sw, /"\.carry\." \+ UUID\(\)\.uuidString/);
  assert.match(sw, /applicationWillResignActive[^\n]*appLeaving\(\)/);
  const f = (a, b) => sw.slice(sw.indexOf(a), sw.indexOf(b, sw.indexOf(a)));
  assert.match(f("private func playSilence()", "\n  }\n"), /if grant != nil \|\|/);
  assert.match(f("private func grantLost()", "\n  }\n"), /playSilence\(\)/);
  assert.match(f("private func letGo()", "\n  }\n"), /endGrant\(/);
  assert.match(sw, /forKey: "carryCard"\) as\? Bool \?\? true/, "进度卡默认开、能关");
  const ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8"); assert.match(ui, /__qqShellCaps\.cardSwitch \? h\(ShellCardRow\)/);
  assert.match(f("func appLeaving()", "let id ="), /Self\.useSystemCard/);
  assert.ok(!/carryProbe/.test(sw + eng));
});
test("进度卡开关：问和改是两回事，问的时候不会把它改掉", async () => {
  const w = world({ caps: { carry: true, turns: true }, reply: { on: false } }), C = w.ctx.window.LlmCarry;
  assert.equal(await C.card(), false); await C.card(true);
  assert.deepEqual(JSON.parse(JSON.stringify(w.sent)), [{ carryCard: "?" }, { carryCard: true, set: 1 }]);
});
