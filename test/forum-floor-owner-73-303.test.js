// 插进已有楼层的楼中楼，署名「层主」要认成这层楼的作者；层主是她时整条丢掉
// （她 2026-09-23：「我自己的回复一直有个层主但是明明我就是这一层的层主」）。
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const cut = name => { const i = app.indexOf("const " + name + " = "); assert(i > 0, name); return app.slice(i, app.indexOf("\n  };", i) + 5).replace(/^const /, "var "); };
const box = {
  characters: [], isForumCharAuthor: x => !!(x && String(x.authorType || "").startsWith("character")),
  forumCharNamed: (pool, name) => { const c = (pool || []).find(x => x && x.name === name); return c ? { c, alt: false } : null; },   // 2026-12-03：认人也认小号，这里只认本名的简版
  forumCharIdentity: c => ({ authorName: c.name, authorHandle: c.name, authorType: "character" }),
  forumPublicNpcOf: x => ({ name: x.authorName || "路人", handle: "h", id: "npc" }),
  // 2026-12-02 署名是她的那条丢掉（forumHerSpeaks）：桩只认她在这份里的名字 Lisa
  forumHerSpeaks: x => !!x && [x.char, x.authorName].includes("Lisa"),
  forumGuestOf: (x, salt) => ({ name: x.authorName || ("网友" + salt), handle: "g", id: "npc_guest_x" }),
  forumHerNames: () => new Set(["Lisa"]), forumHash: t => Array.from(String(t)).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
};
vm.createContext(box);
// 2026-10-30 回帖带上碰面调子（v76.947）以后，buildForumReplyObj 要用 TIE_TONES：照原文那一行切进来，不另编一份
const tieLine = (app.match(/const TIE_TONES = [^\n]*;/) || [""])[0]; assert(tieLine, "TIE_TONES");
vm.runInContext(tieLine.replace(/^const /, "var ") + "\n" + app.slice(app.indexOf("const forumIsMine = "), app.indexOf(";\n", app.indexOf("const forumIsMine = ")) + 2).replace(/^const /, "var ") + cut("forumValidTo") + app.slice(app.indexOf("const forumReplyBody = "), app.indexOf(";\n", app.indexOf("const forumReplyBody = ")) + 2).replace(/^const /, "var ") + app.slice(app.indexOf("const forumReplyTo = "), app.indexOf(";\n", app.indexOf("const forumReplyTo = ")) + 2).replace(/^const /, "var ") + app.slice(app.indexOf("const forumSameAsPrev = "), app.indexOf(";\n", app.indexOf("const forumSameAsPrev = ")) + 2).replace(/^const /, "var ") + cut("forumMixName") + cut("forumSpeaker") + cut("buildForumReplyObjBase") + cut("buildForumReplyObj"), box);
const post = { authorType: "npc", authorName: "电瓶车坐垫受害者" };
const myFloor = { authorType: "me", authorId: "me", authorName: "Lisa" };
assert.strictEqual(box.buildForumReplyObj({ authorName: "层主", content: "5秒太短了" }, post, myFloor), null, "层主是她：不许替她开口");
assert.strictEqual(box.buildForumReplyObj({ is_owner: true, content: "x" }, post, myFloor), null);
const npcFloor = { authorType: "npc", authorId: "n1", authorName: "沙发不是我的", authorHandle: "sofa" };
const r = box.buildForumReplyObj({ authorName: "层主", content: "嗯" }, post, npcFloor);
assert.strictEqual(r.authorName, "沙发不是我的"); assert.strictEqual(r.isOwner, true);
assert.strictEqual(box.buildForumReplyObj({ authorName: "路人甲", content: "嗯" }, post, myFloor).authorName, "路人甲", "别的路人照常");
// 2026-12-06 座位制：没标层主、只是名字撞上层主的路人，换一个名字，不顶层主的号
assert.strictEqual(box.buildForumReplyObj({ authorName: "沙发不是我的", content: "原来如此" }, post, npcFloor).authorName, "的我是不发沙", "撞名：倒过来，整条留着");
assert.strictEqual(box.buildForumReplyObj({ content: "没署名" }, post, npcFloor), null, "名字、id 都没给，这层也没别的名字可拼：不要");
const busy = { ...npcFloor, replies: [{ authorName: "野生脆脆角" }, { authorName: "蓝笔批注" }, { authorName: "面包边也要吃" }] };
const mixed = box.buildForumReplyObj({ content: "没署名" }, post, busy).authorName;
assert(mixed && Array.from(mixed).length >= 2 && Array.from(mixed).length <= 5, "从这层已有的名字里各取一个字：" + mixed);
assert(Array.from(mixed).every(c => "沙发不是我的野生脆脆角蓝笔批注面包边也要吃".includes(c)));
assert.strictEqual(box.buildForumReplyObj({ handle: "@夜里吃泡面", content: "只给了 id" }, post, npcFloor).authorName, "夜里吃泡面");
// 换上的是模型给他写的那个 id，不是代码现编的名字（她 2026-12-06）
assert.strictEqual(box.buildForumReplyObj({ authorName: "沙发不是我的", handle: "@半杯凉白开", content: "嗯" }, post, npcFloor).authorName, "的我是不发沙", "倒过来优先，用的还是模型起的字");
// 两处插楼中楼都把那层楼递进去
assert.strictEqual((app.match(/buildForumReplyObj\(x, post, floorByNum\.get\(tf\)\)/g) || []).length, 2);
// 开机清掉已经落下的那种
assert(/floorMine && r\.authorType !== "me" && String\(r\.authorName \|\| ""\)\.trim\(\) === "层主"/.test(app));
console.log("forum-floor-owner ok");
// v73.305：新开的楼直接递给 genRepliesToMe，别等 ref 跟上；认不出楼就不生成（截图：自己新开的楼里冒出「层主 回复 @Lisa」）
assert(/genRepliesToMe\(post, fid, forumWithPhoto\(text, floor\), "", floor[,)]/.test(app), "新开的楼要直接递进去");
assert(/\.find\(f => f\.id === floorId\) \|\| knownFloor \|\| null;\n\s*\/\/[^\n]*\n\s*if \(!floor\) return;/.test(app), "认不出楼就不生成");
console.log("forum-floor-owner v73.305 ok");
