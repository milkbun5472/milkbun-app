// 群友 2026-12-02「论坛里会代替我生成回复，代替我的那个名字是灰色的」：模型把她的网名直接写成路人名字，原来的闸只认楼主／层主
const test = require("node:test"), assert = require("node:assert/strict");
const app = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("署名是她的路人楼、楼中楼、回她的那几条都丢掉；路人帖撞名换个路人名", () => {
  const a = app.indexOf("  const forumHerNames = post =>"), b = app.indexOf("  // 模型写的 to（回的是这层楼里哪个人）", a);
  // forumAltsOf 照 engine.js 里那份（小号好几个时，每个小号的名字都算她的）
  const eng = require("fs").readFileSync(require("path").join(__dirname, "../js/engine.js"), "utf8");
  const forumAltsOf = new Function(eng.slice(eng.indexOf("function forumAltsOf("), eng.indexOf("function forumAltCur(")) + "return forumAltsOf;")();
  const fn = new Function("forumMe", "profile", "masks", "myAltName", "forumAltsOf", app.slice(a, b) + "return forumHerSpeaks;")(
    { handle: "小熊软糖", altName: "一只鱼", alts: [{ id: "a0", name: "一只鱼" }, { id: "a1", name: "第二条鱼" }] }, { name: "Lisa" }, [{ name: "月栖" }], () => "一只鱼", forumAltsOf);
  assert.equal(fn({ char: "第二条鱼" }, null), true, "另一个小号的名字也是她");
  assert.equal(fn({ char: "小熊软糖", content: "我也觉得" }, null), true);
  assert.equal(fn({ authorName: "月栖" }, null), true);
  assert.equal(fn({ char: "一只鱼" }, null), true);
  assert.equal(fn({ char: "路过的猫" }, null), false);
  assert.equal(fn({ char: "匿名者" }, null), false, "匿名吧人人叫匿名者");
  assert.equal(fn({ char: "我的帖名" }, { authorType: "me", authorName: "我的帖名" }), true);
  assert.match(app.slice(app.indexOf("const forumSpeaker = "), app.indexOf("const buildForumFloor = ")), /if \(forumHerSpeaks\(x, post\)\) return null;/, "四处出楼共用的 forumSpeaker 里丢掉");
  assert.match(app, /forumPublicNpcOf\(forumHerSpeaks\(x, null\) \?/);
});
test("治本：喂给模型的楼里，她那几条挂【她】、末尾说清只由她自己写；回她那层的帖主说明也写明是她", () => {
  const scr = require("fs").readFileSync(require("path").join(__dirname, "../js/screens.js"), "utf8");
  const a = scr.indexOf("function forumFloorTranscript("), b = scr.indexOf("\n}\n", scr.indexOf("function forumFloorTranscript(")) + 3;
  const fn = new Function("forumStamp", "forumWithPhoto", scr.slice(a, b) + "return forumFloorTranscript;")(() => "", t => t);
  const out = fn([{ floor: 2, authorName: "路人甲", content: "好看" }, { floor: 3, authorType: "me", authorName: "小熊软糖", content: "谢谢", replies: [{ authorName: "路人甲", content: "不客气" }, { authorId: "me", authorName: "小熊软糖", content: "嘿嘿" }] }]);
  assert.match(out, /3楼 【她】小熊软糖：谢谢/); assert.match(out, /└ 【她】小熊软糖：嘿嘿/); assert.match(out, /2楼 路人甲：好看/);
  assert.match(out, /标【她】的那几条是她本人发的；她说什么只由她自己来写/);
  assert.ok(!/标【她】/.test(fn([{ floor: 2, authorName: "路人甲", content: "好看" }])), "没有她的楼就不说这一句");
  assert.match(app, /post\.authorType === "me" \? \("发这个帖的帖主网名「" \+ opName \+ "」，就是她本人；帖主说什么只由她自己来写"\)/);
});
