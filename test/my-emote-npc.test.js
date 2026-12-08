// 她自己画的表情包：跟她用同一张面具聊的人都能用，配角也算（群友 2026-10-31）
require("node:test")("__me: 那一套按面具认，不看画好时写死的名单", () => {
  const assert = require("node:assert/strict");
  const app = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "app.js"), "utf8");
  // 2026-12-07 这一支前面多了「不管贴谁我都能发」（pk.mineAll）那一档，按面具认这一条本身没变
  assert.match(app, /String\(pk\.fromCharFace \|\| ""\)\.indexOf\("__me:"\) === 0\n\s*\? String\(maskKeyOf\(charId\) \|\| ""\) === String\(pk\.fromCharFace\)\.slice\(5\)/);
});
