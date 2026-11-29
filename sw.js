// ========== ARCHIVE Service Worker ==========
// v2（2026-07-19 她到家问「断网能不能打开」）：锁屏通知 + 离线壳缓存。
// 缓存策略专门绕开「旧版本粘住」老坑：
//   · 导航（index.html）＝网络优先——在线永远拿最新版，断网才退回缓存副本；
//   · 带 ?v= 的资源＝缓存优先——版本号即指纹，同 URL 内容永不变，缓存天然不脏；
//     换版本时 URL 变了自然重新拉，旧版本条目就地清理（同路径不同 ?v= 删旧留新）。
// 断网能干什么：翻聊天/记忆库/图库/记账/日历（全在本机）；callAI 和云同步仍需网。
const SW_VERSION = "archive-sw-v8";
const SHELL_CACHE = "archive-shell-" + SW_VERSION;

// 安装即接管，激活即控制所有页面（不等下次刷新）
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  // 清掉旧命名的缓存（SW_VERSION 升级时整柜换新）
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith("archive-shell-") && k !== SHELL_CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()));

// ===== 离线壳缓存 =====
const CACHEABLE_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"]; // 字体也缓（跨域 opaque 可存）
// ⚠️托管方（CF Pages / GitHub Pages）对【不存在的路径】不返回 404，而是把首页
//   原样发回来：200 + text/html。于是「文件漏发了」在网络层看起来跟「拿到了」一样。
//   这一层缓存又是【缓存优先】的，res.ok 为真就 put——坏响应被按同一个 ?v= 存住，
//   之后每次都命中它，换多少次服务器都不会好（2026-10-05 绒绒小镇就是这么卡住的：
//   漏发的那几个 .mjs/.json 被缓存成了首页 HTML，模块一解析就炸）。
//   所以：资源路径拿到 html＝兜底页，既不许存，命中了也要当没命中并就地删掉。
const ASSET_EXT = /\.(m?js|json|glb|gltf|css|png|jpe?g|webp|svg|woff2?|ttf|mp3|wav|ogg|mp4)$/i;
function looksLikeFallback(url, res) {
  try {
    if (!res || !ASSET_EXT.test(url.pathname)) return false;
    return /text\/html/i.test(res.headers.get("content-type") || "");
  } catch (e) { return false; }
}
function isVersionedAsset(url) {
  return url.origin === self.location.origin && /[?&]v=/.test(url.search);
}
function isStaticSameOrigin(url) {
  // webp 是 v61.43 补的：秋秋的头像和图标是 webp（同一张画 png 要 80KB、webp 只要 15KB）。
  // 不写进来的话它俩每次都走网络，离线时秋秋就是两个空框。
  return url.origin === self.location.origin && (/\.(js|css|png|webp|json|ico)$/.test(url.pathname) || (/\/(?:apps\/(?:fairy-garden|train|pets)|art\/(?:pet-career|pet-house|train-carriage))\//.test(url.pathname) && /\.(mjs|glb)$/.test(url.pathname)));
}
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Main shell and embedded app documents have distinct offline entries.
  const scope = new URL("./", self.location.href);
  const mainDocument = url.pathname === scope.pathname || url.pathname === new URL("index.html", scope).pathname;
  const navigationKey = mainDocument ? "__index__" : "__page__:" + url.origin + url.pathname;
  // 导航：主壳＝「旧版先进、新版后台下齐再换」（2026-11-21 她要的）；子页面照旧网络优先。
  //   开机慢的病根不是 index.html，是它后面那 7 块 bundle：网慢时每次重开都从头下，
  //   永远下不完。所以——
  //   · 拿到新 index：它点名的 ?v= 文件【全在缓存里】→ 直接用新版（秒开）；
  //   · 有缺的、且手上有一份完整的旧 index → 先用旧版开门，后台把缺的一块块下进缓存，
  //     全下齐了才把新 index 换进来；下次打开就是新版，而且还是秒开。
  //     中途被杀也不白下：已下好的块留着，下次接着补。
  //   · 没有旧 index（第一次装、按过「清掉离线缓存」）→ 照旧直接用新版。
  //   · 断网/超时 → 用缓存那份。
  //   GitHub Pages（家里）和 CF（公共版）一样不认 ?v=，同一套逻辑两边通用（v89.987 网页版实测）。
  //   ⚠️缓存里的 __index__ 永远是「点名文件全齐」的那一份，旧版开门不会缺块。
  //   ⚠️后台下新块时【不清】同路径旧版本：旧 index 还要用它们；换 index 那一刻才清。
  //     （CF 不认 ?v=，旧 URL 一旦被删再去网上拿，拿回来的是新内容——新旧混跑，必须防。）
  if (req.mode === "navigate") {
    if (!mainDocument) {
      event.respondWith((async () => {
        try {
          const fresh = await fetch(req, { cache: "no-store" });
          const cache = await caches.open(SHELL_CACHE);
          if (fresh.ok) await cache.put(navigationKey, fresh.clone());
          return fresh;
        } catch (e) {
          const cached = await caches.match(navigationKey);
          if (cached) return cached;
          throw e;
        }
      })());
      return;
    }
    event.respondWith(serveShell(event, req));
    return;
  }

  // 版本化资源/静态文件/字体：缓存优先
  const cacheable = isVersionedAsset(url) || isStaticSameOrigin(url) || CACHEABLE_HOSTS.includes(url.host);
  if (!cacheable) return; // supabase/API 等一律不碰，直连网络
  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const hit = await cache.match(req);
    if (hit && !looksLikeFallback(url, hit)) return hit;
    if (hit) { try { await cache.delete(req); } catch (e) {} }   // 存住的是兜底页：清掉，这一次重新去拿
    const res = await fetch(req);
    if (res && (res.ok || res.type === "opaque") && !looksLikeFallback(url, res)) {
      cache.put(req, res.clone());
      // 同路径旧版本就地清理（防 ?v= 逐版累积吃存储）
      // ⚠️缓存里那份 index 还点着名的旧版本不许删（2026-11-21 群友「旧标签页点 app 白屏」）：
      //   更新前就开着的标签页还在跑旧版，它点进大页面时要按旧 ?v= 现拿那几份延后加载的代码；
      //   缓存里删了就去网上拿，而 CF 不认 ?v=，拿回来的是新版内容——新代码塞进旧页面，执行到一半炸，
      //   再点一次就是「Identifier 'NOTIFY_ROW' has already been declared」，整页白。
      if (isVersionedAsset(url)) {
        const keep = await keptAssets(cache);
        const keys = await cache.keys();
        keys.forEach(k => {
          try {
            const ku = new URL(k.url);
            if (ku.origin === url.origin && ku.pathname === url.pathname && ku.search !== url.search && !keep.has(ku.href)) cache.delete(k);
          } catch (e) {}
        });
      }
    }
    return res;
  })());
});

