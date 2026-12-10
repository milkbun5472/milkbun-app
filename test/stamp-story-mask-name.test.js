const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), st = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
test("邮票剧情里「我」的名字照这张卡那个人认的面具", () => {
  assert.ok(app.includes("meNameFor: id => userName(profileFor(id) || profile)"));
  assert.ok(st.includes("meName: props.meNameFor ? props.meNameFor(card.charId) : meName,"));
});
