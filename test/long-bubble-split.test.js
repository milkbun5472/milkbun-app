const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const engine = read("engine.js"), app = read("app.js");

const i = engine.indexOf("function splitLongBubble(");
assert.ok(i > 0, "函数还在");
const seg = engine.slice(i, engine.indexOf("\n}", i) + 2);
// v57.78 起还要带上千分位那三个小工具（它们在函数上面几行）
const helpers = engine.slice(engine.indexOf("const BUBBLE_NUMSEP"), i);
const splitLongBubble = new Function(helpers + seg + "\nreturn splitLongBubble;")();

// 她 2026-08-26 抓的那两条：v56.27 之后群里确实开始连发了，但一路逗号连下去的长句
// 仍然一个气泡装到底——规则只降概率，代码才保证。
test("逗号连下去的长句要拆开（她截图那条）", () => {
  assert.deepEqual(
    splitLongBubble("那更得吃饱了再去受罪，我把三明治热一下，你洗漱完出来吃，吃完我们就不吵你了", true),
    ["那更得吃饱了再去受罪", "我把三明治热一下", "你洗漱完出来吃", "吃完我们就不吵你了"]);
  assert.deepEqual(
    splitLongBubble("热奶和吐司我都弄好了，你先闭着眼出来把早餐塞进肚子里，开考了中途我再给你送温水和小零食当后勤", true),
    ["热奶和吐司我都弄好了", "你先闭着眼出来把早餐塞进肚子里", "开考了中途我再给你送温水和小零食当后勤"]);
});

test("28 字三小句这一档必须拆（她 2026-08-26 对比别家时抓的）", () => {
  assert.deepEqual(
    splitLongBubble("早饭给你热在微波炉里了，热美式和三明治，自己记得拿出来吃", true),
    ["早饭给你热在微波炉里了", "热美式和三明治", "自己记得拿出来吃"]);
  assert.deepEqual(
    splitLongBubble("那也先出来把早饭吃了，空腹坐五个小时脑子转得动才怪", true),
    ["那也先出来把早饭吃了", "空腹坐五个小时脑子转得动才怪"]);
});

test("句末标点那一档还在（原来单聊那道兜底）", () => {
  const r = splitLongBubble("我刚到实验室。今天楼下那家咖啡居然没开门。只能喝速溶了，有点难喝，明天记得帮我带一杯", true);
  assert.ok(r.length >= 3, "按句号断句：" + JSON.stringify(r));
  assert.equal(r[0], "我刚到实验室。");
});

// 过度切割比不切更刺眼——短句、正常长度、以及一路小逗号的碎句都不许动
test("短句和正常长度一个字都不碰", () => {
  ["好的，等你", "别熬了，早点睡", "原来是模拟真实考试呀", "今天天气不错，我们出去走走吧",
   "嗯，好，知道了，等下就去", "行吧，那就这样，我先去忙了", "你要是实在不想去，就跟他说一声，别硬撑",
   "……先把三明治吃了，晚上回去……随你吃行了吧", "我刚在工位坐下！老张就坐我旁边！"]
    .forEach(s => assert.deepEqual(splitLongBubble(s, true), [s], s));
});

test("最多切四段，收尾不许掉出一个「了」", () => {
  const r = splitLongBubble("这个方案我看了三遍，逻辑上没什么问题，就是排版有点乱，你要不要再顺一遍，我这边随时可以帮你看", true);
  assert.ok(r.length <= 4, "别切成碎屑：" + JSON.stringify(r));
  r.forEach(x => assert.ok(x.length >= 6, "太短的段落要并回去：" + x));
  assert.equal(r.join("，"), "这个方案我看了三遍，逻辑上没什么问题，就是排版有点乱，你要不要再顺一遍，我这边随时可以帮你看");
});

test("空值不炸", () => {
  [null, undefined, "", "   "].forEach(v => assert.deepEqual(splitLongBubble(v, true), []));
});

// 「Anthropic 不要动宝宝」：言秋那条线连 ONLINE_CHAT_RULE_V2 都不注入，说多长由他自己定
test("言秋不吃逗号那一档", () => {
  const s = "那更得吃饱了再去受罪，我把三明治热一下，你洗漱完出来吃，吃完我们就不吵你了";
  assert.deepEqual(splitLongBubble(s, false), [s]);
});

