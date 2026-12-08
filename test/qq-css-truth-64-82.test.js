// 她 2026-09-06（截图）：「秋秋这个能改 css 是假的，应用了也不改」。
//
// ⚠️病根不在写入那一头——applyOne/snippetEdit/ThemeStudio.commit 都是好的，
//   CSS 真的存进去了。问题是【存进去的那段 CSS 一条也匹配不到东西】：
//   模型自己发明了 `.theme-stylelab [data-page="stylelab"]` 这种选择器。
//   它会这么写，是因为秋秋的提示词里关于 theme 只有一句「text 是 CSS」——
//   没告诉它这三件事：
//     ① 这个 App 的样式几乎全是【内联 style】，不带 !important 等于没写；
//     ② 页面 CSS 会被系统【自动加作用域】，自己再加前缀就永远匹配不到；
//     ③ 埋了 data-wk 钩子的只有那几处，别处只能靠通用选择器硬压。
//
// v65.05：聊天页之外主屏也有了自己的一组挂点，于是「哪几页有哪些钩子」
//   收成一张表 WK_SCOPED——不许在旁边再并排开一对 WK_XXX / WK_XXX_PAGES。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const P = f => path.resolve(__dirname, "..", f);
const R = f => fs.readFileSync(P(f), "utf8");
const studio = R("js/theme-studio.js"), assistant = R("js/assistant.js");

