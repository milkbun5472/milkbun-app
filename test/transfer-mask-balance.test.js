const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("单聊转账框的余额是 TA 认的那张面具的钱，没有第二个 myBalance 把它盖掉", () => {
  const i = app.indexOf("const mkThread = xtra =>"), seg = app.slice(i, app.indexOf("}, xtra || {}));", i));
  const keys = seg.match(/\n    myBalance:/g) || [];
  assert.strictEqual(keys.length, 1);
  assert.ok(/myBalance: balanceOf\(maskKeyOf\(activeChar\.id\)\)/.test(seg));
});
