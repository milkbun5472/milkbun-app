// 群友 2026-12-18：调了页面大小，有的手机右边露一条白边——vw 在 zoom 里各家算法不一样，开机量一次再补
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = fs.readFileSync(path.join(__dirname, "..", "js", "theme-studio.js"), "utf8");
test("zoom 的宽高带上 --lisa-vwz 那一乘；开机拿 elementFromPoint 量这台怎么算", () => {
  assert.match(ts, /const fix = z => "\*\(var\(--lisa-vwz,0\)\*" \+ \(z - 1\) \+ " \+ 1\)"/);
  assert.match(ts, /width:calc\(100vw \/ " \+ z \+ fix\(z\) \+ "\);height:calc\(100vh \/ " \+ z \+ fix\(z\)/);
  assert.match(ts, /el = document\.elementFromPoint\(Math\.round\(W \* 0\.75\), 3\)/); assert.match(ts, /el === d \? "0" : "1"/); assert.match(ts, /if \(!el \|\| !W\) return false;/);
});
