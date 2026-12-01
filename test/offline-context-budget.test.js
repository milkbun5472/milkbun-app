const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const { select, costOf } = require(path.join(root, "js/chat-context-window.js"));
// ⚠️这段 app.js 里现在会调 userName(profile)——真的那一个从 core.js 抠出来，
//   一处开好谁要谁 require（test/_user-name.js），不许各自抄一份兜底。
const { userName } = require("./_user-name.js");

// 她 2026-08-28：「跑了很多长线下，一堆没用的描写占着字数，本来可以带更多密度的
// 聊天记录都被描写占满了咋办」。两个口子：
// ① 开着的线下和聊天记录抢同一份短期窗预算，而且还抢 ctxN 的名额；
// ② 已结束线下那条 offlinelog 的 transcript（最多 6000 字）压根不计费。

// ---- A：窗口预算要把挂在别的字段上的大头算进去 ----
test("transcript / sum / ccToolResultData 都要计费，不能白嫖窗口", () => {
  assert.equal(costOf({ content: "abc" }), 3 + 48);
  assert.equal(costOf({ content: "abc", transcript: "x".repeat(6000) }), 3 + 48 + 6000);
  assert.equal(costOf({ content: "", sum: "y".repeat(120) }), 48 + 120);
  assert.equal(costOf({ content: "", ccToolResultData: { a: "z".repeat(50) } }),
    48 + JSON.stringify({ a: "z".repeat(50) }).length);
  // 拼 prompt 那边是 slice(0,16000)，估价按同一个上限封顶
  assert.equal(costOf({ content: "", ccToolResultData: { a: "z".repeat(40000) } }), 48 + 16000);
});

test("三场结束的线下不再把 prompt 撑到预算的 1.6 倍", () => {
  let ts = 0;
  const chat = () => ({ role: "user", content: "字".repeat(13), ts: ++ts });
  const log = () => ({ role: "system", kind: "offlinelog", content: "你们刚在线下见了一面。", transcript: "描".repeat(6000), ts: ++ts });
  const msgs = [];
  for (let i = 0; i < 40; i++) msgs.push(chat());
  msgs.push(log());
  for (let i = 0; i < 15; i++) msgs.push(chat());
  msgs.push(log());
  for (let i = 0; i < 15; i++) msgs.push(chat());
  msgs.push(log());
  for (let i = 0; i < 10; i++) msgs.push(chat());
  const picked = select(msgs, { maxChars: 14000, maxMessages: 80 });
  const real = picked.reduce((s, m) => s + String(m.content || "").length + String(m.transcript || "").length + 48, 0);
  assert.ok(real <= 14000, "实际拼进 prompt 的字数仍然超了预算：" + real);
});

// ---- B1 + C：短期窗里线下另算一份，且只有最近几拍给原文 ----
const recent = (() => {
  const i = app.indexOf("      const ctxN = Math.max(0, Number(settingsFor(char.id).ctxN ?? 50));");
  assert.ok(i > 0, "recentChat 那段没了");
  const j = app.indexOf('      lines.reverse();', i);
  assert.ok(j > i, "收尾那几行变了");
  // lines 在函数里是【从新往旧】攒的，正式返回前才 reverse——这里对齐成正式顺序
  // 2026-12-01：切句、摘录搬成公共的一份（单聊线下、群线下、群里的单人线下都走它），桩照原样把那一段接进来
  const k0 = app.indexOf("  const OFF_EXCERPT = 70;"), k1 = app.indexOf("  // msgs：按时间先后排好的线下拍子", k0);
  assert.ok(k0 > 0 && k1 > k0, "公共那份压法没了");
  const body = app.slice(k0, k1) + app.slice(i, j) + '      return { lines: lines.slice().reverse(), used, usedOff };';
  // thinOnline 恒 false：这一组测的是【怎么挑】（预算/地板/摘录），
  // v60.49 那把瘦身刀只改【怎么渲染】，挑法一个字没动（渲染那半在
  // test/recent-chat-thin-60-49.test.js 里单独真跑）。
  return (online, offline, budget, ctxN = 50, days = 0) => new Function(
    "online", "offline", "offSummary", "settingsFor", "char", "profile", "memCfgRef", "window", "thinOnline", "userName", "vAnchor", "charId", "roomClockOn", "profileFor",
    body.replace("const ctxN = Math.max(0, Number(settingsFor(char.id).ctxN ?? 50));", "const ctxN = " + ctxN + ";")
        .replace("const budget = memCfgRef.current.recentBudget || 8000;", "const budget = " + budget + ";")
        .replace("const recentDays = Math.max(0, Number(memCfgRef.current.recentDays ?? 3));", "const recentDays = " + days + ";"))
    // 2026-10-30：虚拟时间巡检给每条用户消息加了日期锚（engine.js 的 vAnchor），这一组测的是挑法，桩成空串
    (online, offline, "", () => ({}), { id: "c", name: "裴照川" }, { name: "Lisa" }, { current: {} }, {}, false, userName, () => "", "c", false, () => null);
})();

