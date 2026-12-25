const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const cut = (a, b) => { const i = app.indexOf(a); assert.ok(i >= 0, a); return app.slice(i, app.indexOf(b, i) + b.length); };
const mk = env => new Function(...Object.keys(env), cut("const wearPick = ", "\n  });\n") + "return { wearPick, wearNote, castDress };")(...Object.values(env));
const env = { characters: [{ id: "a", photoOutfit: "黑风衣" }, { id: "b" }, { id: "c" }, { id: "d" }], freshLiveStateValue: st => (st && st.wearing) || "",
  closetTextFor: id => id === "c" ? "· 睡衣" : "", liveStateForScope: id => ({ a: { wearing: "校服" }, b: { wearing: "白毛衣" } })[id] || {} };
test("好几个人一起拍：固定服装锁 > 此刻穿着 > 衣柜，每人各穿各的；写好的不动", () => {
  const { castDress, wearNote } = mk(env), out = castDress([{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "__me" }, { id: "b", outfit: "礼服" }], "", { outfit: "", closet: "我的裙子" });
  assert.deepEqual(out.map(x => [x.outfit || "", x.closet || ""]), [["黑风衣", ""], ["白毛衣", ""], ["", "· 睡衣"], ["", ""], ["", "我的裙子"], ["礼服", ""]]);
  assert.equal(wearNote(env.characters[0], { wearing: "校服" }), "固定服装锁：黑风衣"); assert.equal(castDress(null), null);
});
test("线下、群聊、群视频三处多人照都补衣服；秋秋聊到照片才带那一栏", () => {
  assert.equal((app.match(/cast: castDress\(/g) || []).length, 3);
  const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  assert.match(R("js/assistant-extras.js"), /out\.照片和衣服 = /); assert.match(R("js/assistant.js"), /EXTRA_WHEN = \{\s+照片和衣服: /);
});
test("生图频道里【照片和衣服】每轮都带，别的频道聊到才带", () => {
  const as = fs.readFileSync(path.join(__dirname, "..", "js/assistant.js"), "utf8");
  const i = as.indexOf("  const EXTRA_WHEN = {"), j = as.indexOf("\n  }\n", as.indexOf("function pruneExtra", i)) + 4;
  const pruneExtra = new Function(as.slice(i, j) + "return pruneExtra;")();
  assert.ok("照片和衣服" in pruneExtra({ 照片和衣服: [] }, "这张怎么怪怪的", "img"));
  assert.ok(!("照片和衣服" in pruneExtra({ 照片和衣服: [] }, "这张怎么怪怪的", "all")));
});
test("群里问秋秋：报的是这个群和群里的人，不是上一个打开的单聊", () => {
  const i = app.indexOf("  const dockPage = ");
  const run = env => new Function(...Object.keys(env), app.slice(i, app.indexOf("\n  const assistExtraCtx", i)) + "\nreturn dockPage();")(...Object.values(env));
  const base = { screen: "gthread", offlineChar: null, activeChar: { id: "a", name: "甲" }, offlineGroup: null, activeGroup: { id: "g", name: "群", memberIds: ["b", "c"] },
    characters: [{ id: "b", name: "乙" }, { id: "c", name: "丙" }], groupOfflinesRef: { current: {} }, groupChatsRef: { current: { g: [{ senderId: "c" }, { senderId: "b" }] } } };
  const p = run(base); assert.equal(p.charId, ""); assert.equal(p.groupId, "g"); assert.deepEqual(p.members, ["丙", "乙"]);
  assert.equal(run({ ...base, screen: "thread" }).charId, "a");
});
