const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/phone-ui.js", "utf8");
test("查手机相册：画出来的那张能存图", () => {
  assert.ok(/\(drawnRef\(photo\) \|\| drawnUrl\(photo\)\) \? h\("button", \{ "data-wk": "palbumsave"/.test(s));
  assert.ok(/saveImgOriginal\(drawnRef\(photo\) \|\| drawnUrl\(photo\)/.test(s));
});
