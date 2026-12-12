// 共处一室不把人挪回家（她 2026-12-09「原来还在车上刚碰面，开了共处一室自动变回到家了」）
const assert = require("assert"), fs = require("fs"), path = require("path");
const eng = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const f = new Function(eng.slice(eng.indexOf("const FACING_BAN ="), eng.indexOf("const TOGETHER_NOTE")) + eng.slice(eng.indexOf("function samePlacePresence("), eng.indexOf("\n}\n", eng.indexOf("function samePlacePresence(")) + 3) + "; return samePlacePresence;")();
const s1 = f("她"), s2 = f("她", true);
[s1, s2].forEach(t => assert.ok(/在哪儿一起，照你们聊天里最近说到的那个地方来/.test(t) && /开这个开关不会把你们挪走/.test(t) && !/回到家|在路上|在车上/.test(t.slice(t.indexOf("在哪儿一起"))), "单聊、群聊都说清在哪儿"));
console.log("ok");
