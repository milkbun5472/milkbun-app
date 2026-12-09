// 群聊、频道也能缩成半窗（她 2026-12-09）：跟单聊同一个 HalfWinFrame，里面同一份 GroupThread props
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const cmp = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
test("整屏和半窗共用 mkGThread", () => {
  assert.match(app, /const mkGThread = xtra => h\(GroupThread, Object\.assign\(/);
  assert.match(app, /body = mkGThread\(\{ onHalfWin: \(\) => \{ setHalfWin\(\{ groupId: activeGroup\.id \}\)/);
  assert.match(app, /forKey: "group"/);
  assert.match(app, /mkGThread\(\{ key: "ghalf::"/);
});
test("群里的人看得到她半窗上面那一页", () => {
  assert.match(app, /halfWinRef\.current\.groupId === group\.id/);
});
test("群聊加号里有半窗、半窗里顶栏不留刘海", () => {
  const g = cmp.slice(cmp.indexOf("function GroupThread({"));
  assert.match(g, /\.\.\.\(onHalfWin \? \[\["halfwin", "半窗", "halfwin"\]\] : \[\]\)/);
  assert.match(g, /if \(k === "halfwin"\) \{ onHalfWin && onHalfWin\(\); return; \}/);
  assert.match(g, /paddingTop: halfMode \? 6 : safeTop\(20\)/);
});
