// 群友「联机功能好好玩但是每次都不能退出」：进了房间能挂着去别的页面（她 2026-12-23「就1」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8"), app = R("app.js"), nr = R("netroom.js");
test("在房间里去别的页面：联机还挂在树上同一个位置，不跟着切页拆掉", () => {
  assert.match(app, /else if \(screen === "netroom"\) body = null;/);
  assert.match(app, /window\.NetRoomApp && \(screen === "netroom" \|\| netLive\)/);
  assert.equal((app.match(/h\(window\.NetRoomApp,/g) || []).length, 1, "只许有一处在画，两处就会拆了重来");
  assert.match(app, /hidden: netHid, pillOff: !!phoneLock, onLive: setNetLive/);
});
test("藏着时只画小条，而且在所有 hook 之后才收手", () => {
  const i = nr.indexOf("  function NetRoomApp("), body = nr.slice(i, nr.indexOf("window.NetRoomApp = NetRoomApp", i)), j = body.lastIndexOf("if (props.hidden) {");
  assert.ok(j > 0); assert.doesNotMatch(body.slice(j), /\buse(State|Effect|Ref|Memo)\(/, "提前 return 后面还有 hook，一挂上就白屏");
  assert.match(body.slice(j, j + 1800), /if \(!live \|\| props\.pillOff\) return null;/);
  assert.match(body.slice(j, j + 1800), /leave\(\[\]\)/);
});
test("左上角返回＝挂着，右上角退出＝离开；挂着时把文档锁还掉、草稿留着", () => {
  assert.match(nr, /onBack: hang,\n\s+right: h\("span"/);
  assert.match(nr, /"data-wk": "nrleave", onClick: \(\) => setPage\("leave"\)/);
  assert.match(nr, /if \(props\.hidden\) \{ Array\.from\(myLocks\.current\)\.forEach\(freeLock\); setDocId\(null\);/);
  assert.match(nr, /if \(draftRef\) draftRef\.current = txt;/);
});
