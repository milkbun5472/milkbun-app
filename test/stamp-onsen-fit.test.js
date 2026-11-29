const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("温泉这一期有自己的衣服说法，不再整套锁成浴袍（她 2026-11-29）", () => {
  const core = fs.readFileSync(__dirname + "/../js/stamps-core.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
  assert.match(core, /fit: "这一张穿的照这一刻在干什么来：进汤之前、泡在水里、刚从水里出来都行，身上露得多一点/);
  assert.match(app, /if \(shot && !\/浴袍\|浴衣\|和服\|bathrobe\|yukata\|kimono\/i\.test\(shot\)\) return "这一张不穿平时的衣服。" \+ shot/);
  assert.match(app, /return "这一张不穿平时的衣服。" \+ L\.fit/);
  assert.match(app, /themeLook: x\.look \|\| "", fit: x\.fit \|\| "" \}/);
});
