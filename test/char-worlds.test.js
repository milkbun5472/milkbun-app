// 世界线（她 2026-10-01）：不同世界的角色不在同一个帖子里碰面
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const src = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const s = (src("screens.js") + "\n" + src("screens-ui.js")), a = src("app.js");
// 2026-10-18 起有几段搬去了 screens-ui.js：按名字取整块（到下一个顶格声明为止）
const blk = (src, head) => { const i = src.indexOf(head); if (i < 0) return ""; const k = src.slice(i + 1).search(/\n(?:async function |function |const |let )/); return src.slice(i, k < 0 ? src.length : i + 1 + k); };

function loadStore() {
  const mem = {};
  const localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  const code = s.slice(s.indexOf("const CHAR_WORLDS_KEY"), s.indexOf("const FORUM_BOARDS")) + "\n" + blk(s, "function charWorldsSave(") + "\n" + blk(s, "function forumSetWorld(") + "\n";
  return new Function("localStorage", code + "; return { charWorldsLoad, charWorldsSave, charWorldOf };")(localStorage);
}

test("世界分组单独存一份，默认所有人在同一个世界；拆掉的世界自动回到默认", () => {
  const W = loadStore();
  assert.strictEqual(W.charWorldOf("a"), "");
  W.charWorldsSave({ worlds: [{ id: "w1", name: "世界甲" }], of: { a: "w1", b: "w_gone" } });
  assert.strictEqual(W.charWorldOf("a"), "w1");
  assert.strictEqual(W.charWorldOf("b"), "", "指向已拆世界的人回到同一个世界");
});

test("论坛：帖子里能开口的角色、认得出的角色、关系行都按世界过滤", () => {
  assert.match(a, /const forumThreadWorld = post =>/);
  assert.match(a, /const forumInWorld = \(c, post\) => !!c && \(forumCurWorld\(\) === "\*" \|\|/, "「全部」里谁都能去谁的帖下说话");
  assert.match(a, /world: forumCurWorld\(\)(, \.\.\.forumFmtTag\(\))? \}/, "她在「全部」里发的记成 *");
  assert.match(a, /const poolChars = forumActiveChars\(\)\.filter\(c => \(!opChar \|\| c\.id !== opChar\.id\) && forumInWorld\(c, post\)\);/);
  // 2026-12-03 起「名字对回角色」收成一个 forumCharNamed（本名、小号都认），世界过滤在它里面
  assert.match(a, /const forumCharNamed = \(pool, name, post\) => \{[^\n]*\n[^\n]*\n\s*const list = \(pool \|\| \[\]\)\.filter\(c => c && forumInWorld\(c, post\)\);/, "对名字那一口没先按世界过滤");
  // 回楼、回帖都收进 forumSpeaker 一处认人，它里面走 forumCharNamed
  assert.match(a, /const forumSpeaker = \(x, o\) => \{[\s\S]{0,2600}forumCharNamed\(o\.pool \|\| characters, [^\n]*, post\)/);
  assert.ok((a.match(/forumSpeaker\(/g) || []).length >= 2, "没人走 forumSpeaker 认人");
  assert.match(a, /forumCharList\(post\)/);
});

test("界面在论坛设置里", () => {
  assert.match(s, /h\(ForumWorlds, \{ characters: characters, forumOff: forumOff, onToggleForumChar: onToggleForumChar, charToggles: /);
  // 分几格收着（她 2026-10-01）：在逛的角色 / 世界 / 现在逛哪个世界
  assert.match(s, /fold\("chars", "在逛论坛的角色"/);
  assert.match(s, /fold\("worlds", "世界"/);
  assert.match(s, /fold\("pick", "现在逛哪个世界"/);
  assert.match(s, /"＋ 新开一个世界"/);
});

test("论坛按世界分：帖子记 world、视图只显示当前世界、世界观压进网友设定", () => {
  const W = (() => {
    const mem = {};
    const localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
    const code = s.slice(s.indexOf("const CHAR_WORLDS_KEY"), s.indexOf("const FORUM_BOARDS")) + "\n" + blk(s, "function charWorldsSave(") + "\n" + blk(s, "function forumSetWorld(") + "\n";
    return new Function("localStorage", "window", code + "; return { charWorldsSave, forumCurWorld, forumSetWorld, forumPostWorld, charWorldLore, forumGenWorld };")(localStorage, { dispatchEvent() {} });
  })();
  W.charWorldsSave({ worlds: [{ id: "g", name: "世界乙", lore: "世界观文字" }], of: { c1: "g" } });
  assert.strictEqual(W.forumCurWorld(), "*", "默认是「全部」大杂烩");
  for (let i = 0; i < 20; i++) assert.ok(["", "g"].includes(W.forumGenWorld()), "「全部」里刷新随手挑一个真实存在的世界");
  W.forumSetWorld("");
  assert.strictEqual(W.forumCurWorld(), "", "切到「同一个世界」");
  W.forumSetWorld("g");
  assert.strictEqual(W.forumGenWorld(), "g", "切在某个世界就只刷那个世界");
  assert.strictEqual(W.forumCurWorld(), "g");
  assert.strictEqual(W.forumPostWorld({ world: "g" }), "g");
  assert.strictEqual(W.forumPostWorld({ authorType: "npc" }), "", "老的路人帖算默认世界");
  assert.strictEqual(W.forumPostWorld({ authorType: "character", authorId: "c1" }), "g", "老的角色帖算TA那个世界");
  assert.strictEqual(W.charWorldLore("g"), "世界观文字");
  assert.strictEqual(W.forumPostWorld({ authorType: "me", world: "*" }), "*", "她在「全部」里发的帖记成哪个世界都看得到");
  assert.match(a, /const _w = forumCurWorld\(\) === "\*" \? "" : forumCurWorld\(\);/);
  assert.match(a, /world: charWorldOf\(char\.id\),/);
  assert.match(a, /persona: "你在推演这个世界里形形色色的普通网友，不是某个特定角色，风格各异。" \+ forumLoreLine\(/);
  assert.match(s, /return pw === cur \|\| pw === "\*";/);
  assert.match(a, /forumWorldCtx\(board, genW\)/);
  assert.match(a, /appendForumPosts\(recs\.map\(r => \(\{ \.\.\.r, world: genW \}\)\), board\);/);
});

{
  const app2 = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "app.js"), "utf8");
  // 世界只起了名字没写世界观：名字照样进论坛的设定（群里 2026-10-22「加了个武侠，还是现代人回复」）
  require("node:assert").match(app2, /if \(!lore && !name\) return forumNowLine\(\);/);
  require("node:assert").match(app2, /照这个名字本来的样子想/);
}
{
  const app3 = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "app.js"), "utf8");
  // 搜索刷吧不给现代吧名当例子（足球吧考研吧会把武侠世界拽回现代）
  require("node:assert").ok(!/如『足球吧』『考研吧』/.test(app3));
}
