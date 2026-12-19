const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("多人合照出图后说一句发了几张参考照、谁没有", () => {
  const a = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  const b = a.slice(a.indexOf("const castShotBlob = async"), a.indexOf("const shootPetGroupPhoto"));
  assert.ok(b.includes('toast("这张合照发了 " + sentN + " 张参考照"') && b.includes("没有参考照，只照外貌描述画") && b.includes("!dropped"));
});
