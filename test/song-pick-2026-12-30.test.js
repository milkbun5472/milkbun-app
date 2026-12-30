// 同名的歌挑对那一首（她 2026-12-30：邀请要 Kesha 的《TiK ToK》，点开是一首韩语的同名歌）
const { test } = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), src = read("js/music-source.js");
const P = new Function(src.slice(src.indexOf("const SongPick")).replace(/if \(typeof window[^\n]*/, "") + "; return SongPick;")(), R = (name, ...a) => ({ name, ar: a.map(name => ({ name })) });
test("搜回来的：歌手写法不一样也认得出，翻唱伴奏往后排，都对不上还是第一条", () => {
  const L = [R("TIK TOK (feat. Beenzino)", "수지"), R("TiK ToK", "某某翻唱"), R("TiK ToK (Remix)", "Ke$ha"), R("TiK ToK", "Ke$ha")];
  assert.equal(P.best(L, "TiK ToK Kesha"), L[3]); assert.equal(P.best(L, "Tik Tok", "Kesha 那首，来不来"), L[3]); assert.equal(P.best(L, "完全别的歌"), L[0]);
  const J = [R("爱简单", "蛋堡"), R("简单爱", "周杰伦")]; assert.equal(P.best(J, "简单爱 周杰伦"), J[1]); assert.equal(P.best([R("Halo", "X"), R("Halo", "Beyoncé")], "Halo Beyonce").ar[0].name, "Beyoncé");
});
test("歌单里的：歌名真对上才算，说了歌手的歌手也得对上", () => {
  const S = [{ title: "TIK TOK", artist: "수지" }, { title: "你", artist: "展轩" }, { title: "晴天", artist: "周杰伦" }, { title: "起风了（旧版）", artist: "买辣椒也用券" }];
  assert.equal(P.own(S, "TiK ToK Kesha"), null); assert.equal(P.own(S, "你要跳舞吗 新裤子"), null); assert.equal(P.own(S, "晴天"), S[2]); assert.equal(P.own(S, "晴天 周杰伦"), S[2]); assert.equal(P.own(S, "起风了 买辣椒也用券"), S[3]); assert.equal(P.own([], "x"), null);
});
test("邀请卡带上歌手，点开时歌手和那句话都给挑歌的看", () => {
  const app = read("js/app.js"), c = read("js/components.js"); assert.match(app, /SongPick\.own\(listenRef\.current\.songs \|\| \[\], tt, say\)/); assert.match(app, /neteaseSearchBest\(tt, \{ cacheBust: false, hint: say \}\)/); assert.match(app, /\\"artist\\":\\"谁唱的/); assert.match(c, /\[m\.song, m\.artist\]\.filter\(Boolean\)\.join\(" "\), m\.say/);
});
