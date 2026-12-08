// 论坛私信：发送只发不回，「让TA回」才回（群友 2026-12-04）
const fs = require("fs"), assert = require("assert");
const ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/onSendPM\(th\.id, pmText\.trim\(\), \{ noReply: true \}\)/.test(ui), "发送只发");
assert(/const askReply = \(\) => \{ if \(sending\) return; const v = pmText\.trim\(\); onSendPM\(th\.id, v\)/.test(ui), "让TA回：框里有字就连这句一起发");
assert(/"data-wk": "pmreply"[^\n]*disabled: sending \|\| \(!pmText\.trim\(\) && !lastMe\)/.test(ui), "最后一句不是我发的、框里也空，就没什么可回");
const i = app.indexOf("const sendForumPM = async (threadId, text, opt) =>"); assert(i > 0);
const seg = app.slice(i, app.indexOf("finally { setGen(g => ({ ...g, forumPM: null })); }", i));
assert(/if \(\(opt && opt\.noReply\) \|\| !active\) return;/.test(seg));
assert(/const add = text \? \[/.test(seg) && /if \(text\) setForumPMs\(/.test(seg), "空的不落一条空消息");
assert(!/最新这句/.test(seg), "提示词要认得出可能连发了好几句");
for (const k of ["pmsend", "pmreply"]) assert(fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8").includes('"' + k + '"'));
console.log("ok");
