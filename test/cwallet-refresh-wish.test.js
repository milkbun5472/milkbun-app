const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("角色钱包重估前问一句方向，方向带进这一次的推演", () => {
  const a = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8"), u = fs.readFileSync(path.join(__dirname, "..", "js/screens-ui.js"), "utf8");
  assert.ok(a.includes("const genWalletProfile = async (char, wish) =>") && a.includes("【她希望这次的方向】") && a.includes("const refreshCharAssets = async (char, wish) =>"));
  assert.ok(u.includes('"data-wk": "cwrefresh"') && u.includes("v => onRefresh(char, String(v || \"\").trim())"));
});
