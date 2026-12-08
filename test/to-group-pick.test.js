// 她 2026-12-01：私聊里让他去群里跟另一个角色说一声，他只能去最近热闹的那个群；现在列出几个群，他自己挑
const test = require("node:test"), assert = require("node:assert/strict");
const app = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("toGroup 列出几个候选群和成员，toGroupWhere 按名字认，认不出发到最近那个", () => {
  assert.match(app, /const _gCands = _myGroups\.slice\(\)\.sort\(\(a, b\) => _gLast\(b\) - _gLast\(a\)\)\.slice\(0, 6\);/);
  assert.match(app, /if \(_gCands\.length > 1\) openCaps\.push\("toGroupWhere"\);/);
  const a = app.indexOf("const _wantG = "), blk = app.slice(a, app.indexOf("}]), 600);", a));
  const head = blk.slice(0, blk.indexOf("if (gText)"));
  const fn = (parsed, G, T, text) => new Function("parsed", "_gCands", "toGroupTarget", "gText", "char", "characters", head + "\nreturn _gHit;")(parsed, G, T, text || "", { id: "me1" }, [{ id: "a", name: "陆衍" }, { id: "b", name: "顾暮" }, { id: "c", name: "沈屿白" }]);
  const G = [{ id: "g1", name: "空间·综合", memberIds: ["me1", "a", "b", "c"] }, { id: "g2", name: "空间·我们仨", memberIds: ["me1", "a"] }];
  assert.equal(fn({ toGroupWhere: "「空间·我们仨」" }, G, G[0]).id, "g2");
  assert.equal(fn({ toGroupWhere: "我们仨" }, G, G[0]).id, "g2");
  assert.equal(fn({}, G, G[0]).id, "g1");
  assert.equal(fn({ toGroupWhere: "不存在" }, G, G[0]).id, "g1");
  assert.equal(fn({}, G, G[0], "陆衍，她让我跟你说一声今晚别等了").id, "g2", "没挑群：叫到了陆衍，发去有他、人最少的那个");
  assert.equal(fn({}, G, G[0], "顾暮在吗").id, "g1", "顾暮只在综合");
});
