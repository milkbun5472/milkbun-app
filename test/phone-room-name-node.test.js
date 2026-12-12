const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/phone-ui.js", "utf8");
test("看哪间房：房名的译文元素单独当孩子，不拿字符串拼", () => {
  assert.ok(!/\+ PTX\(r\.name\)/.test(s) && /on \? "● " : null, PTX\(r\.name\)\)/.test(s));
});
