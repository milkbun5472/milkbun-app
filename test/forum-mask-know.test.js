// 她 2026-12-20：论坛里用角色认识的那张面具评论，他像不认识一样
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("forumMaskNote：认得出的明说「这个号就是她本人」、带上他那边叫她什么；在场都认得出也说；群里不加", () => {
  const i = app.indexOf("const forumMaskNote = "), j = app.indexOf("\n  };\n", i) + 5;
  const f = new Function("maskKeyOf", "userName", "profileFor", app.slice(i, j).replace("const forumMaskNote = ", "return "))(
    id => id === "a" ? "m2" : "", p => p.name, id => ({ name: id === "a" ? "小雨" : "主号" }));
  const one = f({ mask: "m2" }, [{ id: "a", name: "阿屿" }]);
  assert.match(one, /【这个号就是她本人】「阿屿」认得出/);
  assert.match(one, /阿屿那边叫她「小雨」/);
  assert.equal(f({ mask: "m2" }, [{ id: "a", name: "阿屿" }], "群里一个不认识的新成员"), "");
});
test("论坛那份「最近真实经历」用他那边认的面具名字", () => {
  assert.match(app, /你最近真实经历过的（和" \+ userName\(profileFor\(ch\.id\)\) \+ "的私聊/);
});
