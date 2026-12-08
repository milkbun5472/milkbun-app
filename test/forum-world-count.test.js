// 世界旁边写着几个人、当前世界没人时提醒（群友 2026-12-08：切到自己开的世界，角色的帖不见、也不来回）
const fs = require("fs"); const assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert.ok(s.includes("const cntOf = id =>"));
assert.ok(/nameOf\(id\) \+ \(id === "\*" \? "" : " · " \+ cntOf\(id\)/.test(s));
assert.ok(s.includes("里还没有角色：在这儿角色不会发帖"));
console.log("ok");
