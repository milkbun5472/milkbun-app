// 写给模型看的别人的名字用本名，不用她起的备注（群友 2026-12-09：「两个互相认识的 char，其中一个说出我给另外一个 char 写的备注」）
//   备注是她手机上给人起的称呼，只在她的界面上显示；角色之间不知道她私下怎么叫对方
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const has = re => assert.ok(re.test(s), String(re));
has(/"「" \+ x\.c\.name \+ "」对她说："/);                     // 她跟别人聊了什么（otherScenes）
has(/const nm = o\.name;\s*\n\s*return "· " \+ nm/);            // 熟人此刻在干嘛
has(/return c\.id\+" · "\+c\.name\+"\\n"/);                    // 小店里的几个人
has(/return c \? c\.name : null; \}\)\.filter\(Boolean\)\.concat\(\[uName\]\)/);   // 主动往群里说话时群里有谁
has(/people: people\.filter\(Boolean\)\.map\(c => \(\{ id: c\.id, name: c\.name, sets:/);   // 线下穿什么
console.log("ok");
