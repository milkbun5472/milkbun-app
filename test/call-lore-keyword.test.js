// 单聊打电话：世界书按关键词翻的条目也拿通话里刚说的话去比（她 2026-12-13）
const fs = require("fs"), path = require("path"), assert = require("assert");
const s = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
assert.ok(/roomContextFor\(char, cur\.chatKey \|\| char\.id, cur\.room, \{ chat: true, queryText: callQuery, loreText: callQuery \}\)/.test(s), "通话的世界书要比通话里的话");
assert.ok(/worldbook: loreFor\(char, \(ctxOpts && ctxOpts\.loreScope\) \|\| "chat", ctxOpts && ctxOpts\.loreText\)/.test(s), "ctxFor 把 loreText 递进世界书检索");
console.log("call lore keyword ok");
