const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const screens = (fs.readFileSync(path.join(__dirname, "..", "js", "screens.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8"));

test("论坛常驻网友使用稳定 id，并且匿名身份不与公开身份混池", () => {
  const block = app.match(/const FORUM_NPC_REGISTRY = \[([\s\S]*?)\n\];/);
  assert.ok(block, "missing forum NPC registry");
  const ids = [...block[1].matchAll(/id: "([^"]+)"/g)].map(m => m[1]);
  assert.ok(ids.length >= 12, "常驻网友数量不足");
  assert.equal(new Set(ids).size, ids.length, "常驻网友 id 必须唯一");
  assert.match(app, /exact\.length \? exact : FORUM_NPC_REGISTRY\.filter\(n => !\(n\.boards \|\| \[\]\)\.includes\("匿名吧"\)\)/);
});

test("发帖、评论和楼中楼都按 npcId 回填稳定公开身份", () => {
  assert.match(app, /authorId: npc\.id, authorType: "npc"/);
  assert.match(app, /authorName: npc\.name, authorHandle: npc\.handle/);
  assert.match(app, /同一 npcId 要保持它那条括号里写的习惯/, "点名了哪位，就得照那位的 voice 说话");
  assert.match(app, /schemaHint: "\{\\"comments\\":\[\{\\"npcId\\"/);
  // 楼和楼中楼认人收进了一个公共帮手（2026-12 群里「网友8a9x」那次），里面还是按 npcId 走 forumPublicNpcOf
  assert.match(app, /let npc = forumPublicNpcOf\(x, board, o\.salt\);/);
});

test("常驻网友档案只存公开习惯，不接入私聊或记忆库", () => {
  const block = app.match(/const FORUM_NPC_REGISTRY = \[([\s\S]*?)\n\];/)[1];
  assert.doesNotMatch(block, /memory|memLib|chat|private|私聊|记忆/);
  assert.match(app, /saveJSON\("x_forumNpcs", \{ version: 1, items: FORUM_NPC_REGISTRY \}\)/);
});

test("角色大号、固定小号与匿名身份是三条独立展示路径", () => {
  assert.match(app, /const FORUM_ALT_NAMES = \[/);
  assert.match(app, /const altName = forumAltNameOf\(c\.id\);/);   // 存过的照用、撞名的换一个（forum-alt-unique）
  assert.match(app, /authorType: "character_alt"/);
  assert.match(app, /authorType: "character_anon"/);
  // v74.021 起发帖身份由代码掷；楼里冒泡照旧让模型在三个身份里挑
  assert.match(app, /identity 可以是 main（大号）、alt（固定小号）或 anonymous（匿名）/);
});

test("角色小号拥有独立头像、主页、历史足迹与关注入口，但主页不泄露真身", () => {
  assert.match(app, /altBio:/);
  assert.match(app, /altAvatarSeed:/);
  assert.match(app, /const priorAlt = .*authorType === "character_alt"/);
  assert.match(screens, /function AltAvatar/);
  assert.match(screens, /const \[altProfile, setAltProfile\]/);
  assert.match(screens, /function altProfileView\(\)/);
  assert.match(screens, /p\.authorType==="character_alt"&&p\.authorId===altProfile\.authorId/);
  assert.match(screens, /f\.authorType==="character_alt"&&f\.authorId===altProfile\.authorId/);
  assert.match(screens, /主页不会揭示它属于谁/);
  assert.match(screens, /altFollowKey/);
  assert.match(screens, /"alt:" \+ String\(a && a\.authorId/);
  assert.match(screens, /accountBadge/);
});

test("角色能认出自己用小号或匿名身份留下的论坛足迹", () => {
  assert.match(app, /p\.authorId === char\.id && isForumCharAuthor\(p\)/);
  // ⚠️别把参数名冻死：v59.71 把这两句抽成了 forumOwnTags(post, charId) 一份共用，
  // 私聊和群聊两条转发路都吃它（原来只有私聊有，同一条帖转进群里作者本人认不出自己）。
  // 要证的是【认得出自己的匿名帖】和【认得出自己在这帖里回过】这两件事还在。
  assert.match(app, /post\.authorType === "character_anon" && post\.authorId === \w+/);
  assert.match(app, /isForumCharAuthor\(f\) && f\.authorId === \w+/);
  assert.match(app, /const forumOwnTags = \(post, charId\) =>/, "识别标签没抽成共用的一份");
  assert.match(app, /forumOwnTags\(post, toChar\.id\)/, "私聊那条没用这一份");
  assert.match(app, /forumOwnTags\(post, cid\)/, "群聊那条没用这一份");
});

// v74.021 起匿名不再按「每 9 帖一次」的周期来，改成代码掷身份：匿名 18%，其中一半去匿名吧。
//   8-29 嫌匿名太多、9-24 又嫌几乎没有——掷出来的份额两头都照顾到，而且仍是少数。
test("角色主动论坛帖：匿名由代码掷、仍是少数；掷中匿名的一半去匿名吧", () => {
  assert.match(app, /: idRoll < 0\.82 \? "alt" : "anonymous";/);
  assert.match(app, /const forceAnon = rolledId === "anonymous" && Math\.random\(\) < 0\.5;/);
  assert.match(app, /const board = fixedBoard \|\| \(forceAnon && okBoard\("匿名吧"\) \? "匿名吧"/);
  assert.match(app, /"兴趣": "兴趣吧", "脑洞": "脑洞吧", "匿名": "匿名吧"/);
});

test("主页增加兴趣与脑洞两个结构不同的板块", () => {
  assert.match(screens, /"兴趣吧", "脑洞吧", "匿名吧"/);
  assert.match(app, /"兴趣吧": "「兴趣吧」：聊各自的爱好——看的、玩的、吃的、收的、在学的/);
  assert.match(app, /"脑洞吧": "「脑洞吧」：发假设题、投票、接龙、挑战/);
});

test("论坛批次允许常驻熟面孔与一次性路人混合", () => {
  // v67.38 起不再分两套字段：人人 authorName + handle，熟面孔额外写 npcId
  //（固定 npc 时代前就是这个形状，分叉才是模型偷懒不起名的原因）
  assert.match(app, /每条都填 authorName 和 handle；是常驻熟面孔的再额外写一个 npcId/);
  assert.match(app, /const forumGuestOf =/);
  assert.match(app, /const forumPublicNpcOf =/);
  assert.match(app, /同一批至少有 1 个一次性路人/);
});

test("每个角色有稳定论坛习惯，并参与发帖与评论决策", () => {
  assert.match(app, /const FORUM_HABIT_PRESETS = \[/);
  assert.match(app, /boardPrefs: Array\.isArray\(m\.boardPrefs\)/);
  assert.match(app, /【Ta 长期稳定的论坛习惯】常逛：/);
  assert.match(app, /论坛习惯：常逛/);
  assert.match(app, /\(mode \|\| m\.identityBias\) === "alt"/);
});

test("角色主页只展示公开的常逛板块，不展示小号归属", () => {
  assert.match(screens, /"常逛"/);
  assert.match(screens, /meta\.boardPrefs\.map/);
  const profileHabit = screens.match(/!isMe && Array\.isArray\(meta\.boardPrefs\)[\s\S]{0,900}?meta\.participation/);
  assert.ok(profileHabit, "missing public forum habit row");
  assert.doesNotMatch(profileHabit[0], /altName|altHandle|小号/);
});

test("常驻网友之间有稳定公开关系网，且明确不进入私聊记忆", () => {
  assert.match(app, /const FORUM_NPC_RELATIONS = \[/);
  assert.match(app, /saveJSON\("x_forumNpcRelations", \{ version: 1, items: FORUM_NPC_RELATIONS \}\)/);
  assert.match(app, /【熟面孔之间已经存在的公开交情】/);
  assert.match(app, /自然接旧梗、附和或抬杠/);
  const block = app.match(/const FORUM_NPC_RELATIONS = \[([\s\S]*?)\n\];/);
  assert.ok(block);
  assert.doesNotMatch(block[1], /私聊|memory|memLib/);
});

test("熟面孔能记住与用户公开账号碰过几次和最近几回公开楼里说的话，但不碰私聊或私生活", () => {
  assert.match(app, /saveJSON\("x_forumPublicTies", \{ version: 1, items: \{\} \}\)/);
  assert.match(app, /encounters: Math\.min\(999/);
  assert.match(app, /【与用户公开账号的既往碰面】/);
  assert.match(app, /不能声称知道她的私生活/);
  // v68.51 起这本账从「一个数」变成四个（次数 / 谁先开口 / 暖 / 杠）。
  // 2026-12-14 她：「不能多记点吗」→ 再记最近三回【公开楼里】的一小段原话（tieNote 截 36 字，最多三条）；私聊、记忆照旧不碰。
  const helper = app.match(/const touchForumPublicTie = \(npcId, dir, tone, note\) => \{([\s\S]*?)\n  \};/);
  assert.ok(helper, "碰面账那个函数找不着了");
  assert.doesNotMatch(helper[1], /私聊|memLib|memory/);
  assert.match(helper[1], /mine: bump\("mine", dir === "mine"\), theirs: bump\("theirs", dir === "theirs"\)/);
  assert.match(helper[1], /\.slice\(0, 3\)/, "最多记三回");
  assert.match(app, /const tieNote = \(post, who, text\) => \{[^\n]*slice\(0, 36\)/, "每回只截一小段");
  assert.match(app, /if \(post\.authorType === "npc" && !usingAlt\(post\)\) touchForumPublicTie\(post\.authorId, "mine", "", tieNote\(/);
  assert.match(app, /targetFloor && targetFloor\.authorType === "npc" && !usingAlt\(post\)/);
});

test("论坛延迟楼层按帖子保存已读水位，不再每 30 秒全站误标已读", () => {
  assert.match(screens, /x_forumReadCursors/);
  assert.match(screens, /从旧版本升级时，把升级前已经露出的旧楼层当作读过/);
  assert.match(screens, /Number\(x\.visibleAt\) <= Date\.now\(\)/);
  assert.match(screens, /const unreadFloors = postId/);
  assert.match(screens, /if \(!open \|\| !open\.id\) return;[\s\S]{0,80}?markPostRead\(open\.id\)/);
  assert.match(screens, /setInterval\(\(\) => setForumNow\(Date\.now\(\)\), 30000\)/);
  assert.doesNotMatch(screens, /setInterval\(\(\) => \{ setForumNow\(Date\.now\(\)\); markSeen\(\); \}, 30000\)/);
});

test("论坛帖子卡、版块标签与页头展示到点的新回复数", () => {
  assert.match(screens, /"\+" \+ unread \+ " 新回复"/);
  assert.match(screens, /"论坛 · " \+ forumUnreadTotal \+ " 条新回复"/);
  assert.match(screens, /b \+ \(count > 0 \? " · " \+ count : ""\)/);
});

test("回复我的只认明确直达证据，并可逐条跳到原楼层", () => {
  assert.match(app, /replyToMe: true/);
  // ⚠️别把这一行的字段顺序冻死：v59.70 起我回楼中楼时还会记下【回的是谁】（toName）。
  // 要证的是【我那条是以我自己的身份存下去的】，不是它一共有几个字段。
  assert.match(app, /authorType: "me", authorId: "me", content: text,[\s\S]{0,40}ts: Date\.now\(\)/);
  assert.match(screens, /p\.authorType === "me" && f\.authorType !== "me"/);
  assert.match(screens, /r\.replyToMe \|\| f\.authorType === "me"/);
  assert.match(screens, /document\.getElementById\("forum-floor-" \+ n\.floorId\)/);
});

test("回复通知有独立已读账本、红点和通知页，不会污染私信", () => {
  assert.match(screens, /x_forumNoticeEpoch/);
  assert.match(screens, /x_forumNoticeRead/);
  assert.match(screens, /\["notice", IPulse, (cardLayout \? "消息" : )?"回复"\]/);   // 小红书双列时这一格叫「消息」
  assert.match(screens, /title = (cardLayout \? "消息" : )?"回复我的"/);
  assert.match(screens, /unreadNoticeCount > 99 \? "99\+" : unreadNoticeCount/);
});

test("论坛支持最新、正在聊与热榜三种纯本地时间线", () => {
  assert.match(screens, /useState\("active"\).*active \| latest \| hot/);
  assert.match(screens, /\[\["active", "正在聊"\], \["latest", "最新发帖"\], \["hot", "热榜"\]\]/);
  assert.match(screens, /if \(feedSort === "latest"\)/);
  assert.match(screens, /if \(feedSort === "hot"\) return postHotScore/);
});

test("普通网友头像可进入只含公开足迹的主页，匿名身份仍不可追踪", () => {
  assert.match(screens, /const \[npcProfile, setNpcProfile\]/);
  assert.match(screens, /a\.authorType === "npc" && !anon && a\.authorId/);
  assert.match(screens, /if \(!a \|\| a\.anon \|\| a\.authorType !== "npc"/);
  assert.match(screens, /常驻熟面孔/);
  assert.match(screens, /路过网友/);
  assert.match(screens, /公开回帖足迹/);
  assert.match(screens, /x_forumPublicTies/);
  assert.match(screens, /主页只展示公开发言/);
});

test("关注流同时接纳角色与公开网友，并把网友关注持久化", () => {
  assert.match(screens, /x_forumNpcFollows/);
  assert.match(screens, /toggleNpcFollow/);
  assert.match(screens, /p\.authorType === "npc" && npcFollowSet\.has\(p\.authorId\)/);
  assert.match(screens, /角色、小号与普通网友共用这张公开关注名单/);
  assert.match(screens, /const followedChars = .*flw\.includes\(c\.id\)/);
  assert.match(screens, /following: followedChars\.length \+ npcFollows\.length/);
  assert.match(screens, /following \? "已关注" : "关注"/);
});

test("普通网友主页展示可跳转的公开熟人关系网", () => {
  assert.match(screens, /const publicNpcRelations = id =>/);
  assert.match(screens, /x_forumNpcRelations/);
  assert.match(screens, /x_forumNpcs/);
  assert.match(screens, /经常一起出现 · /);
  assert.match(screens, /onClick: \(\) => setNpcProfile\(x\.peer\)/);
  const block = screens.match(/const publicNpcRelations = id => \{([\s\S]*?)\n  \};/);
  assert.ok(block, "missing public relation reader");
  assert.doesNotMatch(block[1], /memory|chat|pm|callAI|fetch/);
});

test("正在聊只用已经露出的楼层顶帖，未来排队楼层不会提前泄漏", () => {
  const activity = screens.match(/const postLastActivity = p =>([\s\S]*?)\n  const postHotScore/);
  assert.ok(activity, "missing activity sorter");
  assert.match(activity[1], /filter\(forumVisible\)/);
  assert.match(activity[1], /floorArrivedAt\(f\)/);
  assert.match(screens, /新回复会把旧帖顶回来/);
});

test("热榜由互动量与时间衰减机械计算，不新增模型调用", () => {
  const hot = screens.match(/const postHotScore = p => \{([\s\S]*?)\n  \};/);
  assert.ok(hot, "missing hot score");
  assert.match(hot[1], /replyCount/);
  assert.match(hot[1], /likeCount/);
  assert.match(hot[1], /rtCount/);
  assert.match(hot[1], /Math\.pow\(ageHours \+ 2, 1\.18\)/);
  assert.doesNotMatch(hot[1], /callAI|runProbe|fetch/);
});

test("论坛点赞与收藏跨刷新保留，收藏有独立时间线", () => {
  assert.match(screens, /x_forumLikes/);
  assert.match(screens, /x_forumBookmarks/);
  assert.match(screens, /localStorage\.setItem\("x_forumLikes"/);
  assert.match(screens, /localStorage\.setItem\("x_forumBookmarks"/);
  assert.match(screens, /tab === "收藏".*bookmarked\.has\(p\.id\)/s);
  assert.match(screens, /\[\.\.\.forumBoardsShown\(\), "关注", "收藏"\]/);   // v73.2x 她开的吧也在这一排
  // v73.312 右上角那把钥匙点开是一张小单子：收藏上没有这把钥匙；关注上只有「请TA们发帖」（网友刷新没有「关注」这个版）
  assert.match(screens, /rightEl = tab === "收藏" \? null : h\("button", \{ onClick: \(\) => setRefreshMenu/);
  // 「发现」页（小红书）随机挑个话题让网友来发；其余照旧在这一栏发
  assert.match(screens, /\[tab !== "关注" && \["刷新", [^\n]*"网友来发帖", \(\) => onGenBoard\(tab === "发现" \? xhsRandBoard\(\) : tab\)\]/);
});
