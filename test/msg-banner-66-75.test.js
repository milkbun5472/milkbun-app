// App 内消息提醒（她 2026-09-11）：
// 「我发了消息然后退出聊天去别的玩法里玩，顶上也会有提醒，一个气泡出一条叠加在上面，
//   然后给这个搞个开关选择开不开。群聊单聊旁观群都要。然后和提醒一样过几秒就上翻消失，
//   点击也可以快速到达聊天界面」。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const ap = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const co = fs.readFileSync(path.join(root, "js", "components.js"), "utf8");
const sc = (fs.readFileSync(path.join(root, "js", "screens.js"), "utf8") + "\n" + fs.readFileSync(path.join(root, "js", "screens-ui.js"), "utf8"));

test("只挂在 bumpUnread 这一处：单聊、群聊、旁观群、线下冒泡全都从这儿过", () => {
  // ⚠️五个来处早就各自算过「来了新消息、而且她没在看这一屏」，在那五处各挂一次
  //   就是同一层规则活在五个地方（施工规则/one-public-mechanism.md）。
  // v75.86x 起多带一个 roomId（侧房来的那条，点了进那间房），还是只挂在这一处
  // 2026-11-20 频道通知等级：静音／只 @我 的频道先过 chNotifyCount 那一道闸，横幅还是只在这一处弹
  const bu = ap.slice(ap.indexOf("const bumpUnread = (id, k, roomId) => {"), ap.indexOf("const hideChat ="));
  assert.match(bu, /const _loud = !_ng \|\| chNotifyCount\(_ng, k, /, "没挂在 bumpUnread 上");
  assert.match(bu, /if \(_loud\) pushBanner\(id, k, roomId\);/, "没挂在 bumpUnread 上");
  assert.equal((ap.match(/pushBanner\(id, k, roomId\)/g) || []).length, 1, "横幅又在别处挂了第二次");
  const pb = ap.slice(ap.indexOf("const pushBanner = (id, count, roomId)"), ap.indexOf("// 未读小红点 +k"));
  assert.ok(pb.length > 400, "找不到 pushBanner");
  // 群和单聊各认各的那份消息；旁观群标出来（她本来就不在场）
  assert.match(pb, /groupChatsRef\.current/);
  assert.match(pb, /chatsRef\.current/);
  assert.match(pb, /spectate.*\?\s*"旁观"\s*:\s*"群"/);
  // 认不出是谁就不弹
  assert.match(pb, /if \(!g && !c\) return;/);
  // 开机补账本那一摞旧消息不许糊在顶上……
  assert.match(pb, /if \(Date\.now\(\) - bootAtRef\.current < 6000\) return;/);
  assert.match(pb, /if \(last && last\.ledgerKey && last\.ts && Date\.now\(\) - last\.ts > 300000\) return;/);
  // ……但【不许按消息自己的时刻判新旧】：约回和动念是故意把 ts 盖回过去的
  //   （她 2026-09-11：「有时候不触发，有时候又不显示」就是被这一句吞掉的）。
  assert.ok(pb.indexOf("Date.now() - last.ts > 120000") < 0,
    "又回到按 ts 判新旧了——约回/动念那类消息会被静静吞掉");
});

test("开关：默认开着，关了就一条都不弹", () => {
  assert.match(ap, /msgBanner: true\s+\/\/ App 内消息提醒/, "useState 里没有默认值");
  assert.match(ap, /setPrefs\(loadJSON\("x_prefs", \{[\s\S]{0,120}msgBanner: true/, "开机读存档时没给默认值");
  assert.match(ap, /if \(prefsRef\.current && prefsRef\.current\.msgBanner === false\) return;/,
    "关了还照弹");
  assert.match(sc, /"App 内消息提醒"/, "设置里没有这颗开关");
  assert.match(sc, /on: p\.msgBanner !== false,\s*\n\s*onChange: v => save\(\{ \.\.\.p, msgBanner: v \}\)/);
  assert.match(sc, /" · 顶上提醒 " \+ onOff\(p\.msgBanner !== false\)/, "设置首页那行没报它的状态");
});

test("过几秒自己往上翻走，不用她动手", () => {
  assert.match(ap, /const BANNER_MS = 4200;/);
  assert.match(ap, /setBanners\(p => p\.map\(x => x\.key === b\.key \? \{ \.\.\.x, leaving: true \} : x\)\), BANNER_MS\)/,
    "没有【先标上要走了】那一步，出场动画放不出来");
  assert.match(ap, /setBanners\(p => p\.filter\(x => x\.key !== b\.key\)\), BANNER_MS \+ BANNER_OUT_MS\)/);
  assert.match(co, /@keyframes msgb-out\{from\{opacity:1;transform:none\}to\{opacity:0;transform:translateY\(-18px\)\}\}/,
    "翻上去那一下不是往上翻");
  // 组件拆了之后定时器要清，不然它还往没了的 state 里写
  assert.match(ap, /bannerTimers\.current\.forEach\(clearTimeout\)/);
});

test("点一下直接到那条聊天，走的是现成那一处", () => {
  // ⚠️主屏「捎来的字条」本来就有一份一模一样的三行，现在合成 openChatById 一处。
  assert.match(ap, /const openChatById = \(id, type, roomId\) => \{/);
  assert.match(ap, /onOpenChat: openChatById,/, "主屏那份没搬过来，就成了两处各改各的");
  assert.ok(ap.indexOf('if (type === "group") { const g = groups.find(x => x.id === id); if (!g) return; setActiveGroup(g); clearUnread(id); setScreen("gthread"); return; }') < 0,
    "主屏那份旧的还留在原地");
  // 2026-10-18 起还有 App 来的横幅（小窝管理员的新消息）：点开去那个 App，聊天来的照旧走 openChatById
  assert.match(ap, /onOpen: b => \{ setBanners\(p => p\.filter\(x => x\.key !== b\.key\)\); if \(b\.type === "app"\) setScreen\(b\.app\); else openChatById\(b\.id, b\.type, b\.roomId\); \}/);
});

test("顶上那张卡跟来电横幅同一个形状，不另发明一种", () => {
  assert.ok(co.indexOf("function MsgBanners(") > 0);
  const mb = co.slice(co.indexOf("function MsgBanners("), co.indexOf("function Toggle("));
  assert.match(mb, /top: safeTop\(8\), left: 10, right: 10/, "安全区没照来电横幅那套");
  assert.match(mb, /ReactDOM\.createPortal/);
  assert.match(mb, /zIndex: APP_OVERLAY_LAYERS\.banner/);
  assert.match(co, /banner: 1220/, "层级没登记在那张表里");
  // ⚠️她 2026-09-11：「不是三个都显示，是像 notification 那样会 overlap 盖住上一条」。
  //   一摞、不是一列：新的压在最上面（z 最高），旧的垫在底下只露一道边。
  assert.match(mb, /\.slice\(0, 3\)/);
  assert.match(mb, /zIndex: 10 - i/);
  assert.match(mb, /transform: "translateY\(" \+ \(i \* 7 \+ dy\) \+ "px\) scale\(" \+ \(1 - i \* 0\.05\) \+ "\)"/);
  assert.match(mb, /i === 0 \? \{ position: "relative" \} : \{ position: "absolute", top: 0, left: 0, right: 0 \}/,
    "后面那几条没垫到同一处，就又成了并排三张卡");
  // 盖住的那几条点不到（点下去只会是最上面那条）
  assert.match(mb, /pointerEvents: i === 0 \? "auto" : "none"/);
  assert.match(mb, /h\(Avatar, \{ character: b\.who/, "没有头像，认不出是谁发的");
});

test("上划一下整摞都走：那一条连同压在它底下的", () => {
  // 她 2026-09-11：「能不能做可以自己上划去掉，不然自己等也太慢了」，
  // 接着纠正：「我要的是往上扫【全部截止到那一条】都划掉，不是一条一条划」。
  const mb = co.slice(co.indexOf("function MsgBanners("), co.indexOf("function Toggle("));
  assert.match(mb, /onTouchStart: i === 0 \?/, "只有最上面那条该接手指");
  assert.match(mb, /setDrag\(\{ key: b\.key, dy: Math\.min\(0, d\) \}\)/, "往下拽也跟着动了");
  assert.match(mb, /const gone = dy <= -GO;/);
  assert.match(mb, /if \(gone && onDismiss\) onDismiss\(b\)/);
  // 推到一半松手要弹回去：手指按着的时候不许有过渡，松开才有
  assert.match(mb, /transition: dragging \? "none" : "transform \.18s ease"/);
  // 划过去那一下不能算点开
  assert.match(mb, /onClick: \(\) => \{ if \(dy > -6 && onOpen\) onOpen\(b\); \}/);
  // 整摞一起跟着手指走，不是只有最上面那张在动
  assert.match(mb, /const dy = drag \? drag\.dy : 0;/, "还是只有最上面那条在动");
  // 松手：那一条连同压在它底下的（更早的）一起清掉
  assert.match(ap, /onDismiss: b => setBanners\(p => \{ const i = p\.findIndex\(x => x\.key === b\.key\); return i < 0 \? p : p\.slice\(0, i\); \}\)/,
    "还是一条一条删");
});
test("横幅卡住兜底：到点扫掉、拖动没收到松手也会复位", () => {
  const fs2 = require("fs"), a = fs2.readFileSync("js/app.js", "utf8"), c = fs2.readFileSync("js/components.js", "utf8");
  assert.ok(a.includes("b = { ...b, bornAt: Date.now() };") && a.includes("now - x.bornAt < BANNER_MS + BANNER_OUT_MS + 1500"));
  assert.ok(c.includes('window.addEventListener("touchend", end)') && c.includes("if (drag && drag.key !== topKey) setDrag(null);"));
});
