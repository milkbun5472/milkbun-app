const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("别册封面：她出场也把她的外貌和参考照带上；执笔的没出场不带", () => {
  const seg = app.slice(app.indexOf("coverLook: st =>"), app.indexOf("toast: toast,", app.indexOf("coverLook: st =>")));
  assert.ok(/st\.writerIn === false \? \[\] : \[st\.writerId\]/.test(seg));
  assert.ok(/st\.withMe !== false \? photoMe\("她", st\.writerId\)/.test(seg));
  assert.ok(/concat\(me \? \[me\.refPhoto\] : \[\]\)/.test(seg));
});
