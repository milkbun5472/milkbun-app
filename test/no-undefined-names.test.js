// 用了一个根本没有的名字，平时看不出来，走到那一行才报错（群友 2026-12-25：群通话「groupId is not defined」）。
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
test("最近踩过的三处：名字都是真有的", () => {
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8"), fg = fs.readFileSync(path.join(root, "js/fairy-garden.js"), "utf8");
  assert.match(app, /groupApiFor\(cur\.groupId\), sys \+ callBiHint/); assert.doesNotMatch(app, /typeof vitalsFor === "function"/); assert.doesNotMatch(fg, /[^.\w]dialogStamp\(/);
});
