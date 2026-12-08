// 书评、楼中楼、章末作者那句都能点 × 删（她 2026-12-08）
const assert = require("assert");
const fs = require("fs");
const src = fs.readFileSync(require("path").join(__dirname, "../js/fanfic.js"), "utf8");
assert.ok(/function removeReview\(rvId, replyId\)/.test(src), "removeReview 在");
assert.ok(/function rvX\(rvId, replyId\)/.test(src), "公共那颗 × 在");
assert.strictEqual((src.match(/rvX\(r\.id\)/g) || []).length, 2, "书评区顶层 + 章末作者那句");
assert.ok(/rvX\(r\.id, rp\.id\)/.test(src), "楼中楼也有 ×");
// 照写存档那段的形状删一遍
const fic = { reviews: [{ id: "a", replies: [{ id: "x" }, { id: "y" }] }, { id: "b", replies: [] }] };
const body = src.slice(src.indexOf("function removeReview"), src.indexOf("function rvX"));
const fn = new Function("props", "f", body + "; return removeReview;")({ onUpdate: function (_, up) { up(fic); } }, { id: "f" });
fn("a", "x"); assert.deepStrictEqual(fic.reviews[0].replies.map(r => r.id), ["y"]);
fn("a"); assert.deepStrictEqual(fic.reviews.map(r => r.id), ["b"]);
console.log("ok fanfic-review-delete");