// ===== 主壳：旧版先进、新版后台下 =====
// 开机就要的那几块（<script src> / <link href>）。
// ⚠️前面那个 \s 是要紧的：没有它，`data-src="…"` 也会被当成开机就要的块
//   （`data-src="` 的结尾正好是 `src="`）。那样一来 60 多个【点进那个功能才加载】的文件
//   也被算进「这一代壳齐没齐」，后台要先把十几兆全下完才肯换新版——网慢的人永远下不完，
//   于是壳一直停在某一天那一版（2026-11-29 群友：刷新一下只剩 27 号的更新日志）。
function shellAssets(html) {
  const out = new Set();
  const re = /\s(?:src|href)="([^"]+[?&]v=[^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    try {
      const u = new URL(m[1].replace(/&amp;/g, "&"), self.registration.scope);
      if (u.origin === self.location.origin) out.add(u.href);
    } catch (e) {}
  }
  return [...out];
}
// 延后加载的那几十个：点进那个功能才拿。不算进「齐没齐」、也不预先下，
// 但【不许清掉】——还在跑的旧壳点进那个功能时要按它自己那版的地址去拿。
function lazyAssets(html) {
  const out = new Set();
  const re = /data-src="([^"]+[?&]v=[^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    try {
      const u = new URL(m[1].replace(/&amp;/g, "&"), self.registration.scope);
      if (u.origin === self.location.origin) out.add(u.href);
    } catch (e) {}
  }
  return [...out];
}
async function missingAssets(cache, urls) {
  const miss = [];
  for (const u of urls) {
    const hit = await cache.match(u);
    if (!hit || looksLikeFallback(new URL(u), hit)) miss.push(u);
  }
  return miss;
}
let shellJob = null;   // 同一时刻只跑一份后台下载
async function installShell(html, headers, urls) {
  const cache = await caches.open(SHELL_CACHE);
  for (const u of await missingAssets(cache, urls)) {
    const res = await fetch(u, { cache: "no-store" });
    if (!res.ok || looksLikeFallback(new URL(u), res)) throw new Error("shell asset " + res.status + " " + u);
    await cache.put(u, res);
  }
  // ⚠️下完了先回头看一眼：线上还是这一版吗（2026-11-29 她转来「刷新后只能看到 27 号的更新日志」）？
  //   这一炉可能下了好几天。期间她开过的那几次用的是【当时最新】那份 html（缓存里没有完整旧壳时走的那条路），
  //   这时候再把这份下完的旧 html 装成 __index__，下次开机就拿它开门——看着就是版本往回退。
  //   线上已经换版 → 块留着（下一轮接着用），但不装；让下一轮冲着新的那版下。
  //   ⚠️只认【真的是 app 那一页】的回复：公共版门口那张敲门页也是 200 + 一整张网页，
  //     把它当成「换版了」的话，没进门的那几秒就能让所有人永远装不上新版。
  try {
    const now = await fetch(new URL("./", self.registration.scope).href, { cache: "no-store" });
    if (now.ok) { const t = await now.text(); if (t.includes("id=\"root\"") && t !== html) return false; }
  } catch (e) {}   // 拿不到就别拦着：断网时装上这一份也比没有强
  // 块全齐 → 换 index → 清掉同路径的更老版本。
  //   ⚠️上一代（被换下来的那份 index 点名的）留着：还开着的旧标签页要用它们，删了它就去网上拿到新内容。
  //   再上一代才清——每个文件最多留两份。
  const prevHtml = await (async () => { try { const r = await cache.match("__index__"); return r ? await r.text() : ""; } catch (e) { return ""; } })();
  await cache.put("__index__", new Response(html, { headers }));
  _kept = null;
  const keep = new Set(urls.concat(shellAssets(prevHtml), lazyAssets(html), lazyAssets(prevHtml)));
  const paths = new Set(urls.map(u => new URL(u).pathname));
  for (const k of await cache.keys()) {
    try {
      const ku = new URL(k.url);
      if (ku.origin === self.location.origin && paths.has(ku.pathname) && ku.search && !keep.has(ku.href)) await cache.delete(k);
    } catch (e) {}
  }
  // 新版已经躺在缓存里了，可开着的这一页还是旧的。不说一声的话，她得把 app 关掉重开才换。
  try {
    const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    cs.forEach(c => { try { c.postMessage({ type: "SHELL_READY" }); } catch (e) {} });
  } catch (e) {}
  return true;
}
// 缓存里那份 index 点名的文件（按 index 内容记一份，换 index 时清掉重算）
let _kept = null;
async function keptAssets(cache) {
  if (_kept) return _kept;
  try {
    const r = await cache.match("__index__");
    const h = r ? await r.text() : "";
    _kept = new Set(h ? shellAssets(h).concat(lazyAssets(h)) : []);
  }
  catch (e) { _kept = new Set(); }
  return _kept;
}
async function serveShell(event, req) {
  const cache = await caches.open(SHELL_CACHE);
  let cached = await cache.match("__index__");
  // ⚠️缓存里那份旧 index 点名的文件必须【全在】才拿它开门（2026-11-21 她：「换了新方法我也很容易有东西没拉下来」）：
  //   旧版 SW 不管块齐没齐都把 index 存下；手机也会自己清掉一部分缓存。缺了的那几份只能去网上按旧地址拿，
  //   拿不到（文件改名、删掉了）就是开机那张「有几个文件没加载进来」。有缺口的旧版不如直接用新版。
  if (cached) {
    try { if ((await missingAssets(cache, shellAssets(await cached.clone().text()))).length) cached = null; }
    catch (e) { cached = null; }
  }
  // ⚠️有旧版兜底时网络最多等 4 秒：拿不到就先用旧版开门，但【不掐断】这次请求——
  //   让它在后台接着拿完、接着下新版（2026-11-23：网慢的人每次都超 4 秒，以前一掐就永远下不到新版；
  //   新浏览器没旧版兜底不受限，所以「开新浏览器是最新的」）。
  const netP = fetch(req, { cache: "no-store" });
  let fresh;
  if (cached) {
    let timer = 0;
    const slow = new Promise(r => { timer = setTimeout(() => r(null), 4000); });
    try { fresh = await Promise.race([netP, slow]); }
    catch (e) { clearTimeout(timer); return cached; }
    clearTimeout(timer);
    if (!fresh) {
      event.waitUntil(netP.then(async late => {
        if (!late.ok || shellJob) return;
        const html = await late.text();
        shellJob = installShell(html, new Headers(late.headers), shellAssets(html))
          .catch(e => console.warn("[sw] 新版后台下载未完成，下次接着下", e))
          .finally(() => { shellJob = null; });
        await shellJob;
      }).catch(() => {}));
      return cached;
    }
  } else {
    fresh = await netP;
  }
  if (!fresh.ok) return cached || fresh;
  const html = await fresh.clone().text();
  const urls = shellAssets(html);
  const headers = new Headers(fresh.headers);
  const miss = await missingAssets(cache, urls);
  if (!miss.length || !cached) {
    // 新版块已齐（或第一次装没得选）：用新版；块没齐的话由页面自己按缓存优先去拉
    if (!miss.length) { await cache.put("__index__", new Response(html, { headers })); _kept = null; }
    else {
      // 已经用新版开了门：缓存里那份缺块的旧 index 立刻丢掉。不丢的话，后台补块时把它缺的那几份也补齐了
      //   （新旧共用的文件），下次开机它又「全齐」了，就拿它开门——版本往回退（2026-11-26 群友：上次还看得到 11-24，这次只到 11-23）
      try { await cache.delete("__index__"); } catch (e) {}
      _kept = null;
      event.waitUntil(installShell(html, headers, urls).catch(e => console.warn("[sw] 首装补块未完成", e)));
    }
    return new Response(html, { status: fresh.status, statusText: fresh.statusText, headers });
  }
  if (!shellJob) {
    shellJob = installShell(html, headers, urls)
      .catch(e => console.warn("[sw] 新版后台下载未完成，下次接着下", e))
      .finally(() => { shellJob = null; });
  }
  event.waitUntil(shellJob);
  return cached;
}

