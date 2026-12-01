// 她 2026-12-01：私聊里让他去群里跟另一个角色说一声，他只能去最近热闹的那个群；现在列出几个群，他自己挑
const test = require("node:test"), assert = require("node:assert/strict");
const app = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("toGroup 列出几个候选群和成员，toGroupWhere 按名字认，认不出发到最近那个", () => {
  assert.match(app, /const _gCands = _myGroups\.slice\(\)\.sort\(\(a, b\) => _gLast\(b\) - _gLast\(a\)\)\.slice\(0, 6\);/);
  assert.match(app, /if \(_gCands\.length > 1\) openCaps\.push\("toGroupWhere"\);/);
  const a = app.indexOf("const _wantG = "), blk = app.slice(a, app.indexOf("}]), 600);", a));
  const fn = new Function("parsed", "_gCands", "toGroupTarget", blk.split("\n").slice(0, 2).join("\n") + "\nreturn _gHit;");
  const G = [{ id: "g1", name: "空间·综合" }, { id: "g2", name: "空间·我们仨" }];
  assert.equal(fn({ toGroupWhere: "「空间·我们仨」" }, G, G[0]).id, "g2");
  assert.equal(fn({ toGroupWhere: "我们仨" }, G, G[0]).id, "g2");
  assert.equal(fn({}, G, G[0]).id, "g1");
  assert.equal(fn({ toGroupWhere: "不存在" }, G, G[0]).id, "g1");
});
