const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const nest = fs.readFileSync(__dirname + "/../js/nest.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("从 app 挑人设：开场白一格、带进包、预览看得到", () => {
  assert.match(nest, /nestpersonagreet/);
  assert.match(nest, /personaLore\(who\), greeting: greet\.trim\(\)/);
  assert.match(nest, /props\.greetingOf/);
  assert.match(nest, /开场白：/);
  assert.match(app, /greetingOf: id =>/);
});
