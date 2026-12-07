// Load the same shared dependency that index.html loads before the feature.
require("../js/character-pronoun.js");
// 累积层：日志该越攒越长，当前状态该照实重写
//
// 判据：这一栏说的是「发生过什么」还是「现在是什么样」？
// 前者累积（通话、便签、订单、搜索），后者每次重写（购物车、在途包裹、
// 开着的标签页、今天的健康）。攒起来的购物车不叫真实，叫没清过。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const phoneSrc = (fs.readFileSync(path.join(__dirname, "..", "js", "phone.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "..", "js", "phone-ui.js"), "utf8"));
const appSrc = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const P = new Function(phoneSrc + "; return { PHONE_GROW, PHONE_STICKY, phoneGrowList, phoneGrowMerge, phoneMergeSaved, phoneSelfAvoidBlock, phoneFreezeTime, phoneRowKey, phoneProbeSpec };")();
const NOW = new Date(2026, 7, 29, 15, 0).getTime();
const char = { name: "某人" };

test("新的并进旧的，旧的不再消失", () => {
  const old = [{ title: "上一轮那条", time: "8月20日 10:00" }];
  const fresh = [{ title: "这一轮那条", time: "今天 09:00" }];
  const out = Array.from(P.phoneGrowList(fresh, old, 20, NOW), x => x.title);
  assert.deepEqual(out, ["这一轮那条", "上一轮那条"]);
});

test("同一条不会攒成两条，且以新的那份为准", () => {
  const same = { title: "一样的标题", time: "今天 09:00" };
  const out = P.phoneGrowList([{ ...same, body: "新写的" }], [{ ...same, body: "旧的" }], 20, NOW);
  assert.equal(out.length, 1);
  assert.equal(out[0].body, "新写的");
});

test("攒到上限从最旧的挤掉", () => {
  const mk = (tag, n, day) => Array.from({ length: n }, (_, i) => ({ title: tag + i, time: day + " 0" + (i % 9) + ":00" }));
  const out = P.phoneGrowList(mk("新", 6, "今天"), mk("旧", 30, "8月10日"), 10, NOW);
  assert.equal(out.length, 10);
  assert.ok(Array.from(out, x => x.title).filter(t => t.startsWith("新")).length === 6, "新的不该被挤掉");
  // 挤掉的是最旧的，不是随便挤
  const ts = Array.from(out, x => x._ts);
  assert.deepEqual(ts, [...ts].sort((a, b) => b - a));
});

test("相对时间存久了会变成谎话，并进来时就落成绝对写法", () => {
  // 存下来的是「今天 09:12」这个字符串，一周后它还写着「今天」
  const yest = P.phoneFreezeTime({ title: "x", time: "昨天 21:03" }, NOW);
  assert.equal(yest.time, "8月28日 21:03", "昨天那条没落成绝对写法");
  assert.ok(yest._ts != null && yest._abs);
  // 还是今天的先留着原样——「今天 09:12」这会儿没说错
  const today = P.phoneFreezeTime({ title: "y", time: "今天 09:12" }, NOW);
  assert.equal(today.time, "今天 09:12");
  assert.ok(!today._abs);
  // 只落一次：已经绝对化的不再动
  const again = P.phoneFreezeTime(yest, NOW + 86400000 * 5);
  assert.equal(again.time, "8月28日 21:03");
  // 认不出时刻的原样放过，不瞎写
  const loose = P.phoneFreezeTime({ title: "z", time: "改天" }, NOW);
  assert.equal(loose.time, "改天");
  assert.equal(loose._ts, undefined);
});

test("今天那条第二天再并，就变成绝对写法了（不会一直写着「今天」）", () => {
  const day1 = P.phoneGrowList([{ title: "那通电话", time: "今天 09:12" }], [], 20, NOW);
  assert.equal(day1[0].time, "今天 09:12");
  const day2 = P.phoneGrowList([{ title: "新的一条", time: "今天 08:00" }], day1, 20, NOW + 86400000);
  const old = day2.find(x => x.title === "那通电话");
  assert.equal(old.time, "8月29日 09:12", "隔天之后还写着「今天」就是在骗人");
});

