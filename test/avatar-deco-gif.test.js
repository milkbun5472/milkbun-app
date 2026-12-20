// 群友 2026-12-20：GIF 头像框不能动——选图时被画布重新压成了 png
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const c = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
test("头像框/挂件选动图（gif、webp、带 acTL 的 apng）不走 resizeImageFile，整张进保险箱", () => {
  const i = c.indexOf("function AvatarDecoRow("), seg = c.slice(i, i + 2400);
  assert.match(seg, /const anim = \/gif\|webp\|apng\/i\.test\(f\.type/);
  assert.match(seg, /indexOf\("acTL"\) >= 0/);
  assert.match(seg, /imgToVault\(anim \? await new Promise/);
});
