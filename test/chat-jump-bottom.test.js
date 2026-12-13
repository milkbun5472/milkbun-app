// 上下滑那几颗按钮贴着聊天区的底往上排，不按固定高度往上推（她 2026-12-13「群聊上下滑按钮太上了」）
const fs = require("fs"), path = require("path"), assert = require("assert");
const s = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
assert.ok(/"data-wk": "chatjump"[\s\S]{0,400}bottom: Math\.max\(12, window\.innerHeight - st\.r\.bottom \+ 12\)/.test(s), "按聊天区的底定位");
assert.ok(!/top: st\.r\.bottom - \(st\.up \? 180 : 136\)/.test(s), "不再按固定高度往上推");
assert.ok(/Math\.abs\(o\.r\.bottom - r\.bottom\) < 2/.test(s), "聊天区大小变了重新量");
console.log("chat jump bottom ok");
