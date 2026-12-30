// 音乐源适配：GD 音乐台 https://music.gdstudio.xyz （非商业学习试用）。
// 搜索、播放和两处歌词读取共用；GD 不接收账号 Cookie，不代理账号操作。
const MusicSource = (() => {
  const GD = "https://music-api.gdstudio.xyz/api.php";
  const cache = new Map(), pending = new Map();
  let calls = [];
  const https = value => {
    const s = String(value || "").replace(/^http:/, "https:");
    return /^https:\/\//i.test(s) ? s : "";
  };
  async function gd(params) {
    const key = Object.keys(params).sort().map(k => encodeURIComponent(k) + "=" + encodeURIComponent(params[k])).join("&");
    const hit = cache.get(key);
    if (hit && hit.until > Date.now()) return hit.value;
    if (pending.has(key)) return pending.get(key);
    const task = (async () => {
      const now = Date.now();
      // 保存窗口计数，刷新页面也不会把本机配额归零。
      try { calls = JSON.parse(localStorage.getItem("x_gdMusicCalls") || "[]"); } catch (_) {}
      calls = (Array.isArray(calls) ? calls : []).filter(t => Number.isFinite(t) && now - t < 300000);
      if (calls.length >= 45) throw new Error("GD 音乐请求较多，请稍后再试（每五分钟限额）");
      calls.push(now);
      try { localStorage.setItem("x_gdMusicCalls", JSON.stringify(calls)); } catch (_) {}
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        const r = await fetch(GD + "?" + key, { credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal });
        // 那头关了以后回的是 503 / 401，这两种都不是「等一会儿就好」，一律照实说（她 2026-12-06）。
        if (!r.ok) throw new Error(r.status === 429 ? "音乐源这会儿请求太多，等几分钟再搜" : "试用音乐源已经用不了了：对方 2026-12 把公开接口关了，不是你的设置，也不会自己好。去右上角齿轮里配一个自己的接口就能接着搜");
        const value = await r.json();
        if (cache.size > 150) cache.clear();
        cache.set(key, { value, until: now + (params.types === "url" ? 60000 : 300000) });
        return value;
      } catch (e) {
        // 她 2026-12-06 实测：那头自己挂着（nginx 回 503），用的人看到的却是光秃秃一句
        //   「Load failed」，于是全在查自己的网和梯子。原因是错误页不带跨域那几个头，
        //   浏览器在我们读到状态码之前就把回应挡了，上面那句 r.ok 根本轮不到。
        //   所以这一类一律说成「那头这会儿连不上」，别让人去翻自己的设置。
        if (e && e.name === "AbortError") throw new Error("音乐源这会儿没回话，等一下再搜");
        if (/load failed|failed to fetch|network\s*error|networkerror/i.test(String((e && e.message) || e)))
          throw new Error("试用音乐源已经用不了了：对方 2026-12 把公开接口关了，不是你的设置，也不会自己好。去右上角齿轮里配一个自己的接口就能接着搜");
        throw e;
      } finally { clearTimeout(timer); }
    })();
    pending.set(key, task);
    try { return await task; } finally { pending.delete(key); }
  }
  // ⚠️海外 IP 是「填了 Cookie 还是放不了 VIP」最常见的那一条（她 2026-09-14 报）：
  //   网易云按【请求的来源 IP】判版权，公共 API 实例多半部署在海外，于是就算你
  //   账号真有 VIP，返回的也还是 30 秒试听或者干脆没有地址。
  //   接口本身留了 realIP 这一格（NeteaseCloudMusicApi 的标准参数），带上就当作从那儿来。
  // ⚠️只有这一份：播放地址那一枪在 app.js 里是自己 fetch 的（要 level/回退），
  //   两处都从这儿要这个值，别各写一个（施工规则/one-public-mechanism.md）。
  const REAL_IP = "116.25.146.177";
  const realIP = () => REAL_IP;
  async function request(config, path, { cacheBust = true } = {}) {
    if (config.provider !== "gd") {
      if (!config.base) throw new Error("先配置网易云搜索接口，或开启 GD 音乐试用");
      const extra = [];
      if (config.cookie && !path.startsWith("/search?")) extra.push("cookie=" + encodeURIComponent(config.cookie));
      extra.push("realIP=" + REAL_IP);
      if (cacheBust) extra.push("timestamp=" + Date.now());
      const r = await fetch(config.base + path + (extra.length ? (path.includes("?") ? "&" : "?") + extra.join("&") : ""));
      if (!r.ok) throw new Error("音乐接口暂时不可用（" + r.status + "）");
      return r.json();
    }
    const u = new URL(path, "https://music.invalid");
    const p = u.searchParams;
    if (u.pathname === "/search" || u.pathname === "/cloudsearch") {
      const rows = await gd({ types: "search", source: "netease", name: p.get("keywords") || "", count: Math.min(30, Number(p.get("limit")) || 20), pages: 1 });
      if (!Array.isArray(rows)) throw new Error("GD 搜索返回异常，请稍后再试");
      return { result: { songs: rows.filter(s => s && s.id && (!s.source || s.source === "netease")).map(s => ({ id: s.id, name: s.name, artists: (Array.isArray(s.artist) ? s.artist : [s.artist]).filter(Boolean).map(name => ({ name })), album: {}, gdPicId: s.pic_id, gdLyricId: s.lyric_id })) } };
    }
    if (u.pathname === "/song/url/v1" || u.pathname === "/song/url") {
      const d = await gd({ types: "url", source: "netease", id: p.get("id"), br: 320 });
      return { data: [{ url: https(d && d.url) }] };
    }
    if (u.pathname === "/lyric") {
      const d = await gd({ types: "lyric", source: "netease", id: p.get("id") });
      return { lrc: { lyric: (d && d.lyric) || "" } };
    }
    throw new Error("GD 音乐不提供网易云账号功能，请切回原接口使用");
  }
  async function cover(picId) {
    if (!picId) return "";
    const d = await gd({ types: "pic", source: "netease", id: picId, size: 300 });
    return https(d && d.url);
  }
  return { request, cover, realIP };
})();

