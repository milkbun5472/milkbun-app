// ============================================================
// 锁屏通知（PWA / Service Worker）
// 前端本地通知：页面 postMessage → sw.js showNotification。
// iOS 16.4+ 需先「添加到主屏」以独立 app 打开、并授权，才能收到锁屏通知。
// 页面仍能处理回复时可后台通知；系统冻结/回收页面后不保证送达，不做保活或补调模型。
// ============================================================
(function () {
  // 冷启动通知携带目标，等 App 的角色资料装好后再打开；不把目标写进永久存档。
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has("notifChar") || url.searchParams.has("notifGroup") || url.searchParams.has("notifScreen")) {
      window.__pendingNotif = { charId: url.searchParams.get("notifChar") || "", groupId: url.searchParams.get("notifGroup") || "", screen: url.searchParams.get("notifScreen") || "", roomId: url.searchParams.get("notifRoom") || "main" };
      ["notifChar", "notifGroup", "notifScreen", "notifRoom"].forEach(k => url.searchParams.delete(k));
      window.history.replaceState(window.history.state, "", url.href);
    }
  } catch (e) {}
  const LS_KEY = "x_notifEnabled";
  // ⚠️原生壳那座桥（她 2026-09-09：「不知道为啥现在我的 xcode 壳开不了锁屏通知」）。
  //   病根：**WKWebView 根本不暴露 Notification API**，下面 supported() 第一句
  //   "Notification" in window 在壳里恒为 false，于是那个开关点了永远打不开。
  //   iOS 上的 Web 通知只在 Safari 和「添加到主屏」的 PWA 里有，壳里没有。
  //   所以壳自己出这一层（tools/ios-shell 的 nativeNotify + UNUserNotificationCenter）；
  //   桥在就走桥，不在才回到 Web 那条老路——两条路对外是同一套 API，调用方一个字都不用改。
  const bridge = () => { try { return window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeNotify; } catch (e) { return null; } };
  const ask = async (payload) => { const h = bridge(); if (!h) return null; try { return await h.postMessage(payload); } catch (e) { return null; } };
  let _nativePerm = "default";   // 桥那头的授权状态；开机问一次，之后每次 enable 再刷新
  if (bridge()) ask({ action: "status" }).then(r => { if (r && r.permission) _nativePerm = r.permission; });

  const webSupported = () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
  const supported = () => !!bridge() || webSupported();
  // 壳里那句话得说人话（她 2026-09-10：「壳开不了通知宝宝」）。
  // 旧壳＝装着 nativeMedia 那座桥（v1 就有）、却没有 nativeNotify（v66.22 才加）。
  // 这时候弹「此设备/浏览器不支持通知」是把她引到死路上：真正要做的是在 Xcode 里重 build 一次。
  const oldShell = () => { try { return !bridge() && !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeMedia); } catch (e) { return false; } };
  function whyUnsupported() {
    if (supported()) return "";
    return oldShell() ? "壳还是旧的：在 Xcode 里重新 build 一次就有通知了" : "此设备/浏览器不支持通知";
  }

  function permission() { return bridge() ? _nativePerm : (webSupported() ? Notification.permission : "unsupported"); }
  function isOn() {
    try {
      if (!supported()) return false;
      if (localStorage.getItem(LS_KEY) !== "1") return false;
      return bridge() ? _nativePerm === "granted" : Notification.permission === "granted";
    } catch (e) { return false; }
  }

  // 请求权限（必须由用户点击触发）。返回 Promise<'granted'|'denied'|'default'|'unsupported'>
  async function enable() {
    if (bridge()) {
      const r = await ask({ action: "permission" });
      _nativePerm = (r && r.permission) || "denied";
      if (_nativePerm === "granted") localStorage.setItem(LS_KEY, "1");
      return _nativePerm;
    }
    if (!webSupported()) return "unsupported";
    let perm = Notification.permission;
    if (perm !== "granted") { try { perm = await Notification.requestPermission(); } catch (e) { perm = Notification.permission; } }
    if (perm === "granted") localStorage.setItem(LS_KEY, "1");
    return perm;
  }
  function disable() { localStorage.setItem(LS_KEY, "0"); }


  // 通知上那张小头像（她 2026-12-05：「公共版和家里壳系统通知能不能显示角色头像」）。
  //   系统通知那一格只认【图片地址】，而头像在存档里多半是图库门牌（iv_）：
  //   门牌在 service worker 和原生壳里都读不到，blob: 地址也出不了这个页面。
  //   所以在页面这头就地读出来、缩成 128 见方的 data: 再递出去，两条路（SW / 壳）吃的是同一份。
  // ⚠️取图走 engine.js 的 _imgBlobOf：iv_／img_／data:／网址四种门牌只许有那一处认法。
  // ⚠️缩图不是省事是必须：原图动辄几百 KB，壳那条路要塞进一次 postMessage，整张递过去会噎住。
  //   是谁的头像：调用方递了 iconRef 就用它（群里说话的是成员）；没递就拿 charId 去问 app 那一处。
  const avatarRefOf = charId => { try { return (charId && window.__notifAvatarRef && window.__notifAvatarRef(charId)) || ""; } catch (e) { return ""; } };
  const ICON_PX = 128;
  const _iconCache = new Map();   // 门牌 → 小图 data:，一个会话里一张只做一次
  // 头像缩成小图（她 2026-12-16「后台通知显示角色头像也不行」）：
  //   ① 原来通知那一刻才去读图、缩图——切到后台的页面被系统压着，这一串常常做不完或者报错，就退成没头像；
  //     现在 app 开着的时候先把每个人的小图备好（warmIcons），后台那一下直接拿现成的。
  //   ② createImageBitmap 不行就退回 <img> 画到画布上。③ 失败的不记进缓存，下次还会再试。
  const _drawSquare = (src, w, h) => { const side = Math.min(w, h); const cv = document.createElement("canvas"); cv.width = cv.height = ICON_PX;
    cv.getContext("2d").drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, ICON_PX, ICON_PX); return cv.toDataURL("image/jpeg", 0.85); };
  async function iconDataUrl(ref) {
    if (!ref || typeof ref !== "string") return "";
    if (_iconCache.has(ref)) return _iconCache.get(ref);
    let out = "";
    try {
      const blob = typeof _imgBlobOf === "function" ? await _imgBlobOf(ref) : null;
      if (blob) {
        try { const bmp = await createImageBitmap(blob); out = _drawSquare(bmp, bmp.width, bmp.height); try { bmp.close(); } catch (e) {} }
        catch (e) {
          const url = URL.createObjectURL(blob);
          try { out = await new Promise((ok, no) => { const im = new Image(); im.onload = () => { try { ok(_drawSquare(im, im.naturalWidth, im.naturalHeight)); } catch (er) { no(er); } }; im.onerror = no; im.src = url; }); }
          finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
        }
      }
    } catch (e) { out = ""; }
    if (out) _iconCache.set(ref, out);
    return out;
  }
  // app 开着时把这些人的头像先缩好（只在开了通知时做，一张只做一次）
  async function warmIcons(refs) {
    if (!isOn()) return;
    for (const r of Array.from(new Set((refs || []).filter(x => typeof x === "string" && x)))) { if (!_iconCache.has(r)) { await iconDataUrl(r); await new Promise(ok => setTimeout(ok, 30)); } }
  }

  // 弹一条通知。onlyWhenHidden=true 时，页面在前台就不弹（默认 true，符合"切出去才提醒"）。
  async function push(opts) {
    opts = opts || {};
    if (!isOn()) return false;
    // 停写的那一份（另一个窗口顶下来的）不弹：它的东西不落盘，弹出去的话聊天里永远找不到
    if (window.__qqFrozen) return false;
    if (opts.onlyWhenHidden !== false && document.visibilityState === "visible") return false;
    const payload = {
      type: "SHOW_LOCAL_NOTIFICATION",
      title: opts.title || "秋秋\u673a",
      body: String(opts.body || "").slice(0, 280),
      icon: opts.icon || (await iconDataUrl(opts.iconRef || avatarRefOf(opts.charId))) || "icon-192.png",
      tag: opts.tag || "",
      charId: opts.charId || "",
      groupId: opts.groupId || "",
      screen: opts.screen || "",
      roomId: opts.roomId || "main",
    };
    // 壳里走原生那座桥；桥不在才回到 service worker 那条老路
    if (bridge()) { const r = await ask({ ...payload, action: "show" }); return !!(r && r.ok); }
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    try {
      if (sw) { sw.postMessage(payload); return true; }
      // 首次授权时注册可能已激活但还没有 controller，优先走移动端支持的注册通知。
      const reg = navigator.serviceWorker.getRegistration ? await navigator.serviceWorker.getRegistration() : null;
      if (!isOn() || (opts.onlyWhenHidden !== false && document.visibilityState === "visible")) return false;
      if (reg && reg.showNotification) {
        await reg.showNotification(payload.title, {
          body: payload.body, icon: payload.icon, tag: payload.tag,
          data: {charId: payload.charId, groupId: payload.groupId, screen: payload.screen, roomId: payload.roomId}
        });
        return true;
      }
      const n = new Notification(payload.title, { body: payload.body, icon: payload.icon, tag: payload.tag });
      n.onclick = function () { window.focus(); if (window.__openFromNotif) window.__openFromNotif(payload.charId, payload.screen, payload.roomId, payload.groupId); n.close(); };
      return true;
    } catch (e) { return false; }
  }

  // 每个已交付气泡一个稳定标识：不同气泡不覆盖，同一个气泡重报不堆重复通知。
  function chatBubble(opts) {
    return push({ ...opts, tag: "bubble-" + JSON.stringify([opts.chatKey, opts.turnId, opts.bubbleId]) });
  }
  // 群里那一条（v66.20，她 2026-09-09：「群聊和旁观群能不能也做锁屏通知」）。
  // ⚠️走的是同一个 chatBubble：tag 的形状一样（chatKey/turnId/bubbleId），
  //   所以「同一个气泡重报不堆重复」那条对群一样成立。差别只是多带一个 groupId。
  function groupBubble(opts) {
    return chatBubble({ ...opts, screen: "gthread" });
  }

  // 发一条测试通知（设置页「测试」按钮用；延迟一点方便切后台看锁屏效果）
  function test(delayMs) {
    if (!isOn()) return false;
    // 壳里交给系统去数（她 2026-09-23 测试通知发不出来）：网页的 setTimeout 一切后台就冻住，
    // 系统的计时器不会。给足 5 秒，够她按一下锁屏去看锁屏上那条。
    if (bridge()) {
      ask({ action: "show", delay: Math.max(5, Math.round((delayMs || 0) / 1000)), title: "秋秋\u673a · 通知测试",
        body: "这是一条测试通知。收到了就说明壳这头通了。", tag: "notif-test", charId: "", groupId: "", screen: "", roomId: "main" });
      return true;
    }
    setTimeout(() => {
      push({ title: "秋秋\u673a · 通知测试", body: "这是一条测试通知。实际后台送达取决于浏览器是否仍在运行。", tag: "notif-test", onlyWhenHidden: false });
    }, delayMs || 0);
    return true;
  }

  // 桌面上 app 图标右上角那个数字（她 2026-10-19：「app 外面也有红点」）。
  //   壳里走 nativeNotify 的 badge（tools/ios-shell，2026-10-19 加的：旧壳没有这一支，桥回 ok:false 就算了）；
  //   不在壳里、浏览器有 setAppBadge（装到主屏的 PWA）就用它。n=0 是清掉。没开通知时不挂（系统也不让）。
  async function badge(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    try {
      if (bridge()) { if (_nativePerm !== "granted") return false; const r = await ask({ action: "badge", count: n }); return !!(r && r.ok); }
      if (typeof navigator !== "undefined" && navigator.setAppBadge) { if (n) await navigator.setAppBadge(n); else await navigator.clearAppBadge(); return true; }
    } catch (e) {}
    return false;
  }

  // ============================================================
  // 到点才响的提醒：排给系统自己数，app 关着也会响。
  //
  // ⚠️这件事【只有原生壳做得到】。网页和主屏 PWA 那条路做不到：Web Notification
  //   必须有一个活着的页面才弹得出来，而「三天后提醒我」那一刻页面早就没了
  //   （Safari 没有 Notification Triggers）。所以那边安静跳过、返回 false，
  //   不假装成功——调用方拿到 false 就知道这台设备上只能靠开 app 时扫。
  //
  // 对外只有一个形状：**多退少补**。调用方不管增删改，只管声明「我这边该响的
  // 全部是这些」，剩下的交给这一层跟系统对账：名单里有、系统没有 → 排上；
  // 系统有、名单里没有 → 撤掉。删了提醒不会留幽灵通知，改了时间不会排两条。
  //   list: [{ id, at, title, body, charId, screen, roomId }]  at = 毫秒时间戳
  //
  // ⚠️iOS 一个 app 最多只排得下 64 条待发通知，超了【静默丢弃最后几条】。
  //   所以这里按时间排序、只交最近的 SCHED_MAX 条，剩下的留给下次对账时再补
  //   （那时近的已经响过、腾出位置了）。留的余量是给聊天气泡那条路用的。
  const SCHED_MAX = 48;
  const SCHED_PREFIX = "sched:";
  async function scheduleMany(list) {
    if (!bridge()) return false;              // 网页那条路排不了,如实说
    if (_nativePerm !== "granted") return false;
    const now = Date.now();
    const items = (Array.isArray(list) ? list : [])
      .map(x => ({
        id: SCHED_PREFIX + String((x && x.id) || ""),
        at: Number(x && x.at) || 0,
        title: String((x && x.title) || "").slice(0, 60),
        body: String((x && x.body) || "").slice(0, 160),
        charId: String((x && x.charId) || ""),
        screen: String((x && x.screen) || ""),
        roomId: String((x && x.roomId) || "main")
      }))
      .filter(x => x.id !== SCHED_PREFIX && x.at > now)   // 过去的不排
      .sort((a, b) => a.at - b.at)
      .slice(0, SCHED_MAX);
    const r = await ask({ action: "schedule", prefix: SCHED_PREFIX, items: items });
    return !!(r && r.ok);
  }
  // 系统手上现在还排着哪些（去掉前缀后的 id）。排不了的那条路返回空数组。
  async function scheduled() {
    if (!bridge()) return [];
    const r = await ask({ action: "scheduled", prefix: SCHED_PREFIX });
    const ids = (r && Array.isArray(r.ids)) ? r.ids : [];
    return ids.map(x => String(x).slice(SCHED_PREFIX.length));
  }
  // 这台设备排不排得了（给界面上那句小字用：排不了就别承诺「关着也会响」）
  function canSchedule() { return !!bridge(); }

  window.Notify = { supported, whyUnsupported, permission, isOn, enable, disable, push, warmIcons, iconDataUrl, chatBubble, groupBubble, test, badge, scheduleMany, scheduled, canSchedule };
})();
