// 群里 2026-12-27：学习电台说有题，屏幕上却没出
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const radio = R("js/radio.js"), app = R("js/app.js");
test("听力台的格式样例带 quiz 和 vocab，而且是合法 JSON", () => {
  const SCHEMA = eval(radio.match(/const SCHEMA = (".*");/)[1]);
  const L = eval(radio.match(/const LISTEN_SCHEMA = (SCHEMA\.replace\(.*\));/)[1]);
  const o = JSON.parse(L);
  assert.ok(o.segs.some(x => x.quiz && Array.isArray(x.quiz.opts)));
  assert.ok(Array.isArray(o.vocab));
  assert.match(app, /show\.type === "listen" && window\.RadioKit\.LISTEN_SCHEMA/);
});
test("选项写成对象、答案写成字母也认", () => {
  const i = radio.indexOf("const optTxt = "), j = radio.indexOf("if (opts.length >= 2) seg.quiz", i);
  const f = new Function("r", "S", radio.slice(i, j) + "; return { opts, ans };");
  const S = v => String(v == null ? "" : v).trim();
  let o = f({ quiz: { opts: [{ text: "甲" }, { text: "乙" }], ans: "B" } }, S);
  assert.deepEqual(o, { opts: ["甲", "乙"], ans: 1 });
  o = f({ quiz: { opts: ["A. 猫", "B. 狗", "C. 鸟"], ans: "C. 鸟" } }, S);
  assert.deepEqual(o, { opts: ["猫", "狗", "鸟"], ans: 2 });
  o = f({ quiz: { opts: ["x", "y"], ans: 1 } }, S);
  assert.equal(o.ans, 1);
});
