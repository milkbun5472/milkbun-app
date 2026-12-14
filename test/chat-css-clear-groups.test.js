// 设置里「各聊天窗的 CSS」清空：群和频道也要列出来、清得掉（她 2026-12-09）
//   群／频道写的 CSS 存在 groupSettings[gid].customCSS（群设置那页写的、paintGroupLook 读的）；原来看的是群对象身上那一格，永远空
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const rows = app.slice(app.indexOf("chatCssRows: [].concat("), app.indexOf("onClearChatCss:"));
assert.ok(/\(\(groupSettings \|\| \{\}\)\[g\.id\] \|\| \{\}\)\.customCSS/.test(rows) && /g\.spaceId \? " · 频道" : " · 群聊窗"/.test(rows), "群和频道从群设置里列");
assert.ok(/else if \(kind === "group"\) saveGroupSettings\(id, \{ customCSS: "" \}\);/.test(app), "清的是群设置那一格");
assert.ok(/one\(g\.customCSS \|\| ""\)/.test(app) && /const g = Object\.assign\(\{\}, gsFor\(activeGroup\.id\)/.test(app), "画群样子读的就是群设置");
console.log("ok");
