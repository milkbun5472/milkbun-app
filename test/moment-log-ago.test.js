// 角色看到的朋友圈带上多久以前发的（她 2026-12-06：电台里把很久以前的朋友圈说成「前两天」——原来只给内容不给时间）
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8"), eng = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
assert.ok(/const momAgo = \(m, id\) =>/.test(app) && /"· 用户" \+ momAgo\(m, null\)/.test(app) && /"· 你自己" \+ momAgo\(m, char\.id\)/.test(app), "两种朋友圈都带时间");
assert.ok(/每条括号里是多久以前发的/.test(eng), "告诉模型括号是时间、旧的别说成刚发");
console.log("ok");
