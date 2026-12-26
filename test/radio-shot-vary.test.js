// 电台节目照重画要真换：衣服、姿势、视线、地点都避开上一张，参考照只认脸（她 2026-12-25）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), w = {}, noop = () => {};
const ctx = { window: w, React: { createElement: noop, useState: noop, useEffect: noop, useRef: noop, Fragment: "f" }, loadJSON: (k, d) => d, saveJSON: noop, console, setTimeout, navigator: {}, localStorage: { getItem: () => null, setItem: noop } }; vm.createContext(ctx); vm.runInContext(R("js/radio.js"), ctx); const K = w.RadioKit;
test("连着抽，每样都跟上一张不同；看镜头的只占少数", () => {
  const c = { id: "a", name: "甲", refPhoto: "x" }, wears = () => ["白衬衫", "黑大衣", "毛衣"]; let last = null, look = 0;
  for (let i = 0; i < 300; i++) { const r = K.rollShot([c], last, wears); if (last) { for (const k of ["frame", "pose", "gaze", "place"]) assert.notEqual(r[k], last[k]); assert.notEqual(r.wear.a, last.wear.a); } if (/看到镜头/.test(r.gaze)) look++; last = r; }
  assert.ok(look < 120, String(look));
});
test("锁了固定服装就穿锁的；衣柜空着另配一身；写明参考照只认脸", () => {
  assert.equal(K.rollShot([{ id: "a", photoOutfit: "军装" }], null, () => ["x"]).wear.a, "军装");
  const c = { id: "a", name: "甲", refPhoto: "x" }, t = K.faceLine([c], K.rollShot([c], null, () => [])); assert.match(t, /不是参考照里那件/); assert.match(t, /参考照只用来认脸/);
  assert.match(R("js/app.js"), /wearsOf: id => \(typeof closetGroups/); assert.match(R("js/radio.js"), /drawShow\(show, hs, props\.wearsOf\)/);
});
