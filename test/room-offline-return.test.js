// 群友 2027-01-02「小房间里的线下总是丢……云端我看都存好了」：没丢，是重开以后一律落在主聊天、往期也不提
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8"), app = R("js/app.js"), comp = R("js/components.js");
const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const mk = o => { const store = o.store; const win = { ChatRooms: { MAIN: 1, chatKey: (c, r) => !r || r === "main" ? c : c + "::room::" + r, get: (c, r) => o.rooms.find(x => x.id === r) || { id: "main", main: true }, list: () => [{ id: "main", main: true }].concat(o.rooms) }, __txtMirror: new Map(Object.entries(store)) };
  return new Function("window", "localStorage", "loadJSON", "offlinesRef", "chatsRef", "offlines", cut("  const liveRoomOf = cid", "  const LAST_PLACE_KEY") + cut("  const LAST_PLACE_KEY", "  const setLastPlace") + cut("  const lastTsOf = rows", "  const autoOfflineRef") + "; return { liveRoomOf, offlineElsewhere };")(win, {}, (k, d) => store[k] === undefined ? d : store[k], { current: {} }, { current: {} }, {}); };
const live = { id: "o", startTs: 50, endTs: null, msgs: [{ role: "user", content: "x", ts: 100 }] };
const base = x => mk({ rooms: [{ id: "r1", name: "雨夜" }], store: Object.assign({ x_lastRoom: { c1: "r1" }, "x_offline:c1::room::r1": [live] }, x) });
test("房里演到一半退出去，下回还回那间", () => assert.equal(base().liveRoomOf("c1"), "r1"));
test("散了的、后来去过主聊天的、主聊天有更新的话：照旧进主聊天", () => {
  assert.equal(base({ "x_offline:c1::room::r1": [{ ...live, endTs: 101 }] }).liveRoomOf("c1"), "");
  assert.equal(base({ x_lastRoom: { c1: "main" } }).liveRoomOf("c1"), "");
  assert.equal(base({ "x_chat:c1": [{ role: "assistant", content: "y", ts: 200 }] }).liveRoomOf("c1"), "");
});
test("往期里列出别的房间的几场，删掉的房也在；正开着的这间不列", () => {
  const k = base({ "x_offline:c1::room::dead": [{ ...live, endTs: 3 }] }), l = k.offlineElsewhere("c1", "c1");
  assert.deepEqual(l.map(x => [x.name, x.gone, x.sessions.length]), [["雨夜", false, 1], ["已经删掉的房间", true, 1]]);
  assert.equal(k.offlineElsewhere("c1", "c1::room::r1").length, 1);
});
test("两处往期都挂上了，按返回时房号一起放回去", () => {
  assert.equal(comp.split("h(OfflineElsewhere, {").length, 3);
  assert.match(app, /setOfflineChar\(null\); setOfflineRoomId\("main"\); setOfflineGroup\(null\); return true;/);
});
