const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const R = f => fs.readFileSync(__dirname + "/../js/" + f, "utf8");
const cam = R("camera.js"), trip = R("camera-trip.js"), story = R("camera-story.js"), app = R("app.js");
test("相机里每一处挑人都把配角收起来，走同一份 npcFold", () => {
  const i = cam.indexOf("function npcFold"), fn = new Function(cam.slice(i, cam.indexOf("\n  }\n", i) + 4) + ";return npcFold;")();
  const L = [{ id: "a" }, { id: "n1", npc: true }, { id: "n2", npc: true }];
  assert.deepStrictEqual(fn(L, p => p.id === "n2", false).list.map(p => p.id), ["a", "n2"]);
  assert.strictEqual(fn(L, () => false, false).hidden, 2);
  assert.strictEqual(fn(L, () => false, true).list.length, 3);
  assert.strictEqual((cam.match(/npcFold\(people2?, /g) || []).length, 4);   // 2026-12-17 多了立绘页那一排
  assert.ok(/CameraKit\.npcFold\(chars,/.test(trip) && /CameraKit\.npcFold\(list0,/.test(story));
});
test("相机这一趟能挑面具，「我」和写字时的「她」都照那张", () => {
  assert.ok(/data-wk": "cammask"/.test(cam));
  assert.ok(/indexOf\("mk:"\) === 0 \? \(\(\(masksRef\.current/.test(app));
  assert.ok(app.includes("meName: userName(camP()), meAvatar: camP() && camP().avatarImage, masks:"));
  const seg = app.slice(app.indexOf("const cameraGenCutout"), app.indexOf("const cameraGenShot"));
  assert.ok(!/meSubject\(null, [^)]*, null\)/.test(seg), "相机里还有「我」没跟面具走");
  assert.ok((app.match(/camHerOf\(/g) || []).length > 30);
});
