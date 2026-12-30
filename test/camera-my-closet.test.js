// 她 2026-12-30：相机多人合照挑得了自己的衣柜
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
test("我自己那柜也摆出来，不替我配新的", () => {
  const cam = R("js/camera.js"), app = R("js/app.js");
  assert.match(app, /closetGroups\(id === "me" \? myBoxOf\(camMe\(\)\)/);
  assert.match(cam, /const closetOf = id => id && props\.onClosetOf/);
  assert.match(cam, /onGen: props\.onGenFit && id !== "me"/);
  assert.match(cam, /!genArt && genIds\.length \? card\("outfit"/);
});
