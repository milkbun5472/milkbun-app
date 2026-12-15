const test = require("node:test"), assert = require("node:assert");
const src = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("进小房间也回那场没散的线下", () => {
  const i = src.indexOf("const autoOfflineRef = useRef(null)");
  const body = src.slice(i, i + 2500);
  assert.ok(!/activeRoomId !== "main"\) \{ autoOfflineRef/.test(body));
  assert.ok(/openOffline\(activeChar, room\)/.test(body));
  assert.ok(/lastPlaceOf\(sk\)/.test(body));
  assert.ok(/setLastPlace\(activeOfflineScopeKey, "offline"\)/.test(src));
});
test("开新一场时没散的那场收进往期不丢", () => {
  const i = src.indexOf("const startOffline = async");
  const body = src.slice(i, i + 3500);
  assert.ok(!/\[sess, \.\.\.list\.filter\(s => s\.endTs\)\]/.test(body));
  assert.ok(/endTs: _now/.test(body));
});