// ===== 页面发来「显示本地通知」的指令（纯前端，不依赖推送服务器）=====
// 这是 iOS PWA 也能弹锁屏通知的关键：页面 postMessage → SW showNotification。
self.addEventListener("message", (event) => {
  const d = event.data || {};
  if (d.type !== "SHOW_LOCAL_NOTIFICATION") return;
  event.waitUntil(self.registration.showNotification(d.title || "秋秋\u673a", {
    body: d.body || "",
    icon: d.icon || "icon-192.png",
    badge: "icon-192.png",
    tag: d.tag || ("archive-" + Date.now()),
    renotify: !!d.tag,
    // groupId：群聊/旁观群那一路（v66.20，她 2026-09-09 要的）。点开要能直接落进那个群，
    // 所以它得跟 charId 一样一路传到底：这儿存进 data、下面 notificationclick 再取出来。
    data: { charId: d.charId || "", groupId: d.groupId || "", screen: d.screen || "", roomId: d.roomId || "main" },
    vibrate: [80, 40, 80],
    requireInteraction: false,
  }));
});

// ===== 远程推送（若将来接了推送服务器才会走到；纯前端用不到）=====
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data && event.data.text() }; }
  event.waitUntil(self.registration.showNotification(d.title || "ARCHIVE", {
    body: d.body || "",
    icon: d.icon || "icon-192.png",
    badge: "icon-192.png",
    tag: d.tag || "archive-push",
    data: { charId: d.charId || "", screen: d.screen || "" },
    vibrate: [80, 40, 80],
  }));
});

// ===== 点通知：聚焦已开的窗口并让它打开对应聊天，否则开新窗口 =====
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const charId = (event.notification.data && event.notification.data.charId) || "";
  const groupId = (event.notification.data && event.notification.data.groupId) || "";
  const screen = (event.notification.data && event.notification.data.screen) || "";
  const roomId = (event.notification.data && event.notification.data.roomId) || "main";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const c of clients) {
        if (c.url.startsWith(self.registration.scope)) {
          return c.focus().then(() => c.postMessage({ type: "OPEN_FROM_NOTIF", charId, groupId, screen, roomId }));
        }
      }
      const url = new URL(self.registration.scope);
      if (charId) url.searchParams.set("notifChar", charId);
      if (groupId) url.searchParams.set("notifGroup", groupId);
      if (screen) url.searchParams.set("notifScreen", screen);
      url.searchParams.set("notifRoom", roomId);
      return self.clients.openWindow(url.href);
    })
  );
});
