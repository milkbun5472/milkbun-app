// 群友 2026-12-06：面具 1 发的朋友圈，绑面具 2 的人看到了——换主面具后「没记面具＝主面具发的」那几条被算到新主面具头上
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("换主面具：原主面具发的那几条记上它的 id，新主面具名下的那几条清成空", () => {
  assert.match(app, /pMom\(p => p\.map\(m => !m \|\| !m\.mine \? m : !m\.mask \? \{ \.\.\.m, mask: keepId \} : m\.mask === id \? \{ \.\.\.m, mask: undefined \} : m\)\);/);
  const i = app.indexOf("onMakePrimary: id =>"), j = app.indexOf("setMaskPrimary(id)", i);
  assert.ok(app.slice(i, j).indexOf("mask: keepId") > 0, "得在换主之前记");
});
test("已经算错的：底下点赞评论的角色全认同一张非主面具，就补成那张", () => {
  assert.match(app, /const momMaskRepaired = useRef\(false\);/);
  assert.match(app, /if \(keys\.length && keys\.every\(k => k && k === keys\[0\]\)\) fix\[m\.id\] = keys\[0\];/);
});
