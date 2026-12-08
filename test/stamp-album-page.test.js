// 她 2026-12-05「邮票册卡顿……100 吧，然后可以按钮试试」：先摆 100，按钮再摆 100；格子共用监听
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
test("卡册一次 100 张，底下按钮接着摆；换筛选回到头 100", () => {
  assert.match(s, /const ALBUM_PG = 100;/);
  assert.match(s, /"data-wk": "stampalbummore", onClick: \(\) => setPgN\(n => n \+ ALBUM_PG\)/);
  assert.match(s, /useEffect\(\(\) => \{ setPgN\(ALBUM_PG\); \}, \[albumChar, albumRar, albumTheme\]\);/);
  assert.doesNotMatch(s, /LoadMoreSentinel, \{ key: "more", onMore: \(\) => setPgN/);
});
test("格子不再各挂三个 IntersectionObserver：共用 watchVis", () => {
  const i = s.indexOf("function useStampThumb("), b = s.slice(i, s.indexOf("\n  }\n", i));
  assert.doesNotMatch(b, /new IntersectionObserver/);
  assert.equal((b.match(/watchVis\(/g) || []).length, 3);
});