test("钩子清单只有一份，秋秋引用它、不另抄一份", () => {
  assert.match(studio, /const WK_SCOPED = Object\.freeze\(\[/);
  assert.match(studio, /CSS_BUILTINS, WK_COMMON, WK_SCOPED,/, "没导出去，秋秋拿不到");
  assert.match(assistant, /const groups = ts\.WK_SCOPED \|\| \[\];/, "秋秋没引用那一份");
  assert.match(assistant, /fmt\(g\.hooks\)/, "秋秋没把专有那几组念出来");
  // ⚠️assistant 里不许再铺一份钩子名单
  const shown = assistant.split("\n").filter(l => !/^\s*(\/\/|\*)/.test(l)).join("\n");
  assert.ok(!/data-wk="chathead"[\s\S]{0,200}data-wk="bubble"/.test(shown), "秋秋里又抄了一份钩子表");
});

// ⚠️桩钉在【写它那一头】（stub-from-the-writer.md）：清单里每一个钩子，
//   都必须真的作为 data-wk 属性出现在源码里。谁哪天改了属性名或删了一个点，
//   这条当场红——不然秋秋会照着一张过期的地图写 CSS，而且照样不报错。
test("清单上的每个钩子，源码里都真的挂着", () => {
  // v75.040 起几十个模块文件都挂了自己的挂点（她 2026-10-08：「具体组件也要挂点」）——不再手抄文件名单，js/ 底下全读
  const src = fs.readdirSync(P("js")).filter(f => f.endsWith(".js")).map(f => R("js/" + f)).join("\n");
  // ⚠️只认【后面跟着一句中文说明】的那种行，别把 pages 里的 ["thread","gthread"] 也捞进来
  // ⚠️收在 TOKENS 之前：那张表长得一模一样（["bg","这一页的底色"]），但它是【八支色】不是挂点
  const blk = studio.slice(studio.indexOf("const WK_COMMON"), studio.indexOf("const TOKENS = Object.freeze(["));
  const names = [...blk.matchAll(/\["([a-z]+)", "[^"]*[\u4e00-\u9fa5]/g)].map(m => m[1]);
  assert.ok(names.length >= 30, "抠出来的钩子太少：" + names.length);
  assert.ok(!names.includes("thread") && !names.includes("gthread"), "把页名当成钩子捞进来了");
  // ⚠️三种挂法都算数：直接写 "data-wk": "x"、写在同一行的三元里（组件格 / 装饰格那种）、
  //   或者作为 wk 属性传给共用组件（GlassPane、IArrow 自己转成 data-wk）
  // 单引号写法（'data-wk':'x'，char-day-kitchen-ui 那种压缩写法）也算挂上了
  const boardKeys = [...src.matchAll(/useEngineBoard\(props, \{ C: [^,]+, key: "([a-z]+)"/g)].map(m => m[1]);
  const boardSufs = [...src.matchAll(/"data-wk": K \+ "([a-z]+)"/g)].map(m => m[1]);
  const boardHooks = new Set(boardKeys.flatMap(k => [k, ...boardSufs.map(x => k + x)]));
  // 第十三种：周刊的 h(PhotoActs, { …, wk: "wklycover" })——帮手自己拼出 wk+"acts" / wk+"save" / wk+"redraw"
  const photoActHooks = new Set([...src.matchAll(/h\(PhotoActs, \{[^\n]*?wk: "([a-z]+)"/g)].flatMap(m => ["acts", "save", "redraw"].map(x => m[1] + x)));
  // 第十四种：相机那三页（旅行／电影／世界）共用 camera-trip.js 的 makeUI({ page, card, btn })——
  //   帮手里写着 "data-wk": wk.page / wk.card / wk.btn，顶上那块是 wk.page.replace("page", "hero")
  const uiHooks = new Set([...src.matchAll(/makeUI\(\{ page: "([a-z]+)", card: "([a-z]+)", btn: "([a-z]+)" \}/g)].flatMap(m => [m[1], m[2], m[3], m[1].replace("page", "hero")]));
  // 第十五种：联机首页那几颗帮手——rowBtn(key, "nrhist", …)、guideFold(key, "nrsupaguide", …)（正文挂 wk + "body"）、
  //   墙上的 tap("撕掉", fn, "nrnotetear")、相机列表的 item(key, "tripitem", …)：都是把挂点当参数，帮手里写着 "data-wk": wk
  const foldHooks = new Set([...src.matchAll(/guideFold\("[a-z]+", "([a-z]+)"/g)].flatMap(m => [m[1], m[1] + "body"]));
  // 直接在 DOM 上挂的（camera-trip.js 的 box.setAttribute("data-wk", "camfixask")，挂在 body 上的那个询问框）也算
  const hung = n => new RegExp('"data-wk":[^\n]*"' + n + '"').test(src) || new RegExp("'data-wk':\\s*'" + n + "'").test(src) || src.indexOf('setAttribute("data-wk", "' + n + '")') >= 0
    || src.indexOf('wk: "' + n + '"') >= 0 || src.indexOf('wk="' + n + '"') >= 0
    // 第四种：当参数传给本页自己的小帮手，帮手里写着 "data-wk": wk（screens.js 的 actBtn("listensqreply", …)、row(…, "quietpro")）
    || new RegExp('(actBtn\\("|row\\([^\n]*, ")' + n + '"').test(src)
    // 第五种：照影的 pill(on, label, fn, "zyscenechip")——最后一个参数就是挂点，帮手里写着 "data-wk": wk || "zychip"。
    //   fn 可能是一整段多行回调（zygroupbtn 那颗），所以不按行找：按「pill( 开头、隔不远收在 , "x")」找
    || new RegExp('pill\\([\\s\\S]{0,1500}?, "' + n + '"\\)').test(src)
    // 第六种：论坛小红书的 xhsGrid(list, "fonotes")——第二个参数就是挂点，帮手里写着 "data-wk": wk || "foxhsgrid"
    || new RegExp('xhsGrid\\([^\n)]*, "' + n + '"\\)').test(src)
    // 第八种：贴表情面板的 chip(txt, on, onClick, "msgstickgroup") / btn(txt, onClick, "msgstickoff")
    //   ——最后一个参数就是挂点，帮手里写着 "data-wk": wk。onClick 可能是多行回调，所以不按行找
    || new RegExp('(chip|btn)\\([\\s\\S]{0,800}?, "' + n + '"[,)]').test(src)
    // 第七种：走子棋公共页（v76.772）写的是 "data-wk": K + "talk"，K 是 useEngineBoard 那一桌的 key（chess / xiangqi / jungle）
    // 第九种：邮票对局页（stamp-duel-ui.js）的 modeTile("duelmodeduel", …) 第一个参数、
    //   cardFilterBar(f, setF, "dueldispatchfilter", …) 第三个参数——帮手里写着 "data-wk": wk（或转给 StampShopFilters 的 wk）
    || new RegExp('modeTile\\("' + n + '"').test(src) || new RegExp('cardFilterBar\\([^\n)]*?, "' + n + '"').test(src)
    // 第十种：对局页「跟聊天连起来」那两颗开关 rowOf(c, "know", 标题, 说明, "duelchatlinkknow")——最后一个参数转给 sw 的 "data-wk"
    || new RegExp('rowOf\\(c, "[a-z]+", "[^"]*", "[^"]*", "' + n + '"\\)').test(src)
    // 第十一种：挂在根节点上的状态属性 setAttribute("data-lisa-moon", …)，CSS 写成 html[data-lisa-moon="3"]
    || src.indexOf('setAttribute("data-lisa-' + n + '"') >= 0
    // 第十二种：关系页的 relSwitch("relseenow", on, 标题, 说明, flip)——第一个参数就是挂点，帮手里写着 "data-wk": wk
    || new RegExp('relSwitch\\("' + n + '"').test(src)
    || photoActHooks.has(n)
    || boardHooks.has(n) || uiHooks.has(n) || foldHooks.has(n)
    || new RegExp('(rowBtn|item)\\([^,\n]+, "' + n + '"').test(src)
    || new RegExp('tap\\([\\s\\S]{0,300}?, "' + n + '"\\)').test(src);
  const missing = names.filter(n => !hung(n));
  assert.deepEqual(missing, [], "清单上有、源码里没挂：" + missing.join("、"));
});

test("每一页都有的那几个挂点，挂在【共用组件】上而不是一页一页补", () => {
  // ⚠️她 2026-09-06：「既然做了那就得让他是真的」。
  //   补法照 Avatar 那条已经写在源码里的教训：「挂点长在组件自己身上，不在调用点上」——
  //   一页一页去补是补不完的，补完也会漏下一页。
  assert.match(studio, /const WK_COMMON = Object\.freeze\(\[/);
  assert.match(studio, /CSS_BUILTINS, WK_COMMON, WK_SCOPED,/, "没导出去，秋秋拿不到");
  const comp = R("js/components.js");
  // Head 一处挂上 → 九十来页的顶栏一起有
  const head = comp.slice(comp.indexOf("function Head({"), comp.indexOf("function Sheet({"));
  assert.match(head, /"data-wk": "head"/, "顶栏整条没挂");
  assert.equal((head.match(/"data-wk": "headink"/g) || []).length, 3, "返回键/标题/右侧操作位都要挂");
  assert.match(head, /"data-wk": "headdim"/, "副标题那行没挂");
  assert.match(head, /IArrow, \{ size: 18, color: INK, wk: "headink" \}/, "返回箭头的描边也得能改");
  // 其余三个共用组件
  const sheet = comp.slice(comp.indexOf("function Sheet({"), comp.indexOf("function Toggle({"));
  assert.match(sheet, /"data-wk": "sheet"/, "半窗没挂（八十来处）");
  assert.match(comp.slice(comp.indexOf("function Eyebrow({"), comp.indexOf("function Empty({")), /"data-wk": "eyebrow"/);
  assert.match(comp.slice(comp.indexOf("function Empty({"), comp.indexOf("function Head({")), /"data-wk": "empty"/);
  // 页面最外那层底
  assert.match(R("js/app.js"), /"data-wk": "app",\n\s*className: "w-full flex flex-col relative overflow-hidden"/, "页面外壳没挂");
});

test("聊天页专有的那几个还在，内置皮肤也只给那两页", () => {
  assert.match(studio, /zh: "聊天页", pages: Object\.freeze\(\["thread", "gthread"\]\)/);
  // v74.617：消息页也有了自己的两套（LIST_SKINS），聊天那两页仍旧只给 CHAT_SKINS
  assert.match(studio, /const CSS_BUILTINS = \{ all: ALL_SKINS, thread: CHAT_SKINS, gthread: CHAT_SKINS, messages: LIST_SKINS \}/);
});

test("秋秋被告知了那三件事，而且被要求【说实话】而不是硬出一份改不动的 CSS", () => {
  const note = assistant.slice(assistant.indexOf("function themeCssNote"), assistant.indexOf("const SHAPE"));
  assert.ok(note.length > 300, "抠不出那一段");
  assert.match(note, /每一条声明都要带 !important/, "没说内联样式压不过");
  assert.match(note, /绝不要自己加 \.theme-xxx 或 \[data-page=\.\.\.\] 这类前缀/, "没说系统会自动加作用域");
  // ⚠️v65.09 起这一行不再说「每一页都有」：有些页面自己手写了顶栏和控件，
  //   那几个挂点在它身上压根不存在（文风台就是），说满了就是一张会骗人的地图。
  assert.match(note, /【共用件上的（顶栏/, "没说清这几个是挂在共用件上的");
  assert.ok(!/【每一页都有】/.test(note), "又说成「每一页都有」了——有些页自己手写，没有这些挂点");
  assert.match(note, /"  【只有" \+ g\.zh/, "没分清哪些是某几页专有的");
  assert.match(note, /别去猜别的类名/, "没挡住它自己发明选择器");
  assert.match(note, /没有单独的钩子/, "没说清做不到的是哪一类");
  assert.match(note, /先说实话/, "没要求它承认改不动");
  assert.match(note, /别硬出一份改不动的 CSS 糊弄过去/);
  assert.match(note, /fmt\(ts\.WK_COMMON\)/, "没把每页都有的那几个发过去");
  // 真的拼进了那段提示词，不是算了没人用（v55.95 那个形状）
  assert.match(assistant, /\+ \(pages \? "，或某一页：" \+ pages : ""\) \+ "）\\n" \+ themeCssNote\(focus, ctx && ctx\.page\)/, "算了没拼进去");
});

test("拿不到主题工作台时安静降级，别把整段提示词搞崩", () => {
  const note = assistant.slice(assistant.indexOf("function themeCssNote"), assistant.indexOf("const SHAPE"));
  assert.match(note, /if \(!ts \|\| !ts\.WK_COMMON\) return "";/);
});
