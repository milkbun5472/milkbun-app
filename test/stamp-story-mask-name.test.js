const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), st = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
test("邮票剧情里「我」的名字照这张卡那个人认的面具", () => {
  assert.ok(app.includes("meNameFor: id => userName(profileFor(id) || profile)"));
  assert.ok(st.includes("meName: props.meNameFor ? props.meNameFor(card.charId) : meName,"));
});
test("对局、送信也照对面那位认的面具叫我", () => {
  const du = fs.readFileSync(__dirname + "/../js/stamp-duel-ui.js", "utf8"), ru = fs.readFileSync(__dirname + "/../js/stamp-run-ui.js", "utf8");
  assert.ok(du.includes("const meName = meNameFor && foeId ? meNameFor(foeId) : meName0;"));
  assert.ok(ru.includes("const meName = props.meNameFor && (run ? run.toId : toId) ? props.meNameFor(run ? run.toId : toId) : meName0;"));
  assert.strictEqual((st.match(/meName, meNameFor: props\.meNameFor,/g) || []).length, 2);
});