test("当前状态不许累积：购物车、在途、开着的标签页、今天的健康", () => {
  // 攒起来的购物车不叫真实，叫没清过
  const notGrow = [["shopping", "cart"], ["shopping", "shipping"], ["takeout", "today"], ["takeout", "live"],
    ["takeout", "week"], ["browser", "tabs"], ["shopping", "coupons"], ["takeout", "coupons"]];
  notGrow.forEach(([app, field]) => {
    assert.ok(!(P.PHONE_GROW[app] && P.PHONE_GROW[app][field]), app + "." + field + " 不该累积——它说的是「现在什么样」");
  });
  // v59.44：健康分两层——病历夹攒着，今天的读数照旧每天重算
  ["cards", "timeline", "since"].forEach(f =>
    assert.ok(!(P.PHONE_GROW.health || {})[f], "健康的 " + f + " 每天重算，不累积"));
  // 真的会被换掉
  const out = P.phoneGrowMerge("shopping", { cart: [{ title: "三个月前加的" }] }, { cart: [{ title: "现在在车里的" }] }, NOW);
  assert.deepEqual(Array.from(out.cart, x => x.title), ["现在在车里的"]);
});

test("日志类的都登记了，别漏", () => {
  // 「一层只写在一处，别处没跟上」是这个库反复犯的病
  [["notes", "items"], ["calls", "calls"], ["calls", "sms"], ["calls", "voicemail"], ["browser", "searches"],
   ["shopping", "orders"], ["takeout", "orders"], ["album", "items"], ["liked", "items"], ["bili", "items"],
   ["latenight", "items"], ["clipboard", "items"], ["wechat", "chats"]].forEach(([app, field]) => {
    assert.ok(P.PHONE_GROW[app] && P.PHONE_GROW[app][field] > 0, app + "." + field + " 是日志却没登记累积");
  });
});

test("四层一起走：🔒 钉住、🌱 可变、📚 攒上、♻️ 重写", () => {
  const old = { account: { uid: "111", name: "老昵称" }, cart: [{ title: "三个月前加的" }],
    orders: [{ shop: "上一轮的店", time: "8月20日 12:00" }] };
  const gen = { account: { uid: "999", name: "新昵称" }, cart: [{ title: "现在在车里的" }],
    orders: [{ shop: "这一轮的店", time: "今天 12:00" }] };
  const out = P.phoneMergeSaved("takeout", old, gen, NOW);
  assert.equal(out.account.uid, "111", "🔒 账号 id 没钉住");
  assert.equal(out.account.name, "新昵称", "🌱 昵称被钉死了，关系长了他还叫原来那个名字");
  assert.deepEqual(Array.from(out.orders, x => x.shop), ["这一轮的店", "上一轮的店"], "📚 日志没攒上");
  assert.deepEqual(Array.from(out.cart, x => x.title), ["现在在车里的"], "♻️ 购物车该照实重写");
});

test("第一次生成、空数据、脏数据都不炸", () => {
  for (const [o, n] of [[null, { orders: [{ shop: "a" }] }], [{}, {}], [{ orders: "不是数组" }, { orders: [{ shop: "a" }] }],
    ["字符串", { orders: [] }], [{ orders: [null, 3] }, { orders: [{ shop: "a" }] }]]) {
    assert.doesNotThrow(() => P.phoneMergeSaved("takeout", o, n, NOW));
  }
  assert.deepEqual(P.phoneMergeSaved("notes", null, { items: [{ title: "第一条" }] }, NOW).items.length, 1);
});

test("已经攒着的要回喂给模型，否则它会把旧的再写一遍", () => {
  const known = { orders: [{ shop: "西市老马家", time: "昨天" }, { shop: "城南徐记", time: "前天" }] };
  const blk = P.phoneSelfAvoidBlock("takeout", known);
  assert.match(blk, /西市老马家/);
  assert.match(blk, /城南徐记/);
  assert.match(blk, /不要再写一遍/);
  assert.equal(P.phoneSelfAvoidBlock("takeout", null), "");
  assert.equal(P.phoneSelfAvoidBlock("health", { cards: [] }), "");
  // 真的拼进了推演任务
  assert.ok(P.phoneProbeSpec("takeout", char, [], "", [], known).instruction.indexOf("西市老马家") > 0);
});

test("存进去走的是合并那一路，不是直接盖", () => {
  const m = appSrc.match(/const savePhoneApp = \(charId, key, d, opts\) => \{[\s\S]*?\n  \};/);
  assert.ok(m);
  // 2026-10-30 重锚：合并前后要设、归零钟差（phoneClockShift），这一行拆成了 try/finally，测的还是同一件事。
  assert.match(m[0], /phoneMergeSaved\(key, cur\[key\], d, _pNow\)/, "刷新还是整份盖掉，日志攒不起来（时刻照 TA 那只钟）");
});

