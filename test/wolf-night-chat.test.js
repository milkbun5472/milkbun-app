const fs = require("fs"); const assert = require("assert");
const g = fs.readFileSync(__dirname + "/../js/games.js", "utf8");
assert(/async function genWolfChat\(api, opts\)/.test(g), "genWolfChat");
assert(/wolfTalk: wolfTalkRef\.current \}\); \};/.test(g), "privateFor 带夜聊");
assert(/wolfTalk: wolfTalkRef\.current, stance:/.test(g), "存档带夜聊");
assert(/"data-wk": "wolfchatinput"/.test(g) && /"data-wk": "wolfchatsend"/.test(g), "输入框");
const ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
["wolfchat", "wolfchatinput", "wolfchatsend"].forEach(function (k) { assert(ts.indexOf('["' + k + '"') >= 0, k); });
// 夜聊只给狼
const m = g.match(/function wolfPrivText\(p, list, info\) \{[\s\S]*?\n  \}/)[0];
const isWolfRole = function (r) { return /wolf/.test(r); }; const wolfPrivBase = function () { return "B"; };
const f = new Function("isWolfRole", "wolfPrivBase", m + "; return wolfPrivText;")(isWolfRole, wolfPrivBase);
const talk = [{ n: 1, who: "我", text: "刀3号" }];
assert(f({ role: "wolf" }, [], { wolfTalk: talk }).indexOf("刀3号") > 0);
assert.strictEqual(f({ role: "seer" }, [], { wolfTalk: talk }), "B");
console.log("ok");
