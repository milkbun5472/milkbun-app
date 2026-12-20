const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("旅行每一站能只重拍照片：字不动，先问原因", () => {
  const a = rd("js/app.js"), t = rd("js/camera-trip.js"), c = rd("js/camera.js");
  assert.ok(a.includes("const tripReshoot = async (trip, idx) =>") && a.includes("onTripCard: tripCard, onTripReshoot: tripReshoot"));
  assert.ok(c.includes("onTripReshoot: props.onTripReshoot"));
  assert.ok(t.includes("const reshoot = fixThen(async idx =>") && t.includes('"data-part": "reshoot"') && t.includes("wear: Array.isArray(r.wear) ? r.wear : []"));
});
