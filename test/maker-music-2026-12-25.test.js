// 造物集的 app：放整张歌单、存自己传的声音（她 2026-12-25）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), app = R("js/app.js"), maker = R("js/maker.js");
const src = (() => { const i = app.indexOf("  window.__listenLists = async"), j = app.indexOf("  const shareSquare = ", i); return app.slice(i, j); })();
const mk = o => { const w = {}, got = { play: null, list: null, req: [] };
  new Function("window", "listenRef", "musicProvider", "neteaseApi", "neteaseCookie", "musicRequest", "neteaseTrackInfo", "playNeteaseList", "saveListen", "playSong", "audioElRef", "playerSongIdRef", "KEEPALIVE_ID", "setPlayer", src)(
    w, { current: o.L || {} }, o.p || "netease", o.api === undefined ? "https://m" : o.api, "c", async p => { got.req.push(p); return /account/.test(p) ? { profile: { userId: 1 } } : /user\/playlist/.test(p) ? { playlist: [{ id: 5, name: "云", trackCount: 2 }] } : /track\/all/.test(p) ? { songs: [{ id: 1 }, { id: 2 }] } : { playlist: { name: "名" } }; },
    x => ({ id: x.id, name: "n" }), l => { got.list = l; }, () => {}, (s, q) => { got.play = [s, q]; }, { current: null }, { current: null }, "k", () => {});
  return { w, got }; };
test("歌单：一起听里的和网易云账号里的都列出来；放得了整张", async () => {
  const { w, got } = mk({ L: { playlists: [{ id: "a", name: "甲", songs: [{ id: "s1" }, { id: "s2" }] }, { id: "b", songs: [] }] } });
  assert.deepEqual((await w.__listenLists()).map(x => x.id), ["l:a", "c:5"]);
  assert.equal((await w.__listenPlayList("l:a")).count, 2); assert.deepEqual(got.play[1], ["s1", "s2"]);
  for (const s of ["c:123", "https://music.163.com/playlist?id=24381616&userid=99", "分享歌单 https://y.music.163.com/m/playlist?app_version=8&id=24381616&userid=7 (来自", "https://music.163.com/#/playlist?id=24381616"]) { await w.__listenPlayList(s); assert.equal(got.list.length, 2); }
  assert.ok(got.req.filter(x => /track\/all\?id=24381616&/.test(x)).length === 3);
});
test("认不出、短链、没接好都说清楚", async () => {
  const { w } = mk({}); await assert.rejects(w.__listenPlayList("https://163cn.tv/abc"), /短链接/); await assert.rejects(w.__listenPlayList("你好"), /没认出/); await assert.rejects(w.__listenPlayList("l:zz"), /空的/);
  await assert.rejects(mk({ api: "" }).w.__listenPlayList("c:12345"), /接好网易云/); await assert.rejects(mk({ p: "gd" }).w.__listenPlayList("c:12345"), /音乐源/);
});
test("传的声音跟图一样搬出去单独存，不混进「它里面的图」", () => {
  assert.match(maker, /data:\(\?:image\|audio\)/); assert.match(maker, /"mk_aud_" : "mk_img_"/); assert.match(maker, /filter\(k => k\.indexOf\("mk_img_"\) === 0\)/);
  for (const k of ["lists", "playList", "pause"]) { assert.ok(R("js/gen-frame.js").includes(k + ":function"), k); assert.ok(maker.includes("qiu." + k + "("), k); }
});