// 从搜回来的几条里、或者歌单里，挑出真是「要的那首」（她 2026-12-30：要 Kesha 的《TiK ToK》，放出来是一首韩语的同名歌）。
//   同名的歌一大把，只比歌名就是碰运气；歌手的写法又各家不一样（Kesha / Ke$ha），所以先把写法抹平再比。
//   want＝「歌名」或「歌名 歌手」，hint＝旁边别的话（邀请里说的那句），里头提到歌手也算数。
const SongPick = (() => {
  const norm = t => String(t == null ? "" : t).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\$/g, "s").replace(/&/g, "and").replace(/[^\p{L}\p{N}]/gu, "");
  const bare = t => String(t == null ? "" : t).replace(/[(（\[【].*?[)）\]】]/g, " ").replace(/\s+(feat|ft)\.?\s.*$/i, "");
  const EXTRA = /cover|翻自|翻唱|伴奏|karaoke|instrumental|纯音乐|remix|mix\b|live|现场|片段|dj|sped|slowed|加速|降调|铃声|钢琴|吉他|8d/i;
  const artistsOf = s => { const l = s && (s.artists || s.ar); return (Array.isArray(l) ? l.map(a => (a && a.name) || a) : String((s && s.artist) || "").split(/[\/、,，&]| feat\.? | x /i)).map(norm).filter(a => a.length > 1 || /[^\x00-\x7f]/.test(a)); };
  const titleOf = s => String((s && (s.name || s.title)) || "");
  // same 歌名对上没有（要的那句里除了歌名、歌手没剩下别的字）；by 歌手对上没有；odd 要的那句里有歌手、可这首不是这个人唱的
  function look(s, want, hint) {
    const W = norm(want), H = norm(hint), full = norm(titleOf(s)), T = norm(bare(titleOf(s))) || full, A = artistsOf(s), by = A.some(a => W.includes(a) && W !== T || H.includes(a));
    let rest = W.startsWith(T) ? W.slice(T.length) : W.endsWith(T) ? W.slice(0, W.length - T.length) : null;
    if (!T) rest = null;
    const left = rest == null ? null : A.reduce((r, a) => r.replace(a, ""), rest), same = W === full || rest === "" || (left != null && left !== rest && left.length <= 6);
    return { same, near: same || (T.length > 1 && (W.includes(T) || T.includes(W))), by, odd: !same && rest != null && rest.length > 0 && !by };
  }
  const score = (s, want, hint) => { const r = look(s, want, hint), t = titleOf(s); return (r.same ? 5 : r.near ? 2 : 0) + (r.by ? 4 : 0) - (EXTRA.test(t) && !EXTRA.test(String(want)) ? 2 : 0); };
  // 搜回来的：分一样的保持原来的先后（越前面越热）
  const best = (list, want, hint) => { let b = null, bs = -1e9; (list || []).forEach(s => { const v = score(s, want, hint); if (v > bs) { b = s; bs = v; } }); return b; };
  // 歌单里的：歌名真对上才算；说了歌手的，歌手也得对上
  const own = (list, want, hint) => { const ok = (list || []).filter(s => s && titleOf(s) && look(s, want, hint).same); return best(ok, want, hint); };
  return { norm, look, score, best, own };
})();
if (typeof window !== "undefined") window.SongPick = SongPick;
