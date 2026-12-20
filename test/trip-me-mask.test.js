const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("相机「这次拍照的我」记住；旅行把出发时那张面具存进这一趟，下一趟带上同一身", () => {
  const a = rd("js/app.js"), t = rd("js/camera-trip.js"), c = rd("js/camera.js");
  assert.ok(a.includes('loadJSON("x_camMask", "")') && a.includes('saveJSON("x_camMask", String(v || ""))'));
  assert.ok(a.includes('meSubject(null, meName, trip.meMask ? "mk:" + trip.meMask : camMe())'));
  assert.ok(t.includes('meMask: d.meGo ? (props.camMask || "") : ""') && t.includes("wearLock: Object.assign({}, trip.wearLock || {})"));
  assert.ok(c.includes('h(window.CameraTrip, { camMask: props.camMask || ""'));
});
