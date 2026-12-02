// 群友 2026-12-02「论坛里会代替我生成回复，代替我的那个名字是灰色的」：模型把她的网名直接写成路人名字，原来的闸只认楼主／层主
const test = require("node:test"), assert = require("node:assert/strict");
const app = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("署名是她的路人楼、楼中楼、回她的那几条都丢掉；路人帖撞名换个路人名", () => {
  const a = app.indexOf("  const forumHerNames = post =>"), b = app.indexOf("  // 模型写的 to（回的是这层楼里哪个人）", a);
  const fn = new Function("forumMe", "profile", "masks", "myAltName", app.slice(a, b) + "return forumHerSpeaks;")(
    { handle: "小熊软糖", altName: "一只鱼" }, { name: "Lisa" }, [{ name: "月栖" }], () => "一只鱼");
  assert.equal(fn({ char: "小熊软糖", content: "我也觉得" }, null), true);
  assert.equal(fn({ authorName: "月栖" }, null), true);
  assert.equal(fn({ char: "一只鱼" }, null), true);
  assert.equal(fn({ char: "路过的猫" }, null), false);
  assert.equal(fn({ char: "匿名者" }, null), false, "匿名吧人人叫匿名者");
  assert.equal(fn({ char: "我的帖名" }, { authorType: "me", authorName: "我的帖名" }), true);
  assert.equal((app.match(/forumHerSpeaks\((?:x|r), post\)\) return null;/g) || []).length, 4);
  assert.match(app, /forumPublicNpcOf\(forumHerSpeaks\(x, null\) \?/);
});
