// 她 2026-12-01「配了翻译 api 没刷出来，能不能加个刷新翻译」
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const c = fs.readFileSync(path.join(__dirname, "../js/components.js"), "utf8"), e = fs.readFileSync(path.join(__dirname, "../js/engine.js"), "utf8");
test("译文底下有「重译」：不读缓存，照现在的设置再翻", () => {
  assert.match(e, /const cached = opts && opts\.fresh \? null : transCacheGet\(text\);/);
  assert.match(c, /translateLongToZh\(text, lang, Object\.assign\(\{ fresh: true \}/);
  assert.equal((c.match(/"data-wk": "translateredo", onClick: redo/g) || []).length, 2, "整块和夹在行里那两种都要有"); assert.ok(!/"重译"\)/.test(c), "重译做成一个小 ↻，不摆两个字");
});
test("长文切块那条也把 fresh 往下传", () => {
  const a = e.indexOf("async function translateLongToZh"), b = e.slice(a, e.indexOf("\nasync function translateToZh", a));
  assert.match(b, /translateToZh\([^)]*, lang, opts\)/);
});
test("译文缓存走 loadJSON／saveJSON，不直接碰 localStorage（x_ 键开机会搬进 IDB）", () => {
  const a = e.indexOf("function transCacheGet"), b = e.slice(a, e.indexOf("// translatableLang 已经判出语种了", a));
  assert.ok(!/localStorage\.(getItem|setItem)\(TRANS_CACHE_KEY/.test(b));
  assert.match(e, /_transMem = loadJSON\(TRANS_CACHE_KEY, \{\}\)/); assert.match(e, /saveJSON\(TRANS_CACHE_KEY, _transBox\(\)\)/);
});
test("译文缓存放到 3000 条、内存一份攒着写；不进云存档", () => {
  assert.match(e, /const TRANS_CACHE_MAX = 3000;/);
  assert.match(e, /function _transBox\(\)/);
  const cl = fs.readFileSync(path.join(__dirname, "../js/cloud.js"), "utf8");
  assert.match(cl, /x_transCache: 1/);
});
test("译文写回消息自己：单聊群聊写 m.zh，线下台词写 m.sayZh；攒一下按容器各写一次", () => {
  const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
  const a = app.indexOf("  const saveMsgZhNow = list =>"), body = app.slice(a, app.indexOf("  const saveMsgZh = (msgId", a));
  const st = { chats: { c1: [{ id: "m1", content: "Hi" }, { id: "m3", content: "Ok" }] }, g: { g1: [{ id: "m2", content: "Yo" }] }, off: { c1: [{ msgs: [{ id: "b1", content: "「Bonjour」「Merci」" }] }] }, goff: {} };
  let writes = 0;
  const mk = obj => (k, u) => { writes++; obj[k] = u(obj[k]); };
  const fn = new Function("chatsRef", "groupChatsRef", "offlinesRef", "groupOfflinesRef", "pChat", "pGChat", "pOffline", "pGOffline", "offlineSayKey", body + "\nreturn saveMsgZhNow;")(
    { current: st.chats }, { current: st.g }, { current: st.off }, { current: st.goff }, mk(st.chats), mk(st.g), mk(st.off), mk(st.goff), s => s.replace(/[「」]/g, ""));
  fn([{ msgId: "m1", zh: "嗨", by: "免费" }, { msgId: "m3", zh: "好" }, { msgId: "m2", zh: "哟" }, { msgId: "b1", sen: "「Bonjour」", zh: "你好" }, { msgId: "b1", sen: "「Merci」", zh: "谢谢" }]);
  assert.equal(st.chats.c1[0].zh, "嗨"); assert.equal(st.chats.c1[0].zhBy, "免费"); assert.equal(st.chats.c1[1].zh, "好");
  assert.equal(st.g.g1[0].zh, "哟");
  assert.deepEqual(st.off.c1[0].msgs[0].sayZh, { Bonjour: "你好", Merci: "谢谢" });
  assert.equal(writes, 3, "单聊一次、群聊一次、线下一次");
});
test("单聊、群聊、线下台词三处都把 zhSave 传进去；译文到了不重挂", () => {
  assert.equal((c.match(/zhSave: m\.id && typeof window\.__saveMsgZh === "function"/g) || []).length, 3, "单聊、群聊、聊天里的线下记录卡");
  assert.match(c, /zhSave: msgId && typeof window\.__saveMsgZh === "function" \? z => window\.__saveMsgZh\(msgId, sen, z\)/);
  assert.match(c, /key: JSON\.stringify\(\[text, !!isU\]\)/);
});
test("朋友圈、论坛：翻成了写回自己身上，攒一下再写", () => {
  const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8"), ui = fs.readFileSync(path.join(__dirname, "../js/screens-ui.js"), "utf8");
  const a = app.indexOf("  const saveSideZhNow = q =>"), body = app.slice(a, app.indexOf("  const zhLater = item =>", a));
  const st = { mom: [{ id: "mo1", content: "Hi", comments: [{ author: "A", text: "回复 B：Nice" }] }], posts: [{ id: "fp1", body: "Hello" }], com: { fp1: [{ id: "fc1", content: "Yo", replies: [{ id: "fr1", content: "Sup" }] }] } };
  let momWrites = 0; const momentsRef = { get current() { return st.mom; } };
  const fn = new Function("pMom", "setForumPosts", "setForumComments", "forumPostsRef", "saveJSON", "saveForumComments", "momentsRef", body + "\nreturn saveSideZhNow;")(
    u => { momWrites++; st.mom = u(st.mom); }, u => { st.posts = u(st.posts); }, u => { st.com = u(st.com); }, { current: st.posts }, () => true, () => true, momentsRef);
  fn([{ kind: "mom", id: "mo1", cmText: null, zh: "嗨" }, { kind: "mom", id: "mo1", cmText: "回复 B：Nice", zh: "不错" },
      { kind: "forum", id: "fp1", k: "k1", zh: "你好" }, { kind: "forum", id: "fc1", k: "k2", zh: "哟" }, { kind: "forum", id: "fr1", k: "k3", zh: "咋样" }]);
  assert.equal(st.mom[0].zh, "嗨"); assert.equal(st.mom[0].comments[0].zh, "不错");
  // 同样的译文再写一次：一条没变，朋友圈不重存不重画（她 2026-12-03「点开朋友圈好卡」）
  const w0 = momWrites; fn([{ kind: "mom", id: "mo1", cmText: null, zh: "嗨" }, { kind: "mom", id: "mo1", cmText: "回复 B：Nice", zh: "不错" }]);
  assert.equal(momWrites, w0, "没变就不写");
  assert.deepEqual(st.posts[0].trz, { k1: "你好" });
  assert.deepEqual(st.com.fp1[0].trz, { k2: "哟" }); assert.deepEqual(st.com.fp1[0].replies[0].trz, { k3: "咋样" });
  assert.match(ui, /const STXo = \(who, v\) =>/);
  assert.equal((c.match(/h\(MomentCommentText, \{ cm: cm, momId: m\.id \}\)/g) || []).length, 2);
  assert.equal((c.match(/window\.__saveMomZh\(m\.id, null, z\)/g) || []).length, 2);
});
test("共用译文缓存按「多久没用」挤，最近看过的留着", () => {
  const a = e.indexOf("const TRANS_CACHE_MAX"), b = e.indexOf("// translatableLang 已经判出语种了", a);
  const store = {}; let now = 1000;
  const fn = new Function("loadJSON", "saveJSON", "_looksChinese", "Date", "setTimeout", "clearTimeout", e.slice(a, b).replace("const TRANS_CACHE_MAX = 3000;", "const TRANS_CACHE_MAX = 3;") + "\nreturn { transCacheGet, transCachePut };")(
    () => store, () => true, () => true, { now: () => now }, () => 0, () => {});
  fn.transCachePut("a", "甲"); now += 10; fn.transCachePut("b", "乙"); now += 10; fn.transCachePut("c", "丙");
  now += 4000000; assert.ok(fn.transCacheGet("a"), "看了一眼 a");
  now += 10; fn.transCachePut("d", "丁");
  assert.ok(fn.transCacheGet("a"), "最近看过的 a 不该被挤掉");
  assert.equal(fn.transCacheGet("b"), null, "最久没用的 b 先走");
});
