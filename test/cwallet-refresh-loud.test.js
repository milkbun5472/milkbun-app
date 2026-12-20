const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("角色钱包重估没拿到档案要说一声", () => {
  const a = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  const b = a.slice(a.indexOf("const refreshCharAssets = async"), a.indexOf("const refreshCharAssets = async") + 800);
  assert.ok(b.includes("这次没估出来") && !/if \(!prof\) return;/.test(b));
});