test("本来就是绝对日期的别动——相册跨年，改写会丢年份", () => {
  // 「2024-03-11 18:42」被改成「3月11日 18:42」，下次一解析就认成今年，
  // 一张两年前的照片会跳到今年来
  const old = P.phoneFreezeTime({ caption: "旧照片", date: "2024-03-11 18:42" }, NOW);
  assert.equal(old.date, "2024-03-11 18:42");
  assert.equal(new Date(old._ts).getFullYear(), 2024);
  // 相对写法跨年时，改写出来要带上年份
  const lastYear = P.phoneFreezeTime({ title: "很久以前", time: "8月28日 10:00" }, new Date(2027, 0, 5).getTime());
  assert.match(lastYear.time, /^(2026年)?8月28日 10:00$/);
  // 「300天前」这种跨年的相对写法，改写必须带年份
  const far = P.phoneFreezeTime({ title: "更久", time: "300天前" }, NOW);
  assert.match(far.time, /^2025年/, "跨年的相对写法改写后丢了年份：" + far.time);
});

test("阅读：书架名不再每刷一次全换，每架里的书越读越多", () => {
  // 书架是两层的（shelves[].books[]），平的那套配置盖不住。不处理的话书架名
  // 每次重掷（她 v57.47 专门要求书架名要有脾气，等于白要），书也永远只有一轮的量。
  const R = new Function(phoneSrc + "; return { phoneMergeShelves, PHONE_BOOK_CAP, PHONE_SHELF_CAP, phoneMergeSaved };")();
  const old = { shelves: [{ name: "怎么对付某个麻烦精", slug: "a", books: [{ title: "反经", author: "赵蕤" }] }] };
  const gen = { shelves: [
    { name: "怎么对付某个麻烦精", slug: "a", books: [{ title: "论衡", author: "王充" }] },
    { name: "刚长出来的一架", slug: "b", books: [{ title: "新书", author: "谁" }] }
  ] };
  const out = R.phoneMergeShelves(old, gen, NOW);
  assert.deepEqual(Array.from(out.shelves, x => x.name), ["怎么对付某个麻烦精", "刚长出来的一架"]);
  const books = Array.from(out.shelves[0].books, b => b.title);
  assert.deepEqual(books, ["论衡", "反经"], "同一架里的书没累积");
  // 第一次生成原样收下
  // （2026-12-07 起会顺手去掉重复的书，所以是内容相同、不再是同一个对象）
  assert.deepEqual(R.phoneMergeShelves(null, gen, NOW), gen);
  assert.deepEqual(R.phoneMergeShelves({}, gen, NOW), gen);
  // 走 phoneMergeSaved 也接得上，且身份（阅读档案的名字/uid）照旧钉死
  const saved = R.phoneMergeSaved("reading",
    { ...old, archive: { name: "夜读客", uid: "7742019" } },
    { ...gen, archive: { name: "另起的名", uid: "9999" } }, NOW);
  assert.equal(saved.archive.uid, "7742019", "🔒 档案 uid 没钉住");
  assert.equal(saved.archive.name, "另起的名", "档案名归 🌱，不该被钉死");
  assert.equal(saved.shelves[0].books.length, 2);
  // 脏数据
  [[null, null], [{ shelves: "x" }, { shelves: [{ name: "a" }] }], [{ shelves: [null] }, { shelves: [] }]]
    .forEach(([o, n]) => assert.doesNotThrow(() => R.phoneMergeShelves(o, n, NOW)));
});

test("买东西的风格是长期的，但归 🌱 不归 🔒——人的口味会变，账号 id 不会", () => {
  const E = new Function(phoneSrc + "; return { PHONE_EVOLVE, PHONE_STICKY };")();
  assert.ok(E.PHONE_EVOLVE.shopping.includes("account.style"));
  assert.ok(!E.PHONE_STICKY.shopping.includes("account.style"));
});

test("相册的「最近删除」是回收站不是相簿：过 30 天自动退出", () => {
  const A = new Function(phoneSrc + "; return { phoneExpireTrash: phoneAlbumTidy, PHONE_TRASH_DAYS, phoneMergeSaved };")();
  assert.equal(A.PHONE_TRASH_DAYS, 30);
  const day = n => "2026-" + String(new Date(NOW - n * 86400000).getMonth() + 1).padStart(2, "0") + "-" + String(new Date(NOW - n * 86400000).getDate()).padStart(2, "0") + " 12:00";
  const out = A.phoneExpireTrash({ items: [
    { caption: "刚删的", category: "deleted", date: day(3) },
    { caption: "删了很久的", category: "deleted", date: day(60) },
    { caption: "正常照片，多久都留着", category: "memory", date: day(400) },
    { caption: "日期看不懂的删除项", category: "deleted", date: "改天" }
  ] }, NOW);
  const left = Array.from(out.items, x => x.caption);
  assert.ok(left.includes("刚删的"));
  assert.ok(!left.includes("删了很久的"), "删了两个月的还躺在回收站里");
  assert.ok(left.includes("正常照片，多久都留着"), "只该清回收站，别动相簿");
  assert.ok(left.includes("日期看不懂的删除项"), "认不出日期的不许瞎删");
  // 走 phoneMergeSaved 那一路也生效
  const saved = A.phoneMergeSaved("album",
    { items: [{ caption: "删了很久的", category: "deleted", date: day(60) }] },
    { items: [{ caption: "新照片", category: "memory", date: day(1) }] }, NOW);
  assert.ok(!Array.from(saved.items, x => x.caption).includes("删了很久的"));
});