let ts = 0;
const mk = (role, len, surface) => ({ role, content: "字".repeat(len), ts: ++ts, _surface: surface });
const ONLINE = Array.from({ length: 50 }, (_, k) => mk(k % 2 ? "user" : "assistant", 13, "online"));
const OFFLINE = Array.from({ length: 40 }, (_, k) => mk(k % 2 ? "user" : "assistant", k % 2 ? 15 : 300, "offline"));

test("线下不再占掉 ctxN 的名额：五十条聊天记录一条都不许被挤掉", () => {
  const withOff = recent(ONLINE, OFFLINE, 16000);
  const onlineChars = withOff.used - withOff.usedOff;
  const alone = recent(ONLINE, [], 16000);
  assert.equal(onlineChars, alone.used, "开着线下之后，线上拿到的字数变少了");
});

test("线下最多拿走三成预算——护栏是【比例】，不是一个写死的数", () => {
  // ⚠️v69.50 去掉了旁边那个写死的 3000：护住聊天不被描写挤掉的本来就是「三成」，
  //   它跟着预算按比例走。那个 3000 是同一道闸的第二份，按「预算最多 16000」定的，
  //   于是预算上限放开到 60000 之后，拉条拉到头线下还是只有 3000 字，拉了等于没拉。
  assert.match(app, /const offCap = Math\.round\(budget \* 0\.3\);/);
  assert.ok(!/Math\.min\(Math\.round\(budget \* 0\.3\), 3000\)/.test(app), "写死那个 3000 又回来了");
  [8000, 16000, 60000].forEach(b => {
    const r = recent(ONLINE, OFFLINE, b);
    assert.ok(r.usedOff <= Math.round(b * 0.3), b + " 预算下线下超额：" + r.usedOff);
  });
  // 比例这条得真的跟着预算长。
  // ⚠️桩只放 30 拍：offSlice 只取最近 OFF_BEATS(40) 拍，放 80 拍的话卡住线下的
  //   是【拍数】不是预算，量出来的就不是这一条（第一版我就是这么写错的）。
  const fat = Array.from({ length: 30 }, () => mk("assistant", 900, "offline"));
  const small = recent([], fat, 8000).usedOff;      // offCap 2400
  const big = recent([], fat, 40000).usedOff;       // offCap 12000
  assert.ok(small <= 2400 && big <= 12000, "超过各自那三成了");
  assert.ok(big > small * 2, "预算调大了线下却没跟着长：" + small + " → " + big);
});

