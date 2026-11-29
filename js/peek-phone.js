// ============================================================
// 他翻你的手机（她 2026-10-01：「我是想跟看他玩一样边滑边有心声」，选的是 A——在【她真的 app】上播）
//
// 「看他玩」是看TA玩TA自己的手机；这儿反过来：她把手机递给TA，TA在【她这台真 app】上翻。
// 所以不另画一台假手机：屏幕真的跳到她的聊天、论坛、钱包那几页，一个触控圆点在上面点、滑，
// 心声浮在屏幕上——每个人 app 的布局、主题、内容本来就不一样，翻出来也就不一样。
//
// 点哪儿【照屏幕上的字找】：脚本里写「点『我』」「点『某个帖子标题』」，播放时在当前屏幕上
//   找写着这几个字的那一块，圆点挪过去再点下去。布局变了也照样找得到；找不到就跳过这一步，不硬点。
//
// ⚠️心声配额照「看他玩」那条规矩（phone-watch.js thoughtCapFor）：每点开一样东西一句，另给两句。
//   代码兜死，不靠提示词。
// ⚠️整个播放期间她点不了别的（透明遮罩），右上角「跳过」随时能停。
// ============================================================
(function () {
  "use strict";
  const STEP_CAP = 64;   // 翻透几个人的聊天要更多步（她 2026-10-02：「太短了」）
  const THOUGHT_FREE = 2;
  // 快进（她 2026-11-14 转群友「查手机很慢」）：×2 时每一下停顿都减半；选过的下次还是这个速度
  const speed = () => { try { return Number(window.__peekSpeed || localStorage.getItem("x_peekSpeed")) || 1; } catch (e) { return 1; } };
  const sleep = ms => new Promise(r => setTimeout(r, ms / speed()));
  const S = v => String(v == null ? "" : v);

  // 脚本收拾：认得的动作才留，心声按点开次数封顶。
  // hints：{ forum: [{title, anon}], diary: [title] }——她真有的帖子和日记标题（没看过的排前面），
  //   模型打开论坛／日记却没点进去的时候，代码替它点第一条（她 2026-10-01：「论坛这次也直接不点开帖子看了」）。
  function cleanScript(raw, allowApps, hints) {
    hints = hints || {};
    const list = Array.isArray(raw && raw.steps) ? raw.steps : (Array.isArray(raw) ? raw : []);
    const out = [];
    let opens = 0, thoughts = 0, at = "", skip = false;
    // 只查聊天，钱包／外卖／购物是顺藤摸瓜才去的（她 2026-10-02：「聊天记录里近期有转账再去看钱包，有外卖记录再去看外卖」）：
    //   hints.gate 是聊天里真翻得出线索的那几样，不在里面的那一趟连同它后面的动作一起不演
    const FOLLOW = ["wallet", "takeout", "shop"], gate = hints.gate || null;
    const names = (hints.who || []).map(S).filter(Boolean);
    // 认人先认一字不差的；对不上再认「互相包含」的，挑最接近的那个（群友 2026-11-27：两个名字相近，原来谁排前面就认成谁——想改自己的备注改到了别人头上）
    // 他自己的名字和备注（她手机里怎么存的他）也认：写的是自己，就是自己，不往名字相近的别人身上靠
    const selfNames = [].concat(hints.selfNames || [], hints.self || []).map(S).filter(Boolean);
    const isSelf = t => selfNames.indexOf(S(t).trim()) >= 0;
    const nameIn = t => { if (!t) return ""; if (names.indexOf(t) >= 0) return t; if (isSelf(t)) return t;
      if (t.length < 2) return "";
      const hit = names.filter(n => t.indexOf(n) >= 0 || n.indexOf(t) >= 0).sort((a, b) => Math.abs(a.length - t.length) - Math.abs(b.length - t.length));
      return hit[0] || ""; };
    let lockStep = null;   // 锁她手机（2026-11-24）：一趟最多一次，不管写在哪儿都挪到最后——翻完了才锁
    list.forEach(s => {
      if (!s) return;
      const d = S(s.do || s.action).trim();
      // 锁屏上留的话可以好几句，一句一张通知卡（她 2026-11-24）；老写法单个 text 也认
      if (d === "lock") { if (!lockStep) { const lines = (Array.isArray(s.lines) ? s.lines : [s.text]).map(x => S(x).replace(/[《》「」『』“”"]/g, "").trim().slice(0, 60)).filter(Boolean).slice(0, 6);
        lockStep = { do: "lock", lines, text: lines.join(" ") }; } return; }
      if (out.length >= STEP_CAP) return;
      if (d === "open") {
        const app = S(s.app).trim();
        // 进自己那一栏是 rename／pin 自己的事，不单独演一趟「打开自己的聊天」
        if (app === "chat" && isSelf(s.who)) { skip = true; return; }
        if (allowApps.indexOf(app) < 0) { skip = true; return; }          // 她藏起来的那几样，录像里也碰不到
        if (gate && FOLLOW.indexOf(app) >= 0 && gate.indexOf(app) < 0) { skip = true; return; }
        // 打开某人的聊天，那人得真在她的聊天列表里（群里 2026-10-21：他在朋友圈评论里看到一个名字，
        //   就去「翻和那人的聊天」，列表里根本没这个人，圆点停在空屏上不动）。认得出就换成列表上的写法，认不出这一段不演
        let who = S(s.who).trim().slice(0, 24);
        if (app === "chat" && who && hints.who) { const nm = nameIn(who); if (!nm) { skip = true; return; } who = nm; }
        skip = false; at = app;
        opens++; out.push({ do: "open", app, who });
        // open 自己带着一串心声（schema 里要求的）：边翻边想，一屏一句
        // 每句心声可以挂着他看到的那句原话（她 2026-11-26「先框出回的哪一句再给心里活动」）：{ at, t }——回放时先滑到那句、框住，再冒心声；
        //   挂了原话的不再空滑一屏（滑到哪儿由那句决定）。老写法纯字符串照旧
        (Array.isArray(s.thoughts) ? s.thoughts : []).slice(0, 4).forEach(t => { const o = t && typeof t === "object" ? t : null, text = clipThink(o ? (o.t || o.text || o.think) : t), q = seenQuote(o && (o.at || o.quote));
          if (!text) return;
          if (q && app === "chat") out.push({ do: "think", text, at: q });
          else out.push({ do: "scroll", dir: app === "chat" ? "up" : "down", n: 1, auto: true }, { do: "think", text }); });
        return;
      }
      // 被跳过的那一段里，真动手的那几步（改备注、置顶……）照留——它们不靠那一页
      if (skip && ["rename", "pin", "unpin", "unfriend", "block", "impersonate", "paycart", "unblockme"].indexOf(d) < 0) return;
      // 改备注、置顶、删好友这些有自己的一步，模型却常自己去「点设置、点备注」——屏幕上没有那些字，
      //   播出来就是圆点在空处划拉（她 2026-10-02）。这种点一律不演
      if (d === "tap" && /备注|置顶|删除|拉黑|设置|资料|更多|…|\.\.\./.test(S(s.text))) return;
      // 点下去会真动她东西的那几颗也不演（2026-10-26 查一遍）：线下顶上的「结束」、撤回、清空、退出登录、移除、解散、收桌——
      //   录像只是看，他真想动手的那几样都有自己的一步（改备注、删好友……），不靠点按钮
      if (d === "tap" && /结束|撤回|清空|退出|移除|解散|收桌|注销|重置/.test(S(s.text))) return;
      if (d === "tap") {
        // 模型常把标题连书名号一起抄过来，屏幕上没有那对符号就找不到
        const text = S(s.text).replace(/[《》「」『』“”"]/g, "").trim().slice(0, 30);
        // 在消息列表里「点某个人」＝打开和那人的聊天（不然退回列表那一下会掉回主屏，后面全对不上——她 2026-10-02）
        const nm = (at === "messages" || at === "chat") && nameIn(text);
        if (nm && allowApps.indexOf("chat") >= 0) { at = "chat"; opens++; out.push({ do: "open", app: "chat", who: nm }); return; }
        if (text) { opens++; out.push({ do: "tap", text }); }
      } else if (d === "scroll") {
        out.push({ do: "scroll", dir: s.dir === "up" ? "up" : "down", n: Math.max(1, Math.min(3, Number(s.n) || 1)) });
      } else if (d === "back") {
        // 消息列表就是最外面一层了，再退就出了 app——下一样会自己找过去，不用退
        if (at === "messages") return;
        if (at === "chat") at = "messages";
        out.push({ do: "back" });
      }
      else if (d === "pause") out.push({ do: "pause", ms: Math.max(400, Math.min(2500, Number(s.ms) || 900)) });
      // 真动手的那几样（她 2026-10-02）：置顶／取消置顶、删好友、拉黑、用她的名义回一句。各一趟最多一次
      else if (["pin", "unpin", "unfriend", "block", "impersonate"].indexOf(d) >= 0 && !out.some(x => x.do === d)) {
        const who = nameIn(S(s.who).trim()) || (d === "pin" ? "" : "");
        const text = S(s.text).replace(/[《》「」『』“”"]/g, "").trim().slice(0, 60);
        if (d === "pin") out.push({ do: "pin", who });                       // who 空＝把自己置顶
        else if (who && (d !== "impersonate" || text)) out.push(d === "impersonate" ? { do: d, who, text } : { do: d, who });
      }
      // 改她给TA的备注（她 2026-10-02：「给他权限进入自己聊天开一个假框改备注，然后真的能改」）：一趟最多一次
      // 替她付购物车（2026-10-22）：一趟最多一次，items 空＝全付
      // 把自己从她的黑名单里放出来（2026-10-22）：一趟最多一次；她没拉黑他，app 那头不生效
      else if (d === "unblockme" && !out.some(x => x.do === "unblockme")) out.push({ do: "unblockme" });
      // 得先点开过购物、看见购物车，才付得了（她 2026-11-28「他不看怎么知道我的购物车有啥」）
      else if (d === "paycart" && !out.some(x => x.do === "paycart") && out.some(x => x.do === "open" && x.app === "shop")) {
        out.push({ do: "paycart", items: (Array.isArray(s.items) ? s.items : []).map(x => S(x).replace(/[《》「」『』“”"]/g, "").trim().slice(0, 30)).filter(Boolean).slice(0, 12) });
      }
      else if (d === "rename" && !out.some(x => x.do === "rename")) {
        const text = S(s.text).replace(/[《》「」『』“”"]/g, "").trim().slice(0, 16);
        if (text) out.push({ do: "rename", text });
      }
      else if (d === "think") {
        const text = clipThink(s.text), q = at === "chat" ? seenQuote(s.at || s.quote) : "";
        if (text) out.push(q ? { do: "think", text, at: q } : { do: "think", text });
      }
    });
    if (lockStep) out.push(lockStep);
    // 退出来才想的那一句挪回退出之前（她 2026-10-01：「第二句钱包想法是会退出了钱包才想的」）
    for (let i = 1; i < out.length; i++) {
      if (out[i].do === "think" && out[i - 1].do === "back") { const b = out[i - 1]; out[i - 1] = out[i]; out[i] = b; }
    }
    const cap = Math.max(6, opens * 3 + THOUGHT_FREE);   // 一个聊天能想好几句：边翻边想（她 2026-10-02：「还是太稀疏了」）
    const kept = out.filter(s => s.do !== "think" || (++thoughts <= cap));
    const nextReal = i => { let j = i + 1; while (j < kept.length && (kept[j].do === "think" || kept[j].do === "pause")) j++; return j < kept.length ? kept[j] : null; };
    const fq = (hints.forum || []).slice(), dq = (hints.diary || []).slice();
    const res = [];
    // 帖子点开要一路滑到评论区（她 2026-10-01：「论坛也还是只是看正文不看评论区」）
    const POST_READ = () => [{ do: "scroll", dir: "down", n: 2, auto: true }, { do: "pause", ms: 900 }, { do: "scroll", dir: "down", n: 3, auto: true }];
    let cur = "", wentUp = false;
    // 查手机先查聊天（她 2026-10-01）：第一个打开的不是聊天／消息列表，就先补一眼消息列表
    const firstOpen = kept.find(x => x.do === "open");
    if (firstOpen && firstOpen.app !== "chat" && firstOpen.app !== "messages" && allowApps.indexOf("messages") >= 0)
      kept.splice(kept.indexOf(firstOpen), 0, { do: "open", app: "messages", auto: true }, { do: "scroll", dir: "down", n: 2, auto: true }, { do: "pause", ms: 900 });
    for (let i = 0; i < kept.length; i++) {
      const s = kept[i];
      if (s.do === "open") { cur = s.app; wentUp = false; }
      // 聊天一打开就停在最底下（最新那条），往下滑是空滑——还没往上翻过的「往下」一律改成往上
      //   （她 2026-10-01：「有时候还是不滑动聊天就进到下面的聊天框了」）
      if (s.do === "scroll" && cur === "chat") { if (s.dir === "down" && !wentUp) s.dir = "up"; if (s.dir === "up") wentUp = true; }
      res.push(s);
      const nx = nextReal(i);
      // 打开论坛／日记却没点进具体那一条：替它点一条（匿名发的也在她的「我」里，不用绕）
      if (s.do === "open" && s.app === "forum" && !(nx && nx.do === "tap") && fq.length) {
        const p = fq.shift();
        res.push({ do: "tap", text: S(p.title).slice(0, 30), auto: true }, ...POST_READ());
        continue;
      }
      if (s.do === "open" && s.app === "diary" && !(nx && nx.do === "tap") && dq.length) {
        res.push({ do: "tap", text: S(dq.shift()).slice(0, 30), auto: true }, { do: "scroll", dir: "down", n: 2, auto: true });
        continue;
      }
      // 点开就要往下读（她 2026-10-01：「看信息不会下划」「不会看聊天记录整体」）：
      //   聊天停在最新那条，往【上】翻才是在读，翻两回、中间停一下；列表、帖子、日记往【下】滑。
      const opened = (s.do === "open" && (s.app === "chat" || s.app === "messages" || s.app === "forum" || s.app === "diary")) || s.do === "tap";
      if (!opened || (nx && nx.do === "scroll")) continue;
      if (s.do === "open" && s.app === "chat") res.push({ do: "scroll", dir: "up", n: 3, auto: true }, { do: "pause", ms: 900 }, { do: "scroll", dir: "up", n: 3, auto: true });
      else if (s.do === "tap" && cur === "forum") res.push(...POST_READ());
      else res.push({ do: "scroll", dir: "down", n: 2, auto: true });
    }
    // 同一个聊天被开了两回、前一回一句没想：模型常先写一遍「打开、滑、退」，再写一遍带心声的——
    //   播出来就是打开看一遍不吭声、退出去、再打开同一个才开始想（她 2026-10-02）。安静的那一回删掉
    const segs = [];
    res.forEach(s => { if (s.do === "open" || !segs.length) segs.push([]); segs[segs.length - 1].push(s); });
    const key = g => g[0].do === "open" ? g[0].app + "|" + (g[0].who || "") : "";
    return [].concat(...segs.filter((g, i) => !(key(g) && !g[0].auto && !g.some(x => x.do === "think") && segs.slice(i + 1).some(h => key(h) === key(g)))));
  }

  // 主屏上每个 app 在哪儿（她 2026-10-01：「能不能做在主屏幕滑动翻找这些 app 的动画」）。
  //   dock 上那几个按字找（只看屏幕下面那一截）；组件、图标按 data-appkey 找；
  //   在文件夹里的，查 x_homeFolders 是哪个文件夹，先点开文件夹再点它。钱包不在主屏上，直接打开。
  // 信息页会记着上次停在哪个底栏（翻过钱包就停在「我」），所以找人之前先点回「聊天」
  // 论坛点开先去底栏「我」（她发过的帖在那儿）；日记点开先翻到她自己那本（她 2026-10-01：「日记和论坛也就点进去页面也没深入」）
  const HOME_SPOT = { chat: { dock: "信息", path: [{ text: "聊天", exact: true, minTopK: 0.8, optional: true }] },
    // 消息列表本身也是一处能看的（她 2026-10-01：「看到我对别人的备注、几点聊的、最后一句是啥」）
    messages: { dock: "信息", path: [{ text: "聊天", exact: true, minTopK: 0.8, optional: true }] },
    moments: { dock: "信息", path: [{ text: "朋友圈", exact: true, optional: true }] },
    forum: { dock: "论坛", path: [{ text: "我", exact: true, minTopK: 0.8, optional: true }] },
    diary: { dock: "日记", path: [{ call: "diaryMine" }] },
    memo: { key: "w_memo" }, listen: { key: "w_music" }, shop: { key: "shop", path: [{ text: "我的", exact: true, minTopK: 0.8, optional: true }] },
    takeout: { key: "takeout", path: [{ text: "订单", exact: true, minTopK: 0.8, optional: true }] },
    // ↑购物先去底栏「我的」、外卖先去底栏「订单」——买过什么在那儿，首页只是货架（她 2026-10-01：「购物没点到我的页面就开始说话了」）
    // 钱包不在主屏上：信息 → 底栏「我」→「我的钱包」（她 2026-10-01：「钱包页面找不到直接点进来的」）
    wallet: { dock: "信息", path: [{ text: "我", exact: true, minTopK: 0.8 }, { text: "我的钱包" }] } };
  function folderOf(key) {
    let f = {}; try { f = JSON.parse(localStorage.getItem("x_homeFolders") || "{}") || {}; } catch (e) {}
    const ids = Object.keys(f);
    for (let i = 0; i < ids.length; i++) if ((f[ids[i]].keys || []).indexOf(key) >= 0) return ids[i];
    return null;
  }
  // 当前屏幕上写着这几个字、而且看得见的那一块（取最小的那块，免得点到整页外壳）
  function findByText(text, minTop, exact) {
    const vw = window.innerWidth, vh = window.innerHeight;
    let best = null, bestArea = Infinity;
    const all = document.querySelectorAll("#root button, #root a, #root [role=button], #root span, #root div");
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      if (el.closest("[data-peek-overlay]")) continue;
      const tx = (el.textContent || "").trim();
      if (!tx || tx.indexOf(text) < 0 || tx.length > text.length + 60) continue;
      if (exact && tx !== text) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      if (minTop && r.top < minTop) continue;
      const area = r.width * r.height;
      if (area < bestArea) { best = el; bestArea = area; }
    }
    return best;
  }
  // 心声挂的那句原话在聊天里是哪个气泡：不管在不在屏幕里都找（要先滑过去）。整句找不到，退一步拿头、尾各一截再找
  function findSaid(quote) {
    const norm = x => S(x).replace(/\s+/g, "");
    const want = norm(quote);
    if (!want) return null;
    const tries = [want].concat(want.length > 10 ? [want.slice(0, 8), want.slice(-8)] : []);
    const bubbles = document.querySelectorAll('#root [data-wk="bubble"]');
    for (const all of [bubbles, document.querySelectorAll("#root p, #root span, #root div")]) for (const w of tries) {
      let best = null, bestLen = Infinity;
      for (let i = 0; i < all.length; i++) {
        const el = all[i];
        if (el.closest("[data-peek-overlay]")) continue;
        const tx = norm(el.textContent);
        if (!tx || tx.indexOf(w) < 0 || tx.length > Math.max(w.length * 4, w.length + 160)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) continue;
        if (tx.length < bestLen) { best = el; bestLen = tx.length; }
      }
      if (best) return best;
    }
    return null;
  }
  // 圆点底下那个能滚的；没有就挑屏幕上最大的那个能滚的
  function findScroller(x, y) {
    // ⚠️遮罩盖在最上面，elementFromPoint 只会拿到遮罩自己——要往下数第一个不是遮罩的
    let el = (document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)]).find(e => e && !e.closest("[data-peek-overlay]")) || null;
    while (el && el !== document.body) {
      if (!el.closest("[data-peek-overlay]")) {
        const st = getComputedStyle(el);
        if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 20) return el;
      }
      el = el.parentElement;
    }
    let best = null, bestH = 0;
    document.querySelectorAll("#root *").forEach(e => {
      if (e.scrollHeight > e.clientHeight + 20) {
        const st = getComputedStyle(e);
        if (/(auto|scroll)/.test(st.overflowY) && e.clientHeight > bestH) { best = e; bestH = e.clientHeight; }
      }
    });
    return best;
  }
  function animScroll(el, delta, ms) {
    return new Promise(res => {
      const from = el.scrollTop, t0 = performance.now();
      const step = now => {
        const k = Math.min(1, (now - t0) / ms);
        el.scrollTop = from + delta * (1 - Math.pow(1 - k, 3));
        if (k < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }

  // props: charName, avatarChar, script(null＝还在想), goHome(), onOpen(app, who)（主屏找不到时直接打开）, onBack(), onDone(thoughts)
  // 心声别从半句里切断（她 2026-10-29 截图：「一个随」「Tu te」）：给到 160 字，超了就退到最后一个句末标点
  // 心声挂的那句原话：去掉引号、说话人前缀，留够认得出来的一小截
  function seenQuote(raw) {
    let q = S(raw).replace(/[《》「」『』“”"]/g, "").replace(/^\s*[^：:\s]{1,12}[：:]\s*/, "").replace(/\s+/g, " ").trim();
    return q.length >= 2 ? q.slice(0, 40) : "";
  }
  function clipThink(raw) {
    const t = S(raw).trim();
    if (t.length <= 160) return t;
    const cut = t.slice(0, 160), m = cut.match(/^[\s\S]*[。！？!?…~～）)」』]/);
    return (m && m[0].length >= 40 ? m[0] : cut) + (m && m[0].length >= 40 ? "" : "…");
  }
  // 他翻的时候打开过的底部单子（往期记录这种）：换去别处、看完的时候替他收起来（她 2026-10-29「开了往期记录这个不会关掉」）
  function closeSheets() { try { document.querySelectorAll("[data-sheet-close]").forEach(b => { try { b.click(); } catch (e) {} }); } catch (e) {} }
  function PeekPlayer(props) {
    const h = React.createElement, t = (typeof useTheme === "function" ? useTheme() : {}) || {};
    const [dot, setDot] = React.useState({ x: window.innerWidth / 2, y: window.innerHeight * 0.62, down: false });
    const [thought, setThought] = React.useState("");
    const [hi, setHi] = React.useState(null);   // 心声对着的那句：一圈框（屏幕坐标）
    const [caption, setCaption] = React.useState("接过了你的手机…");
    const [spd, setSpd] = React.useState(speed);
    // 等他想好怎么翻的那一段（她 2026-11-14 转群友「查手机很慢」）：说一句在干嘛、过了几秒，看得出没卡住
    const [waitS, setWaitS] = React.useState(0);
    React.useEffect(() => { if (props.script) return; const t0 = Date.now(); setWaitS(0); const iv = setInterval(() => setWaitS(Math.round((Date.now() - t0) / 1000)), 1000); return () => clearInterval(iv); }, [!!props.script]);
    const [renameBox, setRenameBox] = React.useState(null);   // { old, typed }：改备注那个假框
    const stopRef = React.useRef(false);
    const doneRef = React.useRef(false);
    const logRef = React.useRef([]);
    const openViaHomeLast = React.useRef("");
    const tapEl = async el => {
      const r = el.getBoundingClientRect();
      setDot({ x: r.left + r.width / 2, y: r.top + r.height / 2, down: false });
      await sleep(650);
      setDot(d => ({ ...d, down: true })); await sleep(160);
      try { el.click(); } catch (e) {}
      setDot(d => ({ ...d, down: false }));
    };
    // 只做按下去的样子、不真点：列表里按名字找到的那一行可能是群（旁观群名字里也带着人名），
    //   真点进去就翻成了群聊。人对上以后交给外面按 id 直接打开那个单聊（她 2026-10-02：「把旁观群剔除掉」）
    // 先把列表滑到那一行露出来再点（她 2026-10-02：「还是不会翻到要看的消息才点开，直接随便点点就开了」）
    const scrollTo = async el => {
      // ⚠️原来露出来的判定是屏幕 22%~78%，最上面那一行（自己、置顶的）永远「没露出来」，
      //   于是往上空滑六下（她 2026-10-02：「把自己置顶的时候也空划了」）。现在：大致在屏幕里就算；
      //   滑的是这一行自己所在的那个滚动容器；滑了没动就停
      let sc = el.parentElement;
      while (sc && sc !== document.body && !(sc.scrollHeight > sc.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
      if (!sc || sc === document.body) return;
      for (let k = 0; k < 6; k++) {
        const r = el.getBoundingClientRect(), lo = window.innerHeight * 0.1, hi = window.innerHeight * 0.85;
        if (r.top >= lo && r.bottom <= hi) return;
        const before = sc.scrollTop;
        const dy = Math.max(-sc.clientHeight * 0.55, Math.min(sc.clientHeight * 0.55, (r.top + r.height / 2) - window.innerHeight / 2));
        setDot({ x: window.innerWidth * 0.55, y: dy > 0 ? window.innerHeight * 0.7 : window.innerHeight * 0.35, down: true }); await sleep(200);
        setDot({ x: window.innerWidth * 0.55, y: dy > 0 ? window.innerHeight * 0.35 : window.innerHeight * 0.7, down: true });
        try { sc.scrollBy({ top: dy, behavior: "smooth" }); } catch (e) { sc.scrollTop += dy; }
        await sleep(650); setDot(d => ({ ...d, down: false })); await sleep(250);
        if (Math.abs(sc.scrollTop - before) < 2) return;   // 到头了，不再空滑
      }
    };
    // 按 id 找列表里那一行（她 2026-10-02：「点击聊天还是对不上实际对话框」——按名字找字，
    //   会找到别人那一行的最后一句里提到的名字、或者群名里带着的人名）；找不到再退回按字找
    const findRow = who => {
      const id = props.idOf ? props.idOf(who) : null;
      const el = id != null ? document.querySelector('#root [data-chatid="' + String(id).replace(/"/g, "") + '"]') : null;
      return el || findByText(who);
    };
    const pressOnly = async el => {
      const r = el.getBoundingClientRect();
      setDot({ x: r.left + r.width / 2, y: r.top + r.height / 2, down: false }); await sleep(650);
      setDot(d => ({ ...d, down: true })); await sleep(160); setDot(d => ({ ...d, down: false }));
    };
    const swipe = async dir => {
      const y = window.innerHeight * 0.45, a = window.innerWidth * 0.78, b = window.innerWidth * 0.22;
      setDot({ x: dir > 0 ? a : b, y, down: true }); await sleep(260);
      setDot({ x: dir > 0 ? b : a, y, down: true });
      window.__homeNav.go(window.__homeNav.page() + dir);
      await sleep(520); setDot(d => ({ ...d, down: false })); await sleep(250);
    };
    // 回主屏 → 一页页滑过去找 → 点开（文件夹里的先点开文件夹）。哪一步找不到就回 false，外面直接打开兜底
    const lastAppRef = openViaHomeLast;
    const openViaHome = async (app, who) => {
      const spot = HOME_SPOT[app];
      if (!spot || !props.goHome) return false;
      // 人已经在「信息」里了（刚翻完聊天、列表或钱包），下一样还在信息里：不回主屏，退回信息再点
      //   （她 2026-10-01：「看完一条退出信息然后再进再点开」「刚看完消息就直接点我-钱包过来」）
      const IN_MSG = ["chat", "messages", "wallet"];
      //   信息里那几样一律直接进「信息」并切好底栏，不回主屏（她 2026-10-02：上次停在别的底栏，点进去不是消息列表，后面全对不上）
      if (IN_MSG.indexOf(app) >= 0 && props.toMessages) {
        const inMsg = IN_MSG.indexOf(lastAppRef.current) >= 0;
        setCaption(app === "wallet" ? "点开「我」，找钱包" : app === "chat" && who ? (inMsg ? "退回聊天列表，找" : "打开信息，找") + who : "打开消息列表");
        props.toMessages(app === "wallet" ? "me" : "chats"); await sleep(800);
        for (const step of (spot.path || [])) {
          if (app === "wallet" && step.text === "我") continue;          // 底栏已经切到「我」了
          const n = findByText(step.text, step.minTopK ? window.innerHeight * step.minTopK : 0, !!step.exact);
          if (!n) { if (step.optional) continue; return false; }
          await tapEl(n); await sleep(800);
        }
        if (app === "chat" && who) { const n = findRow(who); if (n) { await scrollTo(n); await pressOnly(n); } return false; }
        return true;
      }
      setCaption("回到主屏，找" + (props.labelOf ? props.labelOf(app, "") : app));
      props.goHome(); await sleep(900);
      let el = null, inner = null;
      if (spot.dock) el = findByText(spot.dock, window.innerHeight * 0.72);
      else {
        el = document.querySelector('#root [data-appkey="' + spot.key + '"]');
        if (!el) { const fid = folderOf(spot.key); if (fid) { el = document.querySelector('#root [data-appkey="' + fid + '"]'); inner = spot.key; } }
      }
      if (!el) return false;
      let guard = 0;
      while (window.__homeNav && guard++ < 6) {
        const r = el.getBoundingClientRect();
        if (r.left >= 0 && r.right <= window.innerWidth) break;
        await swipe(r.left < 0 ? -1 : 1);
      }
      // 组件（w_ 开头）外壳本身不接点击，点它里面那颗按钮
      //   ⚠️不能拿 querySelector("button") 去点：备忘录组件里第一颗是勾待办的框、一起听里是播放键——
      //   点下去会真改她的东西（她 2026-10-01：「备忘录评论也错位了」——那一下没进备忘录，人还停在主屏上）。
      //   组件只做个按下去的样子，然后交给外面直接打开。
      if (/^w_/.test(spot.key || "")) {
        const r = el.getBoundingClientRect();
        setDot({ x: r.left + r.width / 2, y: r.top + r.height / 2, down: false }); await sleep(650);
        setDot(d => ({ ...d, down: true })); await sleep(160); setDot(d => ({ ...d, down: false }));
        return false;
      }
      await tapEl(el);
      if (inner) {
        await sleep(750);
        const it = document.querySelector('#root [data-appkey="' + inner + '"]');
        if (!it) return false;
        await tapEl(it);
      }
      await sleep(950);
      // 点完还停在主屏＝没点开（主屏上才有 data-appkey）：交给外面直接打开
      if (document.querySelector("#root [data-appkey]")) return false;
      // 还要再点几下才到的（钱包：信息 →「我」→「我的钱包」）
      for (const step of (spot.path || [])) {
        if (step.call === "diaryMine") {
          if (window.__diaryNav && window.__diaryNav.openMine) { window.__diaryNav.openMine(); await sleep(900); }
          continue;
        }
        const n = findByText(step.text, step.minTopK ? window.innerHeight * step.minTopK : 0, !!step.exact);
        if (!n) { if (step.optional) continue; return false; }
        await tapEl(n); await sleep(900);
      }
      if (app === "chat" && who) { const n = findRow(who); if (n) { await scrollTo(n); await pressOnly(n); } return false; }
      return true;
    };
    const finish = () => { if (doneRef.current) return; doneRef.current = true; stopRef.current = true; closeSheets(); props.onDone && props.onDone(logRef.current.slice()); };

    React.useEffect(() => {
      if (!props.script) return;
      let alive = true;
      (async () => {
        const steps = props.script;
        if (!steps.length) { finish(); return; }
        for (let i = 0; i < steps.length; i++) {
          if (!alive || stopRef.current) return;
          const s = steps[i];
          if (s.do === "open") {
            closeSheets();
            let ok = false;
            try { ok = await openViaHome(s.app, s.who); } catch (e) { ok = false; }
            openViaHomeLast.current = s.app;
            if (!alive || stopRef.current) return;
            setCaption("在翻：" + (props.labelOf ? props.labelOf(s.app, s.who) : s.app));
            if (!ok) { props.onOpen && props.onOpen(s.app, s.who); await sleep(1100);
              // 直接打开的也要照样点到底栏那一格（购物「我的」、外卖「订单」……）——
              //   她 2026-10-01：「购物和外卖还是不到我的页面就看了」：主屏没点成走了这条兜底，路径就丢了
              const sp = HOME_SPOT[s.app];
              if (sp && sp.key && sp.path) for (const st of sp.path) { const n = st.text && findByText(st.text, st.minTopK ? window.innerHeight * st.minTopK : 0, !!st.exact); if (n) { await tapEl(n); await sleep(800); } }
            }
          } else if (s.do === "tap") {
            const el = findByText(s.text, s.bottom ? window.innerHeight * 0.8 : 0, !!s.exact);
            if (!el) continue;                                  // 找不到就不硬点
            const r = el.getBoundingClientRect();
            setDot({ x: r.left + r.width / 2, y: r.top + r.height / 2, down: false });
            await sleep(650);
            setDot(d => ({ ...d, down: true })); await sleep(160);
            try { el.click(); } catch (e) {}
            setDot(d => ({ ...d, down: false }));
            await sleep(900);
          } else if (s.do === "scroll") {
            const sc = findScroller(window.innerWidth / 2, window.innerHeight / 2);
            if (!sc) { await sleep(400); continue; }
            const amt = sc.clientHeight * 0.55 * s.n * (s.dir === "up" ? -1 : 1);
            const y0 = window.innerHeight * 0.7, y1 = window.innerHeight * 0.35;
            setDot({ x: window.innerWidth * 0.55, y: s.dir === "up" ? y1 : y0, down: true });
            await sleep(200);
            setDot({ x: window.innerWidth * 0.55, y: s.dir === "up" ? y0 : y1, down: true });
            await animScroll(sc, amt, 700 + 250 * s.n);
            setDot(d => ({ ...d, down: false }));
            await sleep(500);
          } else if (s.do === "back") {
            closeSheets();
            props.onBack && props.onBack();
            await sleep(800);
          } else if (s.do === "pause") {
            await sleep(s.ms);
          } else if (s.do === "paycart") {
            setCaption("在替你付购物车");
            setRenameBox({ title: "购物车 · 结算", typed: s.items && s.items.length ? s.items.join("、") : "全部", ok: "付款", noCaret: true }); await sleep(1600);
            setRenameBox(null);
            props.onEffect && props.onEffect(s); await sleep(900);
          } else if (s.do === "lock") {
            setCaption("把你的手机锁上了");
            setRenameBox({ title: "锁屏", typed: (s.lines && s.lines.length ? s.lines.join(" / ") : s.text) || "••••", ok: "锁定", noCaret: true }); await sleep(1600);
            setRenameBox(null);
            props.onEffect && props.onEffect(s); await sleep(900);
          } else if (s.do === "unblockme") {
            setCaption("在把自己从黑名单里放出来");
            setRenameBox({ title: "黑名单", typed: "移出 · " + (props.selfName || "自己"), ok: "确定", noCaret: true }); await sleep(1500);
            setRenameBox(null);
            props.onEffect && props.onEffect(s); await sleep(900);
          } else if (["pin", "unpin", "unfriend", "block", "impersonate"].indexOf(s.do) >= 0) {
            const nm = s.who || "自己";
            if (s.do === "pin" || s.do === "unpin") {
              setCaption(s.do === "pin" ? "把" + (s.who ? "「" + s.who + "」" : "自己") + "置顶了" : "把「" + nm + "」取消置顶");
              if (props.toMessages) { props.toMessages("chats"); await sleep(800); }
              const row = s.who ? findRow(s.who) : (props.idOf ? findRow(props.selfName || "") : findByText(props.selfName || ""));
              if (row) { await scrollTo(row); await pressOnly(row); }
              // 长按出来的那个小菜单，看得见点了什么
              setRenameBox({ title: (s.who || "自己"), typed: s.do === "pin" ? "置顶聊天" : "取消置顶", ok: "确定", noCaret: true }); await sleep(1300); setRenameBox(null);
              props.onEffect && props.onEffect(s); await sleep(900);
            } else if (s.do === "impersonate") {
              if (props.onOpen) { props.onOpen("chat", s.who); await sleep(1000); }
              setCaption("在用你的名义给「" + s.who + "」回消息");
              for (let k = 1; k <= s.text.length; k++) { if (!alive || stopRef.current) return; setRenameBox({ title: "发给「" + s.who + "」", typed: s.text.slice(0, k), ok: "发送" }); await sleep(130); }
              await sleep(700); setRenameBox(null);
              props.onEffect && props.onEffect(s); await sleep(1200);
            } else {
              if (props.onOpen) { props.onOpen("chat", s.who); await sleep(1000); }
              setCaption(s.do === "unfriend" ? "删掉了「" + s.who + "」" : "拉黑了「" + s.who + "」");
              setRenameBox({ title: s.do === "unfriend" ? "删除联系人" : "加入黑名单", typed: "「" + s.who + "」", ok: s.do === "unfriend" ? "删除" : "确定" }); await sleep(1500);
              setRenameBox(null);
              props.onEffect && props.onEffect(s); await sleep(1000);
            }
          } else if (s.do === "rename") {
            // 进自己那一栏，开一个「设置备注」的框，一个字一个字删掉旧的、打上新的，按「完成」——真的改
            if (props.openSelf) { setCaption("点开了自己那一栏"); props.openSelf(); await sleep(1000); }
            const old = props.selfRemark ? props.selfRemark() : "";
            setCaption("在改你给他的备注");
            setRenameBox({ old, typed: old }); await sleep(700);
            for (let k = old.length; k >= 0; k--) { if (!alive || stopRef.current) return; setRenameBox({ old, typed: old.slice(0, k) }); await sleep(90); }
            for (let k = 1; k <= s.text.length; k++) { if (!alive || stopRef.current) return; setRenameBox({ old, typed: s.text.slice(0, k) }); await sleep(170); }
            await sleep(700);
            setRenameBox(null);
            props.onRename && props.onRename(s.text, old);
            logRef.current.renamed = s.text;
            await sleep(600);
          } else if (s.do === "think") {
            logRef.current.push(s.text);
            // 挂着原话的：先滑到那一句、框住，停一下再冒心声；找不到那句就照旧往上滑一屏再想
            if (s.at) {
              let el = findSaid(s.at);
              if (el) {
                let sc = el.parentElement;
                while (sc && sc !== document.body && !(sc.scrollHeight > sc.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
                const r0 = el.getBoundingClientRect(), dy = (r0.top + r0.height / 2) - window.innerHeight * 0.42;
                if (sc && sc !== document.body && Math.abs(dy) > 40) {
                  setDot({ x: window.innerWidth * 0.55, y: dy > 0 ? window.innerHeight * 0.7 : window.innerHeight * 0.35, down: true });
                  await animScroll(sc, dy, Math.min(1600, 600 + Math.abs(dy) * 0.6));
                  setDot(d => ({ ...d, down: false }));
                }
                await sleep(250);
                const r = el.getBoundingClientRect();
                setHi({ x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 });
                await sleep(900);
              } else {
                const sc = findScroller(window.innerWidth / 2, window.innerHeight / 2);
                if (sc) await animScroll(sc, -sc.clientHeight * 0.55, 800);
              }
            }
            setThought(s.text);
            await sleep(1800 + Math.min(2400, s.text.length * 90));
            setThought(""); setHi(null);
            await sleep(250);
          }
        }
        if (alive) finish();
      })();
      return () => { alive = false; };
    }, [props.script]);

    const ink = t.ink || "#222", bg2 = t.bg2 || "#fff";
    return h("div", { "data-peek-overlay": "1", style: { position: "fixed", inset: 0, zIndex: 9990, background: "transparent" },
        onClickCapture: e => { if (!e.target.closest("[data-peek-skip]")) { e.stopPropagation(); e.preventDefault(); } } },
      hi ? h("div", { "data-wk": "peeksaidbox", style: { position: "absolute", left: hi.x, top: hi.y, width: hi.w, height: hi.h, border: "2.5px solid " + (t.ink || "#222"), borderRadius: 12, boxShadow: "0 0 0 3px rgba(255,255,255,.7)", pointerEvents: "none", transition: "all .2s" } }) : null,
      // 顶上那一行：谁在翻、在翻什么
      h("div", { style: { position: "absolute", left: 12, right: 136, top: "calc(env(safe-area-inset-top, 0px) + 10px)", display: "flex", alignItems: "center", gap: 8,
          padding: "7px 12px", borderRadius: 999, background: "rgba(20,20,20,.62)", color: "#fff", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" } },
        props.avatarChar && typeof Avatar === "function" ? h(Avatar, { character: props.avatarChar, size: 22, radius: 11 }) : null,
        h("span", { style: { fontSize: "calc(12.5px * var(--app-fs, 1))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, (props.charName || "TA") + " " + caption)),
      h("button", { "data-peek-skip": "1", "data-wk": "peekspeed", onClick: () => { const n = spd >= 2 ? 1 : 2; window.__peekSpeed = n; try { localStorage.setItem("x_peekSpeed", String(n)); } catch (e) {} setSpd(n); },
          style: { position: "absolute", right: 76, top: "calc(env(safe-area-inset-top, 0px) + 8px)", minHeight: 36, padding: "0 12px", borderRadius: 999, background: spd >= 2 ? "rgba(255,255,255,.85)" : "rgba(20,20,20,.62)", color: spd >= 2 ? "#222" : "#fff", fontSize: "calc(12.5px * var(--app-fs, 1))" } }, spd >= 2 ? "×2" : "×1"),
      h("button", { "data-peek-skip": "1", onClick: finish, style: { position: "absolute", right: 12, top: "calc(env(safe-area-inset-top, 0px) + 8px)", minHeight: 36, padding: "0 14px",
          borderRadius: 999, background: "rgba(20,20,20,.62)", color: "#fff", fontSize: "calc(12.5px * var(--app-fs, 1))" } }, "跳过"),
      !props.script && props.waitStage ? h("div", { "data-wk": "peekwait", style: { position: "absolute", left: 24, right: 24, top: "42%", padding: "16px 18px", borderRadius: 16, background: "rgba(20,20,20,.72)", color: "#fff", textAlign: "center",
          backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.7, pointerEvents: "none" } },
        props.waitStage === "daily" ? "先照你的人设编几个你生活里的人…" : (props.charName || "TA") + " 拿着你的手机，正在想从哪儿翻起…",
        h("div", { style: { fontSize: "calc(11.5px * var(--app-fs, 1))", opacity: .7, marginTop: 4 } }, (waitS ? "已经 " + waitS + " 秒 · " : "") + "手机里东西多、勾得多会久一点，想好了就开始翻")) : null,
      // 触控圆点
      props.script ? h("div", { style: { position: "absolute", left: dot.x - 17, top: dot.y - 17, width: 34, height: 34, borderRadius: 999,
          background: dot.down ? "rgba(255,255,255,.72)" : "rgba(255,255,255,.45)", border: "2px solid rgba(0,0,0,.35)",
          boxShadow: "0 2px 10px rgba(0,0,0,.25)", transform: dot.down ? "scale(.82)" : "scale(1)",
          transition: "left .55s cubic-bezier(.3,.7,.3,1), top .55s cubic-bezier(.3,.7,.3,1), transform .15s", pointerEvents: "none" } }) : null,
      // 改备注的假框：照「设置备注」那种样子，居中一张卡
      renameBox ? h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,.28)", pointerEvents: "none" } },
        h("div", { "data-wk": "block", style: { width: 280, borderRadius: 16, background: bg2, color: ink, padding: "16px 16px 12px", boxShadow: "0 12px 32px rgba(0,0,0,.28)" } },
          h("div", { style: { fontSize: "calc(15px * var(--app-fs, 1))", fontWeight: 600, textAlign: "center", marginBottom: 12 } }, (typeof transShow === "function" ? transShow(renameBox.title || "设置备注") : renameBox.title || "设置备注")),
          h("div", { style: { minHeight: 40, borderRadius: 10, border: "1px solid rgba(0,0,0,.18)", padding: "9px 12px", fontSize: "calc(15px * var(--app-fs, 1))" } }, renameBox.typed, renameBox.noCaret ? null : h("span", { style: { opacity: .6 } }, "｜")),
          h("div", { style: { marginTop: 12, textAlign: "right", fontSize: "calc(14px * var(--app-fs, 1))", opacity: .8 } }, (typeof transShow === "function" ? transShow(renameBox.ok || "完成") : renameBox.ok || "完成")))) : null,
      // 心声：浮在屏幕下半，第一人称一句
      thought ? h("div", { style: { position: "absolute", left: 20, right: 20, bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)", display: "flex", justifyContent: "center", pointerEvents: "none" } },
        h("div", { style: { maxWidth: 320, padding: "10px 14px", borderRadius: 14, background: bg2, color: ink, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.6,
            boxShadow: "0 8px 24px rgba(0,0,0,.22)", fontStyle: "italic", animation: "wkpop .26s cubic-bezier(.2,1.5,.4,1) both" } }, "（" + thought + "）")) : null);
  }

  // 她的「日常联系人」：编出来的人没有真聊天页，录像点开时摆这一页（只读），TA看到的就是这几句。
  //   顶栏走公共 Head（mobile-ui-layout），盖在 app 上、垫在录像那层透明遮罩下面
  function PeekDailyChat({ person, onBack }) {
    const h = React.createElement, t = (typeof useTheme === "function" ? useTheme() : {}) || {};
    const FB = typeof F_BODY !== "undefined" ? F_BODY : "inherit";
    const p = person || {}, ls = Array.isArray(p.lines) ? p.lines : [];
    const head = typeof Head === "function" ? h(Head, { zh: S(p.name) || "聊天", onBack: onBack }) : null;
    return h("div", { "data-wk": "peekdaily", className: "flex flex-col", style: { position: "fixed", inset: 0, zIndex: 9980, background: t.bg || "#f4f1ec" } },
      head,
      h("div", { className: "flex-1", style: { overflowY: "auto", padding: "14px 14px 40px" } },
        p.rel ? h("div", { style: { textAlign: "center", fontFamily: FB, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, margin: "0 0 12px" } }, S(p.rel)) : null,
        ls.map((l, i) => {
          const me = !!(l && l.me);
          return h("div", { key: i, className: "flex " + (me ? "justify-end" : "justify-start"), style: { margin: "0 0 8px" } },
            h("div", { "data-wk": "peekdailybubble", "data-me": me ? "1" : "0", style: { maxWidth: "76%", padding: "8px 12px", borderRadius: 14, fontFamily: FB, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.6,
              background: me ? (t.ink || "#333") : (t.bg2 || "#fff"), color: me ? (t.bg2 || "#fff") : (t.ink || "#333"), border: me ? "none" : "1px solid " + (t.line || "#ddd") } },
              S(l && l.text)));
        })));
  }
  window.PeekPhone = { PeekPlayer, PeekDailyChat, cleanScript, findByText, STEP_CAP };
})();
