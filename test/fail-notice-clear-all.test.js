// 几百条失败提示一次清掉（群友 2026-12-04）
const fs = require("fs"), assert = require("assert");
const comp = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
global.window = { ChatContextFilter: require("../js/chat-context-filter.js") };
const i = comp.indexOf("function failAllIdx(messages) {"); const failAllIdx = new Function("window", comp.slice(i, comp.indexOf("\n}\n", i) + 2) + "; return failAllIdx;")(global.window);
const F = global.window.ChatContextFilter;
const msgs = [{ role: "user", content: "hi" }, F.failureNotice("（发送失败：x）"), { role: "assistant", content: "嗯" }, { role: "assistant", kind: "system", content: "（发送失败：旧版没打标）" }, { role: "user", content: "这次发送失败让我很烦" }];
assert.deepStrictEqual(failAllIdx(msgs), [1, 3], "新旧失败提示都认，她自己说的话不误伤");
assert.equal((comp.match(/clearAll: onDeleteMessages && window\.ChatContextFilter && window\.ChatContextFilter\.isFailureNotice\(m\)/g) || []).length, 2, "单聊、群聊两处都有");
assert(/all\.length > 1 \? \{ n: all\.length, run: \(\) => requestAppConfirm\(/.test(comp), "两条以上才出，点了先确认");
// 她 2026-12-05：整段报错被挤成一字一行——「全部清掉」当时挂在文字旁边当 flex 第二格
const col = comp.indexOf('h("div", { style: { minWidth: 0, flex: 1 } },', comp.indexOf("function SysNote("));
const colEnd = comp.indexOf('copyable ? h("button", { "data-wk": "sysnotecopy"', col);
assert(comp.slice(col, colEnd).includes('"data-wk": "sysnoteclearall"'), "「全部清掉」要在文字那一列里，不能当横排的第二格");
assert.equal((comp.match(/"data-wk": "sysnoteclearall"/g) || []).length, 1, "只许有这一处");
console.log("ok");
