const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("别册封面：她出场也把她的外貌和参考照带上；执笔的没出场不带", () => {
  const seg = app.slice(app.indexOf("coverLook: st =>"), app.indexOf("toast: toast,", app.indexOf("coverLook: st =>")));
  assert.ok(/st\.writerIn === false \? \[\] : \[st\.writerId\]/.test(seg));
  assert.ok(/st\.withMe !== false \? photoMe\("她", st\.writerId\)/.test(seg));
  assert.ok(/concat\(me \? \[me\.refPhoto\] : \[\]\)/.test(seg));
});
test("别册封面能露正脸，露脸的照参考照", () => {
  const b = fs.readFileSync(__dirname + "/../js/biece.js", "utf8");
  assert.ok(!/不画清楚的正脸/.test(b) && /露脸的人，脸要照参考照画/.test(b));
});
