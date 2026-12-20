// 她 2026-12-20：架空地图想多开几块大地方，让模型写
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const app = R("app.js"), map = R("map.js");
test("app：genWorldRegions 一次 1～4 块，拼上已有的过 normRegions，两处都把它递下去", () => {
  assert.match(app, /const genWorldRegions = async \(wid, count, hint, done\) =>/);
  assert.match(app, /Math\.max\(1, Math\.min\(4, Number\(count\) \|\| 2, room\)\)/);
  assert.match(app, /K\.normRegions\(old\.concat\(fresh\), window\.WORLD_MAX_NODES \|\| 12, 12\)/);
  assert.equal((app.match(/onGenRegions: genWorldRegions/g) || []).length, 2);
});
test("地图：加地方那页多一格「让模型开几块」，接到 NodeAdd", () => {
  assert.match(map, /\["ainew", "让模型开几块"\]/);
  assert.match(map, /onGenRegions: onGenRegions \}\) : null,/);
  assert.match(map, /"data-wk": "mapgenregions"/);
});
