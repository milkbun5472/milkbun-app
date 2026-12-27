const test = require("node:test"); const assert = require("node:assert");
const S = require("fs").readFileSync(__dirname + "/../js/maker.js", "utf8");
const F = require("fs").readFileSync(__dirname + "/../js/gen-frame.js", "utf8");
test("qiu.file：先盖一页、她点了才挑，最多 8 MB，文字给原文", () => {
  assert.match(F, /file:function\(o\)\{return call\('file'/);
  assert.match(S, /      file: \(\[o\]\) => \{ if \(filePick\) throw/);
  assert.match(S, /function FilePage\(/);
  assert.match(S, /const FILE_MAX = 8000000;/);
  assert.match(S, /if \(isText\(f\)\) out\.text = /);
  assert.ok(S.indexOf("qiu.file({ title, note })") >= 0);
});
