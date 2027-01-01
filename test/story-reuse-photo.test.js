// 她 2027-01-01：限时动态说的就是刚发的那张照片，原图直接挂
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("列一天内的照片给他挑，挑了就用原图、不重画", () => {
  assert.match(app, /m\.kind === "selfie" && m\.imgKey && !m\.recalled && Date\.now\(\) - \(Number\(m\.ts\) \|\| 0\) < 86400000\)\.slice\(-6\)/);
  assert.match(app, /photoBlob = await idbImgGet\(_useShot\.imgKey\)/);
  assert.match(app, /if \(!photoBlob && canPhoto && d && d\.photo\)/);
});
