const test = require("node:test"); const assert = require("node:assert");
const S = require("fs").readFileSync(__dirname + "/../js/maker.js", "utf8");
const F = require("fs").readFileSync(__dirname + "/../js/gen-frame.js", "utf8");
const M = require("fs").readFileSync(__dirname + "/../js/map.js", "utf8");
test("小窗里有 weather/where/map/songs/play 五样", () => {
  ["weather", "where", "map", "songs", "play"].forEach(k => assert.match(F, new RegExp(k + ":function\\(")));
  ["weather: async", "where: async", "map: \\(\\[o\\]\\)", "songs: async", "play: async"].forEach(k => assert.match(S, new RegExp("      " + k)));
});
test("地点：选过的人才认，没选过的 id 走 allow 拦下", () => {
  assert.match(S, /if \(who && who !== "me"\) \{ allow\(who\);/);
});
test("放歌只放一起听歌库里的，静音保活不算", () => {
  assert.match(S, /x\.source !== "keepalive"/);
  assert.match(S, /if \(!x\) throw new Error\("一起听里没有这首"\)/);
  assert.match(S, /g\.__listenPlay\(x\)/);
});
test("地图由秋秋机画，MapKit 交出 MapCanvas", () => {
  assert.match(M, /window\.MapKit = \{ MapCanvas: MapCanvas,/);
  assert.match(S, /h\(MK\.MapCanvas, \{ pins/);
});
test("说明书写了这几样", () => { ["qiu.weather(", "qiu.where(", "qiu.map(", "qiu.songs()", "qiu.play(id)"].forEach(k => assert.ok(S.indexOf(k) >= 0, k)); });
