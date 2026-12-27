// 写给模型看的别人的名字用本名，不用她起的备注（群友 2026-12-09：「两个互相认识的 char，其中一个说出我给另外一个 char 写的备注」）
//   备注是她手机上给人起的称呼，只在她的界面上显示；角色之间不知道她私下怎么叫对方
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const has = re => assert.ok(re.test(s), String(re));
has(/"「" \+ shownName\(x\.c\) \+ "」对她说："/);   // 查手机：她手机上显示的就是备注，撞名的标「不是你」                     // 她跟别人聊了什么（otherScenes）
has(/const nm = aiNameFor\(o, char\.id\);\s*\n\s*return "· " \+ nm/);            // 熟人此刻在干嘛
has(/return c\.id\+" · "\+c\.name\+"\\n"/);                    // 小店里的几个人
has(/return c \? aiNameFor\(c, char\.id\) : null; \}\)\.filter\(Boolean\)\.concat\(\[uName\]\)/);   // 主动往群里说话时群里有谁
has(/people: people\.filter\(Boolean\)\.map\(c => \(\{ id: c\.id, name: c\.name, sets:/);   // 线下穿什么
console.log("ok");
// 屏幕上的灰字照旧是备注，喂给模型那一份换回本名；说出口的话不动
const helper = s.match(/  const aiNames = text => \{[\s\S]*?\n  \};\n/)[0];
const aiNames = new Function("characters", helper + "return aiNames;")([{ name: "沈屿白", remark: "老公" }, { name: "顾暮", remark: "顾" }]);
assert.strictEqual(aiNames("你拍了拍 老公"), "你拍了拍 沈屿白");
assert.strictEqual(aiNames("顾暮说"), "顾暮说", "一个字的备注不换（会误伤）");
assert.ok(/return b && m && \(AI_NAME_KINDS\[m\.kind\] \|\| m\.role === "system" \|\| m\.whisper\) \? aiNames\(b\) : b;/.test(s), "只换代码写的灰字");
assert.ok(/戳了你一下（屏幕上那一行：「" \+ aiNames\(m\.content \|\| ""\)/.test(s));
console.log("ok2");
// 同名的两个角色：读的人自己也叫这名就说「跟你同名的另一个人」，不然按第几位分（她 2026-12-09）
const fn = new Function("characters", "sameName", s.match(/  const aiNameFor = \(c, viewerId\) => \{[\s\S]*?\n  \};\n/)[0] + "return aiNameFor;");
const cs = [{ id: "a", name: "沈屿白" }, { id: "b", name: "沈屿白" }, { id: "c", name: "顾暮" }], f = fn(cs, (a, b) => !!a && a === b);
assert.strictEqual(f(cs[1], "a"), "沈屿白（跟你同名的另一个人，不是你）");
assert.strictEqual(f(cs[0], "a"), "沈屿白");
assert.strictEqual(f(cs[1], "c"), "沈屿白（同名的第 2 位）");
assert.strictEqual(f(cs[2], "a"), "顾暮");
console.log("ok3");
// 论坛：同名的几位在名单上带「第 N 位」，认回来按第几位挑
assert.ok(/"「" \+ c\.name \+ forumDupTag\(c\) \+ "」（"/.test(s) && /const dm = \/\^\(\.\+\?\)\[（\(\]第\\s\*\(\\d\+\)\\s\*位\[）\)\]\$\/\.exec\(n\);/.test(s));
console.log("ok4");
// 群里同名的两位：记录里署成员表上那个带括号的名字；主群聊、群通话、投票三处都走 groupHistLineFor
assert.ok(/const fmtGLine = m => groupHistLineFor\(m, members\);/.test(s));
assert.ok(/groupContextRows\(groupId\)\.map\(m => groupHistLineStk\(m, members\)\)/.test(s) && /groupHistLineStk\(m, people\)/.test(s));
assert.ok(/if \(c && members\.filter\(x => x && sameName\(x\.name, c\.name\)\)\.length > 1\) m = Object\.assign\(\{\}, m, \{ senderName: memberLabel\(members, c\) \}\);/.test(s));
// 查手机录像点名字：去掉括号那截，同名的不开他自己那一份
assert.ok(/if \(_cands\.length > 1 && _vid\) _cands = _cands\.filter\(x => String\(x\.id\) !== String\(_vid\)\);/.test(s));
console.log("ok5");
// 简繁算同名（她 2026-12-09「一个简体一个繁体也会吗」）
const eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const toSimplified = require("../js/t2s.js").toSimplified;
const E2 = new Function("toSimplified", eng.match(/function nameKey\(n\)[^\n]*\n/)[0] + eng.match(/function sameName\(a, b\)[^\n]*\n/)[0]
  + eng.match(/function memberLabel\(members, c\) \{[\s\S]*?\n\}\n/)[0] + eng.match(/function sameNameNote\(members\) \{[\s\S]*?\n\}\n/)[0] + "return { sameName, memberLabel, sameNameNote };")(toSimplified);
assert.ok(E2.sameName("沈屿白", "沈嶼白"));
const ms = [{ id: "a", name: "沈屿白" }, { id: "b", name: "沈嶼白" }];
assert.notStrictEqual(E2.memberLabel(ms, ms[0]), "沈屿白", "简繁两位在群里要带括号分开");
assert.ok(/「沈屿白／沈嶼白」有 2 位/.test(E2.sameNameNote(ms)), E2.sameNameNote(ms));
const cs2 = [{ id: "a", name: "沈屿白" }, { id: "b", name: "沈嶼白" }], f2 = fn(cs2, E2.sameName);
assert.strictEqual(f2(cs2[1], "a"), "沈嶼白（跟你同名的另一个人，不是你）");
console.log("ok6");
// 查角色手机：他手机里同名的那一位，递给模型的那份标「不是你」；他自己说的那几句不标
assert.ok(/const phoneOtherTag = \(char, n\) =>/.test(s) && /m\.self \? m : Object\.assign\(\{\}, m, \{ from: phoneOtherTag\(char, m\.from\) \}\)/.test(s));
assert.ok(/String\(m\.senderId\) === String\(char\.id\) \? \{ self: true \} : \{\}/.test(s));
console.log("ok7");
// 查角色手机：通讯录里同名的人，头像认他关系网上连着的那一位，不是排在前面的那个
assert.ok(/const literal = exacts\.filter\(x => x\.name === n \|\| x\.remark === n\);/.test(s) && /\(literal\.length \? literal : exacts\)\.find\(tied\)/.test(s));
console.log("ok8");
