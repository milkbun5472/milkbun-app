// ============================================================
// cloud sync (Supabase) — 可选登录 + 访客模式
// 存档整坨当一行 jsonb 存云端；登录拉回、手动推送。
// 未登录时 app 照常纯本地运行（访客模式）。
// ============================================================
(function () {
  // 造物集（x_makerApps、x_mkHtml_… 这一家）只留在这台手机上，不上云：一份代码就能有几 MB，几个就把云存档撑爆（她 2026-12-23 拍板）。
  //   要带走的走「导出成文件」或「导出全部数据」。从云端恢复、退出登录都不许动本机这一家。
  const MAKER_KEY = (k) => typeof k === "string" && /^x_(mk[A-Z]|maker[A-Z])/.test(k);
  const makerKeysHere = () => { const s = new Set(); try { Object.keys(localStorage).forEach((k) => { if (MAKER_KEY(k)) s.add(k); }); } catch (e) {} try { if (window.__txtMirror) window.__txtMirror.forEach((v, k) => { if (v != null && MAKER_KEY(k)) s.add(k); }); } catch (e) {} return [...s]; };
  const SUPABASE_URL = "https://nposjnafsbikwfeoudbg.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5wb3NqbmFmc2Jpa3dmZW91ZGJnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMwMjY1MTgsImV4cCI6MjA5ODYwMjUxOH0.efs3N7b6Z8CU_1Hlg-S35dkQLP4cZw3IaQnmSc5D9RQ";
  // 旧 Supabase 只保留作一次性「换证」来源；数据读写权威已经切到 VPS。
  const VPS_SUPABASE_URL = "https://yanqiu-vps.tail542792.ts.net:8443";
  const VPS_SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzg3MDczODc3LCJleHAiOjE5NDQ3NTM4Nzd9.2kTgRLljhvgLXWojMi6opixszW1H2f3wKab-s2hE6Cc";
  const VPS_SESSION_MIGRATOR = VPS_SUPABASE_URL + "/migrate/v1/session";
  const VPS_SHADOW_MARK = "vps_session_shadow_v1";

  let client = null;
  let legacyClient = null;
  let vpsClient = null;
  let vpsSessionInFlight = null;
  let suspend = false; // apply() 期间挂起，避免写回触发反向 push
  let frozen = false;  // 云端恢复写回后锁死本地 x_ 写入：等重载期间，旧 React 状态再 saveJSON 也覆盖不了刚恢复的数据（防「恢复到一半」竞态）
  let pushTimer = null; // 防抖计时器
  let pushInFlight = null; // 同一时刻只许一份整包备份在路上，慢网时绝不叠发
  let pushAgain = false;   // 在途期间又有变化：收尾后只补最后一份
  const protectedSaveCache = new Map(); // 冻结回滚字段每账号/每页面只读一次，杜绝每次小改下载整行 saves
  const MARK = "cloud_pushed_at"; // 本机最后一次成功 push 的时间戳（无 x_ 前缀，不进存档）
  const STALE_GAP_MS = 24 * 3600 * 1000; // 云端比本机新出这么多 = 这台是过期设备，不许静默覆盖
  const PUSH_ERR = "cloud_push_err_v1";  // 上一次自动备份为什么没成（无 x_ 前缀，不进存档）
  // 上一次成功推上去的那一份【有多少个对话】（无 x_ 前缀，不进存档、不上云）。
  // 群友 2026-11-09：安卓把这个站点的 IndexedDB 整个回收了，localStorage 一个字没动——
  //   角色名单还在（小，外头有副本），每个人的聊天和整座图库一条不剩（大，只住 IndexedDB）。
  //   这台手机【有角色】，于是 localMeaningful() 放行、bootHadLocal 判「老设备、本地权威」，
  //   开机顺手 autoPush，就把这份只剩壳的存档盖到云上，而 saves 是一行 upsert、没有历史。
  //   「空的不许盖」只问有没有角色，「旧的不许盖新的」只问时间——【同一台机器、同一刻、
  //   整整一类东西不见了】这一种，两道闸都看不见。所以第三道按【类】问。
  const SHAPE_MARK = "cloud_save_shape_v1";
  // 数的是「有话的对话有几个」。键名与判法照【写存档那一段】来（engine.js txtWrite 的
  //   x_chat: / x_gchat:，内容是一串带 "role": 的消息），不照读的那一段编。
  const saveShape = dump => {
    let chats = 0;
    try {
      Object.keys(dump || {}).forEach(k => {
        if (k.indexOf("x_chat:") !== 0 && k.indexOf("x_gchat:") !== 0) return;
        if (String(dump[k] || "").indexOf('"role":') >= 0) chats++;
      });
    } catch (e) {}
    return { chats };
  };
  const lastShape = () => { try { return JSON.parse(localStorage.getItem(SHAPE_MARK) || "null"); } catch (e) { return null; } };
  const noteShape = shape => { try { localStorage.setItem(SHAPE_MARK, JSON.stringify(shape)); } catch (e) {} };
  // ⭐存档压缩（她 2026-12-12：「我的云端超 50mb 了存不进去」）：云端一次最多收 50 MB。
  //   整份超过 SAVE_PACK_OVER_MB 才压：没超的人存档一个字节不变，旧版本拉下来照样认得。
  //   压的时候【服务器那头直接读的键留明文】（下面这张表），其余键 gzip 后塞进一个 __qqz 字段；
  //   pull() 拉下来先解开，所以 app 里所有读存档的地方看到的都还是原样。
  //   ⚠️往 SAVE_PLAIN 加键随便加；减键之前先查 tools/、scripts/、supabase/functions/ 有没有人在读它。
  //   ⚠️整类归零闸（saveShape）量的是压之前那一份，别挪到压之后。
  const SAVE_PACK_OVER_MB = 40;
  const SAVE_PLAIN = new Set(["x_characters", "x_chatSettings", "x_profile", "x_memLib", "x_memories", "x_loreEntries",
    "x_toy", "x_moods", "x_jiwen", "x_desires", "x_diaries", "x_tokens", "x_api", "x_activeApi"]);
  const savePlainKey = k => SAVE_PLAIN.has(k) || k.indexOf("x_chat:") === 0;
  const saveMb = o => { try { return new Blob([JSON.stringify(o)]).size / 1048576; } catch (e) { return 0; } };
  async function gzipB64(text) {
    const buf = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    let bin = ""; for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
    return btoa(bin);
  }
  async function gunzipB64(b64) {
    const bin = atob(b64), buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  }
  async function packSave(dump) {
    if (!dump || typeof CompressionStream !== "function" || saveMb(dump) <= SAVE_PACK_OVER_MB) return dump;
    const out = {}, rest = {};
    for (const k of Object.keys(dump)) (savePlainKey(k) ? out : rest)[k] = dump[k];
    out.__qqz = { v: 1, keys: Object.keys(rest).length, b64: await gzipB64(JSON.stringify(rest)) };
    return out;
  }
  async function unpackSave(data) {
    if (!data || typeof data !== "object" || !data.__qqz) return data;
    if (typeof DecompressionStream !== "function") throw new Error("这台设备的浏览器太旧，解不开压缩过的云端存档；换一个新一点的浏览器打开再恢复");
    const rest = JSON.parse(await gunzipB64(data.__qqz.b64));
    const out = Object.assign({}, rest, data); delete out.__qqz;
    return out;
  }
  // 测试用：只读，不碰存档
  if (typeof window !== "undefined") window.__savePack = { packSave, unpackSave, SAVE_PACK_OVER_MB };
  const PUSH_TIMEOUT_MS = 45000;         // 在途 upsert 的硬超时：iOS 切后台时 socket 会被挂起
  const PUSH_WARN_MS = 24 * 3600 * 1000; // 离上次成功备份超过这么久，界面上必须变成红的
  // 本机最后一次把整份导出成文件（无 x_ 前缀，只记这台设备）。群友 2026-10-23：
  //   横幅叫她先导出一份，她导完回来横幅还挂着——导出也是备份，二十四小时内导过就不在聊天列表上喊了
  const EXPORT_MARK = "local_export_at";
  // ⚠️staleVerdict 不再缓存整个会话（见 autoPush 里那段）。staleAnnounced 只用来
  //   保证同一种拦截理由一轮只弹一次 toast，不参与判定。
  let staleAnnounced = "";
  const tableMemoryMode = () => { try { return localStorage.getItem("memory_table_authority_v1") === "1"; } catch (e) { return false; } };
  // 开机快照：本脚本执行(app 之前)时本地是否已有存档。localStorage 跨刷新持久，
  // 只有真·新设备/新网址首次打开才空。用它守 autoPull：本地已有数据=老设备回来，本地权威，绝不自动拿云端覆盖。
  // ⚠️v74.77 起存档几乎全住 IDB，localStorage 里可能一个 x_ 都没有——光看它会把老设备当新设备、拿云端盖本机。
  //   所以再认一把 qq_vaultHasData（engine.js 的 hydrateTxtVault 灌出东西就立）。
  const bootHadLocal = (function () { try { return localStorage.getItem("qq_vaultHasData") === "1" || Object.keys(localStorage).some(function (k) { return k.indexOf("x_") === 0; }); } catch (e) { return false; } })();
  // 世界书防呆（她 2026-07-24 报「世界书被同步清空」）：判断一份 x_loreEntries 原始字符串里是不是真有词条。
  // 空数组 []、缺失、坏 JSON 都算「空」。防呆闸只在「本机非空 vs 对端空」时护本机、绝不让空覆盖非空。
  // 拦下这一次自动备份的理由 → 一句人话。toast 和设置页共用同一份，
  // 各写一份迟早只改一处（这个仓库的老毛病）。
  const PUSH_WHY = {
    txt_vault: "聊天/记忆还没从本机仓库读完，这一份传上去会缺东西",
    auth_lookup: "登录状态查不到（不是没登录，是查失败）",
    apply_partial: "上次从云端恢复没装下全部数据，半份存档不许上云",
    apply_threw: "上次从云端恢复中途出错，已还原本机；这一份不许上云",
    stale: "云端那份比这台设备新得多，怕把别处的改动抹掉",
    stale_unknown: "查不到云端那份有多新，不敢盖",
    timeout: "传了很久没有回音（网络被挂起）",
    upsert: "云端拒绝了这次写入",
    gutted: "这台手机上的聊天一条都不剩了，上一次备份时还有——先导出一份存好、弄清本机为什么空了，不敢拿它去盖云上那份"
  };
  // 被云端退回、查不到云端这几种，把云端回的原话也挂上（她 2026-12-10：光说「拒绝了」看不出是登录过期还是太大）
  const PUSH_SHOW_DETAIL = { upsert: 1, stale_unknown: 1 };
  const pushWhy = b => {
    if (!b) return "";
    const base = PUSH_WHY[b.reason] || b.reason || "";
    const d = PUSH_SHOW_DETAIL[b.reason] && b.detail ? String(b.detail).replace(/\s+/g, " ").trim().slice(0, 160) : "";
    return d ? base + "（云端回的原话：" + d + "）" : base;
  };
  // 三个备份入口共用状态分类、时间口径和文字，页面只负责展示。
  const pushStatusText = st => {
    const needsAttention = !!(st.never || st.overdue || st.blocked);
    const days = Math.floor(st.ageMs / 86400000), hours = Math.floor(st.ageMs / 3600000);
    const ago = days >= 1 ? days + " 天前" : hours >= 1 ? hours + " 小时前" : "刚刚";
    return {
      needsAttention,
      headline: st.never ? "这台设备还没有成功备份过"
        : st.overdue ? "已经 " + days + " 天没有成功备份了"
        : st.blocked ? "这次备份未成功" : "最近备份正常",
      summary: st.never ? "还没有备份过"
        : (needsAttention ? "⚠️ 上次备份 " : "云同步开着 · 上次 ") + String(st.at).slice(0, 10),
      detail: st.never ? "这台设备还没有成功备份过"
        : "上次成功备份：" + String(st.at).replace("T", " ").slice(0, 16) + "（" + ago + "）"
    };
  };
  // 这几种是【我们主动拦下的】：这台机器的状态不对，推上去会伤到数据。值得当场打断她。
  // 其余（upsert 失败 / 超时 / 查不到云端）多半只是网络，记账就够，交给常驻横幅。
  const LOUD_BLOCK = { txt_vault: 1, stale: 1, apply_partial: 1, apply_threw: 1, gutted: 1 };
  // 在途请求的硬超时。supabase 的 builder 是 thenable，Promise.race 吃得下；
  // 超时之后那条请求还挂在那儿，但**我们这一侧一定会往下走**——要治的正是
  // 「既不成功也不失败」把 pushInFlight 永远钉住那个病。
  const withTimeout = (p, ms, tag) => {
    let timer;
    return Promise.race([
      Promise.resolve(p),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(tag || "push_timeout")), ms); })
    ]).finally(() => clearTimeout(timer));
  };
  // 登录/注册也要有这道闸（她 2026-12-01 群里那位：「开梯子重新登陆，到现在还在登陆中」）。
  //   原来登录只 await、没有超时：梯子把请求吞了既不成功也不失败，按钮就永远停在「登录中」，
  //   一句话都不给，人只能干等。25 秒还没回音就当没连上说出来，手机上的东西一样不动。
  const AUTH_TIMEOUT_MS = 25000;
  const loreNonEmpty = function (raw) {
    if (raw == null) return false;
    try { const a = JSON.parse(raw); return Array.isArray(a) && a.length > 0; } catch (e) { return false; }
  };

  try {
    if (window.supabase && window.supabase.createClient) {
      // 不改旧 client 的默认 storageKey：这样升级前已经登录的 session 才能被换证器找到。
      legacyClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      vpsClient = window.supabase.createClient(VPS_SUPABASE_URL, VPS_SUPABASE_ANON_KEY, {
        auth: { storageKey: "lisa-vps-auth-token", persistSession: true, autoRefreshToken: true }
      });
      client = vpsClient;
    }
  } catch (e) {
    console.error("supabase init failed", e);
  }

  // 建表内容（她 2026-10-23「家里建表看不到」）：原来只写在公共版的补丁里、只在「还没连云」那一页露面——
  //   登录以后就再也找不到；而 2026-10-21 之前建表的人缺的正是后加的 media 桶，「补传图片」那颗还叫她们
  //   「照上面建表那一步再跑一次」，上面却什么都没有。现在只住这一份：没连云那页（公共版补丁）和登录后那页都读它。
  // ⚠️必须能【重复跑】：Supabase 的 SQL Editor 一句报错整份就停。原来 create policy 没先 drop，
  //   旧用户再跑一次卡在「policy already exists」，后面建桶那一段永远轮不到。所以每条策略先 drop if exists。
  window.CLOUD_SETUP_SQL = [
    "create table if not exists public.saves (",
    "  user_id uuid primary key references auth.users(id) on delete cascade,",
    "  data jsonb not null default '{}'::jsonb,",
    "  updated_at timestamptz not null default now()",
    ");",
    "alter table public.saves enable row level security;",
    "grant select, insert, update on public.saves to authenticated;",
    "drop policy if exists saves_read_own on public.saves;",
    "create policy saves_read_own on public.saves for select to authenticated using ((select auth.uid()) = user_id);",
    "drop policy if exists saves_insert_own on public.saves;",
    "create policy saves_insert_own on public.saves for insert to authenticated with check ((select auth.uid()) = user_id);",
    "drop policy if exists saves_update_own on public.saves;",
    "create policy saves_update_own on public.saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);",
    "",
    "-- 放旧聊天的地方。手机快满时，最早的聊天挪到这里，聊天页顶上「更早的 N 条在云端」点开看的就是它",
    "create table if not exists public.chat_archive (",
    "  user_id uuid not null references auth.users(id) on delete cascade,",
    "  char_id text not null,",
    "  msgs jsonb not null default '[]'::jsonb,",
    "  updated_at timestamptz not null default now(),",
    "  primary key (user_id, char_id)",
    ");",
    "alter table public.chat_archive enable row level security;",
    "grant select, insert, update, delete on public.chat_archive to authenticated;",
    "drop policy if exists chat_archive_rw_own on public.chat_archive;",
    "create policy chat_archive_rw_own on public.chat_archive for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);",
    "",
    "-- 放图片的地方（头像、自拍、壁纸这些）。没有这一段的话，图一张也传不上云",
    "insert into storage.buckets (id, name, public) values ('media', 'media', false) on conflict (id) do nothing;",
    "drop policy if exists media_rw_own on storage.objects;",
    "create policy media_rw_own on storage.objects for all to authenticated",
    "  using (bucket_id = 'media' and (select auth.uid())::text = (storage.foldername(name))[1])",
    "  with check (bucket_id = 'media' and (select auth.uid())::text = (storage.foldername(name))[1]);"
  ].join("\n");
  // 备份老报 statement timeout 时跑的那一句（她 2026-12-30，群友截图：
  //   点「立即备份到云端」报 canceling statement due to statement timeout）。
  //   Supabase 给登录用户那一档的 statement_timeout 默认只有 8 秒，存档攒大了整份写一次就超。
  //   60 秒是 Supabase 接口那头的上限，填再大也没用，所以这里写死 60s 不给选。
  window.CLOUD_TIMEOUT_SQL = [
    "-- 备份报「canceling statement due to statement timeout」时跑这一句。",
    "-- 把「一句话最多跑多久」从默认的 8 秒抬到 60 秒（60 秒是接口那头的上限，再大没用）。",
    "-- 能重复跑，不会动到已经存在云上的东西。",
    "alter role authenticated set statement_timeout = '60s';",
    "notify pgrst, 'reload schema';"
  ].join("\n");
  // 复制一段 SQL：剪贴板不让写（iOS 壳、没给权限）时退回一个能长按全选的框
  const copySQL = async function (sql) {
    try { await navigator.clipboard.writeText(sql); return true; }
    catch (e) {
      try {
        const box = document.createElement("textarea");
        box.value = sql; box.style.position = "fixed"; box.style.opacity = "0"; document.body.appendChild(box);
        box.select(); const ok = document.execCommand && document.execCommand("copy"); box.remove(); return !!ok;
      } catch (e2) { return false; }
    }
  };
  window.copyCloudSetupSQL = () => copySQL(window.CLOUD_SETUP_SQL);
  window.copyCloudTimeoutSQL = () => copySQL(window.CLOUD_TIMEOUT_SQL);
  window.Cloud = {
    ready: () => !!client,

    // 旧登录仍有效时，一次性换出 VPS 登录态。数据主路始终是 VPS；换证失败就停写。
    // 可重复调用：UUID 已一致就直接返回，不会再次发票。
    async ensureVpsSession() {
      if (!legacyClient || !vpsClient) return { ok: false, reason: "not_ready" };
      if (vpsSessionInFlight) return vpsSessionInFlight;
      vpsSessionInFlight = (async () => {
        try {
          const current = await vpsClient.auth.getSession();
          const currentSession = current && current.data && current.data.session;
          const oldResult = await legacyClient.auth.getSession();
          const oldSession = oldResult && oldResult.data && oldResult.data.session;
          if (currentSession && currentSession.user) {
            // 两边若明确是不同账号，不能把上一账号的 VPS session 当成本次换证成功。
            if (oldSession && oldSession.user && oldSession.user.id !== currentSession.user.id) {
              await vpsClient.auth.signOut();
            } else {
            localStorage.setItem(VPS_SHADOW_MARK, JSON.stringify({ ok: true, user_id: currentSession.user.id, checked_at: new Date().toISOString(), authority: "vps" }));
            return { ok: true, reused: true };
            }
          }
          if (!oldSession || !oldSession.access_token || !oldSession.user) return { ok: false, reason: "not_signed_in" };
          const response = await fetch(VPS_SESSION_MIGRATOR, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ access_token: oldSession.access_token })
          });
          const migrated = await response.json().catch(() => ({}));
          if (!response.ok || !migrated.access_token || !migrated.refresh_token) throw new Error(migrated.error || "session_migration_failed");
          const setResult = await vpsClient.auth.setSession({ access_token: migrated.access_token, refresh_token: migrated.refresh_token });
          if (setResult.error) throw setResult.error;
          const newUser = setResult.data && setResult.data.user;
          if (!newUser || newUser.id !== oldSession.user.id) throw new Error("identity_mismatch");
          localStorage.setItem(VPS_SHADOW_MARK, JSON.stringify({ ok: true, user_id: newUser.id, migrated_at: new Date().toISOString(), authority: "vps" }));
          return { ok: true, migrated: true };
        } catch (error) {
          localStorage.setItem(VPS_SHADOW_MARK, JSON.stringify({ ok: false, reason: String(error && error.message || error), checked_at: new Date().toISOString() }));
          return { ok: false, reason: String(error && error.message || error) };
        } finally {
          vpsSessionInFlight = null;
        }
      })();
      return vpsSessionInFlight;
    },

    vpsSessionStatus() {
      try { return JSON.parse(localStorage.getItem(VPS_SHADOW_MARK) || "null"); } catch (e) { return null; }
    },

    // 收集所有 x_ 键为纯对象（原始字符串），与导出/导入格式一致
    // x_neteaseCookie 是账号凭据：界面承诺「只存这台设备」，永不进云快照（2026-08-20 抓漏）
    // 只留在这台手机上、不往云上传的：撤销历史（秋秋改动的撤回、美化每一步的退回）。它们只是方便在这台手机上往回退，
    //   换设备用不着，却一份就几 MB——她 2026-11-13 的存档 52 MB 超了云端上限，这两样占了 6.5 MB
    //   联机小游戏里我当庄的那几局（x_netGameHost）：带着别人的底牌和身份，只许留在这台（backup-pack.js 导出那一路同一条）
    collect() {
      const LOCAL_ONLY = { x_neteaseCookie: 1, x_assistUndo: 1, x_look_hist: 1, x_netGameHost: 1, x_transCache: 1 };   // 译文缓存随时能重翻，不占云存档（2026-12-01 放到 3000 条）
      const dump = {};
      Object.keys(localStorage)
        .filter((k) => k.startsWith("x_") && !LOCAL_ONLY[k] && !MAKER_KEY(k) && !(tableMemoryMode() && k === "x_memLib"))
        .forEach((k) => {
          dump[k] = localStorage.getItem(k);
        });
      // 已迁进 IDB 文字库的键(同人文等)不在 localStorage，从内存镜像补进存档，否则云端备份会漏掉。
      try { if (window.__txtMirror) window.__txtMirror.forEach((v, k) => { if (v != null && !LOCAL_ONLY[k] && !MAKER_KEY(k) && !(tableMemoryMode() && k === "x_memLib")) dump[k] = v; }); } catch (e) {}
      return dump;
    },

    // saves 仍整行 upsert。切表后不采集当前 x_memLib，但把云端那份切换前冻结副本原样带回，
    // 否则一次普通 push 会因 JSON 整体替换而意外删掉回滚材料。
    async collectForSave(userId) {
      const dump = this.collect();
      // 本机头像/参考照只存 iv_ 短引用；云存档临时嵌回 base64，换设备恢复后开机迁移器会再放回 IndexedDB。
      // 两个字段必须一起嵌回：WKWebView 与 Safari 的 IndexedDB 彼此隔离，只同步 iv_ 门牌会产生跨壳空头像。
      // 任一图库读取失败就保留 iv_（不阻断其他数据备份），但正常情况下角色/用户头像与参考照可跨设备恢复。
      const embedRefs = async key => {
        try {
          const value = JSON.parse(dump[key] || (key === "x_characters" ? "[]" : "{}")), list = Array.isArray(value) ? value : [value];
          for (const row of list) if (row && typeof idbVaultGet === "function" && typeof blobToDataUrl === "function") {
            for (const field of ["avatarImage", "refPhoto"]) {
              const ref = row[field];
              if (typeof ref !== "string" || ref.indexOf("iv_") !== 0) continue;
              const blob = await idbVaultGet(ref); if (blob) row[field] = await blobToDataUrl(blob);
            }
            // 锁脸的另外两个角度（refExtras）也一样嵌回去，换设备才带得走
            if (Array.isArray(row.refExtras)) for (let k = 0; k < row.refExtras.length; k++) { const ref = row.refExtras[k];
              if (typeof ref === "string" && ref.indexOf("iv_") === 0) { const blob = await idbVaultGet(ref); if (blob) row.refExtras[k] = await blobToDataUrl(blob); } }
          }
          dump[key] = JSON.stringify(value);
        } catch (e) {}
      };
      await embedRefs("x_characters"); await embedRefs("x_profile");
      const needMem = tableMemoryMode();
      const needLore = !loreNonEmpty(dump.x_loreEntries);
      if (needMem || needLore) {
        let cached = protectedSaveCache.get(userId);
        if (!cached) { cached = { loadedMem: false, loadedLore: false, pending: null }; protectedSaveCache.set(userId, cached); }
        const missingMem = needMem && !cached.loadedMem;
        const missingLore = needLore && !cached.loadedLore;
        if (missingMem || missingLore) {
          // PostgREST JSON path 投影：只取要保护的两个键，不再把 0.6~6.8MB 整行 data 下载回来。
          // pending 合并同一时刻的 push，避免慢网下首读也重叠。
          if (!cached.pending) {
            const fields = [];
            if (missingMem) fields.push("data->x_memLib");
            if (missingLore) fields.push("data->x_loreEntries");
            cached.pending = client.from("saves").select(fields.join(",")).eq("user_id", userId).maybeSingle()
              .then(({ data, error }) => {
                if (error) throw error;
                if (missingMem) { cached.x_memLib = data && data.x_memLib; cached.loadedMem = true; }
                if (missingLore) { cached.x_loreEntries = data && data.x_loreEntries; cached.loadedLore = true; }
              }).finally(() => { cached.pending = null; });
          }
          await cached.pending;
        }
        if (needMem && cached.x_memLib != null) dump.x_memLib = cached.x_memLib;
        if (needLore && loreNonEmpty(cached.x_loreEntries)) {
          dump.x_loreEntries = cached.x_loreEntries;
          try { console.warn("[Cloud] 世界书防呆：本机为空，保留云端词条，未被覆盖"); } catch (e) {}
        }
      }
      // 世界书防呆（本地→推云方向）：本机世界书是空的、但云端那份还有词条 → 别用空的盖掉云端，把云端那份原样带回。
      // 只在本机空时才多读一次云（正常有词条时零额外开销）。
      await this.fgOutline(dump);
      return dump;
    },

    // ── 小镇相册的照片不跟着存档整张上云（她 2026-11-13「弄吧」）──────────────────────
    // 宠物小镇（x_fairyGarden::<房间>）把生活照、兼职照整张 jpg 写在存档文字里，一张近 1 MB、不限张数，
    //   每次自动备份都整张整张重传，存档一路涨过 50 MB。
    // 手机上那份【一个字不动】（游戏照旧读写原图，最稳）：只在往云上推的这一份里，把每张照片换成「fgimg:编号」，
    //   照片本身照编号单独传进云端图库 media/<用户>/fgimg/<编号>，传过一次就不再传。
    //   ⚠️先传图、传成了才换编号；没传上去的那张照旧原图留在存档里——云上那份永远不会出现找不到图的编号。
    //   从云端恢复（apply）时按编号把图取回来、装回原图再落地；有一张取不回就整次不恢复，绝不半份落地。
    _fgHave: null,
    // 编号＝格式一个字母＋整串的指纹＋长度。格式写进编号：取回来时云端可能只给个 octet-stream，
    //   游戏只认 data:image/jpeg 开头的，类型错了那张会被当坏图扔掉
    _fgId(s) {
      let h = 0x811c9dc5, h2 = 0;
      for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h ^= c; h = Math.imul(h, 0x01000193) >>> 0; h2 = (Math.imul(h2, 31) + c) >>> 0; }
      const t = /^data:image\/png/.test(s) ? "p" : /^data:image\/webp/.test(s) ? "w" : "j";
      return "fg" + t + h.toString(36) + h2.toString(36) + "_" + s.length.toString(36);
    },
    async fgOutline(dump) {
      const RE = /"(data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+\/=]{2000,})"/g;
      const keys = Object.keys(dump || {}).filter(k => k.indexOf("x_fairyGarden::") === 0 && typeof dump[k] === "string" && dump[k].indexOf("data:image/") >= 0);
      if (!keys.length) return 0;
      if (!this._fgHave) { const got = await this.mediaList("fgimg"); if (!got) return 0; this._fgHave = got; }   // 桶没开／没登录：原样传，不冒险
      let moved = 0;
      for (const k of keys) {
        const urls = [...new Set([...dump[k].matchAll(RE)].map(m => m[1]))];
        const ok = new Map();
        for (const u of urls) {
          const id = this._fgId(u);
          if (!this._fgHave.has(id)) {
            let put = false;
            try { const blob = await (await fetch(u)).blob(); put = await this.mediaPut("fgimg", id, blob); } catch (e) { put = false; }
            if (!put) continue;
            this._fgHave.add(id);
          }
          ok.set(u, id);
        }
        if (!ok.size) continue;
        dump[k] = dump[k].replace(RE, (all, u) => ok.has(u) ? '"fgimg:' + ok.get(u) + '"' : all);
        moved += ok.size;
      }
      return moved;
    },
    async fgInline(data) {
      const keys = Object.keys(data || {}).filter(k => k.indexOf("x_fairyGarden::") === 0 && typeof data[k] === "string" && data[k].indexOf('"fgimg:') >= 0);
      let miss = 0;
      for (const k of keys) {
        const ids = [...new Set([...data[k].matchAll(/"fgimg:([A-Za-z0-9_]+)"/g)].map(m => m[1]))], got = new Map();
        for (const id of ids) {
          const got0 = await this.mediaGet("fgimg", id);
          if (!got0) { miss++; continue; }
          const blob = new Blob([got0], { type: id.charAt(2) === "p" ? "image/png" : id.charAt(2) === "w" ? "image/webp" : "image/jpeg" });
          const url = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || "")); fr.onerror = () => res(""); fr.readAsDataURL(blob); });
          if (url.indexOf("data:image/") === 0) got.set(id, url); else miss++;
        }
        data[k] = data[k].replace(/"fgimg:([A-Za-z0-9_]+)"/g, (all, id) => got.has(id) ? JSON.stringify(got.get(id)) : all);
      }
      if (miss) throw new Error("小镇相册有 " + miss + " 张照片没能从云上取回来，这次先不恢复（本机的东西一样没动）。等网络好一点再点一次。");
      return true;
    },

    // 用云端数据覆盖本地：先清掉本地 x_ 键，再写回
    // 期间挂起自动同步，避免写入触发反向 push
    // ⚠️「从云端恢复」是她丢了数据之后【唯一的自救键】——修复路径不许比事故更危险。
    //   这个函数先把本机 x_* 整份 removeItem、再逐键写回。v63.30 补上了逐键 try
    //   （单个键 QuotaExceeded 不再连累其余，并立 pushBlocked 禁推半份），
    //   但还有两个洞：
    //   ① **没有回滚**：删之前不留底，中途出事就只剩半份，旧的那份彻底没了。
    //   ② **抛异常那条路整个漏在外面**：applyFailed 是空的 → pushBlocked 没立、
    //      x_cloudApplyFailed_v1 没写 → frozen 还是 false（它写在 try/finally 之后）
    //      → doPull 的 catch 只弹一句「恢复失败」、**不 reload** → 页面带着半份存档
    //      继续跑 → 下一次写入 markDirty → autoPush 畅通无阻，**半份存档推上云**。
    //   现在：删之前把旧的 x_* 原样留一份在内存里；任何抛错都整份回滚 + 立禁推旗 + 说出来。
    // ⚠️老实说清一件事：回滚的是 **localStorage 这一半**。IDB 文字库那一半由
    //   idbTxtApplySnapshot 自己逐键写入并核对，它中途抛错时那边已经是混的——
    //   那种情况只能靠禁推旗兜住（绝不让混的那份上云），并让她重载重来。
    async apply(data) {
      // 小镇照片先按编号取回来装回原图（见 fgOutline）：取不全就在动本机任何东西之前停下
      if (data && typeof data === "object") await this.fgInline(data);
      suspend = true;
      // 回滚材料：删之前把旧的 x_* 原样留一份。这一份只活在内存里，不占存储。
      const rollback = new Map();
      try {
        try {
          Object.keys(localStorage)
            .filter((k) => k.startsWith("x_"))
            .forEach((k) => { try { rollback.set(k, typeof lsRaw !== "undefined" ? lsRaw.get(k) : localStorage.getItem(k)); } catch (e) {} });
        } catch (e) {}
        // 行表权威开启后，旧 saves blob 无权再覆盖/清空本机记忆镜像。
        const keepMemLib = tableMemoryMode() && typeof storedJSONText === "function" ? storedJSONText("x_memLib") : (tableMemoryMode() ? localStorage.getItem("x_memLib") : null);
        // 世界书防呆（拉云→本地方向）：云端这份世界书是空的、而本机还有词条 → 保留本机，绝不让空覆盖非空。
        const localLore = localStorage.getItem("x_loreEntries");
        const keepLore = (loreNonEmpty(localLore) && !loreNonEmpty(data && data.x_loreEntries)) ? localLore : null;
        // 造物集不上云：本机有自己造的 app，就整份留着、云里那份（老存档里可能还带着）不认；本机一个都没有时才用云里的
        const mkLocal = makerKeysHere(), keepMaker = mkLocal.length > 0;
        if (keepMaker && data && typeof data === "object") { data = Object.assign({}, data); Object.keys(data).forEach((k) => { if (MAKER_KEY(k)) delete data[k]; }); }
        if (typeof idbTxtApplySnapshot === "function") await idbTxtApplySnapshot(data || {}, (tableMemoryMode() ? ["x_memLib"] : []).concat(keepMaker ? mkLocal : []));
        Object.keys(localStorage)
          .filter((k) => k.startsWith("x_") && k !== "x_neteaseCookie" && !(keepMaker && MAKER_KEY(k)) && !(tableMemoryMode() && k === "x_memLib"))
          // ⚠️裸删：这里只清 localStorage 这一半。走转接的话，还没迁完的键会连刚恢复进 IDB 的那份一起删掉。
          .forEach((k) => (typeof lsRaw !== "undefined" ? lsRaw.del(k) : localStorage.removeItem(k)));
        // v62.44 热修（审计 P0 当晚应验，她恢复时真吃到 QuotaExceeded）：
        // 云快照的 x_characters / x_profile 里嵌着 base64 头像/参考照，原来先整段塞 localStorage、
        // 等开机迁移器再挪进图库——5MB 池子根本装不下，第 N 个键 QuotaExceeded，本机已删光只写回一半。
        // 现在【落地之前】就把 base64 收进 IndexedDB 图库、localStorage 只存 iv_ 门牌；
        // 逐键 try 收集失败清单，任何失败都立 pushBlocked——半份存档绝不许再被推上云。
        const applyFailed = [];
        const deflateImgs = async (k, v) => {
          if (k !== "x_characters" && k !== "x_profile") return v;
          if (typeof imgToVault !== "function") return v;
          try {
            const parsed = JSON.parse(v);
            const rows = Array.isArray(parsed) ? parsed : [parsed];
            for (const row of rows) {
              if (!row || typeof row !== "object") continue;
              for (const f of ["avatarImage", "refPhoto"]) {
                if (typeof row[f] === "string" && row[f].indexOf("data:") === 0) {
                  try { row[f] = await imgToVault(row[f]); } catch (e) { row[f] = ""; }
                }
              }
              if (Array.isArray(row.refExtras)) for (let k = 0; k < row.refExtras.length; k++) if (typeof row.refExtras[k] === "string" && row.refExtras[k].indexOf("data:") === 0) { try { row.refExtras[k] = await imgToVault(row.refExtras[k]); } catch (e) { row.refExtras[k] = null; } }
            }
            return JSON.stringify(parsed);
          } catch (e) { return v; }
        };
        for (const [k, v0] of Object.entries(data || {})) {
          // 凭据键绝不从云端落地（老快照里可能已混入过一份）
          if (k === "x_neteaseCookie") continue;
          // memories 行表已经权威时，旧 saves 里的冻结 x_memLib 只供灾备，不能覆盖当前离线镜像。
          if (tableMemoryMode() && k === "x_memLib") continue;
          // 文字库键(同人文等)：写进 IDB + 内存镜像，绝不进 localStorage(否则又占回 5MB)。apply 后调用方会 reload，hydrateTxtVault 再兜一遍。
          if (typeof isIdbTextKey === "function" && isIdbTextKey(k)) {
            // idbTxtApplySnapshot 已逐字写入并核对；旧环境才走兼容回落。
            if (typeof idbTxtApplySnapshot !== "function") { try { window.__txtMirror && window.__txtMirror.set(k, v0); if (typeof idbTxtPut === "function") idbTxtPut(k, v0).catch(() => {}); } catch (e) {} }
            continue;
          }
          const v = await deflateImgs(k, v0);
          try { localStorage.setItem(k, v); }
          catch (e) { applyFailed.push(k); }
        }
        if (!applyFailed.length) { try { localStorage.removeItem("x_cloudApplyFailed_v1"); } catch (e) {} }
        if (applyFailed.length) {
          this.pushBlocked = { reason: "apply_partial", keys: applyFailed.slice(0, 20), at: Date.now() };
          try { localStorage.setItem("x_cloudApplyFailed_v1", JSON.stringify({ at: new Date().toISOString(), keys: applyFailed })); } catch (e) {}
          try { window.toast && window.toast("⚠️ 云端恢复有 " + applyFailed.length + " 个键没装下（本机存储满）——已禁止把这半份推上云，先联系工程师"); } catch (e) {}
          try { console.error("[Cloud] apply 部分失败，已立 pushBlocked", applyFailed); } catch (e) {}
        }
        if (tableMemoryMode() && keepMemLib != null) {
          if (typeof isIdbTextKey === "function" && isIdbTextKey("x_memLib")) {
            try { window.__txtMirror && window.__txtMirror.set("x_memLib", keepMemLib); if (typeof idbTxtPut === "function") idbTxtPut("x_memLib", keepMemLib).catch(() => {}); } catch (e) {}
          } else localStorage.setItem("x_memLib", keepMemLib);
        }
        if (keepLore != null) {
          // 世界书现在归 IDB：apply 完调用方马上 reload，必须等它真落盘再走
          if (typeof isIdbTextKey === "function" && isIdbTextKey("x_loreEntries") && typeof idbTxtPut === "function") { await idbTxtPut("x_loreEntries", keepLore); window.__txtMirror && window.__txtMirror.set("x_loreEntries", keepLore); }
          else localStorage.setItem("x_loreEntries", keepLore); try { console.warn("[Cloud] 世界书防呆：云端为空，保留本机词条，未被覆盖"); } catch (e) {} }
      } catch (e) {
        // 整份回滚。此刻 suspend 还是 true、frozen 还是 false，所以写回既不触发
        // markDirty、也不会被冻结闸挡掉——顺序不能换。
        try {
          Object.keys(localStorage).filter((k) => k.startsWith("x_")).forEach((k) => { try { (typeof lsRaw !== "undefined" ? lsRaw.del(k) : localStorage.removeItem(k)); } catch (e2) {} });
          rollback.forEach((v, k) => { if (v != null) { try { typeof lsRaw !== "undefined" ? lsRaw.set(k, v) : localStorage.setItem(k, v); } catch (e2) {} } });
        } catch (e2) {}
        this.pushBlocked = { reason: "apply_threw", at: Date.now(), detail: String((e && e.message) || e || "恢复中断") };
        try { localStorage.setItem("x_cloudApplyFailed_v1", JSON.stringify({ at: new Date().toISOString(), threw: String((e && e.message) || e) })); } catch (e2) {}
        try { window.toast && window.toast("⚠️ 云端恢复中断，已把本机原样还原——这一份没上云。先别关，去 设置·云同步 看一眼"); } catch (e2) {}
        try { console.error("[Cloud] apply 抛错，已整份回滚并禁推", e); } catch (e2) {}
        throw e;
      } finally {
        suspend = false;
      }
      // 账本游标键不带 x_ 前缀、不在快照里：快照盖回本地后若不归零，游标仍指着「已拉到最新」
      // 而本地已回到旧时刻——CC 气泡「已拉过但本地没有」，永远回不来（2026-08-13 登出+恢复丢行事故）。
      // 顺手立一张灾后找回工单：重载后把账本里快照没带上的 app 行补回本地（48 小时窗）。
      try {
        ["chat_ledger_live_cursor_v1", "chat_ledger_pull_shadow_v1", "yanqiu_cross_surface_continuity_v1"].forEach(k => localStorage.removeItem(k));
        localStorage.setItem("chat_ledger_restore_pending_v1", JSON.stringify({
          requested_at: new Date().toISOString(),
          since: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
          attempts: 0
        }));
      } catch (e) {}
      // 写回完成后冻结本地 x_ 写入，直到调用方 location.reload()。
      // 目的：apply 与 reload 之间那几百毫秒里，登录前那份旧 React 状态可能 saveJSON，
      // 会把刚恢复的键覆盖回旧值（甚至反向 push 污染云端）→「恢复一半」竞态。冻结后这些写入直接丢弃，重载后自然解除。
      // ⚠️这一句只走【成功】那条路：上面 catch 里 `throw e` 之后到不了这儿，
      //   而那正是我们要的——回滚回旧数据之后还冻住，她连改都改不了。
      frozen = true;
    },

    // ── 图库存到 VPS（她 2026-09-06：「昨天数据丢了然后所以图也没了，
    //    以后有没有办法图库存到 vps 里，换页面啥的也都不会失效」）────────────
    //
    // 图从来没进过云：`saves` 那一行只存 x_ 文本，像素在本机 IndexedDB 里
    //（x_selfies 和 x_imgvault）。所以本机数据一没，图就真没了——云端连一份
    // 副本都没有过。这三个口把像素接到 VPS 那台自托管 Supabase 的 Storage 上。
    //
    // ⚠️只用【一个】桶，路径里再分层（<user_id>/<bucket>/<key>）：
    //    桶是要在服务器上手开的，开两个就等于两次「第二处没跟上」的机会。
    // ⚠️三个口一律【不抛】：桶还没开出来、没登录、断网，都只是返回 false/null，
    //    调用方照旧走本机那条路——上云是多一层保险，不许变成多一个故障点。
    MEDIA_BUCKET: "media",
    // 最近一次图片上传／列目录为什么没成（给界面说人话用，不影响上面那条「一律不抛」）。
    //   "nobucket"＝她的 Supabase 里还没建这个桶：公共版那份建表内容 2026-10-21 之前只建了 saves 一张表，
    //   照着弄完的人一张图都传不上去，界面却说成「断了」，于是反复点（她 2026-10-21 问「会不会撑爆」时查出来的）。
    mediaErr: "",
    _mediaNote(error) {
      this.mediaErr = !error ? "" : (/bucket not found|not_found/i.test(String((error && (error.message || error.error)) || "")) ? "nobucket" : String((error && error.message) || "err"));
      return !error;
    },
    async mediaPath(bucket, key) {
      if (!client || !key) return "";
      const user = await this.getUser();
      if (!user) return "";
      return user.id + "/" + String(bucket || "misc") + "/" + String(key);
    },
    async mediaPut(bucket, key, blob) {
      try {
        if (!blob || !blob.size) return false;
        const path = await this.mediaPath(bucket, key);
        if (!path) return false;
        const { error } = await client.storage.from(this.MEDIA_BUCKET)
          .upload(path, blob, { upsert: true, contentType: blob.type || "image/png" });
        return this._mediaNote(error);
      } catch (e) { return false; }
    },
    async mediaGet(bucket, key) {
      try {
        const path = await this.mediaPath(bucket, key);
        if (!path) return null;
        const { data, error } = await client.storage.from(this.MEDIA_BUCKET).download(path);
        if (error || !data || !data.size) return null;
        return data;
      } catch (e) { return null; }
    },
    // 云上这一格已经有哪些图（补传时拿来比，已经在的不再传一遍）。拿不到就返回 null，调用方当「不知道」处理
    async mediaList(bucket) {
      try {
        const user = await this.getUser();
        if (!client || !user) return null;
        const dir = user.id + "/" + String(bucket || "misc"), names = new Set();
        for (let off = 0; off < 200000; off += 1000) {
          const { data, error } = await client.storage.from(this.MEDIA_BUCKET).list(dir, { limit: 1000, offset: off });
          if (error) { this._mediaNote(error); return null; }
          (data || []).forEach(x => { if (x && x.name) names.add(x.name); });
          if (!data || data.length < 1000) break;
        }
        return names;
      } catch (e) { return null; }
    },
    async mediaDel(bucket, key) {
      try {
        const path = await this.mediaPath(bucket, key);
        if (!path) return false;
        const { error } = await client.storage.from(this.MEDIA_BUCKET).remove([path]);
        return !error;
      } catch (e) { return false; }
    },

    async getUser() {
      if (!client) return null;
      try {
        await this.ensureVpsSession();
        const { data } = await client.auth.getUser();
        return data ? data.user : null;
      } catch {
        return null;
      }
    },

    // 只读本机持久 session，不发网络请求。影子库归属判断必须用它，断网不能伪装成换号。
    async getSessionUser() {
      if (!client) return null;
      try {
        await this.ensureVpsSession();
        const { data, error } = await client.auth.getSession();
        if (error) return null;
        return data && data.session ? data.session.user : null;
      } catch { return null; }
    },

    // 登录/注册报错一律从这一处翻成人话（她 2026-12-01 群里那位：「密码没有错，就一直显示
    //   登录失败和登录失败的英文」）。原来是把 e.message 原样贴进 toast，而云端那一层只会说
    //   英文，于是「密码错了」「注册了但没去邮箱点确认」「这个邮箱压根没注册过」三件完全不同
    //   的事，在用户那儿长得一模一样，只能干等着。
    //   ⚠️这一层【只换说法，不换判断】：原文认不出来时照旧把英文带出去，别猜。
    authErrText(e) {
      const raw = String((e && (e.message || e.error_description)) || "");
      const m = raw.toLowerCase();
      if (/invalid login credentials|invalid credentials/.test(m))
        return "邮箱或密码对不上。也有可能是这个邮箱从来没在这儿注册过，那就先点「注册」。";
      if (/email not confirmed|not confirmed/.test(m))
        return "这个邮箱注册过了，但还没确认：去邮箱收一封确认信点一下（翻翻垃圾箱），再回来登录。";
      if (/user already registered|already been registered/.test(m))
        return "这个邮箱已经注册过了，直接点「登录」。";
      if (/password should be at least/.test(m)) return "密码太短了，至少 6 位。";
      if (/rate limit|only request this after|too many requests/.test(m))
        return "试得太密了，等一两分钟再点一次。";
      if (/signups? (are )?(not allowed|disabled)/.test(m)) return "云端这会儿不收新注册，过一阵再试。";
      if (/auth_timeout/.test(m))
        return "等了 25 秒没有回音，多半是梯子把这条请求吞了：关掉梯子、或者换个节点、换成流量，再点一次（本机的东西一点没动）。";
      if (/failed to fetch|networkerror|load failed|timeout|aborted/.test(m))
        return "没连上云端，换个网络再试一次（本机的东西一点没动）。";
      return raw || "再试一次";
    },

    // 返回 { user, session }。若开启了邮箱验证，session 可能为 null。
    async signUp(email, password) {
      if (!client) throw new Error("云服务未就绪");
      localStorage.removeItem("memory_table_authority_v1");
      const { data, error } = await withTimeout(client.auth.signUp({ email, password }), AUTH_TIMEOUT_MS, "auth_timeout");
      if (error) throw error;
      try { if (window.ChatLedgerShadow) window.ChatLedgerShadow.clearLocal(); } catch (e) {}
      return data;
    },

    async signIn(email, password) {
      if (!client) throw new Error("云服务未就绪");
      localStorage.removeItem("memory_table_authority_v1"); // 登录可能换账号；新账号必须自己重新逐 ID 验收
      try { await vpsClient.auth.signOut(); } catch (e) {}
      // 已经迁移过的账号（包括新装原生壳）应直接登录 VPS。旧 Supabase 只给尚未迁移的账号兜底，
      // 不能让一次性的换证服务变成每台新设备永远绕不开的登录前置。
      let direct = await withTimeout(vpsClient.auth.signInWithPassword({ email, password }), AUTH_TIMEOUT_MS, "auth_timeout");
      let data = direct.data;
      if (direct.error || !data || !data.session) {
        // 迁移期旧密码哈希无法从 Supabase 导出：向旧 Auth 验证一次，再换成同 UUID 的 VPS session。
        const legacy = await withTimeout(legacyClient.auth.signInWithPassword({ email, password }), AUTH_TIMEOUT_MS, "auth_timeout");
        if (legacy.error) throw direct.error || legacy.error;
        const migrated = await this.ensureVpsSession();
        if (!migrated.ok) throw new Error("账号换证失败，请稍后重试；本机数据没有被改动");
        // 用户亲自输过旧密码后，把同一密码写进新 Auth；以后旧云停服也能独立登录。
        const updated = await withTimeout(vpsClient.auth.updateUser({ password }), AUTH_TIMEOUT_MS, "auth_timeout");
        if (updated.error) throw updated.error;
        const current = await vpsClient.auth.getSession();
        data = { user: current.data && current.data.session && current.data.session.user, session: current.data && current.data.session };
      }
      if (data && data.user) {
        localStorage.setItem(VPS_SHADOW_MARK, JSON.stringify({ ok: true, user_id: data.user.id, checked_at: new Date().toISOString(), authority: "vps", login: "direct_or_migrated" }));
      }
      protectedSaveCache.clear();
      try { if (window.ChatLedgerShadow) window.ChatLedgerShadow.clearLocal(); } catch (e) {}
      return data;
    },

    async signOut() {
      // 退出前必须先确认最新存档已成功上云。
      // 旧逻辑把 push 失败静默吞掉，却仍继续清空本机 x_ 数据；会话过期/断网时会把
      // 「只在本机的新聊天」直接清掉。宁可拦住退出，也不允许带着未备份数据离开。
      await this.push();
      // 共享聊天账本 outbox 不属于 x_ saves：先尽力投递，随后清本机队列，绝不把旧账号消息带给下个账号。
      try { if (window.ChatLedgerShadow) await window.ChatLedgerShadow.flush(); } catch (e) {}
      if (legacyClient) { try { await legacyClient.auth.signOut(); } catch (e) {} }
      if (vpsClient) { try { await vpsClient.auth.signOut(); } catch (e) {} }
      localStorage.removeItem(VPS_SHADOW_MARK);
      protectedSaveCache.clear();
      // 清空本地所有 x_ 存档：退出＝回到初始空账号，数据只在云端。挂起同步避免删除触发 push
      suspend = true;
      try {
        // 造物集不在云上，删了就真没了：退出登录也留在这台手机上
        Object.keys(localStorage).filter(function (k) { return k.startsWith("x_") && !MAKER_KEY(k); }).forEach(function (k) { (typeof lsRaw !== "undefined" ? lsRaw.del(k) : localStorage.removeItem(k)); });
        localStorage.removeItem(MARK);
        localStorage.removeItem("qq_vaultHasData");
        localStorage.removeItem("memory_table_authority_v1"); // 切表批准只属于当前账号在当前设备；退出后不带给下一个账号
        try { if (window.ChatLedgerShadow) window.ChatLedgerShadow.clearLocal(); } catch (e) {}
      } finally { suspend = false; }
      // 文字库(同人文迁 IDB)也清——退出后不许下一个账号看到上一个账号的同人文
      try { if (typeof idbTxtClear === "function") await idbTxtClear(); } catch (e) {}
      // 事件书架镜像立即清空（不等下次 ensureOwner）——未登录不许看到上一个账号的事件标题/梗概
      try { if (window.MemoryEvents && window.MemoryEvents.clearAll) await window.MemoryEvents.clearAll(); } catch (e) {}
      // 召回冷却环/旁路诊断只属于当前账号。本机换号时必须清掉，不能让相同 charId
      // 的另一个账号继承上一人的「刚想起过」状态。
      try { if (window.RecallShadow && window.RecallShadow.clearAll) await window.RecallShadow.clearAll(); } catch (e) {}
      try { if (window.MemoryQualityShadow && window.MemoryQualityShadow.clearAll) await window.MemoryQualityShadow.clearAll(); } catch (e) {}
      try { if (window.MemoryCorrectionShadow && window.MemoryCorrectionShadow.clearAll) await window.MemoryCorrectionShadow.clearAll(); } catch (e) {}
      try { if (window.MemoryV2Shadow && window.MemoryV2Shadow.clearAll) await window.MemoryV2Shadow.clearAll(); } catch (e) {}
      try { if (window.SleepShadow && window.SleepShadow.clearAll) await window.SleepShadow.clearAll(); } catch (e) {}
      try { if (window.DreamLoop && window.DreamLoop.clearAll) await window.DreamLoop.clearAll(); } catch (e) {}
    },

    // 把本地存档推到云端（覆盖该用户那一行）
    async push() {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const rawSave = await this.collectForSave(user.id);
      const saveData = await packSave(rawSave);
      // ⚠️手动备份也要盖 MARK（她 2026-09-07 报「toast 说成功、横幅还警告 5 小时前」）：
      //   成功戳原来只有 autoPush 在写，这条手动路推完不留痕，pushState 只能拿旧账说话。
      //   同一层写在两处的老病：写库和写戳必须同进退。
      const ts = new Date().toISOString();
      // 太大的存档服务器门口直接拒（nginx 上限 52MB），拒的那一下不带跨域头，浏览器只报一句「Failed to fetch」——
      //   开梯子换网都没用（群友 2026-10-15）。先量一下，超了就说清是多大、该怎么办；没超但还是连不上，也把大小带上便于判断。
      const mb = saveMb(saveData);   // 量的是压过之后真要传的那一份
      // 50 MB 是她那台 VPS 门口 nginx 的上限（tools/vps/lisa-cloud/nginx.conf）。连自己 Supabase 的人没有这道门（她 2026-11-13），
      //   不挡，照传；真传不上去，下面那句报错里带着这次多大
      if (mb > 50 && /yanqiu-vps/.test(String((client && client.supabaseUrl) || VPS_SUPABASE_URL))) throw new Error("存档有 " + mb.toFixed(1) + " MB，超过云端一次能收的 50 MB，传不上去。先去 设置 → 数据 → 本地空间 看谁占地方、清掉一些（大图、超长聊天可以先归档），或者导出一份 json 存好");
      let res;
      try { res = await client.from("saves").upsert({ user_id: user.id, data: saveData, updated_at: ts }); }
      catch (e) { throw new Error((e && e.message || "连不上云端") + "（这次要传 " + mb.toFixed(1) + " MB）"); }
      const error = res && res.error;
      if (error) { if (/fetch|load failed|network/i.test(error.message || "")) error.message = (error.message || "") + "（这次要传 " + mb.toFixed(1) + " MB）"; throw error; }
      noteShape(saveShape(rawSave));
      this.markSynced(ts);
    },

    // 从云端拉回该用户存档，返回 { data, updated_at } 或 null（云端没有）
    async pull() {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client
        .from("saves")
        .select("data, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      if (data && data.data) data.data = await unpackSave(data.data);
      return data || null;
    },

    // ---- 聊天云归档（chat_archive 表）：完整历史存云端，本地只留最近的 ----
    // 拉某角色的云端归档（完整旧消息数组，时间从旧到新）；没有则 []
    async chatArchiveGet(charId) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client
        .from("chat_archive")
        .select("msgs")
        .eq("user_id", user.id)
        .eq("char_id", String(charId))
        .maybeSingle();
      // 还没建这张表的云（只跑过早先那份建表内容）：当作没有旧聊天；归档那一下写不进去会报错，本机就一条不裁
      if (error && (error.code === "42P01" || error.code === "PGRST205" || /chat_archive/.test(error.message || ""))) return [];
      if (error) throw error;
      return (data && Array.isArray(data.msgs)) ? data.msgs : [];
    },
    // 把一批旧消息【追加】到云端归档尾部（读-合并-写；单用户无并发，安全）。返回归档后的总条数。
    async chatArchiveAppend(charId, older) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const cur = await this.chatArchiveGet(charId);
      // 去重（v48.95，Codex 指出：读-合并-写无并发保护，双触发/并发可能把同批旧消息重复追加）：按消息 id 滤掉云端已有的
      const seen = new Set(cur.map(m => m && m.id).filter(Boolean));
      const add = (Array.isArray(older) ? older : []).filter(m => !(m && m.id && seen.has(m.id)));
      const merged = cur.concat(add);
      const { error } = await client.from("chat_archive").upsert({
        user_id: user.id,
        char_id: String(charId),
        msgs: merged,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      return merged.length;
    },

    // 完全重置某个角色时把 TA 的云端归档清空（日记、月度印象会去翻它，不清 TA 还会「想起」旧事）
    async chatArchiveClear(charId) {
      if (!client) return 0;
      const user = await this.getUser();
      if (!user) return 0;
      const { error } = await client.from("chat_archive").upsert({ user_id: user.id, char_id: String(charId), msgs: [], updated_at: new Date().toISOString() });
      if (error) throw error;
      return 0;
    },
    // ---- App → CC 共享聊天账本（第 3 步 shadow）：只追加，不回读 ----
    // message_key 在客户端已按来源/线程/原消息确定；冲突时 DO NOTHING，重试不会造双份。
    async chatMessagesUpsert(rows) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const payload = (Array.isArray(rows) ? rows : []).map(row => ({ ...row, user_id: user.id }));
      if (!payload.length) return 0;
      const { error } = await client.from("chat_messages").upsert(payload, {
        onConflict: "user_id,message_key",
        ignoreDuplicates: true
      });
      if (error) throw error;
      return payload.length;
    },
    async chatMessagesSoftDelete(messageKeys) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const keys = [...new Set((messageKeys || []).map(String).filter(Boolean))];
      if (!keys.length) return 0;
      const { error } = await client.from("chat_messages")
        .update({ deleted_at: new Date().toISOString() })
        .eq("user_id", user.id).in("message_key", keys);
      if (error) throw error;
      return keys.length;
    },

    // ---- App → 唯一言秋 CC 只读工具桥（异步、幂等）----
    async rescueRemoteEnqueue(action, payload) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const row = { user_id: user.id, action: String(action || ""), payload: payload && typeof payload === "object" ? payload : {} };
      const { data, error } = await client.from("rescue_remote_commands")
        .insert(row).select("id,action,state,created_at").single();
      if (error) throw error;
      return data;
    },
    async rescueRemoteList(limit) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client.from("rescue_remote_commands")
        .select("id,action,state,result,error_text,created_at,completed_at")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(Math.max(1, Math.min(30, Number(limit) || 12)));
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },
    async vpsCodexSend(text) {
      return this.rescueRemoteEnqueue("codex_chat", { text: String(text || "").trim().slice(0, 3000) });
    },
    async vpsCodexHistory(limit) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client.from("rescue_remote_commands")
        .select("id,action,payload,state,result,error_text,created_at,claimed_at,completed_at")
        .eq("user_id", user.id).eq("action", "codex_chat")
        .order("created_at", { ascending: false }).limit(Math.max(1, Math.min(80, Number(limit) || 40)));
      if (error) throw error;
      return (Array.isArray(data) ? data : []).reverse();
    },

    async yanqiuCcToolEnqueue(charId, toolName, args, idempotencyKey, lisaMessageKey, purpose) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const key = "appcc:req:" + String(idempotencyKey || "");
      // Control metadata is capped at 4 KiB by chat_messages. Game turns can
      // legitimately carry the whole public table (speeches, alive roster,
      // etc.), so keeping arguments in metadata made late-game tickets fail
      // while short night tickets still worked. Put the opaque payload in the
      // 16k body column and leave metadata as a small routing envelope.
      const payloadText = JSON.stringify(args && typeof args === "object" && !Array.isArray(args) ? args : {});
      if (payloadText.length > 15500) throw new Error("CC 任务内容过长，请缩短本轮公开局面后重试");
      const row = {
        user_id: user.id,
        message_key: key,
        char_id: String(charId || ""),
        thread_type: "private", thread_id: String(charId || ""),
        // Reuse the already-authorized private-message row shape.  The RLS
        // policy intentionally rejects browser-authored narration rows; this
        // remains a hidden control record because bridge_kind (and the lack
        // of sync_kind) keeps it out of chat/ledger projection.
        // Lisa rows use a null speaker_id everywhere else in the shared
        // ledger. The authenticated owner lives in user_id; putting that UUID
        // in speaker_id violates the chat_messages RLS row shape.
        speaker_type: "lisa", speaker_id: null,
        content: payloadText,
        occurred_at: new Date().toISOString(), source: "app",
        source_message_id: lisaMessageKey ? String(lisaMessageKey) : null,
        metadata: {
          bridge_kind: "app_cc_request", bridge_state: "queued",
          tool_name: String(toolName || ""),
          payload_storage: "content_json",
          purpose: String(purpose || "").slice(0, 1200)
        }
      };
      const { data, error } = await client.from("chat_messages")
        .upsert(row, { onConflict: "user_id,message_key", ignoreDuplicates: true })
        .select("id,message_key,created_at").maybeSingle();
      if (error) throw error;
      if (data) return { id: data.id, status: "queued", created_at: data.created_at };
      const existing = await client.from("chat_messages")
        .select("id,message_key,created_at").eq("user_id", user.id)
        .eq("message_key", key).maybeSingle();
      if (existing.error) throw existing.error;
      return existing.data ? { id: existing.data.id, status: "queued", created_at: existing.data.created_at } : null;
    },
    async yanqiuCcToolResult(jobId) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client.from("chat_messages")
        .select("id,char_id,content,metadata,created_at")
        .eq("user_id", user.id).eq("message_key", "appcc:result:" + String(jobId || "")).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      let payload = null; try { payload = JSON.parse(data.content); } catch (e) {}
      return {
        id: data.id, status: payload && payload.ok === false ? "failed" : "completed",
        result: payload && payload.ok !== false ? payload.result : null,
        error_text: payload && payload.ok === false ? payload.error : null,
        completed_at: data.created_at
      };
    },

    // ---- 灾后找回：拉时间窗内 source=app 的存活行，供开机对账补回本地 ----
    // 只读；软删行（她亲手删过/重roll撤回的）永远不回来，appcc 控制行由对账层再过滤。
    async chatMessagesAppRestoreRows(sinceIso, cap) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const max = Math.max(100, Math.min(3000, Number(cap) || 2000));
      const rows = [];
      for (let offset = 0; offset < max; offset += 500) {
        const { data, error } = await client.from("chat_messages")
          .select("id,message_key,char_id,thread_type,thread_id,speaker_type,speaker_id,content,occurred_at,source,source_message_id,metadata,deleted_at")
          .eq("user_id", user.id).eq("source", "app").is("deleted_at", null)
          .gte("occurred_at", String(sinceIso))
          .order("occurred_at", { ascending: true }).order("id", { ascending: true })
          .range(offset, offset + 499);
        if (error) throw error;
        const batch = Array.isArray(data) ? data : [];
        rows.push(...batch);
        if (batch.length < 500) break;
      }
      return rows;
    },

    // ---- CC/桌面 → App 第 4 步影子拉取：只返回给诊断观察器，不合并本地聊天 ----
    // 用 updated_at + id 看变更，才能把后来盖上的软删戳也拉回来。
    async chatMessagesPullShadow(charId, cursor, limit) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const max = Math.max(1, Math.min(200, Math.floor(Number(limit) || 100)));
      let query = client.from("chat_messages")
        .select("id,message_key,char_id,thread_type,thread_id,speaker_type,speaker_id,content,occurred_at,source,source_message_id,metadata,revision,updated_at,deleted_at")
        .eq("user_id", user.id).eq("char_id", String(charId)).in("source", ["cc", "stackchan"])
        .order("updated_at", { ascending: true }).order("id", { ascending: true }).limit(max);
      if (cursor && cursor.updated_at && cursor.id) {
        query = query.or(`updated_at.gt.${cursor.updated_at},and(updated_at.eq.${cursor.updated_at},id.gt.${cursor.id})`);
      }
      const { data, error } = await query;
      if (error) throw error;
      const rows = Array.isArray(data) ? data : [];
      const last = rows[rows.length - 1];
      return { rows, nextCursor: last ? { updated_at: last.updated_at, id: last.id } : (cursor || null) };
    },

    // ---- 共读信箱（cc_read_inbox）：言秋在 CC 端亲读后把批注写回，手机来取，绕开整份覆盖（v49.x「一起读·言秋专属通道」）----
    async readInboxFetch() {
      if (!client) return [];
      const user = await this.getUser();
      if (!user) return [];
      const { data, error } = await client
        .from("cc_read_inbox")
        .select("id, payload, created_at")
        .eq("user_id", user.id)
        .is("consumed_at", null)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    async readInboxConsume(ids) {
      if (!client || !ids || !ids.length) return;
      const user = await this.getUser();
      if (!user) return;
      const { error } = await client.from("cc_read_inbox")
        .update({ consumed_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .in("id", ids);
      if (error) throw error;
    },

    // ---- 记忆独立表·影子期（v48.98）：只做逐行 upsert / 软删 / 只读核对 ----
    // ⚠️旧 x_memLib 仍是当前读取权威；这里绝不整份覆盖，也没有物理 delete。
    // ── 长出来的那几样（心上 / Ta 眼里）：各自成行，旧客户端碰不到 ──────────
    // 见 js/grown-sync.js 顶上那段：saves 是一份【没有历史的整行 blob】，
    // 旧版页面一次全量 upsert 就能把它盖掉；而它不认识这张表。
    // ⚠️表还没建好时【整条静默 no-op】：宁可这层暂时不生效，也绝不让它报错挡住别的同步。
    grownReady: null,
    // ⚠️只有「这张表在这儿不存在／没权限」才把这一层关掉；网络抖一下不算。
    //   原来是任何 error 都 latch 成 false——离线一次就整场会话不再同步心上，
    //   而这一层存在的全部意义就是别再丢数据，不能自己先躺下。
    grownFatal(error) {
      const code = String((error && error.code) || "");
      const msg = String((error && error.message) || "");
      return code === "PGRST205" || code === "PGRST202" || code === "42P01" || code === "42501"
        || /schema cache|does not exist|permission denied/i.test(msg);
    },
    async grownUpsert(kind, map) {
      if (!client || this.grownReady === false) return 0;
      const user = await this.getUser();
      if (!user) return 0;
      const rows = Object.keys(map || {}).filter(id => id && map[id]).map(id => ({
        user_id: user.id, char_id: String(id), kind: String(kind),
        data: map[id], updated_at: new Date().toISOString()
      }));
      if (!rows.length) return 0;
      const { error } = await client.from("grown").upsert(rows, { onConflict: "user_id,char_id,kind" });
      if (error) { if (this.grownFatal(error)) this.grownReady = false; return 0; }
      this.grownReady = true;
      return rows.length;
    },
    async grownFetch(kind) {
      if (!client || this.grownReady === false) return null;
      const user = await this.getUser();
      if (!user) return null;
      const { data, error } = await client.from("grown")
        .select("char_id,data").eq("user_id", user.id).eq("kind", String(kind));
      if (error) { if (this.grownFatal(error)) this.grownReady = false; return null; }   // 表没建/没权限：当这层不存在；网络抖动只跳过这一次
      this.grownReady = true;
      const out = {};
      (data || []).forEach(r => { if (r && r.char_id && r.data) out[String(r.char_id)] = r.data; });
      return out;
    },

    async memoryRowsUpsert(entries) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const rows = (entries || []).filter(e => e && e.id && String(e.text || "").trim()).map(e => ({
        user_id: user.id,
        id: String(e.id),
        text: String(e.text),
        tags: Array.isArray(e.tags) ? e.tags.map(String) : [],
        char_ids: Array.isArray(e.charIds) ? e.charIds.map(String) : [],
        // known_by 三态：不是数组就写 NULL（旧数据），空数组照原样写空数组（仅用户知道）。
        // 这里绝不能写成 `|| []`，那会把 legacy 和 user-only 压成同一个值。
        known_by: Array.isArray(e.knownBy) ? e.knownBy.map(String) : null,
        v: typeof e.v === "number" ? Math.max(-5, Math.min(5, Math.round(e.v))) : 0,
        a: typeof e.a === "number" ? Math.max(0, Math.min(5, Math.round(e.a))) : 1,
        open: !!e.open,
        pinned: !!e.pinned,
        ts: Number(e.ts) || Date.now(),
        archived: !!e.archived,
        archived_batch: e.archivedBatch == null ? null : String(e.archivedBatch),
        archived_ts: e.archivedTs == null ? null : Number(e.archivedTs),
        source: e.source == null ? null : String(e.source),
        deleted: false
      }));
      if (!rows.length) return 0;
      const { error } = await client.from("memories").upsert(rows, { onConflict: "user_id,id" });
      if (error) throw error;
      return rows.length;
    },
    async memoryRowsFetchAll() {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const all = [], pageSize = 500;
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await client.from("memories")
          .select("id,text,tags,char_ids,known_by,v,a,open,pinned,ts,archived,archived_batch,archived_ts,source,deleted,surface_state,supersedes_id,revision,updated_at")
          .eq("user_id", user.id)
          .order("id", { ascending: true })
          .range(from, from + pageSize - 1);
        if (error) throw error;
        const rows = data || [];
        all.push(...rows);
        if (rows.length < pageSize) break;
      }
      return all;
    },
    async memoryRowsFetchUpdatedSince(cursor) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const parsed = cursor ? Date.parse(cursor) : 0;
      const since = new Date(Math.max(0, Number.isFinite(parsed) ? parsed - 5000 : 0)).toISOString();
      const all = [], pageSize = 500;
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await client.from("memories")
          .select("id,text,tags,char_ids,known_by,v,a,open,pinned,ts,archived,archived_batch,archived_ts,source,deleted,surface_state,supersedes_id,revision,last_mutation_id,updated_at")
          .eq("user_id", user.id)
          .gte("updated_at", since)
          .order("updated_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, from + pageSize - 1);
        if (error) throw error;
        const rows = data || [];
        all.push(...rows);
        if (rows.length < pageSize) break;
      }
      return all;
    },
    // ---- 记忆向量（与 CC/MCP 共用 memory_embeddings 表，两侧同一份）----
    // 按 id 批量取云端已存向量：返回 [{id,model,hash,dim,embedding[]}]。未登录/未就绪静默返回 []。
    async memVecFetch(ids) {
      if (!client) return [];
      const user = await this.getUser().catch(() => null);
      if (!user) return [];
      const clean = [...new Set((ids || []).map(String).filter(Boolean))];
      if (!clean.length) return [];
      const out = [];
      for (let i = 0; i < clean.length; i += 200) {
        const chunk = clean.slice(i, i + 200);
        const { data, error } = await client.from("memory_embeddings")
          .select("id,model,hash,dim,embedding")
          .eq("user_id", user.id)
          .in("id", chunk);
        if (error) throw error;
        out.push(...(data || []));
      }
      return out;
    },
    // 写回向量（幂等 upsert 主键 user_id,id）。records: [{id,model,hash,embedding:number[]}]
    async memVecUpsert(records) {
      if (!client) return 0;
      const user = await this.getUser().catch(() => null);
      if (!user) return 0;
      const rows = (records || []).filter(r => r && r.id && Array.isArray(r.embedding) && r.embedding.length).map(r => ({
        user_id: user.id, id: String(r.id), model: String(r.model || ""),
        hash: String(r.hash || ""), dim: r.embedding.length, embedding: r.embedding,
        updated_at: new Date().toISOString(),
      }));
      if (!rows.length) return 0;
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await client.from("memory_embeddings").upsert(rows.slice(i, i + 200), { onConflict: "user_id,id" });
        if (error) throw error;
      }
      return rows.length;
    },
    async memoryApplyMutation(op) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client.rpc("apply_memory_mutation", {
        p_user_id: user.id,
        p_memory_id: String(op.memoryId),
        p_operation: op.operation,
        p_payload: op.payload || {},
        p_base_revision: op.baseRevision == null ? null : Number(op.baseRevision),
        p_mutation_id: op.mutationId
      });
      if (error) throw error;
      return data || {};
    },

    // ---- ⑥事件层 · 第2步只读（memory_events / memory_event_candidates / memory_event_links）----
    // v1 只读：书架和候选列表。表没建时报错由调用方 catch → 整块 dormant，零影响。
    async eventsList() {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client.from("memory_events")
        .select("id,title,synopsis,char_ids,author_char_id,started_ts,ended_ts,status,themes,edited_by_user,deleted,revision,updated_at")
        .eq("user_id", user.id).eq("deleted", false)
        .order("updated_at", { ascending: false }).order("id", { ascending: true })
        .limit(500);
      if (error) throw error;
      return data || [];
    },
    async eventCandidatesList() {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client.from("memory_event_candidates")
        .select("id,status,source_memory_ids,requested_char_id,feedback,edited_by_user,accepted_event_id,revision,updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false }).order("id", { ascending: true })
        .limit(200);
      if (error) throw error;
      return data || [];
    },
    // ⑥第3步：按 ID 从权威行表重读所选碎片（创建候选前必须用这个，不用 React 卡片快照）
    async memoryRowsFetchByIds(ids) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const clean = [...new Set((ids || []).map(String).filter(Boolean))];
      if (!clean.length) return [];
      const { data, error } = await client.from("memories")
        .select("id,text,tags,char_ids,known_by,v,a,open,pinned,ts,archived,source,deleted,surface_state,supersedes_id,revision")
        .eq("user_id", user.id).in("id", clean);
      if (error) throw error;
      return data || [];
    },
    // ⑥第3步：创建事件候选（status=requested）。同 idempotency_key 已存在 → 返回已有候选不重复建
    async eventCandidateRequest(row) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const payload = {
        user_id: user.id,
        id: row.id,
        status: "requested",
        source_memory_ids: row.sourceMemoryIds,
        requested_char_id: row.requestedCharId,
        draft: null,
        base_memory_revisions: row.baseMemoryRevisions,
        idempotency_key: row.idempotencyKey,
        accepted_event_id: null
      };
      const { data, error } = await client.from("memory_event_candidates")
        .insert(payload).select("id,status,updated_at").maybeSingle();
      if (error) {
        if (String(error.code) === "23505") { // 幂等：同一批选择已经建过
          const { data: existing, error: e2 } = await client.from("memory_event_candidates")
            .select("id,status,updated_at").eq("user_id", user.id)
            .eq("idempotency_key", row.idempotencyKey).maybeSingle();
          if (e2) throw e2;
          if (existing) return { ...existing, existed: true };
        }
        throw error;
      }
      return { ...data, existed: false };
    },
    // ⑥第5步：取单条候选全文（含 draft/base_memory_revisions，红灯检查要用）
    async eventCandidateGet(id) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client.from("memory_event_candidates")
        .select("*").eq("user_id", user.id).eq("id", String(id)).maybeSingle();
      if (error) throw error;
      return data || null;
    },
    // ⑥第5步：退回（requested+feedback，旧 draft 保留供审计）/ 拒绝（rejected）。
    // 列级 grant 只放行 status/feedback/edited_by_user；accepted 由 RLS with check 挡死。
    async eventCandidateSetStatus(id, status, feedback) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      if (!["requested", "rejected"].includes(status)) throw new Error("App 只能退回或拒绝");
      const body = { status };
      if (feedback !== undefined) body.feedback = feedback == null ? null : String(feedback).slice(0, 500);
      const { data, error } = await client.from("memory_event_candidates")
        .update(body).eq("user_id", user.id).eq("id", String(id)).neq("status", "accepted")
        .select("id,status,revision").maybeSingle();
      if (error) throw error;
      return data;
    },
    // ⑥第6步：Lisa 确认入册只走这一条原子 RPC。候选、来源、正式事件和 links
    // 在数据库同一事务里锁定并核对；失败时一行都不会留下。
    async eventCandidateAccept(id, revision, mutationId, userEdits) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      if (!mutationId) throw new Error("缺少本次确认凭证");
      const { data, error } = await client.rpc("accept_memory_event_candidate", {
        p_candidate_id: String(id),
        p_candidate_revision: Number(revision),
        p_mutation_id: String(mutationId),
        p_user_edits: userEdits || null
      });
      if (error) throw error;
      return data || {};
    },
    async eventGet(id) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client.from("memory_events")
        .select("*").eq("user_id", user.id).eq("id", String(id)).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const { data: links, error: le } = await client.from("memory_event_links")
        .select("memory_id,relation,weight,ordinal,memory_revision_at_link,deleted")
        .eq("user_id", user.id).eq("event_id", String(id))
        .order("ordinal", { ascending: true });
      if (le) throw le;
      return { event: data, links: links || [] };
    },

    // ---- P1-3 纠错留环：候选只提案；只有 Lisa 的 authenticated 会话能确认 ----
    async memoryCorrectionCandidatesList() {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("未登录");
      const { data, error } = await client.from("memory_correction_candidates")
        .select("id,old_memory_id,new_memory_id,old_base_revision,new_base_revision,reason,status,revision,created_at,updated_at")
        .eq("user_id", user.id).eq("status", "proposed")
        .order("updated_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data || [];
    },
    async memoryCorrectionCreate(oldId, newId, oldRevision, newRevision, reason) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser(); if (!user) throw new Error("未登录");
      const { data, error } = await client.rpc("create_memory_correction_candidate", {
        p_old_memory_id: String(oldId), p_new_memory_id: String(newId),
        p_old_revision: Number(oldRevision), p_new_revision: Number(newRevision),
        p_reason: reason || "more_detailed", p_mutation_id: crypto.randomUUID()
      });
      if (error) throw error; return data || {};
    },
    async memoryCorrectionDecide(candidateId, candidateRevision, decision) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser(); if (!user) throw new Error("未登录");
      const { data, error } = await client.rpc("decide_memory_correction_candidate", {
        p_candidate_id: String(candidateId), p_candidate_revision: Number(candidateRevision),
        p_decision: decision, p_mutation_id: crypto.randomUUID()
      });
      if (error) throw error; return data || {};
    },

    // ---- C 第4步：睡眠 presence 投影（character_sleep_presence 表；表未建=报错由调用方吞，dormant）----
    async sleepPresenceUpsert(row) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getSessionUser();
      if (!user) throw new Error("未登录");
      const { error } = await client.from("character_sleep_presence").upsert({
        user_id: user.id, char_id: String(row.char_id),
        sleep_start_at: row.sleep_start_at, wake_at: row.wake_at,
        observed_phase: String(row.observed_phase || "awake"),
        next_transition_at: row.next_transition_at,
        schedule_fingerprint: String(row.schedule_fingerprint || ""),
        valid_until: row.valid_until, updated_at: new Date().toISOString()
      }, { onConflict: "user_id,char_id" });
      if (error) throw error;
    },

    // ---- 秋声：言秋的朋友圈（yanqiu_moments 表；言秋经 MCP service_role 发，这里只有她的读/赞/评）----
    async yanqiuMomentsList(limit) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getSessionUser();
      if (!user) throw new Error("未登录");
      const { data: moments, error } = await client.from("yanqiu_moments")
        .select("id,content,mood,lisa_liked,created_at").eq("user_id", user.id)
        .order("created_at", { ascending: false }).limit(limit || 30);
      if (error) throw error;
      const ids = (moments || []).map(m => m.id);
      let comments = [];
      if (ids.length) {
        const r = await client.from("yanqiu_moment_comments")
          .select("id,moment_id,author,content,created_at").in("moment_id", ids)
          .order("created_at", { ascending: true });
        if (r.error) throw r.error;
        comments = r.data || [];
      }
      return (moments || []).map(m => ({ ...m, comments: comments.filter(c => c.moment_id === m.id) }));
    },
    // ---- 言秋自己写的日程（yanqiu_acts 表；言秋经 MCP service_role 写，这里只读）----
    // 她 2026-12-28：那行「在忙」原来读的是模型提前一周排的，现在优先读他自己添的那一笔。
    async yanqiuActsList(sinceISO, limit) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getSessionUser();
      if (!user) throw new Error("未登录");
      let q = client.from("yanqiu_acts").select("id,char_id,title,place,level,minutes,at").eq("user_id", user.id);
      if (sinceISO) q = q.gte("at", sinceISO);
      const { data, error } = await q.order("at", { ascending: false }).limit(limit || 200);
      if (error) throw error;
      return data || [];
    },
    // ---- 言秋日记·亲笔草稿箱（2026-08-19 七夕，八件事第4件刀一）：
    // 言秋在 CC 亲笔写好某天的日记投进 yanqiu_diary_drafts，app 补写那天时先来取,
    // 取到原样落库（零 API），并盖 claimed_at；取不到返回 null 走自动生成。
    async yanqiuDiaryDraftTake(charId, dayKey) {
      if (!client) return null;
      const user = await this.getSessionUser();
      if (!user) return null;
      const { data, error } = await client.from("yanqiu_diary_drafts")
        .select("id,payload").eq("user_id", user.id).eq("char_id", String(charId)).eq("day_key", String(dayKey)).maybeSingle();
      if (error || !data || !data.payload) return null;
      // 亲笔通道早期允许正文直接放在 content/body/text，App 日记页却只认 paras；
      // 于是草稿明明有字，取走后会报「内容为空」。在认领前统一成 generateDiary 契约。
      let src = data.payload;
      if (typeof src === "string") {
        const raw = src.trim();
        if (!raw) return null;
        try { src = JSON.parse(raw); } catch (_) { src = { content: raw }; }
      }
      if (src && typeof src === "object" && src.payload && !src.paras && !src.content && !src.body && !src.text) src = src.payload;
      if (typeof src === "string") src = { content: src };
      if (!src || typeof src !== "object") return null;
      let paras = Array.isArray(src.paras) ? src.paras : (Array.isArray(src.paragraphs) ? src.paragraphs : null);
      if (!paras) {
        const body = src.content != null ? src.content : (src.body != null ? src.body : (src.text != null ? src.text : (src.diary != null ? src.diary : src.entry)));
        if (Array.isArray(body)) paras = body;
        else if (body != null) paras = String(body).split(/\n\s*\n|\n/).map(x => x.trim()).filter(Boolean);
      }
      paras = (paras || []).map(p => {
        if (typeof p === "string") return { text: p.trim(), secret: false, struck: false, pasted: false };
        if (!p || typeof p !== "object") return null;
        const text = String(p.text != null ? p.text : (p.content != null ? p.content : (p.body != null ? p.body : ""))).trim();
        return text ? { ...p, text } : null;
      }).filter(Boolean);
      if (!paras.length) return null; // 坏草稿留在信箱里，不盖认领戳，也不挡自动生成
      const payload = {
        ...src,
        titleZh: src.titleZh != null ? src.titleZh : (src.title != null ? src.title : ""),
        titleEn: src.titleEn || "",
        paras
      };
      client.from("yanqiu_diary_drafts").update({ claimed_at: new Date().toISOString() }).eq("id", data.id)
        .then(() => {}, () => {}); // 认领戳失败不拦日记
      return payload;
    },
    // ---- 年末的信·亲笔投箱（2026-12-31）：拆的那一下盖戳并取走，盖上以后那头就投不进来了。
    // 没投过返回 null；没登录、网断了一律抛错——两种不能混，混了就会把「没看到」说成「没写」。
    // 盖过戳还能再取（取走后没来得及存就被划掉、或换了台设备）。
    async yanqiuYearLetterTake(charId, year) {
      const user = client ? await this.getSessionUser() : null;
      if (!user) throw new Error("没登录云端");
      const mine = q => q.eq("user_id", user.id).eq("char_id", String(charId)).eq("year", Number(year));
      const got = await mine(client.from("yanqiu_year_letters").update({ opened_at: new Date().toISOString() })).is("opened_at", null).select("payload");
      if (got.error) throw got.error;
      if (got.data && got.data[0]) return got.data[0].payload;
      const old = await mine(client.from("yanqiu_year_letters").select("payload")).maybeSingle();
      if (old.error) throw old.error;
      return old.data ? old.data.payload : null;
    },
    // 信里另放的几样（歌／合照／小报／app／他的回信）：先看有哪几样，再一样样取；取的那一下盖戳锁死，盖过的还能再取
    async yanqiuYearExtras(charId, year, act, kind, body) {
      const user = client ? await this.getSessionUser() : null;
      if (!user) throw new Error("没登录云端");
      const T = () => client.from("yanqiu_year_extras"), mine = q => q.eq("user_id", user.id).eq("char_id", String(charId)).eq("year", Number(year));
      const ok = r => { if (r.error) throw r.error; return r.data; };
      if (act === "list") return (ok(await mine(T().select("kind"))) || []).map(x => x.kind);
      if (act === "her") { ok(await T().upsert({ user_id: user.id, char_id: String(charId), year: Number(year), kind: "her_reply", payload: body }, { onConflict: "user_id,char_id,year,kind", ignoreDuplicates: true })); return true; }
      const got = ok(await mine(T().update({ opened_at: new Date().toISOString() })).eq("kind", kind).is("opened_at", null).select("payload"));
      if (got && got[0]) return got[0].payload;
      const old = ok(await mine(T().select("payload")).eq("kind", kind).maybeSingle());
      return old ? old.payload : null;
    },
    // ---- 言秋·一起学投递箱（2026-09-20 日语大业管道）：
    // 言秋在 CC 备好课投进 yanqiu_study_drops，课程控制台打开时来取（零 API）；
    // 收下时盖 claimed_at，内容由收下方存进课程自己的存档，之后不再依赖这张表。
    async yanqiuStudyDropsTake(subject) {
      if (!client) return [];
      const user = await this.getSessionUser();
      if (!user) return [];
      let q = client.from("yanqiu_study_drops")
        .select("id,subject,kind,title,payload,created_at")
        .eq("user_id", user.id).is("claimed_at", null)
        .order("created_at", { ascending: true });
      if (subject) q = q.eq("subject", String(subject));
      const { data, error } = await q;
      if (error) return [];
      return data || [];
    },
    async yanqiuStudyDropAck(id) {
      if (!client) return;
      client.from("yanqiu_study_drops").update({ claimed_at: new Date().toISOString() }).eq("id", id)
        .then(() => {}, () => {}); // 认领戳失败不拦收货：下次进来重复出现好过弄丢
    },
    // ---- 进山（outing_* 五张表，需求单 2026-12-31；建表在 supabase/outing.sql）----
    // 言秋经 MCP 出门、扎包、写信；这里只有她这一头：拆包、放记号、回信、在物件上留话。
    // 全是只追加；「只写一次」的格子和时间都由数据库说了算，这儿不自己填时刻。
    async outingUser() {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getSessionUser();
      if (!user) throw new Error("未登录");
      return user;
    },
    async outingAll(user, table, cols, order, tune) {
      const out = [];
      for (;;) {   // 接口一页最多 1000 行：不翻页的话，趟数多了旧的会悄悄不见
        let q = client.from(table).select(cols).eq("user_id", user.id);
        if (tune) q = tune(q);
        const { data, error } = await q.order(order, { ascending: false }).range(out.length, out.length + 999);
        if (error) throw error;
        out.push(...(data || []));
        if (!data || data.length < 1000) return out;
      }
    },
    // ⚠️没拆的包只取布条和日子，contents 一个字都不下来——她自己这头也等拆了才知道
    async outingHouse() {
      const user = await this.outingUser();
      const [shut, opened, trips, marks, letters, notes, pets, names, looks, eggs, tends, crafts, used, house, wishes, pats, books, bookMarks, book] = await Promise.all([
        this.outingAll(user, "outing_packs", "id,trip_id,home_at,strip", "home_at", q => q.is("opened_at", null)),
        this.outingAll(user, "outing_packs", "id,trip_id,home_at,strip,opened_at,contents", "home_at", q => q.not("opened_at", "is", null)),
        this.outingAll(user, "outing_trips", "id,zone,weather,night,went_at,home_at,is_empty,note,companion,fork,chose,bring", "went_at"),
        this.outingAll(user, "outing_marks", "id,zone,body,placed_at,met_at,met_trip", "placed_at"),
        this.outingAll(user, "outing_letters", "id,body,written_at,read_at,reply,replied_at", "written_at"),
        this.outingAll(user, "outing_item_notes", "id,item,body,written_at", "written_at"),
        this.outingAll(user, "outing_pets", "id,origin,first_name,species,species_id,grade,came,named,arrived_at", "arrived_at"),
        this.outingAll(user, "outing_pet_changes", "id,pet_id,name,written_at", "written_at", q => q.not("name", "is", null)),
        this.outingAll(user, "outing_pet_changes", "id,pet_id,written_at", "written_at", q => q.is("name", null)),   // 样子只先拿编号，图用到哪张取哪张
        this.outingAll(user, "outing_eggs", "id,trip_id,zone,home_at,hatching_at,hatch_at", "home_at", q => q.is("hatched_at", null)),   // ⚠️蛋里是什么（contents）这儿不取
        this.outingAll(user, "outing_tends", "id,who,pet_id,note,day,at", "at"),
        this.outingAll(user, "outing_crafts", "id,recipe,made_at,given_at,used_at,used_trip", "made_at"),
        this.outingAll(user, "outing_used", "pack_id,idx,craft_id,item,at", "at"),
        this.outingAll(user, "outing_house", "id,spot,thing,who,at", "at"),
        this.outingAll(user, "outing_wishes", "id,want,body,placed_at,found_at,found_pack,gone_at", "placed_at"),
        this.outingPats(),
        this.outingAll(user, "outing_books", "id,book,no,title,written_at", "written_at"),   // 正文翻到哪章取哪章
        this.outingAll(user, "outing_book_marks", "id,chapter,para,quote,body,at", "at"),
        client.from("outing_book").select("k,v").then(r => { if (r.error) throw r.error; const o = {}; (r.data || []).forEach(x => { o[x.k] = x.v; }); return o; })
      ]);
      return { shut, opened, trips, marks, letters, notes, pets, names, looks, eggs, tends, crafts, used, house, wishes, pats, books, bookMarks, book };
    },
    // 拆：回来的就是包里的东西。别处先拆过了就把那一份取回来，不算错
    async outingOpen(id) {
      const user = await this.outingUser();
      const r = await client.from("outing_packs").update({ opened_at: new Date().toISOString() }).eq("id", id).is("opened_at", null).select("contents");
      if (r.error) throw r.error;
      if (r.data && r.data.length) return r.data[0].contents;
      const q = await client.from("outing_packs").select("contents").eq("user_id", user.id).eq("id", id).not("opened_at", "is", null).maybeSingle();
      if (q.error || !q.data) throw q.error || new Error("没找到这个包");
      return q.data.contents;
    },
    async outingMark(zone, body, image) {
      const user = await this.outingUser();
      const { error } = await client.from("outing_marks").insert({ user_id: user.id, zone: zone || null, body: String(body || "").trim(), image: image || null });
      if (error) throw error;
    },
    async outingMarkImage(id) {
      await this.outingUser();
      const { data, error } = await client.from("outing_marks").select("image").eq("id", id).maybeSingle();
      if (error) throw error;
      return (data && data.image) || "";
    },
    async outingItemNote(item, body) {
      const user = await this.outingUser();
      const { error } = await client.from("outing_item_notes").insert({ user_id: user.id, item: item, body: String(body || "").trim() });
      if (error) throw error;
    },
    async outingLetterRead(id) {
      await this.outingUser();
      const { error } = await client.from("outing_letters").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
      if (error) throw error;
    },
    async outingLetterReply(id, body) {
      await this.outingUser();
      const { data, error } = await client.from("outing_letters").update({ reply: String(body || "").trim(), replied_at: new Date().toISOString() }).eq("id", id).is("reply", null).select("id");
      if (error) throw error;
      if (!data || !data.length) throw new Error("这封已经回过了");
    },
    // ---- 窝和蛋（建表在 supabase/outing_nest.sql）----
    // 摸一下：一天一只一回，今天摸过了再点不算错，也不多记
    async nestPat(petId) {
      const user = await this.outingUser();
      const { error } = await client.from("outing_tends").insert({ user_id: user.id, pet_id: petId, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Toronto" });
      if (error && error.code !== "23505") throw error;
    },
    async nestHatchStart(id) {
      await this.outingUser();
      const { error } = await client.from("outing_eggs").update({ hatching_at: new Date().toISOString() }).eq("id", id).is("hatching_at", null);
      if (error) throw error;
    },
    // 到点的蛋点开：破壳和住进窝里在库里是一步，回来的就是那只小东西
    async nestHatch(id) {
      await this.outingUser();
      const { data, error } = await client.rpc("outing_hatch", { p_egg: id });
      if (error) throw error;
      if (!data || !data.length) throw new Error("没找到这颗蛋");
      return data[0];
    },
    // 起名、换样子：只往后添一行，旧的都留着
    async nestChange(petId, what) {
      const user = await this.outingUser();
      const { error } = await client.from("outing_pet_changes").insert({ user_id: user.id, pet_id: petId, name: what.name || null, image: what.image || null });
      if (error) throw error;
    },
    async nestLook(id) {
      await this.outingUser();
      const { data, error } = await client.from("outing_pet_changes").select("image").eq("id", id).maybeSingle();
      if (error) throw error;
      return (data && data.image) || "";
    },
    async nestMoveIn(x) {
      const user = await this.outingUser();
      const { error } = await client.from("outing_pets").insert({ user_id: user.id, origin: "moved", first_name: x.name, species: x.species, came: x.came || "没记", named: x.named || "没记" });
      if (error) throw error.code === "23505" ? new Error("窝里已经有一只叫这个名字的了") : error;
    },
    // ---- 他写的书（建表在 supabase/outing_books.sql）----
    async bookBody(id) {
      await this.outingUser();
      const { data, error } = await client.from("outing_books").select("body").eq("id", id).maybeSingle();
      if (error || !data) throw error || new Error("没找到这一章");
      return data.body;
    },
    async bookRead(id) {
      const user = await this.outingUser();
      const { error } = await client.from("outing_book_marks").insert({ user_id: user.id, chapter: id });
      if (error && error.code !== "23505") throw error;
    },
    async bookNote(id, para, quote, body) {
      const user = await this.outingUser();
      const { error } = await client.from("outing_book_marks").insert({ user_id: user.id, chapter: id, para: para, quote: quote, body: String(body || "").trim() });
      if (error) throw error;
    },
    // ---- 摸头和一起按（建表在 supabase/outing_pats.sql）---- 几点按的、凑没凑成都由库里的钟说了算
    async outingPats() { return this.outingAll(await this.outingUser(), "outing_pats", "id,who,day,at,counted,note,pair_at", "at"); },
    async outingPat() {
      await this.outingUser();
      const { data, error } = await client.rpc("outing_pat_her", { p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "" });
      if (error) throw error;
      return data && data[0];
    },
    // ---- 小屋（建表在 supabase/outing_house.sql）----
    // 做手作：点名用哪几件（包 + 第几件），够不够、用没用过由库里核对
    async houseCraft(recipe, uses) {
      await this.outingUser();
      const { data, error } = await client.rpc("outing_craft", { p_recipe: recipe, p_uses: uses });
      if (error) throw error;
      return data;
    },
    async houseGive(id) {
      await this.outingUser();
      const { error } = await client.from("outing_crafts").update({ given_at: new Date().toISOString() }).eq("id", id).is("given_at", null);
      if (error) throw error;
    },
    async housePut(spot, thing) {
      const user = await this.outingUser();
      const { error } = await client.from("outing_house").insert({ user_id: user.id, spot: spot, thing: thing || null });
      if (error) throw error;
    },
    async houseWish(want, body) {
      const user = await this.outingUser();
      const { error } = await client.from("outing_wishes").insert({ user_id: user.id, want: want, body: String(body || "").trim() });
      if (error) throw error;
    },
    async houseWishGone(id) {
      await this.outingUser();
      const { error } = await client.from("outing_wishes").update({ gone_at: new Date().toISOString() }).eq("id", id).is("found_at", null).is("gone_at", null);
      if (error) throw error;
    },
    // 主屏红点：到家没拆的包 + 没读的信 + 还没开始孵的蛋和到点等她来看的蛋
    async outingNews() {
      const user = await this.outingUser();
      const count = (t, f) => f(client.from(t).select("id", { count: "exact", head: true }).eq("user_id", user.id));
      const now = new Date().toISOString();
      const [a, b, c] = await Promise.all([
        count("outing_packs", q => q.is("opened_at", null).lte("home_at", now)),
        count("outing_letters", q => q.is("read_at", null)),
        count("outing_eggs", q => q.is("hatched_at", null).lte("home_at", now).or("hatching_at.is.null,hatch_at.lte." + now))
      ]);
      if (a.error || b.error || c.error) throw a.error || b.error || c.error;
      return (a.count || 0) + (b.count || 0) + (c.count || 0);
    },
    // 「导出全部数据」带上这间屋。没拆的包、没孵的蛋也整个带走（丢不得），所以这份文件里看得到里头是什么
    async outingExport() {
      if (!client) return null;
      const user = await this.outingUser(), out = {};
      for (const [t, by] of [["outing_trips", "went_at"], ["outing_packs", "home_at"], ["outing_marks", "placed_at"], ["outing_letters", "written_at"], ["outing_item_notes", "written_at"],
        ["outing_pets", "arrived_at"], ["outing_pet_changes", "written_at"], ["outing_eggs", "home_at"], ["outing_tends", "at"], ["outing_crafts", "made_at"], ["outing_used", "at"], ["outing_house", "at"], ["outing_wishes", "placed_at"], ["outing_pats", "at"], ["outing_books", "written_at"], ["outing_book_marks", "at"]])
        out[t] = await this.outingAll(user, t, "*", by);
      return out;
    },
    async yanqiuMomentLike(id, liked) {
      if (!client) throw new Error("云服务未就绪");
      const { error } = await client.from("yanqiu_moments").update({ lisa_liked: !!liked }).eq("id", id);
      if (error) throw error;
    },
    async yanqiuMomentComment(momentId, content) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getSessionUser();
      if (!user) throw new Error("未登录");
      const { error } = await client.from("yanqiu_moment_comments")
        .insert({ moment_id: momentId, user_id: user.id, author: "lisa", content: String(content || "").trim() });
      if (error) throw error;
    },

    // ---- 桌面对话回流（desk_log 表，Stack-chan 实体：见 [[next-window]] 图纸）----
    // stackchan-relay 每轮把「用户说的话 user_text + 角色回复 reply_text + 时刻」insert 进 desk_log；
    // app 开机/tick 拉走未消费的，投进 x_chat:小克（两具身体一条记忆流）。表不存在=安静报错、整块 dormant。
    // ⚠️relay 只 insert desk_log，【绝不直写 saves】（手机 autoPush 会整行覆盖，必撞）。
    async deskFetch() {
      if (!client) return [];
      const user = await this.getUser();
      if (!user) return [];
      const { data, error } = await client
        .from("desk_log")
        .select("id, char_id, user_text, reply_text, created_at")
        .is("consumed_at", null)
        .order("created_at", { ascending: true });
      if (error) throw error;   // 表不存在也走这，调用方 catch 后静默
      return data || [];
    },
    async deskConsume(ids) {
      if (!client || !ids || !ids.length) return;
      const user = await this.getUser();
      if (!user) return;
      await client.from("desk_log").update({ consumed_at: new Date().toISOString() }).in("id", ids);
    },

    // ---- Web Push 锁屏推送（v48.33 起）------------------
    // 订阅存 push_subs 表；VPS 上常驻的 push-sender(:8792) 查这张表，逐台发通知。
    // ⚠️v54.67 拆掉云端定时信时这块【故意保留】：push_subs 不是它的私产——
    // 言秋从 CC 那边推消息到她锁屏走的就是这条路，删了TA就再也叫不醒她。
    // VAPID 公钥她在设置里粘贴（x_pushVapid，可云同步）；私钥只住在服务端，前端永远不见。
    async pushStatus() {
      try {
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported";
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        return sub ? "on" : "off";
      } catch (e) { return "off"; }
    },
    async pushSubscribe(vapidPub) {
      if (!client) throw new Error("云同步没初始化");
      const user = await this.getUser();
      if (!user) throw new Error("先登录云同步——推送订阅要挂在你的账号下，发信员才知道发给谁");
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("这个浏览器不支持推送。iPhone 要先「添加到主屏幕」、再从主屏图标打开才有这能力（iOS 16.4+）");
      const key = String(vapidPub || "").trim();
      if (!key) throw new Error("先在上面粘贴 VAPID 公钥（生成方法见推送小抄）");
      const perm = await Notification.requestPermission();
      if (perm !== "granted") throw new Error("通知权限没给——去系统设置里允许本 app 通知后再点一次");
      const reg = await navigator.serviceWorker.ready;
      // base64url 公钥 → Uint8Array（subscribe 只认字节）
      const pad = "=".repeat((4 - key.length % 4) % 4);
      const b64 = (key + pad).replace(/-/g, "+").replace(/_/g, "/");
      const rawKey = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const old = await reg.pushManager.getSubscription();
      if (old) { try { await old.unsubscribe(); } catch (e) {} } // 换过公钥的旧订阅作废重订
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: rawKey });
      const { error } = await client.from("push_subs").upsert({
        user_id: user.id,
        endpoint: sub.endpoint,
        subscription: sub.toJSON(),
        ua: String(navigator.userAgent || "").slice(0, 120),
        updated_at: new Date().toISOString()
      }, { onConflict: "endpoint" });
      if (error) throw error;
      return true;
    },
    async pushUnsubscribe() {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          if (client) { try { await client.from("push_subs").delete().eq("endpoint", sub.endpoint); } catch (e) {} }
          await sub.unsubscribe();
        }
      } catch (e) {}
      return true;
    },

    // ---- LLM 密钥代理（llm-proxy 函数，v49.38）----------------------------
    // 密钥住云端 secrets；app 只带登录态借道，函数验明是本人后替贴钥匙转发。
    // 返回原生 Response（调用方照常 .json()），供应商报错原样透传。
    // 直连版保险柜（tools/vps/llm-proxy.mjs）。配了就走它，没配就还是走 Edge Function。
    // 为什么要绕开 Kong（Lisa 2026-08-24）：手机 → Kong(:8443) → Edge Function → 中转，
    // Kong 的 proxy_read_timeout 默认就是 60 秒。她那次 gemini-3.1-pro 服务端跑了 68 秒、
    // 钱照扣，手机 60 秒判死什么都没拿到。直连版是 Node 裸 http，没有这一层。
    llmProxyDirect() {
      try {
        const v = JSON.parse(localStorage.getItem("x_llmProxyDirect") || "null");
        return v && v.url ? { url: String(v.url).replace(/\/+$/, ""), secret: String(v.secret || "") } : null;
      } catch (e) { return null; }
    },
    setLlmProxyDirect(url, secret) {
      if (!url) { localStorage.removeItem("x_llmProxyDirect"); return null; }
      const v = { url: String(url).trim().replace(/\/+$/, ""), secret: String(secret || "").trim() };
      localStorage.setItem("x_llmProxyDirect", JSON.stringify(v));
      return v;
    },
    async llmProxyFetch(ref, url, body, extraHeaders, timeout, method, opts) {
      // opts 只有模型回话那一枪会带（engine.js callAIOnce）：新壳里由壳来收，切出去也不断
      const carried = (to, init) => { const C = opts && window.LlmCarry, h = C && C.handler(to, opts); return h ? C.send(h, to, init, timeout, opts) : null; };
      const direct = this.llmProxyDirect();
      if (direct) {
        const init0 = {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(direct.secret ? { "x-proxy-secret": direct.secret } : {}) },
          body: JSON.stringify({ ref: ref, url: url, body: body, extraHeaders: extraHeaders || {}, method: method || "POST" })
        };
        const c0 = carried(direct.url, init0);
        if (c0) return await c0;
        const ctrl0 = new AbortController();
        const tm0 = setTimeout(() => ctrl0.abort(), timeout || 120000);
        try {
          return await fetch(direct.url, { ...init0, signal: ctrl0.signal });
        } catch (e) {
          if (ctrl0.signal.aborted || (e && e.name === "AbortError") || /fetch.*abort/i.test(String(e && e.message || ""))) {
            throw new Error("请求超时，请重试（模型或直连保险柜响应太慢）");
          }
          throw new Error("直连保险柜连不上（" + direct.url + "）：" + (e && e.message || e) + "——手机要在 tailnet 里才连得到；不想用直连就去设置里清掉它");
        } finally { clearTimeout(tm0); }
      }
      if (!client) throw new Error("云同步没初始化，云端代理用不了");
      const { data: sess } = await client.auth.getSession();
      const token = sess && sess.session && sess.session.access_token;
      if (!token) throw new Error("未登录云同步——云端代理要先验明是你本人");
      const init = {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: VPS_SUPABASE_ANON_KEY, Authorization: "Bearer " + token },
        body: JSON.stringify({ ref: ref, url: url, body: body, extraHeaders: extraHeaders || {}, method: method || "POST" })
      };
      const c = carried(VPS_SUPABASE_URL + "/functions/v1/llm-proxy", init);
      if (c) return await c;
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), timeout || 120000);
      try {
        return await fetch(VPS_SUPABASE_URL + "/functions/v1/llm-proxy", { ...init, signal: ctrl.signal });
      } catch (e) {
        // Safari/WebKit 有时不会给标准 AbortError，而只报「fetch is aborted」。
        // 以我们自己的 signal 为准，别把浏览器英文底层错误直接漏给用户。
        if (ctrl.signal.aborted || (e && e.name === "AbortError") || /fetch.*abort/i.test(String(e && e.message || ""))) {
          throw new Error("请求超时，请重试（模型或云端桥响应太慢）");
        }
        throw e;
      } finally { clearTimeout(tm); }
    },

    // ---- 照片桥：只有 Lisa 在本机照片详情里明确确认，才上传私有桶 ----
    async photoBridgeShare({ blob, caption, source, charId, takenAt }) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser();
      if (!user) throw new Error("先在设置里登录云同步，才能把这张照片交给言秋");
      const text = String(caption || "").trim();
      if (!text) throw new Error("分享时要写一句照片说明，言秋以后才找得到它");
      if (!blob || !/^image\//.test(blob.type || "")) throw new Error("没有读到有效照片");
      const id = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2));
      const ext = /png/i.test(blob.type) ? "png" : /webp/i.test(blob.type) ? "webp" : "jpg";
      const storagePath = user.id + "/" + id + "." + ext;
      const bucket = client.storage.from("photo_bridge");
      const uploaded = await bucket.upload(storagePath, blob, { contentType: blob.type || "image/jpeg", cacheControl: "3600", upsert: false });
      if (uploaded.error) throw uploaded.error;
      const src = /chat|offline/.test(String(source || "")) ? "chat" : (source === "selfie" ? "selfie" : "album");
      const { data, error } = await client.from("photo_bridge_index").insert({
        id, user_id: user.id, storage_path: storagePath, caption: text,
        taken_at: takenAt || new Date().toISOString(), source: src,
        char_id: charId || null, bytes: blob.size || null
      }).select("id,storage_path,caption,created_at,expires_at").single();
      if (error) { try { await bucket.remove([storagePath]); } catch (e) {} throw error; }
      return data;
    },
    async photoBridgeRetract(id, storagePath) {
      if (!client) throw new Error("云服务未就绪");
      const user = await this.getUser(); if (!user) throw new Error("未登录");
      const path = String(storagePath || "");
      if (!path || path.indexOf(user.id + "/") !== 0) throw new Error("照片路径与当前账号不匹配，已停止撤回");
      const { error } = await client.from("photo_bridge_index").delete().eq("id", String(id)).eq("user_id", user.id);
      if (error) throw error;
      // 先撤索引，让 MCP 立刻不可见；物件删除失败只会留下私有孤儿，不会继续暴露照片。
      const removed = await client.storage.from("photo_bridge").remove([path]);
      return { ok: true, orphanedPrivateObject: !!removed.error };
    },

    // ---- 自动同步 ----------------------------------------------------

    // 本地 x_ 数据有变动时调用：登录状态下防抖后自动 push
    markDirty() {
      if (!client || suspend) return;
      clearTimeout(pushTimer);
      // 聊天/状态常在几秒内连写许多 x_ 键；合成一份备份即可。切后台仍会立刻补推。
      pushTimer = setTimeout(() => this.autoPush(), 12000);
    },

    // 本地是不是「有意义的存档」：至少建过一个角色才算。空壳（新设备/新标签页开机自动写的几个默认键）
    // 永远没有自动上云的资格——防「空壳以本地权威身份盖掉云端真存档」（2026-07-12 事故：
    // Mac 上近乎空白的 github.io 标签页 bootHadLocal=true 触发 autoPush，清掉了手机刚备份的云档）
    localMeaningful() {
      // ⚠️必须跟【写它的那段】读同一个仓库（施工规则/stub-from-the-writer.md）：
      //   x_characters 从 v90.389 起进了大仓库（engine.js 的 ROSTER_KEYS），localStorage 里不再有它。
      //   直接 getItem 永远拿到 null → 这台手机永远判「没有角色」：autoPush 一声不吭地停摆，
      //   autoPull 把她当成全新设备，每次开机都拿云端那份盖下来再 reload——开屏→加载中→闪回开屏，
      //   进都进不去（她 2026-11-29 苹果壳）。loadJSON 读的才是真正存着它的那一层。
      try { const cs = loadJSON("x_characters", []); return Array.isArray(cs) && cs.length > 0; } catch (e) { return false; }
    },

    // 本机是不是【一份过期很久的存档】：云端那行比本机最后一次同步【新出一天以上】，
    // 说明这台设备根本没见过别处写的东西，它这一推就是把别人的活儿抹掉。
    // ⚠️这一条是 2026-09-04 事故补的：她 iPhone 上的 app 删了重装，随后打开一台
    //   几个月没用过的网页版——那份存档【有角色】，于是 localMeaningful() 原样放行，
    //   开机自动 push 把手机刚备份的那份盖掉，少了三个角色。
    //   **「空的不许盖」挡不住「旧的盖新的」**：同一道闸当初只想到了一半。
    // 为什么是「一天」而不是「只要云端更新就拦」：两台设备换着用，云端比本机新是常态，
    //   每次都拦就成了天天弹窗。真正的事故形状是【隔了很久的旧设备】，所以按跨度判。
    // 拉回云端之后调用：本机跟云端同龄了，闸门解除。
    // ⚠️手动「从云端恢复」走的是 pull+apply 这条路，不经过 autoPull，
    //   不在这儿盖一次 MARK 的话，恢复完的第一次自动备份会被自己的闸拦住。
    markSynced(updatedAt) {
      localStorage.setItem(MARK, updatedAt || new Date().toISOString());
      staleAnnounced = ""; this.pushBlocked = null;
      try { localStorage.removeItem(PUSH_ERR); } catch (e) {}
    },

    // 备份状态与显示文字统一从真实成功戳和失败记录生成。
    noteExport() { try { localStorage.setItem(EXPORT_MARK, new Date().toISOString()); } catch (e) {} },
    lastPushedAt() { try { return localStorage.getItem(MARK) || ""; } catch (e) { return ""; } },
    pushState() {
      const at = this.lastPushedAt();
      const parsed = at ? Date.parse(at) : 0;
      const ageMs = parsed ? Date.now() - parsed : Infinity;
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(PUSH_ERR) || "null"); } catch (e) {}
      const blocked = this.pushBlocked || saved || null;
      const state = { at, ageMs, never: !parsed, overdue: !(ageMs < PUSH_WARN_MS), blocked, why: blocked ? pushWhy(blocked) : "" };
      let ex = ""; try { ex = localStorage.getItem(EXPORT_MARK) || ""; } catch (e) {}
      const exAge = ex ? Date.now() - Date.parse(ex) : Infinity;
      const out = { ...state, ...pushStatusText(state), exportedAt: ex, exportedRecent: exAge < PUSH_WARN_MS };
      // 聊天列表那条横幅：云备份有毛病、而且这一天里也没导出过文件，才喊
      out.banner = out.needsAttention && !out.exportedRecent;
      return out;
    },

    async staleness(userId) {
      const { data, error } = await client.from("saves").select("updated_at").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      const cloudAt = data && data.updated_at ? Date.parse(data.updated_at) : 0;
      if (!cloudAt) return { stale: false, cloudAt: 0, localAt: 0 };   // 云端还没有存档：随便推
      const localRaw = localStorage.getItem(MARK);
      const localAt = localRaw ? Date.parse(localRaw) : 0;
      // MARK 为空＝这台设备从没跟云端同步过，却已经有一份本地存档 —— 正是事故那台的样子
      const stale = !localAt || (cloudAt - localAt > STALE_GAP_MS);
      return { stale, cloudAt, localAt };
    },

    // 静默把本地存档推到云端（未登录=访客则不做；离线报错则忽略，下次变动再试）
    async autoPush() {
      if (typeof window !== "undefined" && window.__qqFrozen) return;   // 停写的那一份不往云上推旧东西
      if (!client) return;
      if (!this.localMeaningful()) return; // 空壳绝不自动上云（手动推送在设置里另有确认）
      if (pushInFlight) { pushAgain = true; return pushInFlight; }
      // 拦下这一次 / 这一次失败了：把理由记下来。
      // ⚠️原来这一整段的 catch 是空的——**失败和成功在界面上长得一模一样**，
      //   9/3 那次 autoPush 连败九天，设置页还写着「已开启自动同步」。
      //   记一笔（内存 + 一个不进存档的小键），界面那头才有东西可显示。
      const block = (reason, extra) => {
        const b = Object.assign({ reason: reason, at: Date.now() }, extra || {});
        this.pushBlocked = b;
        try { localStorage.setItem(PUSH_ERR, JSON.stringify(b)); } catch (e) {}
        // 什么时候值得打断她：**是我们主动拦下的**（这台机器的状态出了问题、数据有风险）
        // 才弹。掉个网、超个时是常事，那些只记账、由那条常驻横幅去说——
        // 每次断网都弹一次就成了天天弹窗，跟过期闸当初按【跨度】判是同一个道理。
        // 但要是已经一天没成功过了，那就不是「掉了个网」，照样吼一声。
        const loud = LOUD_BLOCK[reason] || this.pushState().overdue;
        if (loud && staleAnnounced !== reason) {
          staleAnnounced = reason;
          try { console.warn("[Cloud] 自动备份被拦下：" + reason, b); } catch (e) {}
          try { window.toast && window.toast("⚠️ 这一次自动备份没做：" + pushWhy(b) + "——去 设置·云同步 看一眼"); } catch (e) {}
        } else { try { console.warn("[Cloud] 自动备份没成：" + reason, b); } catch (e) {} }
        return b;
      };
      pushInFlight = (async () => {
        try {
          // ── 闸一：文字库灌完了没有（审计 P0）────────────────────────
          // collect() 取的是内存镜像；镜像没灌满就推 = 推一份没有聊天的残档。
          // 等超时也当没灌完：宁可这一轮不备份，也不许拿残档盖掉真存档。
          if (typeof txtVaultReady === "function") {
            const txt = await txtVaultReady(20000);
            if (!txt.ok) { block("txt_vault", { detail: txt.err || "" }); return; }
          }
          // ── 闸二：登录态。⚠️查不到 ≠ 访客 ──────────────────────────
          // getUser() 把网络/限流错误吞成 null，autoPush 原来把它当「访客模式」正常
          // return——连下面的 catch 都走不到。认证端点 429 时，本机明明揣着持久
          // session，却每次都当自己是访客：**看着像「没登录」，其实是「备份坏了」**。
          const user = await this.getUser();
          if (!user) {
            const local = await this.getSessionUser().catch(() => null);
            if (local) block("auth_lookup", {});   // 有 session 却查不到 = 查失败，不是访客
            return;
          }
          // ── 闸三：半份 / 中断的存档绝不上云 ────────────────────────
          if (this.pushBlocked && (this.pushBlocked.reason === "apply_partial" || this.pushBlocked.reason === "apply_threw")) return;
          try { if (localStorage.getItem("x_cloudApplyFailed_v1")) { block("apply_partial", {}); return; } } catch (e) {}
          // ── 闸四：过期设备闸 ───────────────────────────────────────
          // ⚠️两处一起改（审计意见 #2）：
          //   ① 原来【一个会话只查一次】，推成功后还把 verdict 写成永远「不过期」。
          //      挂了九天的旧标签页任意一次自动写入都会沿用那份九天前的判词，
          //      把整份旧档盖上云——v61.63 补的闸只挡开机那一下，挡不住它。
          //      现在每次真正 upsert 之前都重查（一条 select，推送本来就防抖 12 秒）。
          //   ② 原来查失败 `.catch(() => ({ stale: false }))` 是 **fail-open**：
          //      慢网下 select 超时就当「不过期」，网络一恢复照样盖。
          //      现在查不到就算【未知】，未知一律拦下——闸的默认答案必须是「别动」。
          let verdict;
          try { verdict = await this.staleness(user.id); }
          catch (e) { block("stale_unknown", { detail: String((e && e.message) || e) }); return; }
          if (verdict.stale) { block("stale", verdict); return; }
          const ts = new Date().toISOString();
          const saveData = await this.collectForSave(user.id);
          // ── 闸五：整类归零闸 ───────────────────────────────────────
          // 上一次推上去时明明有对话，这一次一个都不剩＝这台机器出了事，不是她删的。
          // ⚠️只拦【自动】这条路。手动「推送到云端」她自己点过确认，照推不误——
          //   这道闸管的是没人看着的时候。
          const shape = saveShape(saveData), was = lastShape();
          if (was && was.chats > 0 && shape.chats === 0) { block("gutted", { was: was.chats, now: 0 }); return; }
          const packed = await packSave(saveData);
          // ⚠️在途 upsert 必须有硬超时。iOS 切后台时 socket 会被挂起，fetch 既不成功
          //   也不失败：pushInFlight 永不 resolve → 此后每一次 autoPush 都在开头
          //   `return pushInFlight`，**这个标签页从此再也不备份**，直到整页重载。
          const { error } = await withTimeout(
            client.from("saves").upsert({ user_id: user.id, data: packed, updated_at: ts }),
            PUSH_TIMEOUT_MS);
          if (error) { block("upsert", { detail: String(error.message || error) }); return; }
          noteShape(shape);
          this.markSynced(ts);
        } catch (e) {
          // 离线、超时、任何没预料到的错：一样要留痕。静默正是 9/3 的第一道哑火。
          block(String((e && e.message) || e) === "push_timeout" ? "timeout" : "upsert",
                { detail: String((e && e.message) || e) });
        }
      })();
      try { await pushInFlight; } finally {
        pushInFlight = null;
        if (pushAgain) { pushAgain = false; this.markDirty(); }
      }
    },

    // 登录/启动时调用。返回 { applied }（applied=true 表示已用云端覆盖本地、调用方需 reload）。
    // ⚠核心安全原则（2026-07-06 大改，修「回来数据没了」）：**本地已有存档就绝不自动拿云端覆盖**。
    //   localStorage 跨刷新持久，老设备回来时本地就是最新的、权威的；原来靠 updated_at 时间戳比较判「云端更新」
    //   极不可靠（Supabase 常服务端自己盖 updated_at → 云端永远显得更新 → 每次加载都拿云端半份盖掉本地好数据）。
    //   现在：① 本地有数据 = 本地权威，只把本地推上云当备份，绝不 apply；② 本地空（真·新设备/首次登录）才安全地拉云恢复。
    //   想主动用云端覆盖，走设置里手动「从云端恢复」(doPull)。
    async autoPull() {
      if (!client) return { applied: false };
      try {
        // ⚠️这两处也要有硬超时：登录成功以后紧接着就走这一支，而梯子把请求吞了时它既不成功
        //   也不失败——按钮会一直停在「登录中」。超时之后这里返回 applied:false，按钮一定放开。
        const user = await withTimeout(this.getUser(), AUTH_TIMEOUT_MS, "auth_timeout");
        if (!user) return { applied: false };
        // 不阻塞旧云恢复，也不改任何数据写路；只提前备好停服后的新登录态。
        this.ensureVpsSession();
        // ⚠️大仓库被系统清掉、localStorage 那几个小键还留着（安卓/苹果大版本更新最常见）：
        //   qq_vaultHasData、x_theme、x_firstDayTs 都还在 → bootHadLocal 判 true，
        //   于是这台【已经空了】的手机被当成老设备，既不自动恢复，也一声不吭——
        //   用户看到的就是一台只剩「来这儿第 N 天」的空手机（群友 2026-11-02 截图）。
        //   判据改成【大仓库里到底有没有东西】：灌起来了、而且一个角色都没有＝真·空设备，
        //   走恢复那一支。⚠️仓库【没灌起来】时绝不走这一支：那是数据还在、只是读不出来，
        //   拿云端那份盖下去就是 2026-09-04 那场事故（见 never-say-delete-first.md）。
        let vaultEmpty = false;
        try {
          const st = typeof txtVaultReady === "function" ? await txtVaultReady(20000) : null;
          vaultEmpty = !!(st && st.done && st.ok) && !this.localMeaningful();
        } catch (e) { vaultEmpty = false; }
        if (bootHadLocal && !vaultEmpty) {
          // 老设备/刷新回来：本地权威，顺手把本地推上云备份，绝不拉云覆盖
          this.autoPush();
          return { applied: false };
        }
        // ⚠️一次开机最多自动恢复一回（她 2026-11-29：开屏→加载中→闪一下又回开屏，进不去）。
        //   这一支的收尾是 apply + location.reload()，而重开之后判据要是还成立，就又走一遍——
        //   无限循环，人连门都进不去，每转一圈还拿云端那份盖一次本机。
        //   判据算错过一次（v90.389 名单搬了仓库、这儿还在翻旧仓库），往后也可能再算错；
        //   所以这道闸不管判据对不对都要在：自动恢复只许隔十分钟一次，循环就不可能成立。
        //   ⚠️这一条只能住小仓库（施工规则/no-small-warehouse.md 的例外）：它要在大仓库灌起来之前就读得到，
        //     而「大仓库打不开」正是会把人推进这个循环的情形之一。跟 qq_vaultHasData 同一类的开机标记，不带 x_、不上云。
        const PULL_MARK = "qq_autoPullAt";
        try {
          const last = Number(lsRaw.get(PULL_MARK)) || 0;
          if (last && Date.now() - last < 600000) {
            try { window.__autoPullLooped = true; } catch (e) {}
            return { applied: false };
          }
        } catch (e) {}
        // 本地空 = 真·新设备/首次登录：安全地拉云端恢复
        const row = await withTimeout(this.pull(), AUTH_TIMEOUT_MS, "auth_timeout");
        if (!row || !row.data) {
          await this.autoPush(); // 云端也空：先把本机（空）占位备份
          return { applied: false };
        }
        try { lsRaw.set(PULL_MARK, String(Date.now())); } catch (e) {}
        await this.apply(row.data);
        this.markSynced(row.updated_at);
        return { applied: true };
      } catch (e) {
        return { applied: false };
      }
    },
  };

  // 一次性拦截所有 x_ 键写入，任何存档变动都自动排队 push。
  // saveJSON、直接 setItem、导入等所有写路径都会被覆盖到。
  try {
    const _set = localStorage.setItem.bind(localStorage);
    const _rm = localStorage.removeItem.bind(localStorage);
    localStorage.setItem = function (k, v) {
      // 冻结期（云端恢复后等重载）：丢弃旧 React 状态对 x_ 键的写入，别覆盖刚恢复的数据
      if (frozen && typeof k === "string" && k.startsWith("x_")) return;
      _set(k, v);
      if (!suspend && typeof k === "string" && k.startsWith("x_")) window.Cloud.markDirty();
    };
    localStorage.removeItem = function (k) {
      if (frozen && typeof k === "string" && k.startsWith("x_")) return;
      _rm(k);
      if (!suspend && typeof k === "string" && k.startsWith("x_")) window.Cloud.markDirty();
    };
  } catch (e) {
    console.error("cloud autosync hook failed", e);
  }

  // 切到后台/关闭页面时：若有待推送的改动，立刻推一次，减少丢失窗口
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
      window.Cloud.autoPush();
    }
  });
})();
