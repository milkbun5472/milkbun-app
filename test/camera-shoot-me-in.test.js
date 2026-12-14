const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("约拍挑了她：写卡默认写她入镜，漏了也补进画面", () => {
  assert.ok(app.includes("默认跟大家一起入镜、写上她"));
  assert.ok(/if \(meIn && x\.kind === "shoot" && !cast\.some\(y => y && y\.id === "me"\)\) cast = cast\.concat\(storyCast\(\["me"\]\)\);/.test(app));
});