test("拉条上限放开到 60000，不然这一条改了也拉不到", () => {
  const scr = (fs.readFileSync(path.join(__dirname, "..", "js", "screens.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8"));
  assert.match(scr, /slider\("短期窗字符预算", c\.recentBudget \|\| 8000, 3000, 60000, 1000/);
  // 说明里得写清楚这根和线下的关系——不写的话没人知道要拉这一根
  assert.match(scr, /线下描写最多占走这里的三成/);
});

test("线下超了自己那份要继续往回找线上的，不是整个循环停掉", () => {
  const fat = Array.from({ length: 40 }, (_, k) => mk("assistant", 2000, "offline"));
  const r = recent(ONLINE, fat, 16000);
  assert.ok(r.used - r.usedOff > 0, "线下吃爆之后线上一条都没进来");
  assert.match(app, /if \(isOff && usedOff && usedOff \+ cost > offCap\) \{ offFull = true; continue; \}/);
  assert.match(app, /if \(isOff && offFull\) continue;/);   // 装满就两边一起停，不再只剩她的短句
});

// B2（她 2026-08-28 定的取法）：老拍子**只留对话符里的东西和它前后各一句**，
// 其余交给本场滚动摘要。真正影响后面接话的是「谁说了什么、说这句之前之后在干什么」，
// 写景和感官过了这一刻就只剩占字数。
const BEAT = "画的那道墨痕在夜风里彻底发硬了，笑一下都扯着皮肉。他没动，只把宣纸又往前推了半寸。"
  + "她伸手去够那块糖糕。「退什么退，你给我回来。」他终于开口，声音压得很低。"
  + "窗外更漏敲了三下，院子里有人提着灯笼走过，光在窗纸上拖出一道长影。";

test("最近三拍给原文，更早的只留对话和它前后各一句", () => {
  // 要先跑得够长、线下那份限额装不下原文，摘录才会触发（短线下一个字都不摘）
  const beats = Array.from({ length: 30 }, (_, k) => ({ role: "assistant", ts: 500 + k, _surface: "offline", content: k + "｜" + BEAT }));
  const r = recent([], beats, 8000);
  const tail = r.lines.slice(-3), head = r.lines.slice(0, -3);
  tail.forEach(l => assert.ok(l.indexOf("窗外更漏敲了三下") > 0, "最近三拍必须是原文：" + l));
  assert.ok(head.length >= 4, "老拍子太少，测不出来");
  head.forEach(l => {
    assert.ok(l.indexOf("退什么退，你给我回来") > 0, "对话被压没了：" + l);
    assert.ok(l.indexOf("她伸手去够那块糖糕") > 0, "对话前那一句该留：" + l);
    assert.ok(l.indexOf("他终于开口") > 0, "对话后那一句该留：" + l);
    assert.ok(l.indexOf("窗外更漏敲了三下") < 0, "离对话两句远的写景没被压掉：" + l);
    assert.ok(l.indexOf("画的那道墨痕") < 0, "离对话两句远的写景没被压掉：" + l);
  });
});

test("整拍一句对话都没有时只留首句——不整条丢掉，滚动摘要总落后几拍", () => {
  const mute = "他起身走到窗边，把半开的窗合上。夜风一下子断了，烛火重新立直。墙上的影子不再晃。".repeat(3);
  const beats = Array.from({ length: 30 }, (_, k) => ({ role: "assistant", ts: 600 + k, _surface: "offline", content: k + "｜" + mute }));
  const head = recent([], beats, 8000).lines.slice(0, -3);   // 同上：8000 → 限额 2400，摘录才触发
  head.forEach(l => {
    assert.ok(l.indexOf("他起身走到窗边") > 0, "首句该留：" + l);
    assert.ok(l.indexOf("墙上的影子不再晃") < 0, "后面的写景该压掉：" + l);
  });
});

test("切句不许切进引号里——台词里的句号是台词的", () => {
  const i2 = app.indexOf("  const splitSents = t => {");
  const j2 = app.indexOf("  const offlineBeatDigest = text => {", i2);
  const splitSents = new Function(app.slice(i2, j2) + "return splitSents;")();
  const got = splitSents("他敲了一下桌子。「拿友谊堵我，倒真亏你想得出来。」她没接。");
  assert.deepEqual(got, ["他敲了一下桌子。", "「拿友谊堵我，倒真亏你想得出来。」", "她没接。"]);
});

test("被摘掉的那些不是丢了：本场滚动摘要要带上来", () => {
  // ⚠️v72.03：原来这儿钉的是 .slice(-1200)——那是【第二道静默截断】，前情提要攒了上万字
  //   到这一步又被砍成 1200，而且不留痕。现在放宽到 6000，真砍到了带一行记号
  //   （她 2026-09-20：「记号全都做了吧」）。这条守的是「摘要要带上来」，不是那个数。
  assert.match(app, /const _pre = \(active && active\.summary \? String\(active\.summary\)\.trim\(\) : ""\);/);
  assert.match(app, /offSummary = _pre\.length > 6000/);
  assert.match(app, /〔这一场更早的前情提要太长，下面是靠后的一段〕/, "砍了不留记号");
  // 注释里提它没关系（那是病历），代码里不许再有
  assert.ok(!app.split("\n").some(l => !l.trim().startsWith("//") && l.includes(".slice(-1200)")),
    "又把那个静默的 1200 写回去了");
  // v60.49 起 unshift 落在 rendered 上（瘦身版和全文版都指向它），
  // 所以两条路都带得上这份摘要——名字变了，这件事没变。
  // v64.92 起收过线的那一场也带得进来，所以抬头分两种说法——带摘要这件事没变
  assert.match(app, /if \(offSummary\) rendered\.unshift\(\(offEnded \? "【刚结束的那场线下·前面发生过的（摘要）】/);
  assert.match(app, /: "【这场线下前面发生过的（摘要）】\\n"\) \+ offSummary\);/);
  assert.match(app, /let rendered = lines;/);
});

test("她自己在线下打的字不占「最近三拍」的名额", () => {
  assert.match(app, /if \(isOff && m\.role !== "user"\) offSeen\+\+;/);
});

// ---- 短期窗覆盖天数 ----
// 她 2026-08-28 问「记忆库这些拉条是摆设吗」：recentDays 只出现在默认值、滑条和滑条
// 底下那句「最近这些天说的话一定带进上下文（消死区）」里，从来没有一行代码读过它。
// 当时的解法是把它做成【免检地板】——落在这几天的聊天记录既不受 ctxN 限制、也不被
// 字符预算挤掉，最多 1000 条。2026-11-04 收回免检：聊得密的人三天内就能攒上千条，
// 于是两根拉条谁也拦不住它（一次对话 20 万 token）。现在它只管【线下】那一场的新鲜度，
// 聊天记录一律在 ctxN 和字符预算之内按从新往旧取。
const DAY = 86400000;
const spread = (n, prefix, agoDays, now) =>
  Array.from({ length: n }, (_, k) => ({
    role: k % 2 ? "user" : "assistant", content: prefix + k, _surface: "online",
    ts: now - agoDays * DAY + k * Math.floor((agoDays * DAY) / (n + 1))
  }));

test("recentDays 仍被读到（线下新鲜度），但不再给聊天记录开免检口", () => {
  assert.match(app, /Number\(memCfgRef\.current\.recentDays \?\? 3\)/, "没人读它就等于没写");
  assert.match(app, /if \(used \+ cost > budget && lines\.length\) break;/, "字符预算又被绕过去了");
  assert.ok(!/!inFloor && used \+ cost > budget/.test(app), "免检口又回来了");
  assert.ok(!/const FLOOR_MAX/.test(app), "按天那条又自己撑额度了");
});

test("这几天的聊天记录也一样受 ctxN 和字符预算管——拉条压得下来", () => {
  const now = Date.now();
  const recentMsgs = spread(200, "新", 6, now);
  const oldMsgs = spread(300, "老", 20, now).map(m => ({ ...m, ts: now - 20 * DAY + (m.ts % 1000) }));
  const all = oldMsgs.concat(recentMsgs).sort((a, b) => a.ts - b.ts);
  const off = recent(all, [], 1000, 50, 0);
  const on7 = recent(all, [], 1000, 50, 7);   // 天数拉到 7 也不该把额度撑大
  assert.equal(off.lines.length, 50, "没按 ctxN 走");
  assert.equal(on7.lines.length, off.lines.length, "天数又把条数额度撑大了");
  assert.ok(on7.used <= 1000 + 400, "天数又把字符预算撑大了：" + on7.used);
});

test("地板只保聊天记录，不保线下描写——线下仍受自己那份限额", () => {
  const now = Date.now();
  const on = spread(50, "聊", 6, now);
  const off = Array.from({ length: 40 }, (_, k) => ({
    role: k % 2 ? "user" : "assistant", content: "描".repeat(k % 2 ? 15 : 300),
    ts: now - 3600000 + k * 1000, _surface: "offline"
  }));
  const r = recent(on, off, 8000, 50, 7);
  assert.ok(r.usedOff <= Math.min(Math.round(8000 * 0.3), 3000), "线下跟着地板一起免检了：" + r.usedOff);
});

// v61.79 曾把地板从 300 抬到 1000，跟本机保留线 CHAT_KEEP_LOCAL 对齐。
// 2026-11-04 连地板本身一起收回：本机留一千条是【翻得到】，不是【每轮都发出去】。
// 想让 TA 往回读得更远，拉「记忆上下文条数」那根（它才是明码标价的那个）。
test("几天里聊了一千五百条，也只按 ctxN 取，不会自己涨到一千", () => {
  const now = Date.now();
  const chatty = spread(1500, "多", 2, now);
  assert.equal(recent(chatty, [], 1000, 50, 7).lines.length, 50);
  // 拉条拉高要真的带得更多，字符预算也得跟着给够（两根各管各的）
  assert.equal(recent(chatty, [], 60000, 300, 7).lines.length, 300, "拉条拉高了却没带更多");
});

// 她 2026-08-28 问：「一次线下只跑了六轮没到摘要门槛，回到线上是怎么喂进去的？」
// ——滚动摘要要攒够 50 条才跑，六轮时一个字都没有。所以短线下什么都不能丢。
test("短线下一个字都不摘：装得下就全给原文", () => {
  const short = Array.from({ length: 12 }, (_, k) => ({ role: "assistant", ts: 700 + k, _surface: "offline", content: k + "｜" + BEAT }));
  recent([], short, 16000).lines.forEach(l =>
    assert.ok(l.indexOf("窗外更漏敲了三下") > 0, "短线下不该摘：" + l));
  assert.match(app, /const offNeedsDigest = offSlice\.reduce/);
});

test("摘录换来的是往回看得更远，不只是省字数", () => {
  // v67.78：这个数变成拉条了（她 2026-09-13：「50、3 天都能改，40 是钉死的」）。
  // 钉的还是同一件事——默认仍然是 40 拍，读不到设置就落回它。
  assert.match(app, /const OFF_BEATS = Math\.max\(1, Number\(memCfgRef\.current\.offBeats \?\? 40\)\);/);
  const long = Array.from({ length: 30 }, (_, k) => ({ role: "assistant", ts: 800 + k, _surface: "offline", content: k + "｜" + BEAT }));
  // ⚠️v69.50 起限额是纯三成（不再有写死的 3000），所以这里【按预算算】那条线，
  //   不再拿 3000 当常数——拿常数的话，以后谁调了比例这条就悄悄测不到东西了。
  const BUD = 8000, CAP = Math.round(BUD * 0.3);
  const r = recent([], long, BUD);
  assert.ok(r.lines.length >= 15, "摘完之后带进来的拍数反而变少了：" + r.lines.length);
  assert.ok(r.usedOff <= CAP, "线下仍要卡在自己那份限额里：" + r.usedOff);
  // 同样的字数，全给原文装不下这么多拍——这才是摘录换来的东西
  const verbatim = recent([], long.slice(-3), BUD);
  assert.ok(r.lines.length > verbatim.lines.length * 3, "摘录没换来更远的回看");
});