test("阅读：同一本书只出现一次（群友 2026-12-07「3 本不同阅读记录的人间失格」）", () => {
  const R = new Function(phoneSrc + "; return { phoneMergeShelves };")();
  const old = { shelves: [{ name: "甲", books: [{ title: "人间失格", readAt: "第 20 页", note: "旧批注" }] }, { name: "乙", books: [{ title: "雪国" }] }] };
  const gen = { shelves: [{ name: "甲", books: [{ title: "《人间失格》", readAt: "第 60 页" }] }, { name: "乙", books: [{ title: "人间失格", readAt: "读完了" }, { title: "雪国" }] }] };
  const out = R.phoneMergeShelves(old, gen, NOW);
  const all = out.shelves.flatMap(sh => sh.books.map(b => b.title));
  assert.equal(all.filter(t => /人间失格/.test(t)).length, 1, "换个读到哪儿、换个架子、加书名号都还是那一本");
  const b = out.shelves[0].books.find(x => /人间失格/.test(x.title));
  assert.equal(b.readAt, "第 60 页", "新的读到哪儿赢");
  assert.equal(b.note, "旧批注", "新的没写批注，旧批注不抹");
  const first = R.phoneMergeShelves(null, { shelves: [{ name: "甲", books: [{ title: "人间失格" }, { title: "人间失格 " }] }] }, NOW);
  assert.equal(first.shelves[0].books.length, 1, "第一次生成自己写重了也去掉");
});

test("每一栏按自己的钥匙认同一个东西（她 2026-12-07「认真过一遍」）", () => {
  const R = new Function(phoneSrc + "; return { phoneMergeSaved, PHONE_IDENT, PHONE_GROW, PHONE_RETIRE };")();
  // 表里每一栏都真在累积层里（写错栏名＝等于没写）
  Object.keys(R.PHONE_IDENT).forEach(app => Object.keys(R.PHONE_IDENT[app]).forEach(f => assert.ok(R.PHONE_GROW[app] && f in R.PHONE_GROW[app], app + "." + f + " 不在累积层")));
  // 同一个视频换个时刻又写一遍：一条
  const b = R.phoneMergeSaved("bili", { items: [{ title: "【猫】睡着了", time: "3天前", note: "旧" }] }, { items: [{ title: "猫 睡着了", time: "昨天" }] }, NOW);
  assert.equal(b.items.length, 1); assert.equal(b.items[0].note, "旧", "新的没写的栏不抹旧的");
  // 想买的、搜索、公众号文章、账本、邮件：同样
  assert.equal(R.phoneMergeSaved("shopping", { wish: [{ title: "耳机", why: "a" }] }, { wish: [{ title: "耳机", why: "b" }] }, NOW).wish.length, 1);
  assert.equal(R.phoneMergeSaved("browser", { searches: [{ q: "怎么哄人", time: "周一" }] }, { searches: [{ q: "怎么哄人？", time: "今天" }] }, NOW).searches.length, 1);
  assert.equal(R.phoneMergeSaved("tally", { debts: [{ who: "她", title: "一顿饭" }] }, { debts: [{ who: "她", title: "一顿饭", note: "x" }, { who: "老周", title: "一顿饭" }] }, NOW).debts.length, 2, "账本按跟谁＋哪一笔认");
  assert.equal(R.phoneMergeSaved("mail", { inbox: [{ subject: "面试通知", from: "HR", time: "周一" }] }, { inbox: [{ subject: "面试通知", from: "HR", time: "周二" }] }, NOW).inbox.length, 1);
  // 真会重复发生的流水不碰：同一个人打两次电话是两条
  const c = R.phoneMergeSaved("calls", { calls: [{ name: "妈", type: "in", time: "周一 10:00" }] }, { calls: [{ name: "妈", type: "in", time: "周三 21:00" }] }, NOW);
  assert.equal(c.calls.length, 2, "通话记录同一个人两次还是两条");
  // ♻️ 那些栏一轮里自己写重了：连时刻一字不差的只留一条
  const m = R.phoneMergeSaved("music", null, { playlists: [{ name: "夜车", n: 12 }, { name: "夜车", n: 12 }, { name: "夜车2", n: 3 }] }, NOW);
  assert.equal(m.playlists.length, 2, "同一轮写重的去掉");
});
