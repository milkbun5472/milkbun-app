const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const engine = fs.readFileSync(path.join(root, "js/engine.js"), "utf8");
const comp = fs.readFileSync(path.join(root, "js/components.js"), "utf8");
const screens = (fs.readFileSync(path.join(root, "js/screens.js"), "utf8") + "\n" + fs.readFileSync(path.join(root, "js/screens-ui.js"), "utf8"));
const codeOnly = src => src.split("\n").filter(l => !/^\s*(\/\/|\*)/.test(l)).join("\n");

// 她 2026-08-25 定的四条：① 没有心情/好感 ② 只能进主人的群
// ③ 跟着主人一起删 ④ 群里不加视觉标记。
// 生成方式：她在主角色档案里填一句「要谁」（陆闻 / 他的属下），一次调用出简介+关系。

test("NPC 就是角色，只多两个字段", () => {
  assert.match(app, /npc: true, ownerId: hostId/, "别另起一张表——群聊/记忆/头像全是绕 characters 转的");
  assert.match(app, /const liveChars = characters\.filter\(c => c && !c\.npc\);/);
});

// ⚠️这条是整个功能最贵的地方：13 处遍历全部角色，其中 6 处每天每人烧一次 API。
// 五个配角＝每天白烧十次调用，而且陆闻会开始发朋友圈、有日程、长出自己的欲望。
test("NPC 绝不许掉进任何会花钱的后台循环", () => {
  const code = codeOnly(app);
  const stray = code.split("\n")
    .map((l, n) => ({ l, n: n + 1 }))
    .filter(x => /\bcharacters\.(forEach|filter|map)\(/.test(x.l))
    // 这两处是有意用全量的：清理孤儿数据要认得所有 id；npcsOf 本来就是找配角
    // playChars（v74.625）：一起玩那三处的选人名单——她自己点开、自己挑人才用，不是后台循环，不花钱
    // 评论区「谁是谁」（v75.4xx）：只是把评论区里出现的显示名对回角色，配角也会来评论，得认得；不调模型
    // shopPeople（2026-10-31）：购物、外卖她自己点开挑收礼人的名单，配角只是能被挑，不进后台、不花钱
    // 集邮册的 allCharIds（2026-11-09）：只拿全部 id 认「这张卡的主人还在不在」，配角也算；不进后台、不调模型
    // 心有灵犀的 lifeFor（2026-10-31）：只是把挂在 TA 身边的配角名字列进联想材料，本来就是找配角，不调模型
    .filter(x => !/x\.npc && String\(x\.ownerId\) === String\(charId\)/.test(x.l))
    .filter(x => !/const valid = new Set/.test(x.l) && !/const npcsOf/.test(x.l) && !/const liveChars/.test(x.l) && !/const playChars/.test(x.l) && !/const shopPeople/.test(x.l) && !/^\s*allCharIds: characters\.filter\(Boolean\)\.map\(c => c\.id\),$/.test(x.l) && !/const shown = c\.remark \|\| c\.name; if \(names\.has/.test(x.l));
  assert.deepEqual(stray.map(x => x.n), [],
    "这些行还在遍历全量 characters，必须走 liveChars：\n" + stray.map(x => x.n + ": " + x.l.trim().slice(0, 80)).join("\n"));
});

// v69.31：打开着的那个人改成「按 id 现取」之后，这儿多了一处读全量 characters 的地方。
// 它**不是**这道闸要拦的那种——闸拦的是「把全体角色拖进后台循环」（那会花钱），
// 而这是【按 id 单点取一个】，零成本、不遍历。而且这一处必须走全量：
// 走 liveChars 的话，配角那种条目会取不到、静默退回旧快照，又变回这次要修的毛病。
// 钉成正面断言，免得下次有人看见「读了全量」就顺手改成 liveChars。
test("打开着的那个人是按 id 单点取，不是遍历——所以它读全量是对的", () => {
  const code = codeOnly(app);
  assert.match(code, /\? \(characters\.find\(c => c && c\.id === activeCharSel\.id\) \|\| activeCharSel\)/);
  assert.match(code, /\? \(groups\.find\(g => g && g\.id === activeGroupSel\.id\) \|\| activeGroupSel\)/);
  // 不许改成遍历（那才是这道闸真正要拦的形状）
  assert.ok(!/characters\.(forEach|map)\(c => c && c\.id === activeCharSel/.test(code));
  // 也不许改成 liveChars
  assert.ok(!/liveChars\.find\(c => c && c\.id === activeCharSel/.test(code), "走 liveChars 会让配角退回旧快照");
});

// 递给 UI 的一律是 liveChars —— 这样「不显示 NPC」是默认，漏一处只是少显示，
// 而不是 NPC 漏进通讯录/聊天列表/朋友圈。让遗漏往安全那边掉。
test("递给 UI 的角色列表默认不含 NPC", () => {
  assert.equal(codeOnly(app).indexOf("characters: characters,"), -1, "还有地方把全量递给了 UI");
  assert.ok((app.match(/characters: liveChars,/g) || []).length > 30);
  // 能看见配角的地方【一处一处点名】，加一处就得来这里记一笔——
  // 这条断言守的不是数字，是「这份名单是显式的、grep 得出来的」。
  assert.equal((app.match(/allChars: characters,/g) || []).length, 10,
    "造物集的选人页（配角收在一格里，点开才看得到）+ 聊天列表的群头像 + 群聊页 + 关系页 + 同人文（配角要能被写进 CP）+ 新建群聊（配角直接选）+ 秋秋整页和悬浮屏（改关系、建配角要认得配角）+ 频道页和新建频道（频道成员按 id 找人、配角能直接拉进频道）");
  // 频道的树洞匿名身份（th:n）先接走，其余照旧从 allChars 找——配角在群里也认得
  assert.match(comp, /const memberById = id => \{[^\n]*\n\s*return chatFace\(\(allChars \|\| characters\)\.find/);
});

// v72.06（她 2026-09-20：「就心情想法穿着动作这四样放 npc 状态卡」）：
// 配角从「一层都没有」改成【只有那四样】。好感、印象卡、年龄生日、行程、情侣状态
// 照旧一概不给——那几层是「这个主角色跟用户之间是谁」，配角有了会演出争宠吃醋
// （她 2026-08-25 拍的板，这一次没动）。
test("① 有心情，但没有好感度", () => {
  assert.match(app, /if \(spk && !_npcSpk\) bumpAff/, "群线上：好感仍旧不给配角");
  assert.match(app, /if \(spk && moodLabel\) setMoodFor/, "群线上：心情现在也给配角");
  assert.match(app, /const _bNpc = .*\.npc;/, "群线下");
  assert.match(app, /if \(\(!gOffSealed \|\| _bNpc\) && a\.senderId && a\.mood/, "群线下：配角的心情不看闭群那道闸");
  // 上下文也别喂：配角没有好感/印象卡/年龄/行程/情侣状态这些层
  ["配角没有好感度", "配角没有印象卡", "配角没有年龄这一层", "配角跟用户没有关系线"]
    .forEach(x => assert.ok(app.indexOf(x) > 0, "群线下 ctx 少挡了一层：" + x));
  // ⚠️行程这一层别再靠注释原文来认（v60.18 时间感知改成按角色/按房开关，
  //   那句注释顺带改了一个词，这条就红了——行为一个字没变）。对着【代码里的那道闸】问。
  assert.match(app, /if \(!c \|\| c\.npc[^;]{0,60}\) return;[\s\S]{0,120}schedBriefFor\(c\)/,
    "群线下 ctx 少挡了一层：配角没有行程");
  assert.match(app, /if \(c\.npc\) \{/, "群线上 memberDesc 要有配角分支");
});

// 她 2026-08-25 第二轮：「找不到」——原先塞在资料卡里。
// NPC 本来就是「某个角色身边的一段关系」，入口该跟「我和角色」「角色之间」并排。
test("入口在【关系】的 + 里，跟另外两种并排；资料卡里那份要撤干净", () => {
  assert.match(screens, /seg\("npc", c\.tab, \(\) => set\(\{ tab: "npc" \}\), "NPC"\)/);
  assert.match(screens, /c\.tab === "npc" \? h\(Fragment, null,/);
  // ⚠️v72.27 起这一栏的例子跟着【主人是谁】变（选了「我自己」就该举闺蜜同事的例子）
  assert.match(screens, /"陆闻 \/ TA的属下 \/ 她师姐"/);
  // NPC 那一支没有「关系」可存，右上角的勾要藏起来，别让她按了没反应
  assert.match(screens, /c\.tab !== "npc" && h\("button", \{ (?:"data-[a-z]+": "[a-z]+", )*onClick: onSave/);
  // 两个入口只留一个
  assert.equal(comp.indexOf("npcPanel"), -1, "资料卡那份没撤干净");
  assert.equal(app.indexOf("onOpenNpc"), -1);
  assert.match(app, /npcsOf: npcsOf,/, "关系页要拿得到某个角色身边已有的人");
});

// 「添加群聊的时候要放宽，可以只放我和角色进去，进去再拉人」
test("建群只要一个角色就能建", () => {
  assert.match(comp, /if \(!name\.trim\(\) || sel\.length < 1\) return;\s*const ok/);
  assert.match(comp, /disabled: !name\.trim\(\) \|\| sel\.length < 1/);
  assert.equal((comp.match(/sel\.length >= 2|sel\.length < 2/g) || []).length, 0, "还留着两人起的门槛");
});

// 「进去再拉人，可以从他已有关系里面拉」
test("加人选单把有关系的排在前面单独一组", () => {
  assert.match(comp, /const relatedTo = id => \(memberIds \|\| \[\]\)\.some/);
  // 2026-10-22 她身边的配角（ownerId＝me）她在群里时也算认识的、排前面
  assert.match(comp, /const nearby = pool\.filter\(c => \(c\.npc && \(memberIds\.includes\(c\.ownerId\)( \|\| \(_imIn && String\(c\.ownerId\) === "me"\))?\)\) \|\| relatedTo\(c\.id\)\)/);
  assert.match(comp, /"和群里的人有关系的"/);
  assert.match(comp, /"其他角色"/, "其余角色仍要列出来，不砍掉");
  assert.match(app, /rels: rels,/, "群设置要拿得到关系表");
});

// 她 2026-08-25：裴照川的关系页显示「TIES · 0」——陆闻明明已经生成了。
// 真凶是 exists() 拿不含 NPC 的列表去校验关系两头，整条被滤掉。
test("配角那段关系要在角色的关系页里显示出来", () => {
  assert.match(screens, /const all = allChars \|\| characters;/);
  assert.match(screens, /const exists = id => id === "me" \|\| all\.some\(c => c\.id === id\);/);
  assert.match(screens, /const nameOf = id => id === "me" \? me : \(all\.find/);
  // v60.47：一人一页。配角就出现在【他主人那一页】上（她点名要「npc 的也会显示」），
  // 照片小一号，跟真角色分得清。
  assert.match(screens, /TIE_CARD = \{ center: \d+, char: \d+, npc: \d+ \}/, "配角的照片要小一号");
  assert.match(screens, /szOf = id => id === centerId \? TIE_CARD\.center : isNpc\(id\) \? TIE_CARD\.npc/);
  // 但配角【不单独占一页】：他没有自己的关系页，脸条上只列我和真角色
  assert.match(screens, /const boardIds = \["me"\]\.concat\(characters\.map\(c => c\.id\)\)/,
    "characters 是不含配角的那一份；配角混进脸条会把它撑爆");
});

// 她 2026-08-25：「简介打不开看全部」。配角没有自己的资料页，
// 读全文和改都只能落在关系页里。
test("简介能展开看全文，也能就地改", () => {
  // 2026-11-15 挪进开机就加载的 components.js：通讯录配角页也用它，放在用到才加载的 screens-ui.js 里会找不到
  assert.match(fs.readFileSync(path.join(root, "js/components.js"), "utf8"), /function NpcBrief\(\{ npc, onSave, compact, defaultOpen \}\)/);
  assert.ok(!/function NpcBrief\(/.test(screens), "screens 里不许再留一份");
  assert.match(fs.readFileSync(path.join(root, "js/components.js"), "utf8"), /open \? "收起" : "展开简介"/);
  assert.match(fs.readFileSync(path.join(root, "js/components.js"), "utf8"), /WebkitLineClamp: 2/, "收起时只显示两行");
  assert.match(fs.readFileSync(path.join(root, "js/components.js"), "utf8"), /✏️ 改简介/);
  assert.match(app, /onSaveNpcBrief: \(id, text\) =>/);
  // 关系详情里和生成清单里用的是同一个框
  assert.equal((screens.match(/h\(NpcBrief, \{/g) || []).length, 2);
  // ⚠️外层原本是 <button>，简介框里有 textarea 和按钮，嵌不进去
  const wrap = screens.slice(screens.indexOf("const DetailRowWrap"), screens.indexOf("// ---- 详情视图 ----"));
  assert.doesNotMatch(wrap, /h\("button", \{ onClick: \(\) => openEdit/, "关系卡本体不能再是 button");
});

// 她 2026-08-25 看到陆闻也有一张实时状态卡，问是不是正常的。
// 三样是真写的（穿着/动作/心声，跟群里那一轮同一次调用带回来，白得的，留着）；
// 两样是【假的】——心情显示默认「平静」、好感显示默认 50，而写入早被挡掉了，
// 它们永远不会动。卡上还写着「默认，聊几句会变化」——那是在骗人，比不显示更坏。
test("配角的状态卡摆真会动的心情，不摆永远不动的好感", () => {
  assert.match(app, /isNpc: !!scc\.npc,/);
  // ⚠️v59.77 心声卡重做：心情长在抬头那一行上、好感度改成一条刻度。
  // 要证的还是【配角这两样都不摆】——他们的心情和好感永远不会动，摆出来是假的。
  // v72.06：心情现在是真的会动了（她点头开的），所以配角这一行要【摆出来】；
  // 好感仍旧是假的（写入一直挡着），照旧不摆。
  assert.match(comp, /dm \? h\("span", \{[^\n]*color: t\.accent \} \}, dm\.label\)/, "配角的心情没摆出来");
  // ⚠️别冻整个条件：v60.15 起副本房也不摆（那间房的好感不是主线的）
  assert.match(comp, /const scale = \(?isNpc[^:]{0,24}\? null :/, "配角也摆了好感度");
  // 穿着/动作/心声照旧显示——那些是真的
  assert.doesNotMatch(comp, /!isNpc && .*hideWearAction/);
});

// 印象卡是「从私下往来长出来的」，而配角跟她根本没有私聊——这一处的【写】之前漏挡了
test("配角长不出印象卡", () => {
  assert.match(app, /if \(spk && !_npcSpk && item\.impression && window\.Gaze/);
  assert.match(app, /gazeOn: .*&& !scc\.npc,/);
});

test("② 配角谁的群都能拉，认得的排前面", () => {
  // v74.588（她 2026-10-03）：原来要求在场有人认得 TA，拉个闺蜜得先拉一圈人——放开了。
  const pick = comp.match(/const npcOutsiders = \(allChars \|\| \[\]\)\.filter\(c =>[^\n]*\);/)[0];
  const fn = new Function("allChars", "memberIds", pick + " return npcOutsiders;");
  const npc = { id: "n", npc: true, ownerId: "a" };
  const all = [npc, { id: "a" }, { id: "b" }];
  assert.deepEqual(fn(all, ["b"]).map(c => c.id), ["n"], "在场没人认得也该能拉");
  assert.deepEqual(fn(all, ["a", "n"]).map(c => c.id), [], "已经在群里的不再出现");
  assert.match(comp, /const pool = outsiders\.concat\(npcOutsiders\);/);
  assert.match(comp, /const addable = nearby\.concat\(rest\);/);
  assert.match(comp, /characters\.concat\(\(allChars \|\| \[\]\)\.filter\(c => c && c\.npc\)\)/, "建群时选不到配角");
});

test("③ 跟着主人一起删，并从所有群里摘干净", () => {
  const fn = app.slice(app.indexOf("const delChar = id =>"), app.indexOf("const saveRemark"));
  assert.match(fn, /const doomed = new Set\(\[id, \.\.\.npcsOf\(id\)\.map\(c => c\.id\)\]\)/);
  assert.match(fn, /memberIds: \(g\.memberIds \|\| \[\]\)\.filter\(x => !doomed\.has\(x\)\)/,
    "不摘的话群成员列表会留一串找不到人的 id");
});

// 她点名要的：NPC 在群里的互动进【主角色】的记忆库。
// 不用新造机制——knownBy 已经在了。
test("记忆归主角色，配角只记得自己在场的那些", () => {
  assert.match(app, /const memOwners = ids =>.*!c\.npc/s);
  assert.equal((app.match(/charIds: memOwners\(/g) || []).length, 11, "群侧十一处写记忆都要归属真角色（含手动总结与补总结那几枪）");
  // ⚠️knownBy 以前被 addMemEntry 的白名单丢掉了（各处它都恰好等于 charIds 所以没人发现）；
  // NPC 一来两者就分家，非补不可，否则配角什么都记不住。
  const add = app.slice(app.indexOf("const addMemEntry = e =>"), app.indexOf("const addMemEntry = e =>") + 1500);
  assert.match(add, /Array\.isArray\(e\.knownBy\) \? \{ knownBy: e\.knownBy\.map\(String\) \}/);
});

test("人设额度：配角走小额度，不参与按人数平分", () => {
  // v72.06 900→3000（她 2026-09-20 报「角色和他的好兄弟们互动差点意思」）：
  // 她的人设普遍 4500+，900 字之后剩下的是「好兄弟」这张标签，空白由训练先验补上。
  // 仍旧【不参与按人数平分】——那才是这一条守的东西。
  assert.match(engine, /const NPC_PERSONA_CAP = 3000;/);
  assert.equal((app.match(/groupPersonaBudget\(members\.filter\(c => !c\.npc\)\.length\)/g) || []).length, 1, "群线上");
  assert.equal((engine.match(/groupPersonaBudget\(members\.filter\(c => !c\.npc\)\.length\)/g) || []).length, 1, "群线下");
});

test("生成器：按主角色的世界观来，且绝不许碰用户", () => {
  const fn = engine.slice(engine.indexOf("async function generateNpc"), engine.indexOf("// ==== 外语气泡按需翻译"));
  assert.match(fn, /人设里已经提到过的人/, "填名字＝把已有的补完整");
  assert.match(fn, /一个【位置或身份】/, "填「他的属下」＝造一个具体的人");
  assert.match(fn, /TA不认识用户/);
  assert.match(fn, /不许给TA安排和用户的感情线/, "否则配角一进群就开始争宠");
  assert.match(fn, /世界观、时代、称谓一律跟着主角色走/);
  assert.match(fn, /别写成「忠心耿耿、办事得力」这种履历/, "要具体到能照着演");
  assert.match(fn, /relFromHost.*relToHost/s, "双向关系——群里的【成员间关系】那段就读它");
});

test("④ 群里不加视觉标记（她说她自己知道）", () => {
  assert.doesNotMatch(codeOnly(comp), /npc \?.*配角|isNpc.*badge/i);
});