// 两处必须是同一个函数——单聊有、群聊没有，正是 v56.27 之前那个形状
test("单聊和群聊走的是同一个函数", () => {
  // v56.56 起两处都先过一道 splitBilingual（把「原文 | 中文」劈开），再交给同一个 splitLongBubble
  assert.match(app, /splitLongBubble\(bi \? bi\.text : w, bi \? false : _commaOk\)/, "单聊线上");   // 2026-11-01：带译文不按逗号拆；本体模式开了拆短泡也按逗号拆
  assert.match(app, /splitLongBubble\(bi \? bi\.text : x, bi \? false : gAllowComma\)/, "群聊线上");
  assert.match(app, /const gAllowComma = !isBody\(spk\.id\)/, "群里也按发言人豁免言秋");
  // v76.455 通话里一大段也按句拆，用的还是这一个函数（第三处调用）——同一把刀，没另写一份
  assert.match(app, /o\.speech != null && typeof splitLongBubble === "function"[^\n]*splitLongBubble\(o\.speech\)/, "通话那一处");
  assert.equal((app.match(/splitLongBubble\(/g) || []).length, 5, "单聊、群聊、通话 + 两道最后兜底");
});

// 她 2026-08-29 截图：一段算账的话被切成「现在现值是 150」「000 乘以 0.312」
// 「也就是 46」「800」——千分位那个逗号被当成了句子边界。
test("千分位不是句子边界：数字不许被切成两个气泡", () => {
  assert.deepEqual(
    splitLongBubble("现在现值是 150,000 乘以 0.312，也就是 46,800", true),
    ["现在现值是 150,000 乘以 0.312", "也就是 46,800"]);
  assert.deepEqual(
    splitLongBubble("油罐的初始入账价值应该是 846,800", true),
    ["油罐的初始入账价值应该是 846,800"]);
  assert.deepEqual(splitLongBubble("1,234,567 这个数字很大", true), ["1,234,567 这个数字很大"]);
  // 中文和数字/英文之间那一格是排版不是停顿（空格断句那一刀上线后，这一句被切成了「乘以」「0.312…」）
  assert.deepEqual(splitLongBubble("我刚才一直在想到底要不要跟 Ta 说这件事情真的有点难开口", true),
    ["我刚才一直在想到底要不要跟 Ta 说这件事情真的有点难开口"]);
  // 全角逗号夹在数字中间也一样（模型偶尔会用全角）
  assert.deepEqual(splitLongBubble("总共是 12，345 元这么多钱", true), ["总共是 12,345 元这么多钱"]);
  // 不许影响真正该拆的地方（这句 26 字，过了 22 的门槛）
  assert.deepEqual(
    splitLongBubble("我今天去了菜市场，买了一堆菜，然后回家做饭了，累死我了", true),
    ["我今天去了菜市场", "买了一堆菜，然后回家做饭了，累死我了"]);
  // 数字后面跟真逗号（后面不是数字）该照拆
  assert.deepEqual(
    splitLongBubble("这一单是 68 块钱，我已经付过了，你别再转给我了", true),
    ["这一单是 68 块钱", "我已经付过了，你别再转给我了"]);
  // 关了逗号拆分的那一路（engineerEyes）也不能把数字弄坏
  assert.deepEqual(
    splitLongBubble("账上余额还有 46,800 块钱。这个月的开销完全够用了，不用担心", false),
    ["账上余额还有 46,800 块钱。", "这个月的开销完全够用了，不用担心"]);
  // 哨兵字符不许漏进正文
  const SENT = String.fromCharCode(1);
  ["现在现值是 150,000", "1,000", "没有数字的一句话"].forEach(x =>
    splitLongBubble(x, true).forEach(y =>
      assert.ok(y.indexOf(SENT) < 0, "哨兵漏进正文了：" + JSON.stringify(y))));
});

test("打标点的话里，汉字中间的空格不当停顿切（她 2026-10-27 截图）", () => {
  const out = splitLongBubble("全是茶具，拍得我 眼睛都快花了 你要是不信，等会儿修好了我发几 张给你看看，让你感受一下什么叫正经工作", true);
  assert.ok(out.every(x => !/^(眼睛|张给)/.test(x)), JSON.stringify(out));
  assert.ok(out.some(x => x.includes("拍得我 眼睛")) && out.some(x => x.includes("发几 张")));
  // 不打标点、拿空格断句的照旧按空格切
  assert.ok(splitLongBubble("今天好累 不想动 想睡觉了 你在干嘛呢 我刚下班回来", true).length > 1);
});
test("〔今天 14:10〕这种带空格的时间标注在拆泡前就摘掉（她 2026-10-27）", () => {
  assert.match(app, /\? splitCardsAndLines\(stripAiStamp\(w\)\)/);
  const i = app.indexOf("const stripAiStamp = w =>"), src = app.slice(i, app.indexOf(".trim();", i) + 8);
  const strip = new Function(src + "\nreturn stripAiStamp;")();
  assert.equal(strip("〔今天 14:10〕不然呢？"), "不然呢？");
});

test("只靠空格断句的长段最多切 6 泡（2026-11-01）；打了逗号的照旧最多 4", () => {
  const r = splitLongBubble("要是一上来就冲你狂摇尾巴 显得我多没排面……结果现在好了 面子全被你剥干净了 连初吻带初夜全赔你名下了 你还在这啧啧啧 占了大便宜还卖乖的冷酷女人 不准啧了 勒紧你", true);
  assert.ok(r.length >= 5 && r.length <= 6, JSON.stringify(r));
});
test("打了标点、又拿空格隔开两整句的：空格当句号切（她 2026-11-25 截图）", () => {
  assert.deepEqual(splitLongBubble("你这一句，说得我心里都熨帖了 刚从兵部回来", true), ["你这一句，说得我心里都熨帖了", "刚从兵部回来"]);
  assert.deepEqual(splitLongBubble("身上还带着点寒气 正好被你这句话给捂热了 你这会儿在哪儿？", true), ["身上还带着点寒气", "正好被你这句话给捂热了", "你这会儿在哪儿？"]);
});
test("空格前是句末语气字：后面再短也另起一泡（2026-11-26 群友截图「转过来了 说吧」）", () => {
  const r = splitLongBubble("今天嘴这么甜，煤球听了都把耳朵转过来了 说吧", true);
  assert.equal(r[r.length - 1], "说吧");
  assert.ok(!r.some(x => /了说吧/.test(x)));
  assert.deepEqual(splitLongBubble("拍得我 眼睛都快花了", true), ["拍得我 眼睛都快花了"]);
});
// 她 2026-11-28 截图：「…上午起不来晚安」——短句里句号隔开的、空格后面跟晚安的，单独一泡
{ const fs3 = require("fs"), vm3 = require("vm"), p3 = require("path");
  const c3 = { console, window: { addEventListener() {} }, navigator: { userAgent: "" }, document: { addEventListener() {} } };
  vm3.createContext(c3); try { vm3.runInContext(fs3.readFileSync(p3.join(__dirname, "..", "js", "engine.js"), "utf8"), c3); } catch (e) {}
  const sp = vm3.runInContext("splitLongBubble", c3), a3 = require("assert");
  a3.deepStrictEqual(JSON.parse(JSON.stringify(sp("明天记得下午再来找我，上午起不来。晚安"))), ["明天记得下午再来找我，上午起不来。", "晚安"]);
  a3.deepStrictEqual(JSON.parse(JSON.stringify(sp("明天记得下午再来找我，上午起不来 晚安"))), ["明天记得下午再来找我，上午起不来", "晚安"]);
  a3.deepStrictEqual(JSON.parse(JSON.stringify(sp("嗯。好吧"))), ["嗯。好吧"]);
  a3.deepStrictEqual(JSON.parse(JSON.stringify(sp("你先睡 我等会儿"))), ["你先睡 我等会儿"]); }

// 她 2026-12-17 截图：收尾递回去的那句「你呢」是另一句——只认空格、逗号隔开的；
//   贴着写的不切（2026-12-20「以为你要我舔你呢」被切开：靠动词表挡不全）
test("收尾反问「你呢」隔开了才另起一泡；贴着写的一律不动", () => {
  assert.deepEqual(splitLongBubble("只能裹被子里睡觉 你呢", true), ["只能裹被子里睡觉", "你呢"]);
  assert.deepEqual(splitLongBubble("只能裹被子里睡觉你呢", true), ["只能裹被子里睡觉你呢"]);
  assert.deepEqual(splitLongBubble("以为你要我舔你呢", true), ["以为你要我舔你呢"]);
  assert.deepEqual(splitLongBubble("没什么爱好，就打拳 你呢", true), ["没什么爱好，就打拳", "你呢"]);
  assert.deepEqual(splitLongBubble("下班了，你呢？", true), ["下班了", "你呢？"]);
  assert.deepEqual(splitLongBubble("今天累死了，那你呢", true), ["今天累死了", "那你呢"]);
  assert.deepEqual(splitLongBubble("我在想你呢", true), ["我在想你呢"]);
  assert.deepEqual(splitLongBubble("刚到家正等你呢", true), ["刚到家正等你呢"]);
  assert.deepEqual(splitLongBubble("那你呢", true), ["那你呢"]);
});
