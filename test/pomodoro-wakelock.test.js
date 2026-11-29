// 番茄钟专注时屏幕常亮（群里 2026-11-29：挂着番茄钟听歌，过一阵就停）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/pomodoro.js"), "utf8");
test("专注中、没暂停才要常亮锁；切回来再要；收的时候放掉", () => {
  assert.match(src, /if \(view !== "focus" \|\| !sess \|\| sess\.pausedAt \|\| typeof navigator === "undefined" \|\| !navigator\.wakeLock\) return;/);
  assert.match(src, /navigator\.wakeLock\.request\("screen"\)/);
  assert.match(src, /document\.addEventListener\("visibilitychange", grab\)/);
  assert.match(src, /if \(lock\) lock\.release\(\)/);
});
