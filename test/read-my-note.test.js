// 一起读：她先批一句，角色回她的批语（群里 2026-11-29 许愿）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/read.js"), "utf8");
test("划线后人人都有「我先批」，批完 TA 回她的批语", () => {
  assert.match(src, /async function genReplyToMyNote\(/);
  assert.match(src, /const saveMyNote = function \(anchor, val\)/);
  assert.match(src, /"data-wk": "readmynotebtn"/);
  assert.match(src, /replyOf: mine\.id/);
});
test("讨论、总结里她的批语标成她批的", () => {
  assert.ok((src.match(/a\.who === "user" \? uName \+ " 批："/g) || []).length >= 2);
});
