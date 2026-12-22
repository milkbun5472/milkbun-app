// 群友 2026-12-21（本体模式）：总结记忆失败，站子老断——半截/空的浓缩不当成功，「浓缩到哪」不往前挪，下一轮自己重来，并且说一声
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const e = R("engine.js"), app = R("app.js");
test("summarizeChatBlock：空的、断了的、写到上限的都报错", () => {
  const i = e.indexOf("async function summarizeChatBlock("), body = e.slice(i, e.indexOf("\n}\n", i));
  assert.match(body, /if \(!out\) throw new Error\("浓缩没写出东西"\)/);
  assert.match(body, /if \(_fin === "cut" \|\| _fin === "length"\) throw/);
});
test("maybeSummarize 失败会提醒（十分钟一次），不再静默", () => {
  assert.match(app, /长期记忆这次没浓缩成（/);
  assert.match(app, /_now - window\.__sumFailAt\[_k\] > 600000/);
});
