// 写进手机没成要当场喊（她 2026-10-31：群友「正聊着天突然东西没了」，没云同步找不回）
"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const eng = R("engine.js"), app = R("app.js");
test("txtWrite 两条写 IDB 的路，失败都要喊，不只记后台", () => {
  assert.match(eng, /console\.error\("durable idbTxtPut failed:", k, e\); txtWriteFailed\(k, e\);/);
  assert.match(eng, /console\.error\("idbTxtPut failed:", k, e\); txtWriteFailed\(k, e\);/);
  // 2026-12-17：先自己重存一次、十五秒内又没成才喊；满了照旧当场喊；喊的时候带上手机报的原因
  assert.match(eng, /window\.__saveFailed\(k, full, why\)/);
  assert.match(eng, /if \(!full && !\(_txtRetryAt\[k\] && now - _txtRetryAt\[k\] < 15000\)\)/);
});
test("手机报的原因要从出错的那条请求上取，事务那头这时还是空的；整笔被取消也要报", () => {
  const core = R("core.js");
  const txErr = new Function(core.slice(core.indexOf("function txErr("), core.indexOf("// 一笔读写走这里")) + "; return txErr;")();
  const q = { name: "QuotaExceededError", message: "full" };
  assert.equal(txErr({ type: "error", target: { error: q } }, { error: null }), q);
  assert.equal(txErr({ type: "abort", target: { error: null } }, { error: q }), q);
  assert.ok(txErr({ type: "abort", target: {} }, { error: null }).message);   // 什么都没给也不许是空的
  for (const f of ["core.js", "engine.js", "app.js"]) assert.doesNotMatch(R(f), /rej\(tx\.error/, f + " 又直接读 tx.error 了");
  // 真跑一遍 idbTxtPut：写入那条请求报满了，拿到的就是「满了」
  const line = eng.split("\n").find(l => l.startsWith("function idbTxtPut("));
  const tx = { error: null, objectStore: () => ({ put() { setTimeout(() => tx.onerror({ type: "error", target: { error: q } })); } }) };
  const put = new Function("idbTxtRun", "txErr", line + "; return idbTxtPut;")(run => run({ transaction: () => tx }), txErr);
  return assert.rejects(put("x_a", "1"), e => e === q);
});
test("app 那头接住：说清是聊天没存进去、叫先导出，20 秒内只喊一次", () => {
  const blk = app.slice(app.indexOf("window.__saveFailed = (k, full, why) => {"), app.indexOf("window.__saveFailed = (k, full, why) => {") + 1200);
  assert.match(blk, /storageWarnTs\.current < 20000/);
  assert.match(blk, /刚才的聊天/);
  assert.match(blk, /导出一份/);
});
