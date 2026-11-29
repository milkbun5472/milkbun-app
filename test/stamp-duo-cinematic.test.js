// 邮票番外 CG、满级双人卡面：两个人是在做这一刻的事，不是对着镜头合影（她 2026-11-29「番外是强制我俩对着镜头吗」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("番外和双人卡面都走场景剧照（cinematic），不走「两人合照」", () => {
  assert.strictEqual((app.match(/kind: "duo", me: meP, notLover: !lover, cinematic: true, poseLine:/g) || []).length, 2);
  assert.match(app, /他们看着彼此、看着手上的事，不看镜头。/);
});
