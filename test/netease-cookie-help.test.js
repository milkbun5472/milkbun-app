// 一起听：「Cookie 去哪儿拿？」写在填 Cookie 那一栏底下（她 2026-10-25），攻略同一句话
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ui = fs.readFileSync(path.join(__dirname, "../js/screens-ui.js"), "utf8"), man = fs.readFileSync(path.join(__dirname, "../js/assistant-manual.js"), "utf8");
test("填 Cookie 那栏底下有怎么拿：先扫码，扫不了再从浏览器复制 MUSIC_U", () => {
  assert.match(ui, /"data-wk": "neteasecookiehelp"/);
  assert.match(ui, /找到名字叫 MUSIC_U 的那一行/);
  // 攻略那条后来写成了完整的分步（1226f45bd）：「手贴 Cookie」那一段自己就讲到 MUSIC_U 怎么找、怎么粘
  const i = man.indexOf("**手贴 Cookie：**");
  assert.ok(i > 0, "攻略里没有「手贴 Cookie」那一段");
  const seg = man.slice(i, man.indexOf("\\n- **", i + 10));
  assert.match(seg, /找名字是 MUSIC_U 的那一行/);
  assert.match(seg, /粘进「配账号 Cookie」那一栏/);
});
