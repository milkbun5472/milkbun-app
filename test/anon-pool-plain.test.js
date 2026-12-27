const test = require("node:test"), assert = require("node:assert");
const app = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "app.js"), "utf8");
test("网友题库说人话：不替对方编具体东西再追问", () => {
  const i = app.indexOf("const brewAnonPool = async"), body = app.slice(i, i + 6000);
  assert.ok(body.includes("【说人话】"));
  assert.ok(body.includes("不许替TA编出一样TA生活里的具体东西"));
  assert.ok(!/具体到一个动作|先替TA答了一半|带着预设去问/.test(app));
});
