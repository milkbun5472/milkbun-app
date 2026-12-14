const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const R = f => fs.readFileSync(__dirname + "/../js/" + f, "utf8");
test("线下线路能选「跟随全局线下」（群友 2026-11-29）", () => {
  assert.match(R("core.js"), /const OFFLINE_ROUTE_GLOBAL = "__globalOffline";/);
  const app = R("app.js");
  assert.match(app, /const offlineApiFor = id => \{ const L = routeLiveRef\.current, s = L\.chatSettings\[id\] \|\| \{\}; return s\.offlineApiId === OFFLINE_ROUTE_GLOBAL \? L\.offlineActive/);
  assert.match(app, /const groupOfflineApiFor = gid => \{ const L = routeLiveRef\.current, s = L\.groupSettings\[gid\] \|\| gsFor\(gid\) \|\| \{\}; return s\.offlineApiId === OFFLINE_ROUTE_GLOBAL \? L\.offlineActive/);
  const c = R("components.js");
  assert.equal((c.match(/\{ v: OFFLINE_ROUTE_GLOBAL, t: "跟随全局线下" \}/g) || []).length, 2);
});
