// 关系里连「我和角色」时顺手挑他认识我哪张面具（她 2026-12-04）：写的是聊天设置那一格
const fs = require("fs"), assert = require("assert");
const ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/onSetCharMask: \(id, maskId\) => patchChatSetting\(id, \{ maskId: maskId \|\| "" \}\)/.test(app), "跟面具页同一个出口");
assert(/"data-wk": "tiesmemask"/.test(ui) && /set\(\{ knowsMask: v \}\)/.test(ui));
assert(/c\.knowsMask !== undefined \? c\.knowsMask : String\(maskOf\(c\.meChar\) \|\| ""\)/.test(ui), "默认显示他现在认的那张");
assert(/if \(c\.tab === "me" && c\.meChar && c\.knowsMask !== undefined && onSetCharMask && maskOf && String\(maskOf\(c\.meChar\) \|\| ""\) !== String\(c\.knowsMask \|\| ""\)\) onSetCharMask\(c\.meChar, c\.knowsMask\)/.test(ui), "存的时候挑了且变了才写");
assert(/set\(\{ meChar: ch\.id, knowsMask: undefined \}\)/.test(ui), "换人清掉上一个挑的");
console.log("ok");
