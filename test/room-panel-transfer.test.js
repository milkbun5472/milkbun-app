// 她 2026-12-28「我的小房间怎么没有记账和红包了」：房里能转账发红包（12-21 定的），加号里却被滤掉了
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const comp = fs.readFileSync(path.resolve(__dirname, "..", "js/components.js"), "utf8");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("小房间加号里有转账、红包，发出去落在房里不走钱包", () => {
  const m = comp.match(/room && !room\.main \? !\[([^\]]*)\]\.includes\(key\)/);
  assert.ok(m, "找不到房里的过滤");
  assert.ok(!/"transfer"|"packet"/.test(m[1]), "房里又把转账红包滤掉了");
  assert.match(app, /_side \? sendTransfer\(activeChar\.id, amount, note, \{ play: true/);
});
