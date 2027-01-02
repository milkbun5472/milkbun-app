// ============================================================
// API
// ============================================================
// 这条线路发不发得出流式（v55.45，只读判断，不碰任何方言分支的实现）。
// 只有 OpenAI 方言的分支实现了 SSE；Anthropic 那条是言秋的路，不动。
// 云端密钥代理（proxyRef）走 llmProxyFetch，会把响应整个缓冲下来，流式没意义。
// 流式关没关（她 2026-10-24「为啥不改可以选」→ 自动退回＋每条线路能手动关）：
//   线路上 streamMode:"off" 是她手动关的；x_noStream 记着自动试出来「这条线路＋这个模型流式不行」的那几条
function streamKey(p) { return String((p && p.baseUrl) || "").trim().replace(/\/+$/, "") + "|" + String((p && p.model) || "").trim(); }
function streamLearned(p) { try { const a = typeof loadJSON === "function" ? loadJSON("x_noStream", []) : []; return Array.isArray(a) && a.indexOf(streamKey(p)) >= 0; } catch (e) { return false; } }
function streamOffFor(p) { return !!(p && (p.streamMode === "off" || streamLearned(p))); }
function streamLearnOff(p) { try { const a = (typeof loadJSON === "function" && loadJSON("x_noStream", [])) || []; const k = streamKey(p); if (Array.isArray(a) && a.indexOf(k) < 0 && typeof saveJSON === "function") saveJSON("x_noStream", a.concat([k]).slice(-50)); } catch (e) {} }
function streamForget(p) { try { const a = (typeof loadJSON === "function" && loadJSON("x_noStream", [])) || []; if (typeof saveJSON === "function") saveJSON("x_noStream", (Array.isArray(a) ? a : []).filter(k => k !== streamKey(p))); } catch (e) {} }
// 流式当【传输方式】用，不只是为了打字机效果（她 2026-12-04：聊天回复一直「请求超时」，
//   调用记录上耗时正好 180.0 秒——那是总时限闸门掐的，不是网断了）。
//   「一次给完」要整段写完才回第一个字节，思考型模型先在心里想几分钟，想＋写必须全挤进那个
//   总时限，所以输出短的来得及、长的次次挂，看着就是「有时候好有时候不好」。
//   流式的判据是「多久没有新东西来」，中途一直有字就不算断，写多久都行——她那张调用记录里
//   同一条线路同一个模型，走流式的日记 60.3 秒写完 14,358 字，一次给完的聊天顶满 180 秒挂掉。
//   所以调用方没要增量也照走流式：引擎自己收完，再一次性把整段交回去，调用方拿到的东西一模一样。
// ⚠️只在这一处判（施工规则/one-public-mechanism）：单聊、群聊、线下、通话、日记、情侣空间留言
//   全部从 callAI 过；各写一份的话下次只改得动其中一处。
//   想单独退回一次给完：线路上手动「关掉」流式，或 opts.streamTransport = false。
function streamOk(p, opts) {
  if (opts && opts.streamTransport === false) return false;
  // ⚠️这里不许判 opts.stream === false：调用方传 false 的意思是「我不要增量回调」，
  //   不是「不许走流式」。聊天那一枪就是 stream: _engineerChat，普通角色恒为 false。
  return !!(opts && (opts.stream || opts.onDelta)) || routeCanStream(p);
}
function routeCanStream(p) {
  if (!p || typeof p !== "object") return false;
  if (typeof streamOffFor === "function" && streamOffFor(p)) return false;
  // 云端密钥保险柜（llm-proxy）v55.64 起流式透传，不再整个缓冲，所以它也能流了。
  // ⚠️这要求 supabase/functions/llm-proxy 已经重新部署过；没部署的话最坏情况是
  // 跟以前一样攒到最后一起发，不会更糟。
  // gemini 原生那条 v89.115 起也会流了（:streamGenerateContent?alt=sse）。
  // 在那之前它只能走一次性接口：总时长其实不输中转，但首字要等整条写完才出现，所以体感慢一倍。
  const _f = detectFormat(p);
  return _f === "openai" || _f === "gemini";
}
function detectFormat(u) {
  // ⚠️线路方言只认 baseUrl，绝不按 model/proxyRef 猜（2026-08-12 全天 Load failed 血案）：
  // 「小克订阅」桥是本机 8787 的 OpenAI 方言服务(只收 /v1/chat/completions)，
  // 按模型名里有 fable 就改发 anthropic 方言 /v1/messages → 404 且无 CORS 头 →
  // 手机浏览器预检直接 Load failed。桥哪天真学会 anthropic 方言，再显式改它的 baseUrl 标识。
  const p = u && typeof u === "object" ? u : null;
  u = String((p ? p.baseUrl : u) || "").toLowerCase();
  if (u.includes("anthropic")) return "anthropic";
  if (u.includes("generativelanguage") || u.includes("googleapis")) return "gemini";
  // 自己架的 Gemini 协议网关（她 2026-12-29 接本机那个反代时立的）：域名什么样都有，猜不出来，
  //   所以给一条显式标识——地址结尾写 #gemini 就按 Gemini 方言发。
  //   这正是上面那段注释留的那条路（「桥哪天真学会别的方言，再显式改它的 baseUrl 标识」），
  //   也跟 OpenAI 那边「结尾写 # 就一个字不补」是同一套约定（见 oaRootOf）。
  if (GEMINI_MARK.test(u)) return "gemini";
  return "openai";
}
// 结尾那个标识只是给上面认方言用的，发请求前要摘掉，不然会拼成 .../host#gemini/v1beta/...
//   ⚠️摘它只许在这一处（施工规则/one-public-mechanism.md）：拉模型和真正发消息两条路都问它要根，
//     各写一份的话又是「拉得出模型、一说话就挂」那个老形状（见 cleanBaseUrl 上面那段）。
const GEMINI_MARK = /#\s*gemini\s*$/i;
function geminiRootOf(value) {
  return cleanBaseUrl(String(value == null ? "" : value).replace(GEMINI_MARK, ""));
}
const CATS_HOSTS = ["catsapi.com", "artart.icu"];
function isCatsImageProvider(value) {
  try {
    const u = new URL(String(value || ""));
    const host = String(u.hostname || "").toLowerCase();
    // 换了新网址 artart.icu（她 2026-11-07「他们改链接了最近」）：新旧两个都认
    return CATS_HOSTS.some(d => host === d || host.endsWith("." + d));
  } catch (e) { return /(?:^|\.)(?:catsapi\.com|artart\.icu)(?=[:/]|$)/i.test(String(value || "")); }
}
// ⚠️接口地址只许在这一处清洗（她 2026-09-19 群里 nini 报：「我拉取的了模型/但是告诉我不行！」）。
//   病根是【拉模型那条路洗了、真正发消息那条路没洗】：normalizedOpenAIBase 开头有 .trim()，
//   callAI 只写了 .replace(/\/$/,"")。手机上粘贴网址十次有九次带一个尾空格（iOS 选中复制会捎上），
//   于是模型列表拉得出来，一说话就被 /^https?:\/\/\S+$/ 里的 \S+ 判成「填得不对」——
//   报的还是「别留空格」，而她眼睛看见的那一行确实没空格，于是怎么看都看不出错在哪。
//   trim() 收不掉零宽字符（U+200B/200C/200D/2060），从网页复制的地址常夹着，所以先拆它们。
function cleanBaseUrl(value) {
  return String(value == null ? "" : value).replace(/[\u200B-\u200D\u2060]/g, "").trim().replace(/\/+$/, "");
}
function normalizedOpenAIBase(value) {
  let base = cleanBaseUrl(value);
  // CatsAPI 的设置曾被旧版把 endpoint 回写进 baseUrl，甚至累积成
  // /api/v1/models/v1/models。它的 API 根是固定的 /api/v1：只要认出
  // Cats 主机，就从路径中第一个 /api/v1 截断，彻底清掉历史脏尾巴。
  if (isCatsImageProvider(base)) {
    try {
      const u = new URL(/^https?:\/\//i.test(base) ? base : "https://" + base);
      const marker = u.pathname.toLowerCase().indexOf("/api/v1");
      u.pathname = marker >= 0 ? u.pathname.slice(0, marker + "/api/v1".length) : "/api/v1";
      u.search = ""; u.hash = "";
      return u.toString().replace(/\/+$/, "");
    } catch (e) {}
  }
  // 设置页允许粘贴官网给出的完整 endpoint；内部统一收回 API 根目录，
  // 避免 .../models/v1/models、.../chat/completions/v1/models 这类重复拼接。
  // v61.66：生图那次升级会把整段 endpoint（含 /v1/images/... 这类）回写进 baseUrl，
  // 老清洗只削「结尾恰好是 endpoint 词」的尾巴，削不掉 /v1/images 这种半截——
  // 拉模型就拼成 .../v1/images/v1/models 吃 404（她 2026-09-03 撞上）。
  // 先按「最后一个 /v1|/v1beta 后面跟着已知 endpoint 词」整段砍回 API 根，再走老循环兜零散尾巴。
  base = base.replace(/\/(v1(?:beta)?)\/(?:models|chat(?:\/completions)?|completions|responses|images(?:\/[a-z]+)?|audio(?:\/[a-z]+)?|embeddings|files|moderations)(?:\/.*)?$/i, "/$1");
  let previous;
  do {
    previous = base;
    base = base.replace(/\/(?:models|chat\/completions|responses|images(?:\/(?:generations|edits))?|embeddings)$/i, "").replace(/\/+$/, "");
  } while (base !== previous);
  return base.replace(/\/+$/, "");
}
// OpenAI 格式线路的根：接口地址后面再拼 /models、/chat/completions。
//   结尾已经是 /v数字 的（智谱 /api/paas/v4、豆包 /api/v3）原样用，别再补成 /v4/v1（群友 2026-10-21：智谱官网聊天全挂）；
//   结尾写了 # 的原样用、一个字不补（她 2026-11-13：…/api/relay 这种站直接接 /models，补了 /v1 就 404）——跟别家软件同一个约定
function oaRootOf(base) {
  const b = String(base || "");
  if (/#\s*$/.test(b)) return b.replace(/#+\s*$/, "").replace(/\/+$/, "");
  return /\/v\d+$/i.test(b) ? b : b + "/v1";
}
function openAICompatibleRoot(value) {
  const raw = String(value == null ? "" : value), keep = /#\s*$/.test(raw);
  const base = normalizedOpenAIBase(raw.replace(/#+\s*$/, ""));
  return oaRootOf(keep ? base + "#" : base);
}
function nativeHttpHandler() {
  try { return window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeHttp; }
  catch (e) { return null; }
}
async function nativeProviderFetch(url, init) {
  init = init || {};
  const method = String(init.method || "GET").toUpperCase();
  const h = nativeHttpHandler();
  if (!h || typeof h.postMessage !== "function") {
    try { return await fetch(url, init); }
    catch (e) {
      throw new Error("网络请求失败 · " + method + " " + url + " · " + String((e && e.message) || e) + "。CatsAPI 未开放浏览器跨域；请在更新后的原生 App 中使用");
    }
  }
  const headers = {};
  if (init.headers) {
    if (typeof init.headers.forEach === "function") init.headers.forEach((v, k) => { headers[k] = v; });
    else Object.keys(init.headers).forEach(k => { headers[k] = init.headers[k]; });
  }
  const reply = await h.postMessage({
    url: String(url), method: method, headers: headers,
    body: typeof init.body === "string" ? init.body : "",
    timeoutMs: Number(init.timeoutMs || 180000)
  });
  if (!reply || reply.error) throw new Error("原生网络请求失败 · " + method + " " + url + " · " + String((reply && reply.error) || "empty response"));
  const textValue = String(reply.text || "");
  return {
    ok: Number(reply.status) >= 200 && Number(reply.status) < 300,
    status: Number(reply.status || 0),
    headers: reply.headers || {},
    text: async () => textValue,
    json: async () => JSON.parse(textValue)
  };
}
async function fetchModelList(p) {
  // 拉模型列表原来是裸 fetch：连不上时界面上就只有一句英文「Failed to fetch」，
  //   跟上面那段解释走的是两条路（群友 2026-11-03 截到的就是这一句）。改走同一段话。
  try { return await fetchModelListRaw(p); }
  catch (e) { if (isNetFail(e)) throw new Error(netFailMsg(e, "list")); throw e; }
}
async function fetchModelListRaw(p) {
  const base = normalizedOpenAIBase(p.baseUrl);
  const fmt = detectFormat(p);
  if (fmt === "gemini") {
    const r = await fetch(geminiRootOf(p.baseUrl) + "/v1beta/models", {
      headers: {
        "x-goog-api-key": p.apiKey
      }
    });
    const d = await r.json();
    if (d.error) throw new Error(d.error.message || d.error.msg || (typeof d.error === "string" ? d.error : "站子报错：" + JSON.stringify(d.error).slice(0, 300)));
    return (d.models || []).map(m => (m.name || "").replace("models/", "")).filter(Boolean);
  }
  if (fmt === "anthropic") {
    const r = await fetch(base + "/v1/models", {
      headers: {
        "x-api-key": p.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      }
    });
    const d = await r.json();
    if (d.error) throw new Error(d.error.message || d.error.msg || (typeof d.error === "string" ? d.error : "站子报错：" + JSON.stringify(d.error).slice(0, 300)));
    return (d.data || []).map(m => m.id);
  }
  const root = openAICompatibleRoot(base);
  const endpoint = root + "/models";
  const request = {
    headers: Object.assign({
      Authorization: "Bearer " + p.apiKey,
      Accept: "application/json"
    }, giftHeaders(p, { use: "models" }))
  };
  // CatsAPI 不给 WKWebView/browser 跨域放行；原生壳代发，避免明明 curl 200 页面却只报 Load failed。
  // 保险柜线路（proxyRef）：钥匙住 VPS，本地 apiKey 只是占位符——拉模型也得借道保险柜贴真钥匙，
  // 否则必吃 401 无效令牌（2026-08-23 大肘子案）。
  let r;
  if (p.proxyRef && typeof window !== "undefined" && window.Cloud && window.Cloud.llmProxyFetch) {
    r = await window.Cloud.llmProxyFetch(String(p.proxyRef).trim().toUpperCase(), endpoint, null, { Accept: "application/json" }, 30000, "GET");
  } else {
    r = isCatsImageProvider(base) ? await nativeProviderFetch(endpoint, request) : await fetch(endpoint, request);
  }
  const raw = await r.text();
  let d;
  try { d = JSON.parse(raw); }
  catch (e) { throw new Error("模型列表不是 JSON · GET " + endpoint + " · HTTP " + r.status + " · " + raw.slice(0, 180)); }
  if (!r.ok || d.error) {
    const msg = d && d.error ? (d.error.message || d.error.msg || JSON.stringify(d.error)) : raw;
    throw new Error("模型拉取失败 · GET " + endpoint + " · HTTP " + r.status + " · " + String(msg).slice(0, 220));
  }
  return (d.data || []).map(m => m.id).sort();
}
// 先核对原索引与 ID，避免重复 ID 命中第一条；过期索引不能删除不相干记录。
function recordIndexForDelete(rows, id, fallbackIndex) {
  const validIndex = Number.isInteger(fallbackIndex) && fallbackIndex >= 0 && fallbackIndex < rows.length;
  if (validIndex && (id == null || (rows[fallbackIndex] && rows[fallbackIndex].id === id))) return fallbackIndex;
  return rows.findIndex(row => id != null && row && row.id === id);
}
// 网易云两种曲目格式共用映射；各调用处显式保留原字段优先级。
function neteaseTrackInfo(s, { preferShort = false } = {}) {
  const artists = preferShort ? (s.ar || s.artists || []) : (s.artists || s.ar || []);
  const album = preferShort ? (s.al || s.album || {}) : (s.album || s.al || {});
  return { id: s.id, name: s.name, artist: artists.map(a => a.name).filter(Boolean).join(" / "), cover: album.picUrl, ...(s.gdPicId ? { gdPicId: s.gdPicId } : {}), ...(s.gdLyricId ? { gdLyricId: s.gdLyricId } : {}) };
}
// 检测这个 API 支不支持 embedding（向量记忆的前提）：真调一次 /embeddings，返回 { ok, dim, model, msg }
// 只走 openai 兼容格式（中转站基本都是这个）；anthropic 原生没 embedding、gemini 端点不同——都提示换法
async function testEmbedding(p) {
  const base = cleanBaseUrl(p.baseUrl);
  const fmt = detectFormat(base);
  if (fmt === "anthropic") return { ok: false, msg: "Anthropic 原生不提供 embedding。若你用的是中转站，把地址换成它的 OpenAI 兼容端点(通常 .../v1)再测。" };
  if (fmt === "gemini") return { ok: false, msg: "Gemini 的 embedding 端点是 :embedContent，和这里不同。多数中转站有 OpenAI 兼容的 /v1/embeddings，把地址换成那个再测。" };
  const root = oaRootOf(base);   // 自带版本号的、结尾写了 # 的都不再补 /v1
  // 手填的排最前（优先试你指定的）；后面是各家常见 embedding 模型名，尽量多撞几个
  const candidates = [p.embedModel, "text-embedding-3-small", "text-embedding-3-large", "text-embedding-ada-002", "bge-m3", "text-embedding-v3", "text-embedding-v2", "embedding-2", "doubao-embedding"].filter(Boolean);
  const tried = [];   // 逐个记下失败原因，别只留最后一个（否则会误以为只是那一个模型的问题）
  for (const model of candidates) {
    let why = "";
    try {
      const r = await fetchT(root + "/embeddings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + p.apiKey },
        body: JSON.stringify({ model: model, input: "测试向量" })
      }, 20000);
      const raw = await r.text();
      let d; try { d = JSON.parse(raw); } catch (e) { why = "返回非 JSON：" + raw.slice(0, 60); tried.push(model + " → " + why); continue; }
      if (d && d.error) { why = (d.error.message || JSON.stringify(d.error)).slice(0, 100); tried.push(model + " → " + why); continue; }
      const vec = d && d.data && d.data[0] && d.data[0].embedding;
      if (Array.isArray(vec) && vec.length) return { ok: true, dim: vec.length, model: model };
      why = "返回里没找到向量：" + raw.slice(0, 60); tried.push(model + " → " + why);
    } catch (e) { why = e.message || String(e); tried.push(model + " → " + why); }
  }
  return { ok: false, msg: "试了这些 embedding 模型都没通（多半是这家中转站压根没开 embedding 渠道）：\n" + tried.join("\n") + "\n\n办法：①去中转站后台看它到底有没有 embedding 模型、把确切的模型名手填进下面的框再测；②换一家有 OpenAI 兼容 /v1/embeddings 的 key（如支持 text-embedding-3-small 的）。测不通也没关系——向量记忆只是锦上添花，现在的关键词记忆照常工作。" };
}
// 独立 embedding API 配置（和聊天模型分开：聊天用 gemini 中转、embedding 可另填一家支持 /v1/embeddings 的 key）
// 存 x_embedApi{baseUrl,apiKey,model,enabled}。没开/没填时向量功能就不启用，零影响。
function loadEmbApi() {
  try { const c = JSON.parse(localStorage.getItem("x_embedApi") || "null"); if (c && typeof c === "object") return Object.assign({ baseUrl: "", apiKey: "", model: "text-embedding-3-small", enabled: false }, c); } catch (e) {}
  return { baseUrl: "", apiKey: "", model: "text-embedding-3-small", enabled: false };
}
function saveEmbApi(c) { try { localStorage.setItem("x_embedApi", JSON.stringify(c || {})); } catch (e) {} return c; }
function embApiReady() { const c = loadEmbApi(); return !!(c.enabled && c.baseUrl && c.apiKey); }
// ============================================================
// 向量记忆（v48.11）：给记忆库条目配 embedding，检索时语义相似度+关键词混合打分——
// 「上次吃的那顿」也能召回「火锅之约」。设计要点：
// · 向量（1024 维浮点）只进 IndexedDB(x_memvec)，绝不进 localStorage/云存档（几百条就是 MB 级）；
//   换设备导入存档后检测到缺向量会自动静默重嵌（embedding 便宜/免费，重建零成本）。
// · 检索函数 retrieveMemories 保持【同步】签名不动（ctxFor 等几十处调用零改动）：
//   发消息前先 primeQueryVec() 把查询向量预热进内存缓存，检索时同步取用；
//   没预热/没开开关/API 挂了 → 缓存未命中 → 自动回落纯关键词打分，行为与旧版完全一致，零影响。
// · 每条向量记录 {文本hash, 模型名}：改了文本或换了 embedding 模型自动检测重嵌，不拿两个语义空间硬比。
// ============================================================
function memVecHash(s) { let h = 5381; s = String(s || ""); for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h.toString(36) + "_" + s.length; }
function idbVecUp(db) { if (!db.objectStoreNames.contains("vec")) db.createObjectStore("vec"); }
function idbVecWith(run) { return idbWith("x_memvec", 1, idbVecUp, run); }
async function idbVecPut(k, val) { return idbVecWith(db => new Promise((res, rej) => { const tx = db.transaction("vec", "readwrite"); tx.objectStore("vec").put(val, k); tx.oncomplete = () => res(); tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); }
async function idbVecDel(k) { return idbVecWith(db => new Promise(res => { const tx = db.transaction("vec", "readwrite"); tx.objectStore("vec").delete(k); tx.oncomplete = () => res(); tx.onerror = () => res(); })); }
async function idbVecClear() { return idbVecWith(db => new Promise(res => { const tx = db.transaction("vec", "readwrite"); tx.objectStore("vec").clear(); tx.oncomplete = () => res(); tx.onerror = () => res(); })); }
async function idbVecEntries() { return idbVecWith(db => new Promise(res => { const tx = db.transaction("vec", "readonly"); const st = tx.objectStore("vec"); let ks = null, vs = null; const done = () => { if (ks && vs) res(ks.map((k, i) => [k, vs[i]])); }; const kq = st.getAllKeys(); const vq = st.getAll(); kq.onsuccess = () => { ks = kq.result || []; done(); }; vq.onsuccess = () => { vs = vq.result || []; done(); }; tx.onerror = () => res([]); })); }
// 内存缓存：记忆条目 id -> {h:文本hash, m:模型名, v:Float32Array}（挂 window 跨脚本共享）
function _memVecCache() { if (typeof window === "undefined") return new Map(); return window.__memVecCache || (window.__memVecCache = new Map()); }
async function hydrateMemVecs() {
  if (typeof window !== "undefined" && window.__memVecHydrated) return _memVecCache().size;
  try { const entries = await idbVecEntries(); const c = _memVecCache(); entries.forEach(([k, val]) => { if (k && val && val.v && !c.has(k)) c.set(k, val); }); } catch (e) {}
  if (typeof window !== "undefined") window.__memVecHydrated = true;
  return _memVecCache().size;
}
// bge 系官方用法：短查询→长文档检索时【只在查询侧】加指令前缀，文档侧不加（嵌错一边质量明显掉）
const BGE_QUERY_PREFIX = "为这个句子生成表示以用于检索相关文章：";
// 批量嵌入。texts -> Float32Array[]（顺序与输入一致）。没配 API 返回 null；网络/格式错误抛异常（调用方自行兜底）
async function embedTexts(texts, opts) {
  opts = opts || {};
  const c = loadEmbApi();
  if (!(c.enabled && c.baseUrl && c.apiKey && c.model)) return null;
  const base = cleanBaseUrl(c.baseUrl);
  const root = oaRootOf(base);   // 自带版本号的、结尾写了 # 的都不再补 /v1
  const isBge = /bge/i.test(c.model);
  // bge 单条输入上限 512 token：中文按字截 420 字兜底（加上前缀仍在限内）
  const input = texts.map(t => { let s = String(t || "").slice(0, 420); if (opts.isQuery && isBge) s = BGE_QUERY_PREFIX + s; return s || " "; });
  const r = await fetchT(root + "/embeddings", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + c.apiKey },
    body: JSON.stringify({ model: c.model, input: input })
  }, opts.timeout || 25000);
  const d = await r.json();
  if (!d || !Array.isArray(d.data)) throw new Error((d && d.error && (d.error.message || JSON.stringify(d.error))) || "embedding 返回格式不对");
  const arr = d.data.slice().sort((a, b) => (a.index || 0) - (b.index || 0)).map(x => Float32Array.from((x && x.embedding) || []));
  if (arr.length !== texts.length || arr.some(v => !v.length)) throw new Error("embedding 返回条数/维度不对");
  return arr;
}
// 条目 -> 待嵌文本（带标签一起嵌，标签也是语义的一部分）
function memEntryEmbedText(e) { return (String(e.text || "") + ((e.tags && e.tags.length) ? ("（" + e.tags.join("、") + "）") : "")).slice(0, 420); }
// 给记忆库补嵌向量：只处理「没向量/文本变了/换了模型」的条目（force=全量重嵌），分批走 API、批间歇口气（免费模型有限速）。
// 顺手清掉已删除条目的孤儿向量。onProgress(done,total)。返回本次嵌了几条。任何时候没配 API 都静默返回 0。
// 向量记忆体检（她 2026-08-25：「看看我的向量记忆库是不是还是好的」）。
// 只读本机缓存 + 比对哈希/模型，一次网络请求都不发、一分钱不花。
// 三种「不好」要分开报，因为修法完全不同：
//   没配 embedding → 整个功能没开，聊天回落关键词检索（不算坏）
//   缺向量        → 新记忆还没补嵌，按「建向量索引」就好
//   过期          → 文本改过或换了模型，旧向量对不上，同样要重建
async function memVecStatus(lib) {
  if (!embApiReady()) return { on: false };
  await hydrateMemVecs();
  const model = loadEmbApi().model;
  const cache = _memVecCache();
  const list = (lib || []).filter(e => e && e.id && e.text);
  let ok = 0, stale = 0;
  list.forEach(e => {
    const cur = cache.get(e.id);
    if (!cur) return;
    if (cur.m === model && cur.h === memVecHash(memEntryEmbedText(e))) ok++; else stale++;
  });
  return { on: true, model: model, total: list.length, ok: ok, stale: stale, missing: list.length - ok - stale };
}
async function ensureMemVecs(lib, opts) {
  opts = opts || {};
  if (!embApiReady()) return 0;
  await hydrateMemVecs();
  const model = loadEmbApi().model;
  const cache = _memVecCache();
  const list = (lib || []).filter(e => e && e.id && e.text);
  const todo = list.filter(e => { if (opts.force) return true; const cur = cache.get(e.id); return !(cur && cur.m === model && cur.h === memVecHash(memEntryEmbedText(e))); });
  // 孤儿清理：缓存/IDB 里有、记忆库里已经没有的条目
  // ⚠️房间记忆（ChatRooms.memAdd，id 以 rm_ 开头）的向量跟主线同住这一份缓存，
  //   但不在 lib 里——主线这一趟要把它们也算作活的，不然每次存记忆库都把房里的向量清光。
  //   房间那一趟（opts.noPrune）不清：它手上只有房间那一份，主线的全会被当成孤儿。
  if (!opts.noPrune) {
    const liveIds = new Set(list.map(e => e.id));
    try { if (typeof window !== "undefined" && window.ChatRooms && window.ChatRooms.memAllIds) window.ChatRooms.memAllIds().forEach(id => liveIds.add(id)); } catch (e) {}
    for (const k of Array.from(cache.keys())) { if (!liveIds.has(k)) { cache.delete(k); idbVecDel(k); } }
  }
  if (!todo.length) { if (opts.onProgress) opts.onProgress(0, 0); return 0; }
  // 先问云端：CC/别的设备可能已经算好这条向量（同模型 + 同文本 hash 就直接采用，省一次 API）。
  // memory_embeddings 是 App 与 MCP 共用的同一张表；两侧配同一个 embedding 模型时互认互不重算。
  let remaining = todo;
  // ⚠️opts.noCloud（房间记忆）：memory_embeddings 是跟 CC/MCP 共用的表，房里的事不上那张表。
  if (!opts.noCloud && typeof window !== "undefined" && window.Cloud && window.Cloud.memVecFetch) {
    try {
      const cloudRows = await window.Cloud.memVecFetch(todo.map(e => e.id));
      const cmap = new Map((cloudRows || []).map(r => [r.id, r]));
      const stillTodo = [];
      for (const e of todo) {
        const cr = cmap.get(e.id);
        if (cr && cr.model === model && cr.hash === memVecHash(memEntryEmbedText(e)) && Array.isArray(cr.embedding) && cr.embedding.length) {
          const rec = { h: cr.hash, m: model, v: Float32Array.from(cr.embedding) };
          cache.set(e.id, rec);
          await idbVecPut(e.id, rec);
        } else stillTodo.push(e);
      }
      remaining = stillTodo;
    } catch (e) { remaining = todo; }
  }
  if (!remaining.length) { if (opts.onProgress) opts.onProgress(0, 0); return 0; }
  const BATCH = 16;
  let done = 0;
  if (opts.onProgress) opts.onProgress(0, remaining.length);
  for (let i = 0; i < remaining.length; i += BATCH) {
    const batch = remaining.slice(i, i + BATCH);
    const vecs = await embedTexts(batch.map(memEntryEmbedText));
    if (!vecs) return done;
    const cloudPush = [];
    for (let j = 0; j < batch.length; j++) {
      const h = memVecHash(memEntryEmbedText(batch[j]));
      const rec = { h, m: model, v: vecs[j] };
      cache.set(batch[j].id, rec);
      await idbVecPut(batch[j].id, rec);
      cloudPush.push({ id: batch[j].id, model, hash: h, embedding: Array.from(vecs[j]) });
    }
    // 写回云端，让 CC/别的设备共用同一份（best-effort，失败不影响本地检索）
    try { if (!opts.noCloud && typeof window !== "undefined" && window.Cloud && window.Cloud.memVecUpsert) await window.Cloud.memVecUpsert(cloudPush); } catch (e) {}
    done += batch.length;
    if (opts.onProgress) opts.onProgress(done, remaining.length);
    if (i + BATCH < remaining.length) await new Promise(res => setTimeout(res, 300));
  }
  return done;
}
// 存量向量合流：把本地【已有向量、但云端还没有(或模型/hash不一致)】的条目一次性推上云。
// 为什么单独一个函数：ensureMemVecs 只补「本地缺的」，对本地早已算好的存量向量视而不见，
// 不会主动上推；App 在 v48.11 起攒了成百上千条本地向量，全靠这里合流给 CC/别的设备共用。
// 幂等：跑第二次时云端已有、model+hash 一致 → push 为空、零写入。没配 embedding/没登录静默跳过。
async function syncMemVecsToCloud(lib) {
  if (!embApiReady()) return 0;
  if (!(typeof window !== "undefined" && window.Cloud && window.Cloud.memVecFetch && window.Cloud.memVecUpsert)) return 0;
  await hydrateMemVecs();
  const model = loadEmbApi().model;
  const cache = _memVecCache();
  const list = (lib || []).filter(e => e && e.id && e.text);
  const localHave = list.filter(e => { const c = cache.get(e.id); return c && c.v && c.m === model && c.h === memVecHash(memEntryEmbedText(e)); });
  if (!localHave.length) return 0;
  let cloudRows = [];
  try { cloudRows = await window.Cloud.memVecFetch(localHave.map(e => e.id)); } catch (e) { return 0; }
  const cmap = new Map((cloudRows || []).map(r => [r.id, r]));
  const push = [];
  for (const e of localHave) {
    const cr = cmap.get(e.id);
    const h = memVecHash(memEntryEmbedText(e));
    if (!cr || cr.model !== model || cr.hash !== h) { const rec = cache.get(e.id); push.push({ id: e.id, model, hash: h, embedding: Array.from(rec.v) }); }
  }
  if (!push.length) return 0;
  let done = 0;
  for (let i = 0; i < push.length; i += 100) {
    try { await window.Cloud.memVecUpsert(push.slice(i, i + 100)); done += Math.min(100, push.length - i); } catch (e) { break; }
  }
  return done;
}
// 查询向量缓存（LRU 20 条）：key = 模型|查询文本hash。查询取【末尾】420 字——最近的消息在最后，语义检索要贴着最新话题
function _qVecCache() { if (typeof window === "undefined") return new Map(); return window.__qVecCache || (window.__qVecCache = new Map()); }
function _qVecKey(text) { return loadEmbApi().model + "|" + memVecHash(String(text || "").slice(-420)); }
// 发消息前调这个把查询向量预热进缓存（一次小嵌入调用 ~200-400ms，和大模型几秒比可忽略）。永不抛异常。
async function primeQueryVec(text) {
  try {
    text = String(text || "");
    if (!embApiReady() || !text.trim()) return null;
    const key = _qVecKey(text);
    const qc = _qVecCache();
    if (qc.has(key)) { const hit = qc.get(key); qc.delete(key); qc.set(key, hit); return hit; }
    const arr = await embedTexts([text.slice(-420)], { isQuery: true, timeout: 6000 });
    if (!arr || !arr[0]) return null;
    qc.set(key, arr[0]);
    while (qc.size > 20) qc.delete(qc.keys().next().value);
    return arr[0];
  } catch (e) { return null; }
}
// 检索时同步取查询向量：预热过才有，没有就 null（= 纯关键词打分）
function getQueryVec(text) {
  try { if (!embApiReady()) return null; const v = _qVecCache().get(_qVecKey(text)); return v ? { v: v, m: loadEmbApi().model } : null; } catch (e) { return null; }
}
function cosSim(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  const d = Math.sqrt(na) * Math.sqrt(nb);
  return d ? dot / d : 0;
}
// ============================================================
// 世界书向量（v48.29，backlog #3）：给【带关键词】的词条也配 embedding——
// 关键词没打中字面、但近期对话语义贴近时也能召回（「上次那家川菜馆」召回关键词只写了「火锅」的词条）。
// 设计与向量记忆同款：向量只进 IndexedDB(x_lorevec) 不进云；selectLore 保持同步签名，
// 靠 replyNow 发送前 primeQueryVec 预热的同一枚查询向量（查询文本同为最近对话）；
// 没预热/没开 embedding → 行为与旧版完全一致。正则词条不参与语义召回（正则是刻意的精确扳机）。
// ============================================================
function loreEntryEmbedText(e) { return (((e.title || "") + " " + ((e.keyword || "").split(/[,，、|]/).join(" ")) + " " + String(e.payload || "")).trim()).slice(0, 420); }
function idbLoreVecWith(run) { return idbWith("x_lorevec", 1, idbVecUp, run); }
async function idbLoreVecPut(k, val) { return idbLoreVecWith(db => new Promise((res, rej) => { const tx = db.transaction("vec", "readwrite"); tx.objectStore("vec").put(val, k); tx.oncomplete = () => res(); tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); }
async function idbLoreVecDel(k) { return idbLoreVecWith(db => new Promise(res => { const tx = db.transaction("vec", "readwrite"); tx.objectStore("vec").delete(k); tx.oncomplete = () => res(); tx.onerror = () => res(); })); }
async function idbLoreVecEntries() { return idbLoreVecWith(db => new Promise(res => { const tx = db.transaction("vec", "readonly"); const st = tx.objectStore("vec"); let ks = null, vs = null; const done = () => { if (ks && vs) res(ks.map((k, i) => [k, vs[i]])); }; const kq = st.getAllKeys(); const vq = st.getAll(); kq.onsuccess = () => { ks = kq.result || []; done(); }; vq.onsuccess = () => { vs = vq.result || []; done(); }; tx.onerror = () => res([]); })); }
function _loreVecCache() { if (typeof window === "undefined") return new Map(); return window.__loreVecCache || (window.__loreVecCache = new Map()); }
async function hydrateLoreVecs() {
  if (typeof window !== "undefined" && window.__loreVecHydrated) return _loreVecCache().size;
  try { const entries = await idbLoreVecEntries(); const c = _loreVecCache(); entries.forEach(([k, val]) => { if (k && val && val.v && !c.has(k)) c.set(k, val); }); } catch (e) {}
  if (typeof window !== "undefined") window.__loreVecHydrated = true;
  return _loreVecCache().size;
}
// 只嵌「设了关键词且非正则」的词条（常驻/无关键词的本来就常进，不用向量）；顺手清孤儿
async function ensureLoreVecs(entries, opts) {
  opts = opts || {};
  if (!embApiReady()) return 0;
  await hydrateLoreVecs();
  const model = loadEmbApi().model;
  const cache = _loreVecCache();
  const list = (entries || []).filter(e => e && e.id && ((e.keyword || "").trim()) && !e.regex && (e.payload || "").trim());
  const todo = list.filter(e => { if (opts.force) return true; const cur = cache.get(e.id); return !(cur && cur.m === model && cur.h === memVecHash(loreEntryEmbedText(e))); });
  const liveIds = new Set(list.map(e => e.id));
  for (const k of Array.from(cache.keys())) { if (!liveIds.has(k)) { cache.delete(k); idbLoreVecDel(k); } }
  if (!todo.length) return 0;
  const BATCH = 16;
  let done = 0;
  for (let i = 0; i < todo.length; i += BATCH) {
    const batch = todo.slice(i, i + BATCH);
    const vecs = await embedTexts(batch.map(loreEntryEmbedText));
    if (!vecs) return done;
    for (let j = 0; j < batch.length; j++) {
      const rec = { h: memVecHash(loreEntryEmbedText(batch[j])), m: model, v: vecs[j] };
      cache.set(batch[j].id, rec);
      await idbLoreVecPut(batch[j].id, rec);
    }
    done += batch.length;
    if (i + BATCH < todo.length) await new Promise(res => setTimeout(res, 300));
  }
  return done;
}
// 全局错误兜底(审计一刀):运行时错误落环形日志(x_errlog,末30条),平时静默;
// 只有启动就摔死(React 没挂上 #root)才亮 rescue.html 救援入口,不打扰正常使用。
(function () {
  if (typeof window === "undefined" || window.__errNetUp) return;
  window.__errNetUp = true;
  const log = (kind, msg, extra) => {
    try {
      const a = JSON.parse(localStorage.getItem("x_errlog") || "[]");
      a.push({ t: Date.now(), k: kind, m: String(msg || "").slice(0, 300), x: String(extra || "").slice(0, 200) });
      localStorage.setItem("x_errlog", JSON.stringify(a.slice(-30)));
    } catch (e) {}
  };
  window.__errlog = () => { try { return JSON.parse(localStorage.getItem("x_errlog") || "[]"); } catch (e) { return []; } };
  // 写日志的口子也公开出去：界面那道错误围栏要留痕，不该自己另开一条写 x_errlog 的路
  // （一层写在两处，迟早只改一处——施工规则/one-public-mechanism）。
  window.errLog = log;
  let shown = false;
  const maybeRescue = () => {
    if (shown) return;
    setTimeout(() => {
      try {
        const root = document.getElementById("root");
        // 内联那道白屏守卫已经把话说清楚了（还带着「是哪个文件」和两颗按钮），
        // 这条红条再叠一层只会让人更慌
        if (shown || window.__bootGuardShown || !root || root.childElementCount > 0) return;
        shown = true;
        const d = document.createElement("div");
        d.style.cssText = "position:fixed;left:12px;right:12px;bottom:24px;z-index:99999;background:#7f1d1d;color:#fff;padding:12px 14px;border-radius:12px;font:14px -apple-system,sans-serif;box-shadow:0 4px 20px rgba(0,0,0,.4)";
        d.innerHTML = '启动出错了。<a href="rescue.html" style="color:#fecaca;text-decoration:underline">点这里进入救援页</a>（数据都在，别慌）';
        document.body.appendChild(d);
      } catch (e) {}
    }, 1500);
  };
  window.addEventListener("error", ev => { log("error", ev && ev.message, (ev && ev.filename || "") + ":" + (ev && ev.lineno || "")); maybeRescue(); });
  // ⚠️资源加载失败【不冒泡到 window】，上面那一条不带 capture，所以它一次都没响过
  //（她 2026-09-16 转来的「开屏以后是白屏」正是这一种：某个 js 没拉下来，
  //  引用它的地方一炸，屏幕一片白，而错误日志里干干净净）。
  //  屏幕上那道守卫内联在 index.html 最前面（engine.js 自己也可能是没拉下来的那个）；
  //  这儿只负责把它记进 x_errlog，出事之后翻得到是哪个文件。
  window.addEventListener("error", ev => {
    const el = ev && ev.target;
    if (!el || el === window || !el.tagName) return;
    const u = el.src || el.href;
    // blob: 地址失效（她 2026-11-08 群友的出错记录：30 条全是 blob，同一秒一起没）——
    //   从 IndexedDB 取出来的 blob 背后是仓库里那份文件，连接一关、系统一回收，地址就作废了，
    //   而内存缓存里还好端端挂着它，于是整屏的图同时变裂图、刷新也不回来。就地换一张新的。
    if (u && String(u).indexOf("blob:") === 0) { try { imgBlobBroken(String(u)); } catch (e) {} }
    if (u) log("asset", "没加载成功：" + String(u).split("?")[0].split("/").pop(), String(u).slice(0, 180));
  }, true);
  window.addEventListener("unhandledrejection", ev => {
    const r = ev && ev.reason;
    log("promise", (r && r.message) || r, r && r.stack ? String(r.stack).slice(0, 200) : "");
  });
})();
// 带超时的 fetch：超时/卡死时中断并抛出可读错误，避免无限转圈
// 「Load failed」「Failed to fetch」是浏览器对【这一枪压根没打出去／没回来】的通用说法：
//   连 HTTP 状态码都没有，所以它本身什么都没说。能说清的只有「有哪几种」，不能断定是哪一种——
//   原来这儿一口咬定「写得太长被网关掐断」，于是群里好几个人对着「最低字数」调了半天，
//   而真正的那位是跨域预检（群友 2026-11-03：时好时坏、换个浏览器就连上了）。
//   这一处公开出去，拉模型列表那几处也用同一段话（施工规则/one-public-mechanism.md）。
function isNetFail(e) { return /load failed|failed to fetch|network\s*error|networkerror/i.test(String((e && e.message) || e)); }
// kind="list"：拉模型列表只是要一张单子，没有「写得太长」这回事，那一条不说（群友 2026-11-11 被它带偏）。
function netFailMsg(e, kind) {
  const list = kind === "list";
  return "连接中断了（Load failed）。这一枪没打出去、或者没回来，连状态码都没有，常见的是这" + (list ? "几种：" : "三种：")
    + (list ? "① 接口地址填得不对：多了空格、少了 https://、末尾多了一截路径；"
      : "① 这次要写得太长、久久没有首字节，被网关当成死连接掐断（把线下的「最低字数」调低一些分两次写）；")
    + "② 线路那头偶尔抽风，浏览器把这次跨域预检的失败记了一会儿，于是接下来每一次都立刻失败——"
    + "这种时好时坏，隔十几分钟到两小时自己就好了，也可以换一条线路或换个中转地址；"
    + "③ 网不通、梯子刚断、或者手机浏览器把这个地址拦了。先重试一次：同样的设置常常第二次就过。"
    + "原始报错：" + String((e && e.message) || e).slice(0, 80);
}
// 等模型回话的时候切出去，这一枪别断（她 2027-01-01）：网页的 fetch 在 app 挂起那一刻就断了，
//   新壳由壳来发、壳来收，等的时候 app 一直醒着（tools/ios-shell 的 Carrier），收完网页接着往下走。
//   壳交回来的是【整段】：流式的那几种照样包成 Response，底下 pumpSSE 一行行读，一个字不用改。
//   不走这条的：边收边念的（onDelta，要的就是增量）；旧壳、网页、安卓。
//   ⚠️这里不挂网页自己的超时钟：挂起再醒来时那只钟会抢在回话前头响，把收好的话判成超时。时限交给壳数。
function carryHandler(url, opts) {
  if (opts && typeof opts.onDelta === "function" && !opts.carryWhole) return null;   // carryWhole：虽然写着 onDelta，界面上没人看增量，整段收也行
  if (typeof window === "undefined" || !window.__qqShellCaps || !window.__qqShellCaps.carry) return null;
  if (!/^https:/i.test(String(url))) return null;
  const h = nativeHttpHandler();
  return h && typeof h.postMessage === "function" ? h : null;
}
async function carryFetch(h, url, init, ms, opts) {
  const told = !!(opts && opts.tag === "聊天" && window.Notify && window.Notify.isOn());
  const r = await h.postMessage({ carry: true, url: String(url), method: init.method || "POST", headers: init.headers || {}, body: init.body || "",
    timeoutMs: ms || 120000, ...(told ? { fallback: "回话收到了，点开看" } : {}) });
  if (r && r.timeout) throw new Error("请求超时，请重试（模型或网络太慢）");
  if (!r || r.error || !(r.status >= 200)) throw new Error(netFailMsg((r && r.error) || "empty response"));
  const ct = Object.keys(r.headers || {}).find(k => k.toLowerCase() === "content-type");
  return new Response(r.status === 204 || r.status === 304 ? null : String(r.text || ""), { status: r.status, headers: { "content-type": (ct && r.headers[ct]) || "application/json" } });
}
// 告诉壳这会儿还有几轮没写完（lane 数＋还没开 lane 的备料）：壳据此决定切走之后要不要一直醒着
const carryBusy = { lanes: 0, early: 0, sent: 0 };
function carryTellBusy() {
  const n = carryBusy.lanes + carryBusy.early;
  if (n === carryBusy.sent || !window.__qqShellCaps || !window.__qqShellCaps.turns) return;
  carryBusy.sent = n;
  const h = nativeHttpHandler();
  if (h) try { Promise.resolve(h.postMessage({ carryTurns: n })).catch(() => {}); } catch (e) {}
}
if (typeof window !== "undefined") window.LlmCarry = { handler: carryHandler, send: carryFetch,
  turns: n => { carryBusy.lanes = Math.max(0, Number(n) || 0); carryTellBusy(); },
  early: d => { carryBusy.early = Math.max(0, carryBusy.early + d); carryTellBusy(); },
  log: async () => { const h = nativeHttpHandler(); const r = h ? await h.postMessage({ carryLog: true }) : null; return (r && r.log) || ""; } };
async function fetchT(url, options, ms, opts) {
  const carry = carryHandler(url, opts);
  if (opts && carry) return carryFetch(carry, url, options, ms, opts);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms || 120000);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } catch (e) {
    if (e && e.name === "AbortError") throw new Error("请求超时，请重试（模型或网络太慢）");
    if (isNetFail(e)) throw new Error(netFailMsg(e));
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// 共用请求诊断：手动开启后抓单聊及既有线下入口的最终 body，不新增调用。
// 不记录 headers / API key；图片正文替换成占位。仅驻 window 内存，刷新即清空。
// ⚠️SSE 收流只许有这一份（施工规则/one-public-mechanism）：openai 和 gemini 两条方言共用
//   同一条管道——静默超时、总时限、半行缓冲、取消 reader 都在这儿，方言只管读懂自己那一行。
//   两边的分寸不一样，所以留了 hooks，不是抹平成一种：openai 那头的网关在收尾之后还可能
//   补一个独立的 usage 尾包，要再等一秒（tail）；gemini 的流自己会 EOF，不用等。
//   fetchT 只管到响应头，此后 reader.read() 原本裸奔——桥/网关半路断线不抛错时气泡永远转圈。
//   静默超时=每收到一段数据就重置（桥每 15s 有心跳，90s 静默≈连丢 6 次心跳，判死）；
//   总时限只防无限滴漏，给足长思考。
// 论坛帖子投票（2026-11-27）：来回帖的那一楼写了 vote（选项序号，从 1 起），记成 0 起的下标挂在楼上；没投票的帖、没写或写错的一律不挂
function forumWithVote(obj, x, post) {
  const L = post && post.poll && post.poll.options ? post.poll.options.length : 0;
  const n = Math.round(Number(x && x.vote));
  return obj && L && n >= 1 && n <= L ? Object.assign({}, obj, { vote: n - 1 }) : obj;
}
async function pumpSSE(r, opts, consume, hooks) {
  const reader = r.body.getReader(), decoder = new TextDecoder();
  const stop = (hooks && hooks.stop) || (() => false);
  const tail = (hooks && hooks.tail) || (() => null);
  const cancelReader = () => { try { Promise.resolve(reader.cancel()).catch(() => {}); } catch (e) {} };
  // 写长文那几枪（timeout ≥ 5 分钟）流起来以后中途停顿也多给一点：几路一起写时中转慢下来，停个一两分钟很常见（她 2026-11-30「重写好几张卡就容易被掐」）；
  //   平时聊天回一句照旧 90 秒
  // 中途停顿：边收边念的（通话）有人正听着，90 秒就报；别的都是收完才拼起来的，给 3 分钟（她 2026-12-13「所有不应该只等90秒」）
  const SILENCE_MS = (opts && opts.streamSilenceMs) || (opts && typeof opts.onDelta === "function" && !(opts.timeout >= 300000) ? 90000 : 180000);
  // 正文还没开始流之前可以多等（群友 2026-11-27 同人文「流式回复中途静默超过 90 秒」）：思考型模型先在心里想，
  //   有的中转那段时间一个字节都不发，长文想上两三分钟很常见——那不是断线。开头只来几个小包（role、空 delta）也还算没开始；
  //   真流起来（收过 2KB 以上）以后照旧 90 秒判断线
  //   ⚠️只给写长文的那几枪（LONG_WRITE，总时限给到 5 分钟以上的）；平时聊天回一句，中转真断了还是 90 秒就报，不让人干等 5 分钟
  // 首字节这一段分两种人（她 2026-12-04）：通话那种边收边念的有人正听着，断了要早点说，照旧 90 秒；
  //   缓冲着收、收完才一次性拼气泡的那几枪没人盯着增量，思考型模型想的那几分钟一个字都不吐，
  //   90 秒会把「还在想」错判成「断线」——给到 3 分钟。真流起来（收过 2KB）以后两种都照旧 90 秒。
  const _liveDelta = !!(opts && typeof opts.onDelta === "function");
  // 调用方自己点了名多久算断（streamSilenceMs），就连首字节也听它的——不许在它头上再加一道下限。
  const _saidSilence = !!(opts && opts.streamSilenceMs);
  const FIRST_SILENCE_MS = (opts && opts.streamFirstSilenceMs)
    || (opts && opts.timeout >= 300000 ? 300000
      : (_liveDelta || _saidSilence ? SILENCE_MS : 300000));
  let gotBytes = 0;
  const TOTAL_MS = (opts && opts.streamTotalMs) || 600000;
  const t0 = Date.now();
  let pending = "";
  while (true) {
    // 协议结束不等于 TCP 断开。网关可能在说完之后仍保持连接，不能继续占住发送锁。
    const grace = tail();
    if (stop() || grace === 0) { cancelReader(); break; }
    if (Date.now() - t0 > TOTAL_MS) {
      cancelReader();
      throw new Error("流式回复超过总时限（" + Math.round(TOTAL_MS / 60000) + " 分钟），已断开——请重试");
    }
    let silenceTimer;
    let chunk;
    try {
      // 切到别的 App 那段不算静默（她 2026-12-13 群友：跑去站子后台看日志，回来就「静默超过 90 秒」）：手机把这页挂起时字节送不进来，
      //   等的这一段里页面藏起来过，就再等一轮，真断了下一轮照样会报
      const readP = reader.read();
      const waitOnce = () => new Promise((resolve, rej) => { let hid = typeof document !== "undefined" && document.hidden;
        const onVis = () => { if (document.hidden) hid = true; };
        if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVis);
        silenceTimer = setTimeout(() => { if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVis);
          if (grace != null) resolve({ done: true, finished: true }); else if (hid && Date.now() - t0 <= TOTAL_MS) resolve({ again: true }); else rej(new Error("__stream_silence__")); },
          grace != null ? grace : (gotBytes > 2048 ? SILENCE_MS : FIRST_SILENCE_MS)); });
      chunk = await Promise.race([readP, waitOnce()]);
      while (chunk && chunk.again) { clearTimeout(silenceTimer); chunk = await Promise.race([readP, waitOnce()]); }
    } catch (e) {
      cancelReader();
      if (String(e && e.message).indexOf("__stream_silence__") >= 0) throw new Error("流式回复中途静默超过 " + Math.round((gotBytes > 2048 ? SILENCE_MS : FIRST_SILENCE_MS) / 1000) + " 秒（桥或网关可能断了），已断开——请重试");
      throw e;
    } finally { clearTimeout(silenceTimer); }
    if (chunk.done) { if (chunk.finished) cancelReader(); break; }
    gotBytes += (chunk.value && chunk.value.length) || 0;
    pending += decoder.decode(chunk.value, { stream: true });
    const lines = pending.split(/\r?\n/); pending = lines.pop() || "";
    lines.forEach(consume);
  }
  if (pending) consume(pending);
}
// ⚠️用量回显只许在这一处落库（施工规则/one-public-mechanism）：anthropic / openai / gemini
//   三条方言各自把自家的字段名翻成同一张表，推进 window.__usage、裁到 30 条、装 __cacheStat、
//   回填调用记录那一行要的 _tok，都只在这儿做。各写一份的话，下次加一列就只改得动其中一处。
//   ⚠️线路没回 usage 就不填 _tok——不编数（一个记错的数比一个诚实的空白有害得多）。
function recordUsage(rec, opts, tok) {
  try {
    if (tok && opts) opts._tok = tok;
    if (typeof window === "undefined") return rec;
    (window.__usage = window.__usage || []).push(rec);
    if (window.__usage.length > 30) window.__usage.shift();
    if (!window.__cacheStat) window.__cacheStat = () => { const a = window.__usage || []; const s = a.reduce((o, r) => { o.cr += r.cr; o.cw += r.cw; o.in += r.in; o.hit += r.cr > 0 ? 1 : 0; return o; }, { cr: 0, cw: 0, in: 0, hit: 0 }); const _phs = new Set(a.map(r => r.ph).filter(x => x != null)); return "近" + a.length + "次调用：命中缓存 " + s.hit + " 次｜累计 读缓存(一折)" + s.cr + " 写缓存" + s.cw + " 新输入" + s.in + " tok｜前缀指纹 " + _phs.size + " 种(越少越稳)"; };
  } catch (e) {}
  return rec;
}
function captureWirePayload(fmt, url, body, opts, attempt) {
  if (typeof window === "undefined" || !window.__offlineWireCaptureEnabled || !opts || (opts.wireScope !== "offline" && opts.tag !== "聊天")) return;
  const scrub = (key, value) => {
    if (/^(authorization|api[_-]?key|access[_-]?token|password|secret)$/i.test(key)) return "[credential omitted]";
    if (/^(image_url|inlineData|inline_data|fileData|file_data)$/.test(key)) return "[image omitted]";
    if (value && typeof value === "object" && value.type === "image") return { type: "image", omitted: true };
    if (key === "data" && typeof value === "string" && value.length > 200) return "[base64 image omitted · " + value.length + " chars]";
    if (typeof value === "string" && /^data:image\//i.test(value)) return "[data image omitted · " + value.length + " chars]";
    return value;
  };
  let clean;
  try { clean = JSON.parse(JSON.stringify(body, scrub)); } catch (e) { clean = { error: "payload clone failed: " + (e.message || e) }; }
  const row = {
    id: "wire_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    ts: Date.now(),
    format: fmt,
    // 诊断不需要服务地址；自定义地址的路径/查询本身也可能含凭据。
    endpoint: "[endpoint omitted]",
    scope: opts.wireScope === "offline" ? "offline" : "chat",
    attempt: attempt || "primary",
    meta: opts.wireMeta ? JSON.parse(JSON.stringify(opts.wireMeta, scrub)) : null,
    body: clean
  };
  const rows = window.__offlineWireCaptures = window.__offlineWireCaptures || [];
  rows.push(row);
  if (rows.length > 8) rows.splice(0, rows.length - 8);
}
// 中转站/上游出错时，很多站不是回 HTTP 错误、也不是回 {error:...}，而是把错误话
// 塞进 choices[0].message.content 当【正文】200 回来（她 2026-08-25 抓到两种：
// 「empty response from gemini api」和「The prompt could not be submitted. The p…」）。
// 我们这边就当模型真说了这句话，于是群聊报的是「模型没按 JSON 数组输出」——
// 方向指错了：模型根本没跑，是这条线路此刻不通。
// 判据收得很紧：必须【从头】就是这些话，或者整条短到不可能是正文却带着这些字眼；
// 角色本人用英文说话不该被误伤。
// ⚠️2026-09-06：这七条里有【四条从写下来那天起一次都没生效过】。
//   源码里 `\b` 那两个字符被写成了一个【真正的退格字节 0x08】——看上去一模一样，
//   实际要求文本里真有个退格符，那永远不可能。于是
//   「The prompt could not be submitted…」这条（就是为她 2026-08-25 报的那次加的）
//   一路放行，被当成模型写的正文塞给 extractJSON，界面上显示「没解析出卡」。
//   ⚠️判据：**正则里看不见的字符，肉眼永远查不出来**。所以另有一条闸扫全库控制字符
//   （test/no-control-chars-64-43.test.js），不靠人看。
const UPSTREAM_ERROR_PATTERNS = [
  /^empty response from\b/i,
  /^the prompt could not be submitted\b/i,
  /^(an )?(internal (server )?error|bad gateway|service unavailable|gateway time-?out)\b/i,
  /^upstream (error|request failed)\b/i,
  /^\{?\s*"?error"?\s*[:：]/,
  /^request failed with status code \d+/i,
  /^\[?(GoogleGenerativeAI|OpenAI|Anthropic) ?Error\]?/i
];
const UPSTREAM_ERROR_PHRASES = [
  /prompt (could not be submitted|was blocked)/i,
  /empty response from/i,
  /(quota|resource has been) exhausted/i,
  /rate limit (exceeded|reached)/i,
  /no (available|valid) (api ?)?key/i,
  /all keys? (are )?(exhausted|invalid)/i,
  /候鸟|令牌|分组.*不存在|无可用渠道|当前分组.*负载已饱和/
];
function upstreamErrorInContent(text) {
  const t = String(text || "").trim();
  if (!t) return "";
  if (UPSTREAM_ERROR_PATTERNS.some(re => re.test(t))) return t;
  // 正文不会这么短还刚好在讲配额/密钥/拦截；300 字以内才启用短语判定
  if (t.length <= 300 && UPSTREAM_ERROR_PHRASES.some(re => re.test(t))) return t;
  return "";
}
// 三种协议分支共用：拿到正文先过这一关，是上游错误就当错误抛，别冒充模型的话往下走。
// 秒回的那档要说清跟输出上限无关（她 2026-10-28 转群友：看见「输出上限 65000」就以为是上限把话拦了）
function callDiag(model, promptChars, maxTokens, t0) {
  const secs = Math.round((Date.now() - t0) / 100) / 10;
  // 发了多少字挪到最后、写明只是参考（群友 2026-12-02：看见「提示词约 158k 字」排在前头，当成了「提示词超了」，
  //   其实是 2 秒就被打回来——原因在「等了几秒」那一格）
  return "〔" + (model || "未知模型")
    + "｜等了 " + secs + " 秒"
    + (secs < 8 ? "＝上游直接打回来了（多半是站子的审核拦了这一段，或者配额、格式），不是写太长超时，也跟输出上限无关" : "＝等到一半才断，像超时或冷启动")
    + "｜输出上限 " + maxTokens + " tok"
    + "｜这一轮发了约 " + Math.round(promptChars / 1000) + "k 字（只是列给你看，不是报错原因）" + "〕";
}
// 正文里漏出来的英文思考（她 2026-10-16 转群友：新站子「容易掉思维链」——**Refining the Draft** 那种小标题 + 「I'm now…」一段段，
//   被当成回话拆成一串气泡）。有的中转把模型的思考摘要直接拼在正文前面、不放进 reasoning 字段，也不带 <think> 标记。
//   只在【开头就是这种英文自述、后面又真有正文（{ 开头的 JSON 或中文）】时才切：切掉前面那段，后面原样不动；
//   认不准（后面找不到正文）就一个字不动。
const LEAK_HEAD_RE = /^\s*(\*\*[A-Z][^*\n]{2,80}\*\*|(I'm|I've|I'll|I am|I need|I will|My |Okay|OK,|Let me|The user|Alright|Now,? I)\b)/;
function stripLeakedThoughts(t) {
  const s = String(t == null ? "" : t);
  if (!LEAK_HEAD_RE.test(s)) return s;
  const lines = s.split("\n");
  let at = -1, pos = 0;
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i], trimmed = L.trim();
    const cjk = (trimmed.match(/[\u4e00-\u9fff]/g) || []).length;
    if (/^(```(json)?\s*$|\{|\[\s*\{)/.test(trimmed) || (trimmed.length >= 2 && cjk / trimmed.length > 0.3)) { at = pos; break; }
    pos += L.length + 1;
  }
  if (at <= 0) return s;
  const head = s.slice(0, at);
  if ((head.match(/[\u4e00-\u9fff]/g) || []).length > head.length * 0.05 || head.trim().length < 40) return s;
  return s.slice(at).trim();
}
// 写到一半被上游拦下（群友 2026-11-20：日记调用记录一排「成功」、输出十几个 token、日记一篇没有）：
//   有正文但停止原因是内容审查，那一小截不是写完的东西，交给调用方只会解析失败、被当成成功吞掉。
//   gemini 与 openai 兼容两条方言都过这一处。「length」不算——截断的 JSON 各处还有 repairJSON 兜。
const BLOCKED_FINISH_RE = /^(content_filter|safety|prohibited_content|blocklist|spii|recitation|image_safety|other)$/i;
function assertNotBlocked(reason, t, model, diag) {
  if (!reason || !BLOCKED_FINISH_RE.test(String(reason))) return;
  // 已经写出来的那一截跟着报错带走（她 2026-12-29：番外写了四万多字被拦下，一个字都没留）：调用处想捡就捡，不想捡照旧当失败
  const _blk = String(t || "");
  try { if (typeof window !== "undefined" && _blk.length > 200) window.__lastBlockedPartial = { t: _blk, ts: Date.now() }; } catch (e) {}
  throw Object.assign(new Error("写到一半被线路那头拦下了（停止原因：" + reason + "），只回来 " + String(t || "").length + " 个字。多半是这次内容碰了上游的审查——换个模型或线路再试。" + (diag ? "\n" + diag : "")), { partial: _blk });
}
function assertNotUpstreamError(t, model, diag) {
  t = stripLeakedThoughts(t);
  const hit = upstreamErrorInContent(t);
  if (!hit) return t;
  throw new Error("线路报错（不是模型写的正文）：" + hit.replace(/\s+/g, " ").slice(0, 300)
    + "\n——" + (model ? "「" + model + "」" : "这条线路") + "此刻没跑起来（多半是上游拦了、配额/密钥不通、或这个模型不稳）。换条线路或换个模型再试。"
    + (diag ? "\n" + diag : ""));
}
// ── 服务端实际给的是哪个模型（她 2026-08-31）─────────────────────────────
// 问模型「你是哪一版」问不出来：它的训练数据截止在它自己发布【之前】，那个回答
// 是从见过的版本号里猜的，跟它答得多笃定无关。只有回包里的 model 字段是服务端
// 写的。中转线路悄悄换成便宜模型是真会发生的事，这一层让它看得见——不额外花
// 一次调用，回包里本来就带着。
function servedNorm(s) {
  return String(s || "").toLowerCase().trim()
    .replace(/^.*\//, "")                 // openrouter 那种 vendor/ 前缀
    .replace(/[:@].*$/, "")               // :free、@版本 之类的后缀
    .replace(/-latest$/, "")
    .replace(/-\d{4}-\d{2}-\d{2}$/, "")   // -2024-08-06
    .replace(/-\d{6,8}$/, "")             // -20250219
    .replace(/[^a-z0-9]+/g, "");
}
// 宁可多报一次「对不上」，也不能把真的偷换说成别名：
// 只有「长的那个 = 短的那个 + 一串纯数字」才算别名（版本号尾巴），
// 剩下的一律 diff。gpt4 对 gpt4o 会被判成对不上——那本来就该看一眼。
function servedVerdict(req, got) {
  const a = servedNorm(req), b = servedNorm(got);
  if (!a || !b) return "unknown";
  if (a === b) return "same";
  const long = a.length >= b.length ? a : b, short = a.length >= b.length ? b : a;
  if (long.indexOf(short) === 0 && /^\d+$/.test(long.slice(short.length))) return "alias";
  return "diff";
}
function noteServedModel(profile, req, got) {
  const name = String(got || "").trim();
  if (!name) return;
  try {
    const key = (profile && profile.id) || (String((profile && profile.baseUrl) || "") + "|" + req);
    const all = JSON.parse(localStorage.getItem("x_apiServed") || "{}") || {};
    all[key] = { req: String(req || ""), got: name, verdict: servedVerdict(req, name), ts: Date.now() };
    localStorage.setItem("x_apiServed", JSON.stringify(all));
  } catch (e) {}
}
// 网络抖一下自动再试一次（她 2026-09-29）。只认【明确没到模型那儿】的那几种，别的一律不重试：
//   · 刚发出去几秒就断的连接（还没连上，不扣钱）；
//   · 网关／中转回的 502、503、504、过载、限流（请求没进模型）；
//   · 回来的是一页 HTML（网关错误页），不是 JSON。
// ⚠️超时、长时间没首字节被掐断【不重试】：那种可能已经在模型那边跑完、扣过钱了，再发就是双扣。
//
// ⚠️等多久要分两种（她 2026-09-30 拿一张公共版用户的截图来问：
//   「（发送失败：system memory overloaded (current: 91.2%, threshold: 90%)）」）。
//   那句是**中转站自己**说的：它那台机器内存 91.2%、超过自己定的 90% 保险线，
//   所以请求根本没进模型。这一层当时已经重试过一次了——可它只等了 2 秒，
//   而一台内存卡在 91% 的机器，2 秒根本降不下来，于是两次都撞在同一堵墙上。
//   **连接抖一下** 2 秒够了（对面好着呢，只是这一下没接上）；
//   **对面明说自己满了／限流** 是另一回事，要给它真的喘口气的时间。
//   这一类被拒的请求没进模型、不扣钱，所以多试一次也不多花钱；
//   代价只是失败时她多等十来秒才看到那行红字，比直接失败划算。
// ── 「秋秋的礼物」那两条线（2026-10-05 她的回馈活动）────────────────────
// 钥匙住在 Cloudflare Worker 里，前端拿不到，所以这边不管钱、只管一件事：
//   **只让「她自己按下去的那一下」走这条线**（她：「更像她们自己选的生成
//   而不是后台烧」）。代理那头也有同一道闸，这儿是第一道。
// ⚠️fail-closed：没写明用途的一律当后台。漏标一处，最坏是那个功能对试玩用户
//   不工作；反过来默认放行的话，漏标一处就是在偷偷烧她的额度，而且没人看得见。
const GIFT_USES = { chat: 1, offline: 1, call: 1, models: 1 };
function isGiftRoute(p) {
  // 地址两种都认：公共版里写的是秋秋自己的 /gift/（Worker 的真地址带着她账号名，不进包），
  //   Worker 的原地址也留着——有人手填它，照样走同一道闸。
  try { return !!(p && p.gift) || /qiuqiu-trial\.[^/]*workers\.dev|[a-z0-9-]+\.pages\.dev\/gift\//.test(String((p && p.baseUrl) || "")); }
  catch (e) { return false; }
}
// 开场前她自己要在真的 app 里试（curl 只证明代理和站子通，证明不了整条链）。
//   打开一次 …/?giftpreview=口令 就记住，之后礼物线每一枪都带着它，代理见了就提前放行。
//   ⚠️存在 qq_ 开头的键里，不是 x_：x_ 会被云同步带走，口令不该跟着存档到处跑。
//   ⚠️口令本身不进代码、不进包——它只活在她自己那台手机的 localStorage 里。
(function giftPreviewFromUrl() {
  try {
    if (typeof location === "undefined" || typeof localStorage === "undefined") return;
    const q = new URLSearchParams(location.search), v = q.get("giftpreview");
    if (v == null) return;
    if (v) localStorage.setItem("qq_giftPreview", v); else localStorage.removeItem("qq_giftPreview");
    q.delete("giftpreview");
    const rest = q.toString();
    history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
  } catch (e) {}
})();
function giftHeaders(p, opts) {
  if (!isGiftRoute(p)) return {};
  const use = String((opts && opts.use) || "").toLowerCase();
  const h = { "x-qq-use": GIFT_USES[use] ? use : "bg" };
  try { const t = localStorage.getItem("qq_giftPreview"); if (t) h["x-qq-preview"] = t; } catch (e) {}
  // 设备编号：代理按它限流（她 2026-10-05 定的：每台设备每分钟 4 次）。
  //   ⚠️不按 IP 卡：国内手机流量很多人共用同一个出口 IP，按 IP 等于一栋楼的陌生人共用 4 次。
  //   编号是第一次用时随手生成的一串随机字，跟人、跟账号、跟存档都没关系；
  //   存在 qq_ 键里不跟云同步——同步了的话，一个人的两台设备会共用一个份额。
  const d = qqDeviceId(); if (d) h["x-qq-device"] = d;
  return h;
}
// 这台设备的编号：礼物线限流、秋秋小窝认「这条是不是我传的」都用它，只此一份。
//   键名还叫 qq_giftDevice，是因为礼物线先用上的——改名的话老设备会换一个新编号，
//   小窝里她传过的东西就认不回来了。
function qqDeviceId() {
  try {
    let d = localStorage.getItem("qq_giftDevice");
    if (!d) {
      d = (crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2));
      localStorage.setItem("qq_giftDevice", d);
    }
    return d;
  } catch (e) { return ""; }
}
// ── 模型调用记录（她 2026-10-09 转来别家的截图：「这种能做吗」）──────────────
//   所有模型调用都走 callAI 这一个出口，所以只在这儿记一笔：时间、谁、干嘛、线路、流式、几秒、成没成。
//   只存本机自己的 IDB 小库（x_calllog），不进存档、不上云、不导出；只留最近 MAX 条。不多花一次调用。
const CallLog = (() => {
  const MAX = 300;
  let rows = [], loaded = null, saveT = null;
  const open = () => idbKeep("x_calllog", 1, db => { if (!db.objectStoreNames.contains("log")) db.createObjectStore("log"); });
  const load = () => loaded || (loaded = (typeof indexedDB === "undefined" ? Promise.resolve([]) : open().then(db => new Promise(res => {
    const q = db.transaction("log", "readonly").objectStore("log").get("rows");
    q.onsuccess = () => res(Array.isArray(q.result) ? q.result : []); q.onerror = () => res([]);
  })).catch(() => [])).then(old => { rows = rows.concat(old).slice(0, MAX); return rows; }));
  const save = () => {
    if (typeof indexedDB === "undefined") return;
    clearTimeout(saveT);
    saveT = setTimeout(() => { load().then(() => open()).then(db => { db.transaction("log", "readwrite").objectStore("log").put(rows, "rows"); }).catch(() => {}); }, 800);
  };
  const add = r => {
    rows.unshift(r); if (rows.length > MAX) rows.length = MAX; save();
    try { window.dispatchEvent(new CustomEvent("calllog")); } catch (e) {}
  };
  const clear = () => { rows = []; save(); try { window.dispatchEvent(new CustomEvent("calllog")); } catch (e) {} };
  return { add, load, clear, list: () => rows.slice(), MAX };
})();
if (typeof window !== "undefined") window.CallLog = CallLog;
// 「在干嘛」认不出来时按【是谁叫的】认（她 2026-10-09：「其他的也来慢慢补吧」）：
//   一百多处调用不一处处手写，在进 callAI／runProbe 那一刻看一眼调用栈——先认函数名，再认文件。
//   新加一处调用、表里没有，就显示「其他」；看见哪个常出现就往这两张表里补一行。
const CALL_FN_LABEL = Object.freeze({"ylWrite": "年末的信", "netRoomProps": "联机房间", "collectRealSongs": "歌单·找真歌", "stampRun": "邮票册·写卡", "generateEssay": "日记·随记", "saveTemperamentAnchors": "写性格·定锚", "onDuelChat": "集邮·对局时聊天", "cameraGenFit": "相机·配一套衣服", "cameraWriteShot": "相机·写一版画面", "cameraLook": "相机·给TA看", "cameraShare": "相机·发给TA", "tripPlan": "相机·旅行排行程", "tripCard": "相机·旅行明信片", "tripMore": "相机·旅行回信／手账", "moviePlan": "相机·电影剧本", "moviePoster": "相机·电影海报", "movieScene": "相机·电影剧照", "moviePremiere": "相机·电影首映", "worldsPlan": "相机·平行人生", "worldCard": "相机·平行人生写真", "worldMore": "相机·平行人生", "driftShot": "相机·漂流相机", "driftReshoot": "相机·漂流相机重拍", "driftDevelop": "相机·漂流相机冲洗", "tourPlan": "相机·巡演排期", "adPlan": "相机·代言策划", "fashionPlan": "相机·时装周策划", "calPlan": "相机·月历策划", "paintPlan": "相机·进画策划", "paintRoom": "相机·进画一幅", "paintWrap": "相机·进画出画廊", "cosPlan": "相机·出cos策划", "cosShot": "相机·出cos一张", "cosWrap": "相机·出cos收工", "ballPlan": "相机·舞会策划", "ballShot": "相机·舞会一张", "ballWrap": "相机·舞会散场", "seriesPlan": "相机·一张接一张策划", "seriesShot": "相机·一张接一张", "seriesWrap": "相机·一张接一张散场", "bookPlan": "相机·入书策划", "bookChapter": "相机·入书一章", "bookWrap": "相机·入书合上书", "calMonth": "相机·月历一页", "fashionStage": "相机·时装周一站", "adShot": "相机·代言一张", "adWrap": "相机·代言收工", "tourStop": "相机·巡演一站", "tourFinale": "相机·巡演谢幕", "showPlan": "相机·真人秀策划", "showGenres": "相机·真人秀想题材", "showEp": "相机·真人秀一期", "showFinale": "相机·真人秀告白夜", "onGenAlt": "小号房·起小号", "onGenPatSig": "拍一拍后缀", "replyDrawerMine": "情侣空间·抽屉回信", "peekDailyEnsure": "查手机·日常联系人", "writeBdayLetter": "生日信", "openBdayPlan": "生日计划", "suggestGroupName": "起群名", "drawLuckyChat": "幸运字符", "stampBeg": "集邮·生日池讨卡", "stampWriteSmall": "集邮·写小卡", "stampWriteSSR": "集邮·写 SSR", "stampInner": "集邮·SSR 换他视角重读", "stampExtra": "集邮·加一面", "stampReshot": "集邮·重拍", "stampPoke": "集邮·戳卡面", "genMyWeek": "我的一周", "regenCharAlt": "论坛·重起小号", "askForumWechat": "论坛·要微信", "spaceHomeTa": "情侣空间·TA 动手", "spaceBookTa": "情侣空间·TA 动笔", "collageArrange": "拼贴·TA 摆", "collageLook": "拼贴·TA 看看动几下", "collageChoose": "拼贴·TA 挑一个", "collageDraft": "拼贴·TA 起稿", "tripBookSearch": "旅行·查机票酒店", "comicFromMessages": "聊天变漫画", "coverCopy": "封面上的字", "studioShoot": "照相馆·拍", "replyToQA": "情侣问答·回答", "pickEmoteNine": "表情包·挑九宫格", "pickMyEmoteNine": "表情包·挑我的九宫格", "extractMemories": "记忆·提取", "extractGroupMemories": "记忆·群聊提取", "splitMemoryToEntries": "记忆·拆条", "splitMemoriesBatch": "记忆·批量拆条", "generateRelation": "生成关系", "generateMyNpc": "生成我的配角", "generateNpcs": "生成配角", "generateNpc": "生成配角", "generateOfflineGroup": "群线下", "oocAsk": "场外问一句", "oocAskGroup": "群里场外问一句", "generateDiary": "日记", "gachaRedeem": "抽卡兑换", "mkThread": "查手机·聊天记录", "desireTendAllToday": "念头", "sendForumPM": "论坛私信", "openAnon": "匿名提问", "makeupOpen": "和好间", "callSend": "通话", "askYesNo": "问TA答不答应", "askAnonMe": "匿名提问", "_replyTurn": "聊天回复", "wearMatch": "穿搭", "watchKnock": "一起看", "unlinkCouple": "解除情侣", "tripPlanGen": "旅行行程", "summarizeChatRoom": "小房间小结", "schedMaybeSelfRevise": "日程自己改", "runProbeRetry": "重试", "routeWorld": "地图路线", "rerollCoupleQA": "情侣问答", "requestKinshipRaise": "亲属卡加额度", "replyGroup": "群聊", "refreshAnonPersona": "匿名主页", "reactToUserMoment": "回你的朋友圈", "radioAsk": "电台", "pinWishAsChar": "愿望板", "openAnonBox": "匿名箱", "observeRelationshipBShadow": "关系观察", "notifyChapterToChars": "同人文通知", "myClosetGen": "我的衣柜", "momentReplies": "朋友圈评论", "makeupSay": "和好间", "leaveInCoupleSpace": "情侣空间留言", "leaveAtHis": "去TA那儿留言", "ifOpen": "另一种我们", "ifAdvance": "另一种我们", "handPhoneTo": "给TA看手机", "generateTemperamentDraft": "写性格", "genWorldNodes": "地图", "genWorld": "地图", "genWhisper": "悄悄话", "genWeekSpend": "一周消费", "genWatchSession": "一起看", "genWalletProfile": "钱包档案", "genTimelineMusing": "时光轴感慨", "genTakeout": "外卖", "genSnoop": "查手机", "genShop": "购物", "genScheduleWeek": "一周日程", "genScheduleDay": "日程", "genPollVotes": "群投票", "genPhoneApp": "查手机", "genPhoneAll": "查手机", "genNetizenQ": "网友提问", "genMoment": "朋友圈", "genLetterReply": "情书回信", "genGiftThought": "礼物心声", "genExDiaryReply": "交换日记", "genDwellPlace": "去处", "genDateOutfits": "约会穿搭", "genDailySpend": "每日消费", "genCoupleRecall": "情侣回忆", "genCoupleLetter": "情书", "genCoupleDisc": "情侣唱片", "genClosetMore": "衣柜", "genCharPlaylist": "TA的歌单", "genCarrySection": "随身物品", "genCarryAll": "随身物品", "genCalMonth": "日历", "genAnonMe": "匿名主页", "gazeCall": "Ta 眼里", "gardenPlantGen": "种花", "ensureCharForumMeta": "论坛主页", "endCall": "通话小结", "desireMuseFor": "念头", "decidePayLater": "代付", "decideGroupPayLater": "群代付", "charReceiveGiftReact": "收到礼物", "brewAnonPool": "匿名箱", "blockedReaction": "拉黑反应", "backfillMemEmotion": "记忆补情绪", "autoForumForChar": "论坛发帖", "autoBuryCapsuleForChar": "时光胶囊", "astroSignSweep": "星盘", "askAnon": "匿名提问", "answerCoupleQA": "情侣问答", "_pageTheme": "页面配色", "summarizeGroup": "总结群聊", "summarizeChatBlock": "总结聊天", "summarizeChat": "总结聊天", "scenePhotoBrief": "线下照片", "offlineSummaryCall": "线下小结", "offlineRewriteScene": "线下改写", "naiTagsFor": "生图标签", "jpKanaReading": "日文注音", "generateDiaryComment": "日记评论", "_transModel": "翻译", "probeAs": "直播", "probeMany": "直播", "askStranger": "刷视频", "probeStranger": "刷视频", "onSummarizePin": "回忆卡", "onRecall": "回忆卡", "onConnect": "电台", "onStudio": "电台", "onWheelReact": "转盘", "phoneCalendarFor": "查手机·日历", "genForumBoard": "论坛", "loadForumComments": "论坛评论", "genMoreComments": "论坛评论", "refreshForumPMs": "论坛私信", "startForumPM": "论坛私信", "forumMineTick": "论坛", "genRepliesToMe": "论坛回复", "genForumSearch": "论坛搜索"});
const CALL_FILE_LABEL = Object.freeze({"health-core": "健康", "netroom": "联机", "netroom-trpg": "联机·跑团", "pomodoro-core": "番茄钟", "fanfic-core": "同人", "impression-core": "印象卡", "ledger-core": "记账", "zhaoying-core": "照影·性格小测", "assistant": "秋秋", "astro": "星盘", "capsule": "时光胶囊", "fridge": "冰箱", "companion": "桌宠", "debate": "擂台", "dream": "梦境", "dreamjournal": "梦境日记", "fairy-garden": "小世界", "fanfic": "同人文", "games": "小游戏", "health": "健康", "impression": "月度印象", "ledger": "记账", "listen-talk": "一起听", "memo": "备忘录", "pomodoro": "番茄钟", "read": "一起读", "study": "一起学", "style-presets": "文风预设", "tarot": "塔罗", "theater": "小剧场", "trpg": "跑团", "watch": "一起看", "weekly": "周刊"});
// tag 是调用点自己起的名字：中文直接用；英文那几个翻一下，认不出的不显示（落到「其他」），别把英文摆到她眼前
const CALL_TAG_LABEL = Object.freeze({ phone: "查手机", maker: "造物集", netroom: "联机房间", zhaoying: "照影·性格小测", shike: "时刻", biece: "别册·番外", sim: "模拟器", radio: "电台", mydaily: "查手机·日常联系人", drawer: "情侣空间·抽屉回信", friendreq: "加好友", stamps: "集邮·信里附言", stampstory: "集邮·剧情闯关", stampshop: "集邮·小店", stamppatrol: "集邮·巡查", stampduel: "集邮·对局", stampdispatch: "集邮·派遣", stampcoach: "集邮·教练", live: "直播", shua: "刷视频", phoneWatch: "查手机", "notif-test": "测试通知", astro: "星盘", tarot: "塔罗", "wh-": "悄悄话", "mom-": "朋友圈", health: "健康" });
function callTagLabel(tag) {
  const t = String(tag || "");
  if (!t) return "";
  if (!/^[\x00-\x7f]+$/.test(t)) return t;
  if (CALL_TAG_LABEL[t]) return CALL_TAG_LABEL[t];
  const k = Object.keys(CALL_TAG_LABEL).find(x => x.endsWith("-") && t.indexOf(x) === 0);
  return k ? CALL_TAG_LABEL[k] : "";
}
const CALL_SKIP_FN = { probeOnce: 1, callAI: 1, callAIOnce: 1, once: 1, logIt: 1, runProbe: 1, runProbeInner: 1, runProbeRetry: 1 };
// 认不出名字时退一步：调用栈里第一个不是转手的那个函数名（只用来让「其他」那一行看得出是谁）
function callerFnOf(stack) {
  const lines = String(stack || "").split("\n").slice(1, 14);
  for (const ln of lines) {
    const m = ln.match(/at\s+(?:async\s+)?([\w$.<>/]+)\s+\((?:.*?\/)?js\/([\w-]+)\.js/) || ln.match(/^\s*([\w$.<>/]*)@(?:.*?\/)?js\/([\w-]+)\.js/);
    if (!m) continue;
    const fn = String(m[1] || "").split(/[./]/).pop().replace(/[^\w$]/g, "");
    if (!fn || fn === "callAI" || fn === "callAIOnce" || (typeof CALL_SKIP_FN === "object" && CALL_SKIP_FN[fn])) continue;
    // 「$r」「t」这种看不出是谁的名字（她 2026-11-28 截图「其他 · $r」）跳过，往上找下一个看得懂的
    if (fn.length < 3 || fn.charAt(0) === "$" || /^(anonymous|eval|Function|Promise|async|then)$/.test(fn)) continue;
    return fn;
  }
  return "";
}
// ⚠️懒加载的那几份（一起学、小剧场、跑团、擂台、一起读、梦境……）是 lazy-mods.js 用内联脚本＋「//# sourceURL=js/xxx.js」跑的，
//   栈里写的是「js/study.js」，前面没有斜杠——原来只认「/js/」，这几份一个都对不上表，全落到「其他·函数名」（她 2026-11-28「其他 · $r」）
function callerLabelOf(stack) {
  const lines = String(stack || "").split("\n").slice(1, 14);
  for (const ln of lines) {
    const m = ln.match(/at\s+(?:async\s+)?([\w$.<>/]+)\s+\((?:.*?\/)?js\/([\w-]+)\.js/) || ln.match(/^\s*([\w$.<>/]*)@(?:.*?\/)?js\/([\w-]+)\.js/) || ln.match(/at\s+(?:.*?[\/\s(])?js\/([\w-]+)\.js()/);
    if (!m) continue;
    const fn = String(m[1] || "").split(/[./]/).pop().replace(/[^\w$]/g, ""), file = m[2] || m[1];
    if (CALL_SKIP_FN[fn]) continue;
    if (CALL_FN_LABEL[fn]) return CALL_FN_LABEL[fn];
    if (CALL_FILE_LABEL[file]) return CALL_FILE_LABEL[file];
  }
  return "";
}
// 中转站回了个空身子／一页网页（多半是它那头超时或网关报错），r.json() 只会甩一句
//   「Unexpected end of JSON input」，谁也看不懂。三条主线路都走这一处，换成人话。
// 中转站自己没读懂上游回来的东西、把那页网页原样塞进报错里（她 2026-11-24 截图：「Syntax error at index 1: invalid char … <html>」）：
//   那一串谁也看不懂，换成人话；原文开头留一小截，排查时还认得出
function aiErrHuman(msg) {
  const m = String(msg || "");
  if (!/<html|<!doctype|<meta\b|<head\b|<body\b/i.test(m)) return m;
  return "中转站那头出错了：它从模型那边收到的是一页网页，不是回答（多半是上游网关报错、超时或被拦了）。过会儿再发；老这样就换条线路。〔原文开头：" + m.replace(/<[^>]*>?/g, " ").replace(/\\[ntr]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40) + "〕";
}
async function readAIJSON(r) {
  const raw = await r.text();
  if (!raw.trim()) throw new Error("线路回了个空回复（HTTP " + r.status + "）：多半是中转站那头等太久掐断了。再发一次；老这样就换条线路或换个模型");
  try { return JSON.parse(raw); }
  catch (e) { throw new Error("线路回的不是正常回复（HTTP " + r.status + "）：" + raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120)); }
}
// 动图的第一帧画成 PNG（视觉输入用）；拆不开就原样返回
async function gifFirstFramePng(dataUrl) {
  try {
    if (typeof GifCodec === "undefined" || typeof document === "undefined") return dataUrl;
    const bin = atob(String(dataUrl).split(",")[1] || ""), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const g = GifCodec.decode(u8); if (!g.frames.length) return dataUrl;
    const cv = document.createElement("canvas"); cv.width = g.width; cv.height = g.height;
    cv.getContext("2d").putImageData(new ImageData(g.frames[0].rgba, g.width, g.height), 0, 0);
    return cv.toDataURL("image/png");
  } catch (e) { return dataUrl; }
}
// 线上聊天吃进文风预设的那一段：单聊、群聊只此一份（她 2026-11-19「群聊能不能吃进文风预设」）
function onlinePresetBlock(text) {
  const t = String(text || "").trim();
  return t ? "【说话方式 · 用户挑的预设】下面这份是用户在文风台里自己挑的。怎么说话、哪些说法不用、语气和分寸，照它来；它要你写旁白、场景、动作描写或写成长段的地方，你现在是在线上一条条发消息，照线上发消息的格式来。\n\n" + t : "";
}
// 写长文那几枪的收法：只此一份（她 2026-11-19「其他写长一点的地方也做一个公共处理放长一点」）。
//   一场线下、一篇同人文、一章小剧场、跑团一幕、日记、周刊、线下总结、月度印象——模型写一万字要好几分钟，
//   原来各处写死 2～5 分钟，写到一半被判超时，写好的整篇丢掉（群里 2026-11-19 截图：300 秒、300 秒、300 秒）。
//   stream：边写边收，一直有字进来就不掐（连着 90 秒没字才算断，总时限 10 分钟，见 pumpSSE）；
//   timeout：线路关了流式时只能干等整篇，等足 10 分钟。线下那两路自己管要不要流式，只借这个等待时间
const LONG_WRITE = Object.freeze({ timeout: 600000, stream: true });
// 按 App 单独指定线路（设置 → 模 → 文字模型 → 最底下收起来那一格）：x_appRoutes = { app 的 key: 线路 id }。
//   认 App 只看这一枪记账用的名字（logLabel／调用栈认出来的／tag），跟调用记录里「干嘛」那一栏是同一个名字。
//   角色、群单独挑过的专线优先：只有这一枪走的是全局那几条（主模型、线下、后台、小游戏）时才换。
//   全局那几条的 id 和线路表由 app.js 每次渲染挂在 window.__routeCtx。
// 输出上限只有一个公共值（她 2026-12-01「为什么这个 maxtk 不是一个公共值而是每次自己新写的」→ 一次收干净）：
//   数只写在 js/style-presets.js 的 OUT_CEILING 那一处；这里取它，调用处一律不写 maxTokens，没传就拿这个。
//   只有两种调用处还带自己的数：她在设置里拉的那根条（线下、群线下），和按字数算出来的（同人文每章、写字数的那几处，且都不超过这个值）。
//   style-presets.js 不在的场合（单独跑测试）才退回同一个数
const MAX_OUT = (typeof window !== "undefined" && window.StylePresets && window.StylePresets.OUT_CEILING) || 65000;
if (typeof window !== "undefined") window.MAX_OUT = MAX_OUT;
const APP_ROUTE_APPS = Object.freeze([
  { key: "moments", zh: "朋友圈", pre: ["朋友圈", "回你的朋友圈"] },
  { key: "stories", zh: "限时动态", pre: ["限时动态"] },
  { key: "forum", zh: "论坛", pre: ["论坛"] },
  { key: "live", zh: "直播与刷视频", pre: ["直播", "刷视频", "网友提问"] },
  { key: "anon", zh: "匿名箱", pre: ["匿名"] },
  { key: "stamps", zh: "邮票册", pre: ["集邮", "邮票"] },
  { key: "camera", zh: "相机", pre: ["相机", "旅行", "照相馆"] },
  { key: "collage", zh: "拼贴、漫画与表情包", pre: ["拼贴", "聊天变漫画", "封面上的字", "表情包"] },
  { key: "fanfic", zh: "同人文", pre: ["同人"] },
  { key: "biece", zh: "别册", pre: ["别册"] },
  { key: "maker", zh: "造物集", pre: ["造物集"] },
  { key: "sim", zh: "模拟器", pre: ["模拟器"] },
  { key: "radio", zh: "电台", pre: ["电台"] },
  { key: "theater", zh: "小剧场", pre: ["小剧场"] },
  { key: "ifworld", zh: "另一种我们", pre: ["另一种我们"] },
  { key: "trpg", zh: "跑团", pre: ["跑团", "联机·跑团", "联机跑团"] },
  { key: "games", zh: "小游戏、擂台与联机", pre: ["小游戏", "擂台", "转盘", "命运转盘", "各怀心思的约会", "联机", "幸运字符"] },
  { key: "study", zh: "一起学", pre: ["一起学"] },
  { key: "together", zh: "一起读／看／听", pre: ["一起读", "一起看", "一起听", "TA的歌单", "歌单"] },
  { key: "peek", zh: "查手机", pre: ["查手机", "给TA看手机", "随身物品"] },
  { key: "dwell", zh: "去处", pre: ["住处", "去处"] },
  { key: "schedule", zh: "日程与日历", pre: ["日程", "一周日程", "日历", "我的一周", "导入课表"] },
  { key: "wallet", zh: "钱包、消费与记账", pre: ["钱包", "每日消费", "一周消费", "外卖", "购物", "代付", "群代付", "亲属卡", "记账"] },
  { key: "closet", zh: "衣柜与穿搭", pre: ["衣柜", "我的衣柜", "穿搭", "约会穿搭"] },
  { key: "gift", zh: "礼物", pre: ["收到礼物", "礼物心声"] },
  { key: "diary", zh: "日记", pre: ["日记", "交换日记"] },
  { key: "dream", zh: "梦境", pre: ["梦境"] },
  { key: "weekly", zh: "周刊与月度印象", pre: ["周刊", "月度印象", "印象卡"] },
  // 年末的信（她 2026-12-26 起）和它那首歌：写歌、编曲（设置里的「编曲试听」也是同一枪）
  { key: "yearletter", zh: "年末的信", pre: ["年末的信", "写歌", "编曲"] },
  { key: "couple", zh: "情侣空间", pre: ["情侣", "情书", "抽卡兑换", "冰箱", "悄悄话", "时光胶囊", "去TA那儿留言", "愿望板", "和好间", "解除情侣", "生日信", "生日计划"] },
  { key: "world", zh: "地图与小世界", pre: ["地图", "小世界", "种花", "桌宠"] },
  { key: "tarot", zh: "塔罗、星盘与小测", pre: ["塔罗", "星盘", "照影"] },
  { key: "tools", zh: "番茄钟、健康与备忘录", pre: ["番茄钟", "健康", "备忘录"] },
  { key: "build", zh: "写性格、配角与关系", pre: ["写性格", "生成配角", "生成我的配角", "生成关系", "起群名", "小号房", "文风预设"] },
  { key: "memory", zh: "记忆与总结", pre: ["记忆", "总结", "回忆卡", "小房间小结", "通话小结", "线下小结", "Ta 眼里", "关系观察", "时光轴感慨", "念头"] },
  { key: "assistant", zh: "秋秋", pre: ["秋秋"] }
]);
function appRouteKeyOf(label) {
  const l = String(label || "").replace(/^同时在跑：/, "");
  if (!l) return "";
  const a = APP_ROUTE_APPS.find(x => x.pre.some(pp => l.indexOf(pp) === 0));
  return a ? a.key : "";
}
function appRouteSwap(p, label, use) {
  if (!p || use === "chat" || use === "offline" || use === "call") return p;
  const key = appRouteKeyOf(label); if (!key) return p;
  let map = {}; try { map = (typeof loadJSON === "function" ? loadJSON("x_appRoutes", {}) : null) || {}; } catch (e) { return p; }
  const want = map[key]; if (!want) return p;
  const ctx = (typeof window !== "undefined" && window.__routeCtx) || null;
  if (!ctx || !Array.isArray(ctx.defaults) || ctx.defaults.indexOf(p.id) < 0) return p;
  const q = (ctx.list || []).find(x => x && x.id === want);
  return q || p;
}
async function callAI(p, system, messages, opts) {
  // 停写的那一份不再花钱写字（群友 Arlota 2026-12-26：锁屏通知和进去看到的不是同一段）：
  //   被别的窗口顶下来的那份一个字都不存（见 singleWriter），后台的主动消息、续说却照样在跑、照样弹通知——
  //   她收到的是一段永远进不了聊天的话，还白扣一次钱。所以这一份连调用都不发。
  if (typeof qqFrozen === "function" && qqFrozen()) throw new Error("秋秋机在另一个窗口打开了，这一份已停下");
  // opts.biFor：这一次写字的是谁（一个角色或几个）——开着双语的，system 末尾加上「原文 | 中文」那条（probeBiLine 那一份）
  //   没写 biFor、但 system 里装着某个角色的 bundle（buildBundle 记下的）：一样是在替这个角色写字，照样挂。opts.noBi 明说不给她看的除外
  const _biAuto = !(opts && (opts.biFor || opts.noBi)) && typeof system === "string" && !/【双语】/.test(system) && typeof bundleCharsIn === "function" ? bundleCharsIn(system) : [];
  if (((opts && opts.biFor) || _biAuto.length) && typeof system === "string" && typeof probeBiLine === "function" && !/【双语】/.test(system)) {
    const who = (opts && opts.biFor ? (Array.isArray(opts.biFor) ? opts.biFor : [opts.biFor]) : _biAuto).filter(Boolean);
    if (who.some(c => probeBiLine(c))) system += probeBiLine(who.find(c => probeBiLine(c))) + (who.length > 1 ? "（只对开着双语的" + who.filter(c => probeBiLine(c)).map(c => "「" + (c.name || "") + "」").join("") + "说的话这样写，别人照常写。）" : "");
  }
  // 调用栈只在进门这一刻是全的（await 之后就丢了），所以先取下来
  let logFrom = (opts && opts.logFrom) || "";
  if (!logFrom && !(opts && (opts.logLabel || opts.use)) && typeof callerLabelOf === "function") { try { logFrom = callerLabelOf(new Error().stack); } catch (e) {} }
  // 两张表都认不出、又没起 tag 的直调（她 2026-11-13 截图：一夜一排光秃秃的「其他」）：记下是哪个函数叫的，「其他·函数名」，拿着截图就能找到是谁
  if (!logFrom && !(opts && (opts.logLabel || opts.use || opts.tag)) && typeof callerFnOf === "function") { try { const _fn = callerFnOf(new Error().stack); if (_fn) logFrom = "其他·" + _fn; } catch (e) {} }
  // 没有线路就当场报，不进重试那一层（跟 callAIOnce 头一句同一个说法）
  if (!p) throw new Error("没有可用的文字模型，请到设置检查主模型或已选择的后台模型");
  if (typeof appRouteSwap === "function") { try { const o1 = opts || {}, gate = typeof window !== "undefined" && window.AutoGate && window.AutoGate.currentShow ? window.AutoGate.currentShow() : "";
    p = appRouteSwap(p, o1.logLabel || logFrom || gate || (typeof callTagLabel === "function" ? callTagLabel(o1.tag) : ""), String(o1.use || "")); } catch (e) {} }
  // ⚠️这两张表写在函数里面：好几条测试会把 callAI 单独抠出来跑，放外面就抠不到
  const TRANSIENT_ERR = /\b(502|503|504|520|521|522|523|524|529)\b|bad gateway|service unavailable|gateway time-?out|overloaded|too many requests|rate.?limit|temporarily unavailable|服务繁忙|负载|限流|unexpected token '?<|is not valid json|<!doctype|<html/i;
  // 配置问题（没填密钥、地址不对）不算「生成失败」要提醒的那种——后台活每分钟一次提醒只会刷屏
  const CONFIG_ERR = /尚未|没有可用的文字模型|地址填得不对|云端代理不可用|请到设置|去设置/;
  // 光秃秃一句「开始。」当触发词（群友 2026-10-01 截图：「资产生成失败：解析失败：您好！本服务不支持
  //   测活/连通性测试（如 Hi、Hello、ping 等测试消息）」）。有的中转站把整段请求里【只有一条两三个字的
  //   user】当成测活拦掉，于是资料全在 system 里、真要干活的那一枪被当成 ping 了。
  //   十几处都这么写（料全放 system、user 只留一句触发——那条规矩本身是对的），所以在这一处统一换成
  //   一句说清要干什么的话；她在聊天里真打的字不是这张表里的，一个字都不碰。
  // ⚠️这张表也写在函数里面，理由同上。
  const BARE_TRIGGER = { "开始": 1, "开始。": 1, "开始吧": 1, "继续": 1, "继续。": 1, "重来一次。": 1, "重来": 1, "go": 1 };
  if (Array.isArray(messages) && messages.length === 1 && messages[0] && messages[0].role === "user"
    && typeof messages[0].content === "string" && BARE_TRIGGER[messages[0].content.trim()]) {
    const again = /重来/.test(messages[0].content);
    messages = [{ role: "user", content: again ? "上一次没能用上，请按上面的要求重新完整生成一次。" : "请按上面的要求开始生成，直接给出结果。" }];
  }
  const t0 = Date.now();
  // 后台自己跑的那一枪（AutoGate 里挂着名字的活儿）：成没成都广播一声，app 那头弹提示。
  //   发起那一刻就把名字取下来——等它回来，那件活儿可能已经收工了。
  const bgShow = typeof window !== "undefined" && window.AutoGate && window.AutoGate.currentShow ? window.AutoGate.currentShow() : "";
  // 提示里写「线路名 · 实际调的模型」（她 2026-11-01 群友：「后台换了模型，一直显示原来那个模型还超时」）：
  //   线路名是她起的，常常就是当初那个模型的名字；同一条线路里改了模型，光写名字就一直是旧的。
  const _nm = String((p && p.name) || "").trim(), _md = String((p && p.model) || "").trim();
  const bgRoute = _nm && _md && _nm.indexOf(_md) < 0 ? _nm + " · " + _md : (_nm || _md);
  const bgSay = (ok, msg) => { if (!bgShow) return; try { window.dispatchEvent(new CustomEvent("bg-call", { detail: { show: bgShow, route: bgRoute, ok: ok, msg: msg || "" } })); } catch (e) {} };
  // 调用记录：干嘛＝调用点自己写的 logLabel → 三种她按下去的（use）→ 后台活的名字 → tag → 其他。
  //   ⚠️后台活的名字是全局挂着的：那件活儿跑着的时候，别处随手发的一枪也会被记成它（她 2026-11-23 截图：
  //   「Ta 眼里·周树生」一秒内两条，第二条其实是聊完那一下别的活）。调用栈认得出是谁、又不是这件活儿，就照调用栈记
  //   回合＝她按一下换来的那一枪（use 是 chat/offline/call，且不是兜底重发 logRetry）。⚠️这张表也写在函数里面，理由同上。
  const LOG_USE = { chat: "聊天回复", offline: "线下", call: "通话" };
  // 她按下去的那一枪成了（不是后台自己跑的、不是兜底重发）：广播一声，邮票册照这个记邮资印泥（js/stamps-core.js）
  const aiOkSay = () => {
    if (bgShow || (opts && opts.logRetry)) return;
    // 她按了一下、模型真回来了：按调用名记邮资印泥（stamps-core 的 stampEarnFor 认是哪一档；聊天、线下各自记过的不在里面）
    try { if (typeof window !== "undefined" && typeof window.stampEarnFor === "function") window.stampEarnFor(String(logFrom || (opts && (opts.logLabel || opts.tag)) || "")); } catch (e) {}
    try { if (typeof window !== "undefined" && window.dispatchEvent) window.dispatchEvent(new CustomEvent("ai-ok", { detail: { use: String((opts && opts.use) || ""), label: String((opts && opts.logLabel) || logFrom || ""), tag: String((opts && opts.tag) || "") } })); } catch (e) {}
  };
  const logIt = (ok, msg) => {
    if (typeof CallLog === "undefined") return;
    const o0 = opts || {}, use = String(o0.use || "");
    try { CallLog.add({ ts: t0, ms: Date.now() - t0, ok: ok === true, cut: ok === "cut", err: ok === true ? "" : String(msg || "").slice(0, 300),
      label: o0.logLabel || LOG_USE[use] || (bgShow && logFrom && bgShow.indexOf(logFrom) !== 0 ? logFrom : "") || (bgShow && bgShow.indexOf("／") >= 0 ? "同时在跑：" + bgShow + "（这一次是其中一样）" : bgShow) || logFrom || (typeof callTagLabel === "function" ? callTagLabel(o0.tag) : "") || "其他", who: o0.logWho || "",
      turn: !!LOG_USE[use] && !o0.logRetry, tok: o._tok || null, route: (p && p.name) || "", model: (p && p.model) || "", stream: !!(o0.stream || o0.onDelta) }); } catch (e) {}
  };
  // 流式已经吐出字的那一次不重试：再发一遍，她屏幕上同一句话会冒两遍
  let streamed = false;
  const o = Object.assign({}, opts || {});
  // 记账那一栏按什么分（她 2026-12-08「这个能不能认真分一下类」：一天一百来次落在「其它」，还有「astro」这种没翻的英文）：
  //   跟调用记录认的是同一个名字（logLabel → 她按下去的那三种 → 调用栈认出来的 → 后台活的名字 → tag），
  //   只取「·」前面那一截当大类——「同人文·书评」「日记·沈屿白」记成「同人文」「日记」，一个人一行账本就碎了
  if (!o._meter) { try {
    const _bg1 = bgShow && bgShow.indexOf("／") < 0 ? bgShow : "";
    const _m = String(o.logLabel || LOG_USE[String(o.use || "")] || (logFrom && logFrom.indexOf("其他") !== 0 ? logFrom : "") || _bg1 || (typeof callTagLabel === "function" ? callTagLabel(o.tag) : "") || "").trim();
    o._meter = ({ "聊天回复": "聊天" })[_m] || _m.split("·")[0].trim();
  } catch (e) {} }
  if (typeof o.onDelta === "function") { const f = o.onDelta; o.onDelta = function () { streamed = true; return f.apply(this, arguments); }; }
  // 对面明说「我满了／你太快了」的那几种：等得久一点，而且多给一次机会
  const CAPACITY_ERR = /\b(429|503|529)\b|overloaded|too many requests|rate.?limit|service unavailable|temporarily unavailable|服务繁忙|负载|限流/i;
  const BACKOFF_MS = { drop: [2000], capacity: [4000, 10000] };
  // 切到别的 app 时 iPhone 会把后台网页正在跑的请求直接掐断（群友 2026-10-01：「秋秋离开不能继续生成」）。
  //   ⚠️【不自动补发】（她 2026-10-01 当场拍板：「死了不要自动重试！」）——按次计费，断了就是断了。
  //   这儿只记一下这一枪里页面进没进过后台，好让报错说对原因：别再叫人去调线下的「最低字数」。
  const hasDoc = typeof document !== "undefined" && typeof document.addEventListener === "function";
  let wentHidden = !!(hasDoc && document.hidden);
  const onVis = () => { if (document.hidden) wentHidden = true; };
  if (hasDoc) document.addEventListener("visibilitychange", onVis);
  // 她点了气泡上那个叉（o.signal）：当场放手不等了。已经发出去的那一枪收不回来，回来的结果直接丢掉。
  const userAborted = () => !!(o.signal && o.signal.aborted);
  const abortErr = () => { const e = new Error("这一轮已经断掉了"); e.userAbort = true; return e; };
  // 发给模型看的动图换成第一帧静图（她 2026-11-06 截图：Gemini 回「mime type is not supported: image/gif」）：
  //   出动图以后聊天里的照片是 GIF，好几家视觉接口不收。所有聊天、群聊、线下都从这一处过
  if (Array.isArray(messages) && messages.some(m => m && Array.isArray(m.imageDataUrls) && m.imageDataUrls.some(u => /^data:image\/gif/i.test(String(u || ""))))) {
    messages = await Promise.all(messages.map(async m => !m || !Array.isArray(m.imageDataUrls) ? m
      : { ...m, imageDataUrls: await Promise.all(m.imageDataUrls.map(u => /^data:image\/gif/i.test(String(u || "")) ? gifFirstFramePng(u) : u)) }));
  }
  // 每一枪都告诉壳「还没完」，不只聊天：造 app 这类一步接一步的，上一步在后台收完、下一步在后台开写，壳得接着撑（她 2027-01-01 年末信造 app 断在第二步）
  const carry1 = d => { try { if (typeof window !== "undefined" && window.LlmCarry && window.LlmCarry.early) window.LlmCarry.early(d); } catch (e) {} };
  const once = async () => { carry1(1); try { return await once0(); } finally { carry1(-1); } };
  const once0 = () => !o.signal ? callAIOnce(p, system, messages, o) : userAborted() ? Promise.reject(abortErr())
    : Promise.race([callAIOnce(p, system, messages, o), new Promise((_, rej) => o.signal.addEventListener("abort", () => rej(abortErr()), { once: true }))]);
  try {
    const first = await once();
    if (hasDoc) document.removeEventListener("visibilitychange", onVis);
    bgSay(true); logIt(true); aiOkSay();
    return first;
  } catch (e) {
    const msg = String((e && e.message) || e || "");
    if (hasDoc) document.removeEventListener("visibilitychange", onVis);
    if (userAborted()) { logIt("cut", "她自己断掉了"); throw abortErr(); }          // 自己断的不算失败：不重试、不弹「没生成出来」
    // 线路不收历史里的图（她 2026-11-03 截图：「contents[158].parts[1].inlineData is not supported in text history」）：
    //   这一轮她没新发图时，会照旧带上最近两张旧图，挂在更早那几条消息上——有的中转只认最后一条里的图。
    //   照着报错退一步：先只留最后一条的图，还不行就一张都不带。原样再发一次，别让整轮失败。
    //   自己架的模型（vLLM 这类）没开看图（她 2026-11-25 截图：「Received multimodal data but multimodal processing is not enabled」）也是同一件事
    if (!streamed && /not supported in (?:text )?history|inline_?data[^\n]{0,60}not supported|image[^\n]{0,40}(?:not supported|unsupported)|does not support (?:image|vision)|multimodal[^\n]{0,60}not enabled/i.test(msg)
      && Array.isArray(messages) && messages.some(m => m && Array.isArray(m.imageDataUrls) && m.imageDataUrls.length)) {
      const lastIdx = messages.length - 1;
      const tries = [messages.map((m, k) => k === lastIdx || !m || !m.imageDataUrls ? m : (({ imageDataUrls, ...r }) => r)(m)),
        messages.map(m => !m || !m.imageDataUrls ? m : (({ imageDataUrls, ...r }) => r)(m))];
      for (const alt of tries) {
        if (alt.every((m, k) => m === messages[k])) continue;   // 这一步跟原来一样，跳过
        messages = alt;
        try { const again = await once(); bgSay(true); logIt(true); aiOkSay(); return again; }
        catch (e2) { e = e2; if (!/not supported|unsupported|not enabled/i.test(String((e2 && e2.message) || e2 || ""))) break; }
      }
    }
    const bgDrop = wentHidden && /连接中断|load failed|failed to fetch|network|aborted|中止/i.test(msg);
    const quickDrop = Date.now() - t0 < 5000 && /连接中断|load failed|failed to fetch|network/i.test(msg);
    if (!bgDrop && !streamed && !o.noNetRetry && !(o.signal && o.signal.aborted) && (quickDrop || TRANSIENT_ERR.test(msg))) {
      const waits = CAPACITY_ERR.test(msg) ? BACKOFF_MS.capacity : BACKOFF_MS.drop;
      for (const wait of waits) {
        await new Promise(r => setTimeout(r, wait));
        if (o.signal && o.signal.aborted) break;    // 等的这几秒里她按了停止，就别再发
        try { const again = await once(); bgSay(true); logIt(true); aiOkSay(); return again; }
        catch (e2) { e = e2; if (!CAPACITY_ERR.test(String((e2 && e2.message) || e2 || ""))) break; }
      }
    }
    // 进过后台还是断了：别让她去调「最低字数」——那句建议说的是另一种断法
    if (bgDrop && /连接中断|load failed|failed to fetch|network/i.test(String((e && e.message) || e || ""))) {
      // 别一口咬定是切出去掐断的（群友 2026-12-04：其实是 API 用不了，每次都被告知「再发一次就好」）：原话带上，两种可能都说
      e = new Error("连接断了（" + String((e && e.message) || e || "").slice(0, 60) + "）。刚才切到别的地方的话，多半是手机把后台的连接掐断了，再发一次、等它回完再切出去；没切出去也这样、或者一直这样，就是这条线路连不上了：去 设置 → API 在这条线路上点「拉取列表」，拉不下来就是地址、key 或站子的问题。");
    }
    // 直接调 callAI 的地方也要能弹「没生成出来」（runProbe 那一层也会报，app 那头按类别一分钟只说一次，不会重）
    // 报错没带原因（只剩一个「Error」）时，至少说清是哪种失败、去哪儿查（群友 2026-10-20：调用记录一排「Error」看不出所以然）
    const m2 = (e && e.message) ? String(e.message) : (typeof e === "string" && e) ? e
      : "站子打回来了，没附原因（" + ((e && e.name) || "Error") + "，" + ((Date.now() - t0) / 1000).toFixed(1) + " 秒）。去 设置 → API 在这条线路上点「拉取列表」：拉不下来是地址或 key 的问题；拉得下来就核对模型名在不在里面";
    bgSay(false, m2); logIt(e && e.userAbort ? "cut" : false, m2);
    if (!CONFIG_ERR.test(m2)) {
      try { if (typeof window !== "undefined" && window.dispatchEvent) window.dispatchEvent(new CustomEvent("gen-failed", { detail: { tag: (opts && opts.tag) || "", msg: m2, route: bgRoute,
        // 这一枪是干嘛的（跟调用记录同一个说法）：不写的话 app 那头只能套「后台生成」，走线上的活也被叫成后台（她 2026-11-01 截图）
        label: (opts && opts.logLabel) || LOG_USE[String((opts && opts.use) || "")] || logFrom || (typeof callTagLabel === "function" && opts && opts.tag ? callTagLabel(opts.tag) : "") } })); } catch (_) {}
    }
    throw e;
  }
}
// 这一枪是怎么停的（她 2026-12-16 秋秋回话老停在半句）：原来停止原因只在「整段空」时才报，写到一半被输出上限截断的悄悄就过去了。
//   调用方要知道就传 opts.onFinish，收到的是统一成 "length"（被上限截断）/"stop"/其它原样
const _finishSay = (opts, r) => { try { if (opts && typeof opts.onFinish === "function") { const x = String(r || "").toLowerCase(); opts.onFinish(/^(length|max_tokens|max_output_tokens)$/.test(x) ? "length" : x || "stop"); } } catch (e) {} };
async function callAIOnce(p, system, messages, opts) {
  if (!p) throw new Error("没有可用的文字模型，请到设置检查主模型或已选择的后台模型");
  opts = opts || {};
  // 等多久一律不少于 5 分钟（她 2026-12-13「我们所有不应该只等90秒啊」）：各处写的 90 秒、两分钟、两分半是按「平常多久写完」估的，
  //   可思考型模型、慢中转、写长的那几枪常常要三四分钟，到点一掐，站子那头照样写完扣钱。只有一分钟以内的（测一下线路这种）照它自己的
  const reqTimeout = opts.timeout && opts.timeout < 60000 ? opts.timeout : Math.max(opts.timeout || 0, 300000);
  // 失败时她在手机上看不到 console，只能看气泡。把「这一次到底发了多大、等了多久」
  // 一起报出来：几乎瞬间失败 = 上游把请求打回来了（拦截/格式/配额）；
  // 等了几十秒才失败 = 超时/冷启动。这两种的修法完全不同，不该靠猜。
  const _t0 = Date.now();
  // 思考链（v56.42，她 2026-08-26 要的）：调用方递一个空盒子 opts.meta 进来，引擎把
  // 上游返回的推理过程和耗时放进去。用出参而不是模块级变量——后台那些调用是并发的，
  // 共享一个「上一次」必然串台。
  const _meta = (opts && opts.meta && typeof opts.meta === "object") ? opts.meta : null;
  // from = 这段思考是从哪个字段捞出来的。她 2026-08-26 拿同一个模型对比另一台小手机，
  // 两边内容完全不同——「从哪个字段来的」是排查这种事最快的一根线，比猜快得多。
  // 回包里服务端写的那个模型名。三家协议字段名不一样（anthropic/openai 都叫
  // model，gemini 叫 modelVersion），少接一处那条线路就永远看不见。
  const _served = got => { if (_meta) _meta.served = String(got || "") || undefined; noteServedModel(p, model, got); };
  // MCP 工具（她 2026-08-31）：跟内置搜索不同，这一档是【客户端回合】——模型说要调、
  // 我们去调、再问模型一遍，所以真用上工具的那一轮【至少两次调用】。她按次计费，
  // 所以回合数封死，而且把这一轮到底花了几次记进 _meta.calls 让她看得见。
  // ⚠️必须声明在三个方言分支【外面】：anthropic 和 openai 两条路都要用到它。
  const _mcpTools = (opts && Array.isArray(opts.tools)) ? opts.tools : null;
  const _runTool = (opts && typeof opts.runTool === "function") ? opts.runTool : null;
  const _maxRounds = (opts && opts.toolRounds) || 3;
  const _putMeta = (reasoning, from) => {
    if (!_meta) return;
    _meta.model = model; _meta.ms = Date.now() - _t0;
    // ⚠️没要就不许记（她 2026-09-05：「有一个开启看模型思考链的开关，但我不开也还是
    //   能显示出来」）。病根：思考型模型【不管你问不问都会把思考发回来】——
    //   DeepSeek 的 reasoning_content、OpenRouter 的 reasoning、Gemini 的 thought part
    //   都是自己冒出来的。原来这儿见到就往 meta 里塞，上面那个开关只管【要不要请求】，
    //   管不到【收到了要不要留】，于是关着也照样显示。
    //   收在这一处：五条调用链（单聊/线下/群聊/群线下/言秋）一起干净。
    if (!(opts && opts.wantReasoning)) return;
    const r = String(reasoning == null ? "" : reasoning).trim();
    if (r) { _meta.reasoning = r; _meta.from = from || ""; }
  };
  const _promptChars = String(system || "").length
    + (messages || []).reduce((n, m) => n + String((m && m.content) || "").length, 0);
  const base = cleanBaseUrl(p.baseUrl);
  const fmt = detectFormat(p);
  const model = p.model;
  const temp = typeof p.temperature === "number" ? p.temperature : 0.75;
  // ⚠️没传 maxTokens 时的兜底原来是 2400——**低于地板 8000 一大截**，而且
  //   maxtokens-floor 那道闸只扫 `maxTokens: 数字` 的写法，扫不到这个 `|| 数字` 的默认值。
  //   于是任何一个忘了传的调用点，都在悄悄拿 2400 跑：思考型模型想完就没配额写正文。
  //   上限是天花板不是花销，给宽了一分钱也多花不到（max-tokens-floor.md）。
  const maxTokens = opts.maxTokens || MAX_OUT;
  // App 内部统一用 imageDataUrls 携带真图；到这里才按各家协议翻译，避免聊天层绑定某一家 API。
  // 图片只在本次请求中展开成 base64，不写回 localStorage。
  const splitDataImage = v => {
    const m = /^data:([^;,]+);base64,([\s\S]+)$/.exec(String(v || ""));
    return m ? { mediaType: m[1] || "image/jpeg", data: m[2] } : null;
  };
  const wireMessages = (messages || []).map(m => {
    const imgs = Array.isArray(m.imageDataUrls) ? m.imageDataUrls.map(splitDataImage).filter(Boolean) : [];
    if (!imgs.length) return { role: m.role, content: m.content };
    const text = String(m.content || "[照片]");
    if (fmt === "anthropic") return { role: m.role, content: [
      ...imgs.map(x => ({ type: "image", source: { type: "base64", media_type: x.mediaType, data: x.data } })),
      { type: "text", text }
    ] };
    if (fmt === "gemini") return { role: m.role, content: text, _geminiParts: [
      ...imgs.map(x => ({ inline_data: { mime_type: x.mediaType, data: x.data } })),
      { text }
    ] };
    return { role: m.role, content: [
      { type: "text", text },
      ...imgs.map(x => ({ type: "image_url", image_url: { url: "data:" + x.mediaType + ";base64," + x.data } }))
    ] };
  });
  if (!p.apiKey && !p.proxyRef) throw new Error("尚未填写密钥，去设置里补上（或填云端代理引用名走保险柜）");
  if (!model) throw new Error("尚未指定模型");
  // baseUrl 没填对（空/没 http 前缀/残留中文占位或空格）时，浏览器 fetch 会抛天书 DOMException
  // 「the string did not match the expected pattern」——这里提前拦成看得懂的话，指到具体线路。
  if (!p.proxyRef && !/^https?:\/\/\S+$/i.test(base)) throw new Error("这条线路的接口地址填得不对：「" + (base || "（空）") + "」——去设置·API 检查【" + (p.name || model || "该线路") + "】的 baseUrl（要以 http(s):// 开头，别留空格或中文占位）");
  // ⚠️记账数在这一处：全库所有调用（runProbe 也是）都从 callAI 过，一处数完就是全的；
  //   各功能自己数一份的话，漏掉哪一处永远不知道——她 2026-09-06 问「我昨天都在修 bug，
  //   绝对没调用 800 次」，而当时 app 里根本答不了这句话。
  //   ⚠️位置必须在上面那几道检查【之后】：没填密钥、地址填错这些是【压根没发出去】，
  //   中转站不会收她的钱，数进来就成了比账单还大的假数。数的是【发出去了几次】——
  //   发出去之后失败的那几次照旧算，因为她按次计费，那些是真收钱的。
  try { if (typeof window !== "undefined" && window.ApiMeter) window.ApiMeter.note(opts._meter || callTagLabel(opts.tag) || opts.tag); } catch (e) {}
  // 云端密钥代理（v49.38）：线路填了 proxyRef（如 DZZI/ANTHROPIC）就借道 llm-proxy 函数——
  // 密钥住 Supabase secrets，浏览器一个字不存；函数只认 Lisa 本人登录态+域名白名单
  const viaProxy = p.proxyRef ? (url, bodyObj, xh) => {
    if (!(typeof window !== "undefined" && window.Cloud && window.Cloud.llmProxyFetch)) throw new Error("云端代理不可用：要先登录云同步");
    return window.Cloud.llmProxyFetch(String(p.proxyRef).trim().toUpperCase(), url, bodyObj, xh, reqTimeout, "POST", opts);
  } : null;
  if (fmt === "anthropic") {
    // ⭐prompt 缓存降房租（v48.34，小克两步方案只做第①步；第②步「重排稳定段」她拍板不做——现在的顺序活人感对，不动）：
    // system 在【当前真实时间】处切成两块（时间行起每轮都变，是缓存的天然断点），前块打 cache_control ephemeral。
    // 多块 system 等价于拼接——模型看到的文本【一个字、一个顺序都没变】，只是稳定前缀（反八股/世界书守则/角色卡守则/长期准则）
    // 1 小时内连续聊天可命中缓存（读约一折；ttl:"1h"）。前块太短（<800字，不够 1024 token 起缓门槛）就不切，行为与旧版完全一致。
    // ⭐缓存有效期 5min→1h（v48.72，她 2026-07-13 截图命中率才 15%）：她散着聊、间隔常超 5min→每次冷启动重写=0 命中。
    //   1h TTL 把冷启动变命中，平均往「稳定前缀占比」那个天花板靠。写贵一点(2x vs 1.25x)、读仍 0.1 折，断续聊总账更省。
    //   线路不支持 1h 就自动记 x_noExtCache 回退 5min，绝不搞崩小克。
    const _extKey = base;
    let _noExt = false; try { _noExt = (JSON.parse(localStorage.getItem("x_noExtCache") || "[]") || []).indexOf(_extKey) >= 0; } catch (e) {}
    const _cc = () => _noExt ? { type: "ephemeral" } : { type: "ephemeral", ttl: "1h" };
    // 历史缓存模式（Phase 1，小克蓝图）：调用方保证 system 已【全稳定】（易变料挪到最后一条消息上）→ 整个 system 缓一块，
    //   再在 messages 里最后一条 assistant 上挂第二个断点，把【系统提示+整段历史】都缓住。命中天花板从 ~36% 抬到 80%+。
    const cacheHist = !!(opts && opts.cacheHistory);
    const buildSys = () => {
      if (typeof system !== "string") return system;
      if (cacheHist) return system.length > 40 ? [{ type: "text", text: system, cache_control: _cc() }] : system;
      const cut = system.indexOf("【当前真实时间】");
      if (cut < 800) return system;
      return [
        { type: "text", text: system.slice(0, cut), cache_control: _cc() },
        { type: "text", text: system.slice(cut) }
      ];
    };
    // 历史断点：最后一条 assistant 消息挂 cache_control（它之前的整段历史都稳定、可缓）。content 转成块结构才能挂标记。
    const buildMsgs = () => {
      if (!cacheHist || !wireMessages.length) return wireMessages;
      let li = -1; for (let i = wireMessages.length - 1; i >= 0; i--) if (wireMessages[i].role === "assistant") { li = i; break; }
      if (li < 0) return wireMessages;
      return wireMessages.map((m, i) => {
        if (i !== li) return m;
        if (Array.isArray(m.content)) {
          const blocks = m.content.map(b => ({ ...b }));
          const ti = blocks.map(b => b.type).lastIndexOf("text");
          if (ti >= 0) blocks[ti].cache_control = _cc();
          return { role: m.role, content: blocks };
        }
        return { role: m.role, content: [{ type: "text", text: String(m.content || ""), cache_control: _cc() }] };
      });
    };
    // 有些新模型（如带思考的 Claude 5/fable）不接受自定义 temperature（只允许 1 或直接不支持）→
    // 报 temperature 相关错就【去掉 temperature 裸参重试一次】，通用兜底、不用硬编每个模型的规则。
    // 上网（她 2026-08-31 要的）：不是 MCP，也不是「模型说要搜→app 去搜→再问一遍」的
    // 两次调用。Anthropic 自带一个【服务端】搜索工具：搜索在他们那边跑完，结果和回答
    // 一起在同一个响应里回来——仍然是一次调用。只有 anthropic 方言吃得下，中转线路
    // 报错就记进 x_noWeb 退回不带工具重发（同 x_noTemp 的防双扣路子，不白扣她一次）。
    // ⚠️用【基础版】web_search_20250305 而不是带动态过滤的新版：新版只有 4.6 以后的
    // 模型收，她现在用的是 3.7。基础版新老模型都收，一个变体走天下。
    const _webKey = base + "|" + model;
    let _noWeb = false; try { _noWeb = (JSON.parse(localStorage.getItem("x_noWeb") || "[]") || []).indexOf(_webKey) >= 0; } catch (e) {}
    const _wantWeb = () => !!(opts && opts.webSearch) && !_noWeb;
    const _webMax = (opts && opts.webMaxUses) || 3;   // 一轮最多搜几次:搜索另计费,给个天花板
    const postAnthropic = async withTemp => {
      // ⚠️不用顶层自动缓存（v48.62 试过、v48.64 撤）：它「一路缓到最后一条消息」，把每轮都变的记忆/近期对话全写进缓存→
      // 每轮狂写(1.25倍)只读回一点点，写远大于读、反而更贵(她真机实测 写40149/读3961)。
      // 只留【手动块级切块】：cache_control 只打在「守则+人设+关系」稳定前缀那块(见 buildSys)——写一次、之后每轮只读(一折)。
      const body = { model, max_tokens: maxTokens, system: buildSys(), messages: buildMsgs() };
      if (withTemp) body.temperature = temp;
      const _tl = [];
      if (_wantWeb()) _tl.push({ type: "web_search_20250305", name: "web_search", max_uses: _webMax });
      (_mcpTools || []).forEach(t => _tl.push({ name: t.name, description: t.description, input_schema: t.input_schema }));
      if (_tl.length) body.tools = _tl;
      captureWirePayload("anthropic", base + "/v1/messages", body, opts, withTemp ? "with-temperature" : "without-temperature");
      const headers = {
        "Content-Type": "application/json",
        "x-api-key": p.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      };
      if (!_noExt) headers["anthropic-beta"] = "extended-cache-ttl-2025-04-11"; // 1h 缓存的 beta 门（GA 后无害）
      const r = viaProxy
        ? await viaProxy(base + "/v1/messages", body, _noExt ? { "anthropic-version": "2023-06-01" } : { "anthropic-version": "2023-06-01", "anthropic-beta": "extended-cache-ttl-2025-04-11" })
        : await fetchT(base + "/v1/messages", { method: "POST", headers, body: JSON.stringify(body) }, reqTimeout, opts);
      return await readAIJSON(r);
    };
    // ⚠️按次计费防双扣：某线路一旦被记过「不吃 temperature」就直接裸发，不再白扣一次
    const _ntKey = base + "|" + model;
    const wantTemp = () => { try { return (JSON.parse(localStorage.getItem("x_noTemp") || "[]") || []).indexOf(_ntKey) < 0; } catch (e) { return true; } };
    let d = await postAnthropic(wantTemp());
    if (wantTemp() && d.error && /temperature/i.test(d.error.message || "")) {
      try { const a = JSON.parse(localStorage.getItem("x_noTemp") || "[]") || []; if (a.indexOf(_ntKey) < 0) { a.push(_ntKey); localStorage.setItem("x_noTemp", JSON.stringify(a)); } } catch (e) {}
      d = await postAnthropic(false);
    }
    // 上网回退：这条线路不认这个工具就记下、退回不带工具重发（防双扣，只回退一次）
    if (_wantWeb() && d.error && /(web[_ ]?search|\btools?\b|tool_use)/i.test(d.error.message || "")) {
      try { const a = JSON.parse(localStorage.getItem("x_noWeb") || "[]") || []; if (a.indexOf(_webKey) < 0) { a.push(_webKey); localStorage.setItem("x_noWeb", JSON.stringify(a)); } } catch (e) {}
      _noWeb = true;
      d = await postAnthropic(wantTemp());
    }
    // 扩展缓存(1h)回退：这条线路不吃 ttl/beta 就记下、退回 5min ephemeral 重发（防双扣，只回退一次）
    if (!_noExt && d.error && /(ttl|extended|cache_control|anthropic-beta|\bbeta\b)/i.test(d.error.message || "")) {
      try { const a = JSON.parse(localStorage.getItem("x_noExtCache") || "[]") || []; if (a.indexOf(_extKey) < 0) { a.push(_extKey); localStorage.setItem("x_noExtCache", JSON.stringify(a)); } } catch (e) {}
      _noExt = true;
      d = await postAnthropic(wantTemp());
    }
    if (d.error) throw new Error(d.error.message || d.error.msg || (typeof d.error === "string" ? d.error : "站子报错：" + JSON.stringify(d.error).slice(0, 300)));
    // pause_turn：服务端工具跑得久时上游会先还一个中场，把它原样接回去继续。
    // 这【不是】新的一轮对话，是同一次回答被切成几段；封顶两次，免得线路抽风时无限续。
    for (let _pt = 0; _pt < 2 && d.stop_reason === "pause_turn" && Array.isArray(d.content); _pt++) {
      wireMessages.push({ role: "assistant", content: d.content });
      const cont = await postAnthropic(wantTemp());
      if (!cont || cont.error) break;
      const merged = (d.content || []).concat(cont.content || []);
      d = Object.assign({}, cont, { content: merged });
    }
    // 工具回合（anthropic 方言）：模型还回 tool_use 就去跑，把结果作为 user 侧的
    // tool_result 接回去再问一遍。每转一圈就是【多一次调用】，所以封顶。
    let _calls = 1;
    if (_mcpTools && _mcpTools.length && _runTool) {
      for (let _r = 0; _r < _maxRounds && d.stop_reason === "tool_use"; _r++) {
        const uses = (d.content || []).filter(b => b && b.type === "tool_use");
        if (!uses.length) break;
        const results = [];
        for (const u of uses) {
          const out = await _runTool(u.name, u.input || {});
          if (_meta) (_meta.toolCalls = _meta.toolCalls || []).push({ name: u.name, ok: !(out && out.isError) });
          const imgs = (out && out.images) || [];
          results.push({ type: "tool_result", tool_use_id: u.id, content: imgs.length
            ? [{ type: "text", text: String((out && out.text) || "") }].concat(imgs.map(im => ({ type: "image", source: { type: "base64", media_type: im.mime, data: im.data } })))
            : String((out && out.text) || ""), ...((out && out.isError) ? { is_error: true } : {}) });
        }
        wireMessages.push({ role: "assistant", content: d.content });
        wireMessages.push({ role: "user", content: results });
        let nxt = await postAnthropic(wantTemp());
        // 模型不收图就把图拿掉、只留文字再问一遍
        if (nxt && nxt.error && results.some(r => Array.isArray(r.content))) {
          results.forEach(r => { if (Array.isArray(r.content)) r.content = r.content.filter(x => x.type === "text").map(x => x.text).join("\n") + "\n（工具回了图，这条线路看不了图）"; });
          nxt = await postAnthropic(wantTemp());
        }
        _calls++;
        if (!nxt || nxt.error) break;
        d = nxt;
      }
    }
    if (_meta) _meta.calls = _calls;
    _served(d.model);
    // TA这一轮上网搜了什么：跟思考链同一个盒子递出去,她要看得见TA去查了
    try {
      const qs = (d.content || []).filter(b => b && b.type === "server_tool_use" && b.name === "web_search")
        .map(b => String((b.input && b.input.query) || "").trim()).filter(Boolean);
      if (qs.length && _meta) _meta.searched = qs;
    } catch (e) {}
    // usage 回显（让缓存看得见）：cr=从缓存读到的 token（一折价，>0 就是命中）、cw=写进缓存的、in=断点后的新输入。
    // 存 window.__usage（最近 30 条）+ 命中/写入时打一行 console；window.__cacheStat() 看汇总。
    try {
      const u = d.usage || {};
      const _usageReported = !!(d.usage && (
        Object.prototype.hasOwnProperty.call(d.usage, "cache_read_input_tokens") ||
        Object.prototype.hasOwnProperty.call(d.usage, "cache_creation_input_tokens")
      ));
      const _hasAssistantBreakpoint = cacheHist && wireMessages.some(m => m && m.role === "assistant");
      const rec = {
        t: Date.now(), model, ch: cacheHist,
        in: u.input_tokens || 0, out: u.output_tokens || 0,
        cr: u.cache_read_input_tokens || 0, cw: u.cache_creation_input_tokens || 0,
        // 订阅桥不一定回传 token usage；这些字段记录我们能亲自证明的请求事实。
        bridge: !!p.proxyRef, cacheRequested: cacheHist,
        systemBreakpoint: cacheHist && typeof system === "string" && system.length > 40,
        historyBreakpoint: _hasAssistantBreakpoint,
        usageReported: _usageReported
      };
      // 前缀指纹（诊断「连着聊也不命中」，她 2026-07-13 抓的）：缓存的稳定前缀每轮该完全一样；
      // 指纹每轮都变=前缀被某处每轮污染了，那才是没命中的真因（而非有效期/线路）。plen=前缀字符数。
      // ⭐只诊断【主聊天(cacheHist)】那类调用：日记/交换日记等后台生成 prompt 完全不同，若也参与就会污染指纹种类，
      //   还会用它们的前缀覆盖 window.__ljph、把夹在中间的下一条聊天误判成「前缀变了」（她 2026-07-14 抓的 12 刀真凶之一）。
      if (cacheHist) {
        try {
          const _cut = typeof system === "string" ? system.length : -1; // 历史缓存模式 system 已全稳定→整块算指纹
          if (_cut >= 800) { const _pfx = system.slice(0, _cut); let _hh = 5381; for (let _i = 0; _i < _pfx.length; _i++) _hh = ((_hh << 5) + _hh + _pfx.charCodeAt(_i)) | 0; rec.ph = _hh >>> 0; rec.plen = _pfx.length; }
        } catch (e) {}
        // 前缀和上一次(同为缓存前缀的)聊天比：pfxSame=false 就是这轮前缀变了。一次性变=只 1 处 false；每轮 churn=处处 false。
        if (typeof window !== "undefined" && rec.ph != null) { rec.pfxSame = (window.__ljph != null ? window.__ljph === rec.ph : null); window.__ljph = rec.ph; }
      }
      // 调用记录那一行要显示的 token（她 2026-10-09）：交回 callAI 那头记账。线路没回 usage 就不填，不编数
      recordUsage(rec, opts, d.usage ? { in: rec.in + rec.cr + rec.cw, out: rec.out, cr: rec.cr } : null);
      if (typeof window !== "undefined") {
        if (rec.cr || rec.cw) console.log("[缓存] 读" + rec.cr + " 写" + rec.cw + " 新输入" + rec.in + " 输出" + rec.out + " tok 指纹" + (rec.ph || "-") + (rec.cr ? "（命中！读的部分只按一折收）" : "（首次/过期/前缀变了→写缓存，命中后 1 小时内读就省）"));
      }
    } catch (e) {}
    _putMeta((d.content || []).filter(b => b && b.type === "thinking").map(b => b.thinking || b.text || "").join("\n"), "anthropic:thinking");
    const t = (d.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
    if (!t) throw new Error("模型返回为空" + (d.stop_reason ? "（停止原因：" + d.stop_reason + "）" : "（上游没有返回正文）") + "\n" + callDiag(model, _promptChars, maxTokens, _t0));
    _finishSay(opts, d.stop_reason);
    return assertNotUpstreamError(t, model, callDiag(model, _promptChars, maxTokens, _t0));
  }
  if (fmt === "gemini") {
    // MCP 工具（她 2026-10-11 转群友：「连好 mcp 了显示有工具还是调用不了」）：原来这条方言压根没带工具，
    //   模型手里一个都没有，只会说「没有这个功能」。现在跟另外两条一样：声明工具 → 它要调就去跑 → 把结果接回去再问，回合封顶。
    // Gemini 只认 JSON Schema 的一小部分（$schema / additionalProperties 这些会被整枪打回），递过去之前洗一遍
    const gSchema = sch => {
      if (!sch || typeof sch !== "object") return { type: "object", properties: {} };
      const o = {};
      if (sch.type) o.type = Array.isArray(sch.type) ? (sch.type.find(x => x !== "null") || "string") : sch.type;
      if (sch.description) o.description = String(sch.description);
      if (Array.isArray(sch.enum)) o.enum = sch.enum.map(String);
      if (sch.properties && typeof sch.properties === "object") { o.properties = {}; Object.keys(sch.properties).forEach(k => { o.properties[k] = gSchema(sch.properties[k]); }); }
      if (Array.isArray(sch.required) && sch.required.length) o.required = sch.required.filter(k => o.properties && o.properties[k]);
      if (sch.items) o.items = gSchema(sch.items);
      if (!o.type) o.type = o.properties ? "object" : "string";
      return o;
    };
    const gTools = (_mcpTools && _mcpTools.length) ? [{ functionDeclarations: _mcpTools.map(t => ({ name: t.name, description: String(t.description || "").slice(0, 1000), parameters: gSchema(t.input_schema) })) }] : null;
    const gContents = wireMessages.map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: m._geminiParts || [{ text: m.content }]
    }));
    // 流式（她 2026-11-05「为啥感觉比中转还慢」）：慢的不是谷歌，是这条路原来只会一次性接口——
    //   必须等整条写完才一起吐出来，于是前十几秒是纯黑屏，而中转站一秒就开始蹦字。
    //   带工具时不走流式：functionCall 的参数在 SSE 里是一片片的 delta，要自己按 index 拼，
    //   拼错就是调错工具——跟 openai 那条路同一个取舍。工具回合也照样走一次性接口。
    const gWantStream = streamOk(p, opts) && !gTools && !(typeof streamOffFor === "function" && streamOffFor(p));
    let _gStreamTried = false, _gStreamGot = false;
    const postGemini = async (stream) => {
      const gBody = {
        system_instruction: {
          parts: [{
            text: system
          }]
        },
        contents: gContents,
        generationConfig: Object.assign({
          temperature: temp,
          maxOutputTokens: maxTokens
        }, opts.wantReasoning ? { thinkingConfig: { includeThoughts: true } } : null),
        // 审核放到最松（群友 2026-10-19：「线下开车开完总结容易被跳安全总结不出来」）：
        //   这是她自己的钥匙、她自己的故事，Gemini 默认那一档会把整场亲密戏的总结直接拦成空回。
        safetySettings: GEMINI_SAFETY_OFF
      };
      if (gTools) gBody.tools = gTools;
      const gUrl = geminiRootOf(p.baseUrl) + "/v1beta/models/" + model + (stream ? ":streamGenerateContent?alt=sse" : ":generateContent");
      captureWirePayload("gemini", gUrl, gBody, opts, stream ? "stream" : "primary");
      if (stream) _gStreamTried = true;
      // 走代理时函数按 ROUTES 里该引用名的 style 贴钥匙（google 原生线要 goog 头风格）
      const r = viaProxy ? await viaProxy(gUrl, gBody, {}) : await fetchT(gUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": p.apiKey
        },
        body: JSON.stringify(gBody)
      }, reqTimeout, opts);
      // 报错时谷歌回的是普通 JSON（不是 event-stream），同一个响应直接按 JSON 读，不用再发一枪。
      if (!(stream && /text\/event-stream/i.test((r.headers && r.headers.get("content-type")) || ""))) return await readAIJSON(r);
      // 收完之后拼回跟一次性接口【一模一样】的形状，底下的 partsOf / 思考过滤 / 工具回合一个字都不用改。
      const acc = [];
      let gErr = null, gUsage = null, gModel = "", gFinish = "", gDone = false;
      const consume = line => {
        if (gDone || !line.startsWith("data:")) return;
        const raw = line.slice(5).trim();
        if (!raw) return;
        if (raw === "[DONE]") { gDone = true; return; }
        let ev; try { ev = JSON.parse(raw); } catch (e) { return; }
        if (ev.error) { gErr = ev.error; gDone = true; return; }
        if (ev.modelVersion && !gModel) gModel = String(ev.modelVersion);
        if (ev.usageMetadata) gUsage = ev.usageMetadata;
        const cand = ev.candidates && ev.candidates[0];
        if (cand && cand.finishReason) gFinish = cand.finishReason;
        ((cand && cand.content && cand.content.parts) || []).forEach(part => {
          if (!part) return;
          if (typeof part.text !== "string") { acc.push(part); return; }
          // 思考和正文各攒各的：中间夹着的思考片段不能跟正文接成一段，否则底下那层过滤分不开。
          const last = acc[acc.length - 1];
          if (last && typeof last.text === "string" && !last.thought === !part.thought) last.text += part.text;
          else acc.push(Object.assign({}, part));
          if (!part.thought) {
            _gStreamGot = true;
            try { if (opts && typeof opts.onDelta === "function") opts.onDelta(part.text, acc.filter(x => !x.thought).map(x => x.text || "").join("")); } catch (e) {}
          }
        });
      };
      await pumpSSE(r, opts, consume, { stop: () => gDone });
      if (gErr) return { error: gErr };
      return { candidates: [{ content: { parts: acc }, finishReason: gFinish || "STOP" }], usageMetadata: gUsage || null, modelVersion: gModel };
    };
    // 流式一发就被线路拒了（还没开始吐字）：退回一次给完再发一遍；这一遍成了就记住这条线路＋模型以后不走流式。
    //   已经开始吐字之后才断的不重发——那种可能已经扣了钱。
    let d;
    if (gWantStream) {
      try { d = await postGemini(true); } catch (e) { if (_gStreamGot) throw e; d = { error: { message: String((e && e.message) || e) } }; }
      if (d && d.error && !_gStreamGot) { const d2 = await postGemini(false); if (!d2.error) { streamLearnOff(p); d = d2; } }
    } else {
      d = await postGemini(false);
    }
    if (d.error) throw new Error(d.error.message || d.error.msg || (typeof d.error === "string" ? d.error : "站子报错：" + JSON.stringify(d.error).slice(0, 300)));
    const partsOf = x => x && x.candidates && x.candidates[0] && x.candidates[0].content && x.candidates[0].content.parts || [];
    let _calls = 1;
    if (gTools && _runTool) {
      for (let _r = 0; _r < _maxRounds; _r++) {
        const ps = partsOf(d), callsNow = ps.filter(x => x && x.functionCall);
        if (!callsNow.length) break;
        const resp = [];
        for (const c of callsNow) {
          const out = await _runTool(c.functionCall.name, c.functionCall.args || {});
          if (_meta) (_meta.toolCalls = _meta.toolCalls || []).push({ name: c.functionCall.name, ok: !(out && out.isError) });
          resp.push({ functionResponse: { name: c.functionCall.name, response: { content: String((out && out.text) || ""), ...((out && out.isError) ? { error: true } : {}) } } });
          ((out && out.images) || []).forEach(im => resp.push({ inlineData: { mimeType: im.mime, data: im.data } }));
        }
        gContents.push({ role: "model", parts: ps });
        gContents.push({ role: "user", parts: resp });
        let nxt = await postGemini();
        if (nxt && nxt.error && resp.some(x => x.inlineData)) {
          gContents[gContents.length - 1] = { role: "user", parts: resp.filter(x => !x.inlineData) };
          nxt = await postGemini();
        }
        _calls++;
        if (!nxt || nxt.error) break;
        d = nxt;
      }
    }
    if (_meta) _meta.calls = _calls;
    // 用量回显（她 2026-11-05 接官方直连时发现这条路的花费一直是空的）：谷歌把数字放在
    //   usageMetadata 里，字段名跟另外两条方言各不相同，在这儿翻成同一张表交给 recordUsage。
    //   promptTokenCount 本来就含着缓存命中那部分，不用再加；思考也是按输出收的，算进 out。
    try {
      const ug = d.usageMetadata || null;
      const gIn = (ug && ug.promptTokenCount) || 0;
      const gOut = ((ug && ug.candidatesTokenCount) || 0) + ((ug && ug.thoughtsTokenCount) || 0);
      const gCr = (ug && ug.cachedContentTokenCount) || 0;
      recordUsage({
        t: Date.now(), model, ch: false,
        in: gIn, out: gOut, cr: gCr, cw: 0,
        bridge: !!p.proxyRef, cacheRequested: false, systemBreakpoint: false, historyBreakpoint: false,
        usageReported: !!ug
      }, opts, ug ? { in: gIn, out: gOut, cr: gCr } : null);
    } catch (e) {}
    _served(d.modelVersion || d.model);
    const parts = partsOf(d);
    _putMeta(parts.filter(x => x && x.thought).map(x => x.text || "").join("\n"), "gemini:thought");
    const t = parts.filter(x => !(x && x.thought)).map(x => x.text || "").join("").trim();
    if (!t) {
      const reason = d.candidates && d.candidates[0] && d.candidates[0].finishReason;
      const blocked = d.promptFeedback && d.promptFeedback.blockReason;
      throw new Error("模型返回为空" + (reason || blocked ? "（停止原因：" + (reason || blocked) + "）" : "（上游没有返回正文）") + "\n" + callDiag(model, _promptChars, maxTokens, _t0));
    }
    assertNotBlocked(d.candidates && d.candidates[0] && d.candidates[0].finishReason, t, model, callDiag(model, _promptChars, maxTokens, _t0));
    _finishSay(opts, d.candidates && d.candidates[0] && d.candidates[0].finishReason);
    return assertNotUpstreamError(t, model, callDiag(model, _promptChars, maxTokens, _t0));
  }
  const root = oaRootOf(base);   // 自带版本号的、结尾写了 # 的都不再补 /v1
  // openai 兼容：同样兜底——推理类模型（o系/部分中转）不吃 temperature，报错就去掉重试一次
  let _streamTried = false, _streamGot = false;
  const postOpenAI = async (withTemp, noStream) => {
    // 言秋订阅桥用标准 OpenAI SSE。即使 CLI 还在思考，桥也会先发 heartbeat，
    // 避免 Cloudflare/网关把“100 秒没有首字节”误杀成 Load failed。
    // 保险柜（viaProxy）v55.64 起流式透传，不再一刀切禁流式。
    // 她那次就死在这儿：gemini-3.1-pro 服务端跑了 68 秒、钱扣了，客户端 60 秒没收到首字节判死。
    // 带工具时【强制不走流式】：tool_calls 在 SSE 里是一片片的 delta，要自己按 index
    // 拼函数名和参数，拼错就是调错工具。这条路上只有工程师那条线和通话在用流式，
    // 而那两处本来就不发工具——不值当为它去啃一套增量拼装。
    const wantStream = !noStream && streamOk(p, opts) && !(_mcpTools && _mcpTools.length) && !(typeof streamOffFor === "function" && streamOffFor(p));
    if (wantStream) _streamTried = true;
    const body = { model, max_tokens: maxTokens, messages: [{ role: "system", content: system }, ...wireMessages], ...(wantStream ? { stream: true, stream_options: { include_usage: true } } : {}) };
    if (withTemp) body.temperature = temp;
    if (_mcpTools && _mcpTools.length) body.tools = _mcpTools.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } }));
    captureWirePayload("openai", root + "/chat/completions", body, opts, withTemp ? "with-temperature" : "without-temperature");
    const r = viaProxy ? await viaProxy(root + "/chat/completions", body, {}) : await fetchT(root + "/chat/completions", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json", Authorization: "Bearer " + p.apiKey }, giftHeaders(p, opts)),
      body: JSON.stringify(body)
    }, reqTimeout, opts);
    if (wantStream && /text\/event-stream/i.test(r.headers.get("content-type") || "")) {
      let text = "", usage = null, error = null, sseModel = "", streamDone = false, finishAt = 0, finishReason = "stop";
      // 思考链也要边收边攒（她 2026-12-04 开了全局流式之后）：一次给完那条路是从
      //   message.reasoning_content / reasoning / thinking 里捞的，流式这边同样三个字段名都认，
      //   收完照原样挂回 message 上，下面那段捞思考链的代码一个字都不用改（施工规则/one-public-mechanism）。
      //   ⚠️少收这一份的话，开了流式＝「思考链这条线路突然没有了」。
      let rzn = "", rznKey = "";
      const consume = line => {
        if (streamDone || !line.startsWith("data:")) return;
        const raw = line.slice(5).trim();
        if (!raw) return;
        if (raw === "[DONE]") { streamDone = true; return; }
        let event; try { event = JSON.parse(raw); } catch (e) { return; }
        if (event.error) { error = event.error; streamDone = true; }
        const choice = event.choices && event.choices[0];
        if (choice && choice.finish_reason) { finishReason = choice.finish_reason; if (!finishAt) finishAt = Date.now(); }
        if (choice && choice.delta && choice.delta.content) {
          text += choice.delta.content; _streamGot = true;
          // v56.26 GPT-Live：调用方给了 onDelta 就边收边喂（通话逐句 TTS 抢跑用）；回调炸了不拦流
          try { if (opts && typeof opts.onDelta === "function") opts.onDelta(choice.delta.content, text); } catch (e) {}
        }
        if (choice && choice.delta) {
          const dk = choice.delta.reasoning_content != null ? "reasoning_content"
            : choice.delta.reasoning != null ? "reasoning"
            : choice.delta.thinking != null ? "thinking" : "";
          if (dk) { rzn += String(choice.delta[dk] || ""); if (!rznKey) rznKey = dk; }
        }
        if (event.usage) usage = event.usage;
        if (event.model && !sseModel) sseModel = String(event.model);
      };
      // 只有 finish_reason 的兼容线路，留一秒接独立 usage 尾包；心跳不能延长这段收尾。
      await pumpSSE(r, opts, consume, {
        stop: () => streamDone,
        tail: () => finishAt ? Math.max(0, 1000 - (Date.now() - finishAt)) : null
      });
      // 既没收到 [DONE]、也没收到任何 finish_reason 就收工了：是连接半路断了，不是说完了（她 2026-12-16「秋秋也不应该有上限」——
      //   原来这里默认填 "stop"，半路断掉的那截看起来跟正常说完一模一样）
      if (!streamDone && !finishAt && text) finishReason = "cut";
      const _sseMsg = { content: text };
      if (rzn && rznKey) _sseMsg[rznKey] = rzn;
      return error ? { error } : { choices: [{ message: _sseMsg, finish_reason: finishReason }], usage: usage || {}, model: sseModel };
    }
    return await readAIJSON(r);
  };
  const _ntKey2 = base + "|" + model;
  let _skipT2 = false; try { _skipT2 = (JSON.parse(localStorage.getItem("x_noTemp") || "[]") || []).indexOf(_ntKey2) >= 0; } catch (e) {}
  // 流式一发就被线路拒了（还没开始吐字）：退回一次给完再发一遍；这一遍成了，就记住这条线路＋模型以后不走流式。
  //   密钥、额度、限流、模型名这些跟流式无关的错不重发；半路断掉的（静默、超时）也不重发——那种可能已经扣了钱。
  const NOT_STREAM_ERR = /\b(401|402|403|404|429)\b|unauthori|invalid.{0,12}(key|token)|api.?key|quota|insufficient|余额|额度|rate.?limit|too many|model.{0,24}(not.{0,6}(found|exist|support)|不存在)|不存在的模型|无权/i;
  const streamRefused = msg => _streamTried && !_streamGot && (/stream|流式|sse|event.?stream/i.test(msg) || !NOT_STREAM_ERR.test(msg));
  let d, _useT = !_skipT2;
  try { d = await postOpenAI(_useT); }
  catch (e) {
    const m = String((e && e.message) || "");
    if (!_streamTried || !/^线路回(了个空回复|的不是正常回复)/.test(m)) throw e;
    d = { error: { message: m } };
  }
  if (!_skipT2 && d.error && /temperature/i.test(d.error.message || "")) {
    try { const a = JSON.parse(localStorage.getItem("x_noTemp") || "[]") || []; if (a.indexOf(_ntKey2) < 0) { a.push(_ntKey2); localStorage.setItem("x_noTemp", JSON.stringify(a)); } } catch (e) {}
    _useT = false;
    d = await postOpenAI(false);
  }
  if (d.error && streamRefused(String(d.error.message || d.error.msg || d.error || ""))) {
    const d2 = await postOpenAI(_useT, true);
    if (!d2.error) { streamLearnOff(p); d = d2; }
  }
  if (d.error) throw new Error(d.error.message || d.error.msg || (typeof d.error === "string" ? d.error : "站子报错：" + JSON.stringify(d.error).slice(0, 300)));
  // 工具回合（openai 方言）：结构跟 anthropic 那边一样，只是字段名换一套——
  // tool_calls 回来、跑完、以 role:"tool" 接回去再问一遍。每转一圈多一次调用，封顶。
  let _calls2 = 1;
  const _toolImgs = [];
  if (_mcpTools && _mcpTools.length && _runTool) {
    for (let _r = 0; _r < _maxRounds; _r++) {
      const msg = (d.choices && d.choices[0] && d.choices[0].message) || {};
      const tcs = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
      if (!tcs.length) break;
      wireMessages.push({ role: "assistant", content: msg.content || "", tool_calls: tcs });
      for (const tc of tcs) {
        const fn = (tc && tc.function) || {};
        let args = {};
        // 参数是字符串化的 JSON，模型偶尔写坏——坏了就当空参数调，别让整轮炸掉
        try { args = fn.arguments ? JSON.parse(fn.arguments) : {}; } catch (e) { args = {}; }
        const out = await _runTool(fn.name, args);
        if (_meta) (_meta.toolCalls = _meta.toolCalls || []).push({ name: fn.name, ok: !(out && out.isError) });
        wireMessages.push({ role: "tool", tool_call_id: tc.id, content: String((out && out.text) || "") });
        ((out && out.images) || []).forEach(im => _toolImgs.push(im));
      }
      // tool 那一格多数线路只收字：图另起一条 user 跟在后面
      const _imgMsg = _toolImgs.length ? { role: "user", content: [{ type: "text", text: "（上面工具返回的图）" }].concat(_toolImgs.map(im => ({ type: "image_url", image_url: { url: "data:" + im.mime + ";base64," + im.data } }))) } : null;
      _toolImgs.length = 0;
      if (_imgMsg) wireMessages.push(_imgMsg);
      let nxt = await postOpenAI(!_skipT2);
      if (_imgMsg && nxt && nxt.error) { wireMessages.splice(wireMessages.indexOf(_imgMsg), 1); nxt = await postOpenAI(!_skipT2); }
      _calls2++;
      if (!nxt || nxt.error) break;
      d = nxt;
    }
  }
  if (_meta) _meta.calls = _calls2;
  // openai/订阅桥线路也回显 usage（v52.28）：订阅桥升级后会把 CLI 账单里的
  // cache_read/cache_creation 透传进 usage，这里进同一个 window.__usage，缓存面板照常可见。
  try {
    const u2 = d.usage || {};
    const rec2 = {
      t: Date.now(), model, ch: false,
      in: u2.prompt_tokens || 0, out: u2.completion_tokens || 0,
      cr: u2.cache_read_input_tokens || 0, cw: u2.cache_creation_input_tokens || 0,
      bridge: !!p.proxyRef || /ts\.net|localhost|127\.0\.0\.1/.test(base),
      cacheRequested: false, systemBreakpoint: false, historyBreakpoint: false,
      usageReported: !!d.usage
    };
    // prompt_tokens 本来就含着缓存命中那部分，不用再加
    recordUsage(rec2, opts, d.usage ? { in: rec2.in, out: rec2.out, cr: rec2.cr } : null);
  } catch (e) {}
  _served(d.model);
  const choice = d.choices && d.choices[0];
  const _msg = choice && choice.message;
  // 三个字段名都认：不同中转/模型各叫各的（DeepSeek=reasoning_content，OpenRouter=reasoning，
  // 还有一些直接叫 thinking）。少认一个就等于这条线「没有思考链」。
  const _rzn = _msg && (_msg.reasoning_content ? ["reasoning_content", _msg.reasoning_content]
    : _msg.reasoning ? ["reasoning", _msg.reasoning]
    : _msg.thinking ? ["thinking", _msg.thinking] : null);
  if (_rzn) _putMeta(_rzn[1], "openai:" + _rzn[0]);
  const t = (_msg && _msg.content || "").trim();
  if (!t) throw new Error("模型返回为空" + (choice && choice.finish_reason ? "（停止原因：" + choice.finish_reason + "）" : "（上游没有返回正文）") + "\n" + callDiag(model, _promptChars, maxTokens, _t0));
  assertNotBlocked(choice && choice.finish_reason, t, model, callDiag(model, _promptChars, maxTokens, _t0));
  _finishSay(opts, choice && choice.finish_reason);
  return assertNotUpstreamError(t, model, callDiag(model, _promptChars, maxTokens, _t0));
}
function repairJSON(t) {
  // 走查字符，补全被截断的字符串与括号，尽力把残缺 JSON 修成可解析
  let out = "";
  const stack = [];
  let inStr = false,
    esc = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    out += c;
    if (inStr) {
      if (esc) esc = false;else if (c === "\\") esc = true;else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;else if (c === "{") stack.push("}");else if (c === "[") stack.push("]");else if (c === "}" || c === "]") stack.pop();
  }
  if (inStr) out += '"'; // 关闭未闭合的字符串
  out = out.replace(/[,:]\s*$/, ""); // 去掉悬空的逗号/冒号
  // 截在一个键名上（「"pri」「"price":」）：补齐后是有键没值，照样解析不了——把悬空的键名整个拿掉
  out = out.replace(/([{,])\s*"(?:[^"\\]|\\.)*"\s*$/, "$1").replace(/,\s*$/, "");
  while (stack.length) out += stack.pop(); // 补齐未闭合的括号
  out = out.replace(/,(\s*[}\]])/g, "$1"); // 去掉尾逗号
  return out;
}
// 模型往 JSON 字符串正文里直接写控制字符（真换行/制表符）是最常见的一种坏法，
// 尤其是要它写成段的正文时。JSON.parse 在这上面直接死，而 repairJSON 只补截断、补不了它。
// 这里把字符串内部的控制字符补成转义序列（字符串外的原样不动）。
function escapeJsonStringControls(value) {
  let out = "", inString = false, escaped = false;
  for (const ch of String(value || "")) {
    if (!inString) { out += ch; if (ch === '"') inString = true; continue; }
    if (escaped) { out += ch; escaped = false; continue; }
    if (ch === "\\") { out += ch; escaped = true; continue; }
    if (ch === '"') { out += ch; inString = false; continue; }
    if (ch === "\n") { out += "\\n"; continue; }
    if (ch === "\r") { out += "\\r"; continue; }
    if (ch === "\t") { out += "\\t"; continue; }
    out += ch;
  }
  return out;
}
// extractJSON 的加固版：先规规矩矩解析，再转义控制字符重试，最后拆一层字符串双包。
// 任何「拿模型返回当 JSON 用」的地方都该走它，别再各写各的。
// 模型回的 JSON 整份坏掉时，按【已知键名的边界】把每个字段的字符串正文硬抠出来（小剧场、跑团共用，2026-10-20 从两份收成一份）。
//   下一个已知键之前就是这一格的结尾；最后一格认到收尾的 "} 为止（不认中途的 ", ——正文里常有 ", 会被截短）。抠不出返回 null，绝不猜。
function decodeLooseJsonText(value) {
  return String(value || "")
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\r\\n|\\n|\\r/g, "\n")
    .replace(/\\t/g, "\t")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\");
}
function salvageByKeys(raw, keys) {
  const text = String(raw || "").replace(/```(?:json)?/gi, "");
  const out = {};
  let got = 0;
  keys.forEach(k => {
    const head = new RegExp('"' + k + '"\\s*:\\s*"').exec(text);
    if (!head) return;
    const rest = text.slice(head.index + head[0].length);
    let end = -1;
    keys.forEach(nk => {
      if (nk === k) return;
      const m = new RegExp('"\\s*,\\s*"' + nk + '"\\s*:').exec(rest);
      if (m && (end < 0 || m.index < end)) end = m.index;
    });
    if (end < 0) { const tail = /"\s*\}[\s\S]*$/.exec(rest); end = tail ? tail.index : -1; }
    if (end < 0) return;
    const v = decodeLooseJsonText(rest.slice(0, end)).trim();
    if (v) { out[k] = v; got++; }
  });
  return got ? out : null;
}
// 模型没写 JSON、写成了一行一个字段的样子（群里 2026-11-13 截图）：
//   word:
//   - 一句
//   - 一句
//   mood: {"label":"温柔"}
//   thought: ……
// 只认【给定的键名】出现在行首的那几行；word 这类列表按「- 」一条一条拆，值是 {…}/[…] 的照 JSON 读。认不出两格以上就返回 null，不猜
function parseKeyLines(raw, keys, listKeys) {
  const text = String(raw || "").replace(/```[a-z]*/gi, "").replace(/\r/g, "");
  const re = new RegExp("(^|\\n)\\s*[\"'“”‘’*]*(" + keys.join("|") + ")[\"'“”‘’*]*\\s*[:：]", "gi");
  const marks = [];
  let m;
  while ((m = re.exec(text))) marks.push({ key: keys.find(k => k.toLowerCase() === m[2].toLowerCase()), at: m.index + m[1].length, body: m.index + m[0].length });
  if (marks.length < 2) return null;
  const out = {};
  marks.forEach((mk, i) => {
    let v = text.slice(mk.body, i + 1 < marks.length ? marks[i + 1].at : text.length).trim().replace(/,\s*$/, "");
    if (!v) return;
    if ((listKeys || []).indexOf(mk.key) >= 0) {
      // 值本身是个数组（word: ["一句", {"emote":"害羞"}, "两句"]，群里 2026-11-13）：先照 JSON 读；夹着的 {"emote":…} 收进 emote，不当话发
      const takeObj = o => { if (o && typeof o === "object" && !Array.isArray(o)) { const e = o.emote || o.emoji || o.sticker; if (e && !out.emote) out.emote = String(e); return true; } return false; };
      if (/^\[/.test(v)) {
        let arr = null;
        try { arr = JSON.parse(v.replace(/,\s*\]$/, "]")); } catch (e) {}
        if (Array.isArray(arr)) {
          const items = arr.filter(x => (x && typeof x === "object" && typeof x.act === "string") || !takeObj(x)).map(x => x && typeof x === "object" && typeof x.act === "string" ? x : String(x == null ? "" : x).trim()).filter(Boolean);
          if (items.length) out[mk.key] = items;
          return;
        }
        v = v.replace(/^\[\s*/, "").replace(/\s*\]\s*$/, "");
      }
      let items = /\n/.test(v) ? v.split(/\n+/) : (/^[-•·]\s/.test(v) ? v.split(/\s+[-•·]\s+/) : [v]);
      items = items.map(x => x.trim().replace(/^(?:[-•·*]|\d+[.、])\s*/, "").replace(/,\s*$/, "").trim())
        .filter(x => { if (/^\{[\s\S]*\}$/.test(x)) { try { if (takeObj(JSON.parse(x))) return false; } catch (e) {} } return true; })
        .map(x => x.replace(/^["“]|["”]$/g, "").trim()).filter(x => x && !/^[\[\]{},]+$/.test(x));
      if (items.length) out[mk.key] = items;
      return;
    }
    if (/^[\[{]/.test(v)) { try { out[mk.key] = JSON.parse(v); return; } catch (e) {} }
    if (/^(true|false|null|-?\d+(\.\d+)?)$/.test(v)) { try { out[mk.key] = JSON.parse(v); return; } catch (e) {} }
    out[mk.key] = v.replace(/^["“]|["”]$/g, "");
  });
  return Object.keys(out).length >= 2 ? out : null;
}
function parseJSONLoose(raw) {
  let v = null;
  for (const cand of [String(raw || ""), escapeJsonStringControls(raw)]) {
    v = extractJSON(cand);
    if (v != null) break;
  }
  for (let depth = 0; depth < 3 && typeof v === "string"; depth++) {
    const nested = extractJSON(v) || extractJSON(escapeJsonStringControls(v));
    if (nested == null) break;
    v = nested;
  }
  return v;
}
// 把 JSON 文本里【HTML 标签内部】和 <style>…</style> 里没转义的双引号补成 \"。认标签要求 < 后面紧跟字母、/ 或 !，
//   「<3」「<哭>」这种不算；已经转义过的引号不重复转。
function jsonEscapeHtmlQuotes(t) {
  const fix = seg => seg.replace(/(^|[^\\])"/g, '$1\\"').replace(/(^|[^\\])"/g, '$1\\"');
  return String(t)
    .replace(/<style\b[^]*?<\/style\s*>/gi, fix)
    .replace(/<[A-Za-z!\/][^<>]*>/g, fix);
}
// 要的是带某个键的那个对象（她 2026-10-16 出戏截图：思考型模型先写了一大段英文分析、里面带括号，然后才是 {"reply":…}，
//   extractJSON 抓到了前面那段里的括号，reply 就整段原样摆出来）：先照常抓，抓到的没有这个键，就从 {"键" 那里重抓
function extractJSONKey(raw, key) {
  const d = extractJSON(raw);
  if (d && typeof d === "object" && !Array.isArray(d) && key in d) return d;
  const t = String(raw || ""), m = t.match(new RegExp("\\{\\s*\"" + key + "\"\\s*:"));
  if (!m) return d;
  const d2 = extractJSON(t.slice(m.index));
  return d2 && typeof d2 === "object" && key in d2 ? d2 : d;
}
function extractJSON(raw) {
  if (!raw) return null;
  let t = String(raw).replace(/```(?:json)?/gi, "").trim();
  const tryParse = s => {
    try {
      return JSON.parse(s);
    } catch {
      return undefined;
    }
  };
  let r = tryParse(t);
  if (r !== undefined) return r;
  const s = t.search(/[\[{]/);
  if (s < 0) return null;
  t = t.slice(s);
  const e = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  if (e > 0) {
    r = tryParse(t.slice(0, e + 1));
    if (r !== undefined) return r;
  }
  // JSON 后面又跟了一段话、话里还带括号（群友 2026-10-15 问答小本：```json {…} ``` 后面接着写「Lisa叫了…」）——
  //   「切到最后一个 }」切进了那段话里。按括号配对找第一个对象自己的结尾（跳过字符串里的括号）再试一次。
  {
    let depth = 0, inStr = false, esc0 = false, end = -1;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (inStr) { if (esc0) esc0 = false; else if (ch === "\\") esc0 = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === "{" || ch === "[") depth++;
      else if (ch === "}" || ch === "]") { depth--; if (depth === 0) { end = i; break; } }
    }
    if (end > 0 && end < t.length - 1) { r = tryParse(t.slice(0, end + 1)); if (r !== undefined) return r; }
  }
  // 正文里直接写了换行/制表符（最常见的坏法）：先把字符串里的控制字符补成转义再试。
  // 这一步原来只在 parseJSONLoose 里有，可全库大多数地方直接调的是 extractJSON（她 2026-09-29 要全 app 兜底）
  const esc = typeof escapeJsonStringControls === "function" ? escapeJsonStringControls(t) : t;
  if (esc !== t) {
    r = tryParse(esc);
    if (r !== undefined) return r;
    const e2 = Math.max(esc.lastIndexOf("}"), esc.lastIndexOf("]"));
    if (e2 > 0) { r = tryParse(esc.slice(0, e2 + 1)); if (r !== undefined) return r; }
  }
  // 字符串里夹着一整块 HTML、属性引号没转义（Claude 最常这样：style="…" 原样写进 JSON 字符串）——
  //   整份一个字都解析不出来，后面的抢救又按引号把卡片剁成好几截（她 2026-10-06：「Claude 还是不能发 html」）。
  //   只动【标签里面】和 <style> 块里的裸双引号，别处一个字不碰；只在上面全失败时才试。
  const html = typeof jsonEscapeHtmlQuotes === "function" ? jsonEscapeHtmlQuotes(esc) : esc;
  if (html !== esc) {
    r = tryParse(html);
    if (r !== undefined) return r;
    const e3 = Math.max(html.lastIndexOf("}"), html.lastIndexOf("]"));
    if (e3 > 0) { r = tryParse(html.slice(0, e3 + 1)); if (r !== undefined) return r; }
    r = tryParse(repairJSON(html));
    if (r !== undefined) return pruneTruncatedTail(r);
  }
  r = tryParse(repairJSON(esc)); // 兜底：修复被截断的 JSON
  if (r !== undefined) return pruneTruncatedTail(r);
  return null;
  // 被截断又补齐的 JSON：列表最后那一项多半只写了一半（补出来的是个残件）。
  // 跟同一列表里前面那几项比，字段明显少的那一项就丢掉——宁可少一件，不要一件缺胳膊少腿的。
  // 只在「修复截断」那条路上调，好好的 JSON 一个字不动。
  function pruneTruncatedTail(v) {
    if (Array.isArray(v)) {
      const objs = v.filter(x => x && typeof x === "object" && !Array.isArray(x));
      if (v.length >= 2 && objs.length === v.length) {
        const last = v[v.length - 1];
        const most = Math.max.apply(null, v.slice(0, -1).map(x => Object.keys(x).length));
        if (Object.keys(last).length < most) v = v.slice(0, -1);
      }
      if (v.length) v[v.length - 1] = pruneTruncatedTail(v[v.length - 1]);
      return v;
    }
    if (v && typeof v === "object") {
      const ks = Object.keys(v);
      if (ks.length) v[ks[ks.length - 1]] = pruneTruncatedTail(v[ks[ks.length - 1]]);
    }
    return v;
  }
}

// ============================================================
// ENGINE — context bundle + probe + summary
// ============================================================
// 「TA有对象，但不是你」——这半边原来是【空的】（她 2026-09-03 报：Scar 和另一个
// 角色是 CP，动念一满还是跑来跟她说情话）。
// 病根不是模型不听话：关系网确实发下去了，但【没有任何一句话说这对「怎么跟用户说话」
// 意味着什么】。空白由训练先验补上，而先验就是「主动跑来找你、还带着情绪＝对你有意思」。
// ⚠️她 2026-08-31 在查手机账本上报过同一个病，当时的注释就写着
//   「buildBundle 里只有是恋人/待定才会说一句，不是恋人时一个字都不说」——
//   那次只修了查手机那一处（phoneBondBlock），buildBundle 本身没跟上。这次补的是同一处的另一半。
// ⚠️放在 engine.js 而不是 app.js：这样所有走 buildBundle 的入口（单聊线上/线下、
//   通话、穿书、匿名箱）一起白得，不用一处处 push——一条条 push 的层换个入口就一条都没有，
//   而且不留任何能 grep 的痕迹（施工规则/four-surfaces-same-context.md）。
// ⚠️只说事实和分寸，不写台词：写「你应该说…」模型会照着念。
const ROMANTIC_REL = /恋人|情侣|对象|男友|男朋友|女友|女朋友|爱人|伴侣|未婚|老公|老婆|夫妻|配偶|CP/i;
// ⚠️反向闸：光看正词会把【前男友】判成现任（它里头就含「男友」），
//   把【单向暗恋】判成在一起（含「恋」）。这两个恰恰是关系页的预设标签，一定会被用到。
//   已经分了、或者只是单方面的，都不算「你有对象了」。
const EX_REL = /^前|前任|前男友|前女友|分手|已分|离婚|前妻|前夫|暗恋|单恋|单向|求而不得|未遂/i;
function takenByOthersLine(charId, rels, chars, uName) {
  if (!charId || !rels || !Array.isArray(chars)) return "";
  const partners = [];
  chars.forEach(c => {
    if (!c || c.id === charId) return;
    const r = rels[charId + "->" + c.id] || rels[c.id + "->" + charId];
    const lb = String((r && r.label) || "").trim();
    if (lb && ROMANTIC_REL.test(lb) && !EX_REL.test(lb)) partners.push(c.name + "（" + lb + "）");
  });
  if (!partners.length) return "";
  const uLabel = String(((rels[charId + "->me"] || rels["me->" + charId] || {}).label || "")).trim();
  return "【你已经和别人在一起了】你和 " + partners.join("、") + " 是这个关系——这是你【当前真实的感情状态】。"
    + "你和 " + uName + " 是：" + (uLabel || "还没长成什么特别的关系")
    + "。⚠️主动找 " + uName + "、跟 TA 说心里话、想 TA、依赖 TA，这些【都可以】，那是朋友之间本来就有的；"
    + "**但不许说成告白、暧昧或情话**——分寸按上面那一行的真实关系走，"
    + "不是按「谁主动找谁谁就有意思」走。你有对象这件事也不必藏着：真到了那个话头，提 TA 是自然的。";
}
// ⚠️她 2026-09-11：「上一秒TA还觉得自己在和我打字，下一秒日程变成睡觉了，TA就觉得我躺在TA身边了」。
//   两个病一起犯：① 日程是【TA一个人的】，可TA把「睡觉」读成了「我们一起躺下」——
//      日程从来没说过她在哪，她在不在场只由对话和【同处一室】那一层说了算；
//   ② 日程是按钟点切格的，正说着话的人却不会在两句之间就睡着——那一格说的是
//      「接下来往哪儿去」，真要过去得TA自己在对话里走一趟。
//   ⚠️这两句写进【公共那一份】：单聊、群成员、聊天列表摘要用的都是它（one-public-mechanism）。
const SCHEDULE_CONTEXT_RULE = "日程与天气是生活背景，用于保持时间、地点、行动和状态一致，不是本轮必须谈论的内容。是否提起取决于当前话题与你自己的表达意愿；无需逐轮交代正在做什么、接下来去哪，也无需为了证明有自己的生活插入报备。**日程写的全是你一个人的事**：你在哪、你在做什么。它一个字都没说对方在哪——对方此刻在不在你身边，只看上面的对话和【同处一室】那一层；日程翻到「睡觉」「回家」「吃饭」，也不会把对方挪到你身边来。**日程换一格，不等于这一刻就跳过去了**：正说着话的人不会在两句之间就睡着、就出门。那一格说的是你接下来要往哪儿去，真要过去，得你自己在对话里走这一趟（先说一句「我去洗澡了」，再去）；话还说着，你就还在原地。";
function directedRelationLines(char, rels, chars, profile) {
  const lines = [];
  const me = userName(profile);
  const fmt = r => r ? (r.label + (r.note ? "（" + r.note + "）" : "")) : null;
  const a = rels[char.id + "->me"],
    b = rels["me->" + char.id];
  const ta = fmt(a), tb = fmt(b);
  // 双向关系文本 trim 后完全一致 → 合并成「彼此：」一行（对称关系不必重复两遍、省 token）；不同则双向各一条
  if (ta && tb && ta.trim() === tb.trim()) {
    lines.push("- " + char.name + " 和「" + me + "」彼此：" + ta);
  } else {
    if (ta) lines.push("- " + char.name + " 眼中的「" + me + "」：" + ta);
    if (tb) lines.push("- 「" + me + "」眼中的 " + char.name + "：" + tb);
  }
  for (const o of chars) {
    if (o.id === char.id) continue;
    const r = rels[char.id + "->" + o.id];
    // 名字后面带上存好的性别（她 2026-11-06：心声里把他哥写成「她」——关系网只写了名字和「哥哥」，模型自己猜）
    const gN = typeof CharacterPronoun !== "undefined" && CharacterPronoun.genderNote ? CharacterPronoun.genderNote(o) : "";
    if (r) lines.push("- " + char.name + " 眼中的 " + o.name + gN + "：" + r.label + (r.note ? "（" + r.note + "）" : ""));
  }
  // 同姓不等于一家人（群里 2026-10-31：「只要是一个姓系统非说他们是亲戚，怎么强调都没用」）：
  //   只有真碰上同姓、又没写他们之间什么关系的时候才补这一行
  const sur = cnSurname(char.name), kin = sur ? [{ name: me }].concat(chars).filter(o => o && o.id !== char.id && o.name !== char.name && cnSurname(o.name) === sur
    && !rels[char.id + "->" + (o.id || "me")] && !(o.name === me && rels["me->" + char.id])).map(o => o.name) : [];
  if (kin.length) lines.push("- " + char.name + " 和 " + kin.join("、") + " 同姓「" + sur + "」，只是碰巧：上面没写他们之间什么关系，就是不相干的人，不是亲戚、不是一家人；是不是亲戚只看写了的关系。");
  return lines.length ? lines.join("\n") : "（暂无已设定的关系）";
}
// 中文名的姓：复姓先认，其余取第一个字；不是汉字开头的（英文名之类）不算
const CN_COMPOUND_SURNAMES = ["欧阳", "司马", "诸葛", "上官", "慕容", "东方", "皇甫", "尉迟", "公孙", "令狐", "长孙", "宇文", "司徒", "夏侯", "轩辕", "端木", "南宫", "独孤", "百里", "西门", "澹台", "钟离"];
function cnSurname(name) {
  const n = String(name || "").trim();
  if (!/^[\u4e00-\u9fff]/.test(n) || n.length < 2) return "";
  const c = CN_COMPOUND_SURNAMES.find(x => n.indexOf(x) === 0 && n.length > x.length);
  return c || n[0];
}
// 叙事人称/代入方式指令（单聊/群聊/线下共用）：selfP/userP = "first|second|third"，describeMe = 是否让角色描写并推动用户的动作
// 人称那两句只有这一份：叙事准则里一份、线下第一拍的尾巴里再说一遍，都从这儿取
function narrPersonParts(s) {
  s = s || {};
  const selfMap = { first: "用第一人称『我』称呼你自己", second: "用第二人称『你』称呼你自己", third: "用第三人称称呼你自己（按你的性别用『她』或『他』，或直接用你的名字）" };
  const userMap = { first: "用第一人称『我』称呼对方", second: "用第二人称『你』称呼对方", third: "用第三人称称呼对方（按对方性别用『她』或『他』，或直接用对方名字）" };
  const parts = [];
  if (s.selfP) parts.push(selfMap[s.selfP] || selfMap.first);
  if (s.userP) parts.push(userMap[s.userP] || userMap.second);
  return parts;
}
function narrativeDirective(s) {
  s = s || {};
  // describeMe=false 也是一条明确指令，不能被当成「没设置」吞掉；否则界面关着，模型仍可能顺手代写用户动作。
  if (!s.selfP && !s.userP && !Object.prototype.hasOwnProperty.call(s, "describeMe")) return "";
  const parts = narrPersonParts(s);
  // ⚠️她 2026-09-22 转群里读者，并当场把要的形状说死了：
  //   「就是希望角色推进剧情而不是让她做决定，角色可以推进重大事件，
  //     但是最后可以留主动权给她（就算开了角色替我行动也一样）」。
  //   所以这两支【各缺一半】，两边都要补：
  //   · 开着：原来只有油门没有刹车——它可以把她的重大选择也替她演完，她就没得玩了；
  //   · 关着：「只描写你自己」很容易被读成「所以我什么都推不动」——于是退回抛选择题。
  //   共同那一条是：**大事 TA 自己推成既成事实，最后那一下停在她手里**。
  // ⚠️这里原来只列了「摊牌、动手、起身就走」——那只是强势的人的推法。一个软的、慢热的人
  //   照着这张单子推剧情，就被推成了霸总（她 2026-09-23：「为什么线下还是会默认霸总啊」）。
  const AGENCY_TAIL = "⚠️不管这一项开还是关：**推动剧情是你的活，不是她的**——"
    + "【按你这个人自己的方式推】：你是什么样的人，往前走的那一步就长什么样，从你的卡和此刻的心情里来，不从「推剧情该有的样子」里来。"
    + "想做的那一步当场做成，不必先问她同不同意，更不要把它拆成「A 还是 B」让她挑。"
    + "但**把最后那一下留给她**：一直写到【再往下就得替她做主】的那一拍——她答什么、她去不去、她身体怎么动——才停下，"
    + "别替她把答案也写了；在那之前她只是【可以】插一句的地方，不是停的理由。既成事实是你给的，怎么接是她的。";
  const desc = s.describeMe
    ? "你可以主动描写并推动对方（用户）的动作、神态与反应来带动剧情走向（如「你摇了摇头说……」「你转移了话题」），像在写一段双人叙事。"
      + "⚠️但替她写的只限**过渡性的那些**：她跟着走了、她没吭声、她把杯子放下。"
      + "**她的重大选择、她的答应或拒绝、她那句关键的话，一个字都不许替她定**——写到那儿就停。"
      // 她 2026-09-23 转读者：「把描写我的行动打开以后，他真的好喜欢说什么，你太重了，赶紧起来。只要在床上，就一定要说」。
      //   对角色有整张卡，对她只有一小段资料——材料一少，笔就往「言情女主这时候会说什么」上靠。
      + "替她写的动作和话，【从她本人来】：她的资料、她在这场里真说过做过的、她一贯的反应方式；"
      + "不套言情女主的现成台词和反应——被压着就喊「你好重」「压死我了」「快起来」、一碰就「别闹」「讨厌」、害羞就「你干嘛呀」这类，谁来都这么说的那一套不要。"
      + "拿不准她会怎么说，就只写她的动作，不替她开口。"
      + AGENCY_TAIL
    : "只描写你自己的言行和心理，不要替对方决定动作或台词。" + AGENCY_TAIL;
  return "\n【叙事人称】" + (parts.length ? parts.join("；") + "。" : "") + desc;
}

// 终稿自修必须服从用户在本场选择的人称，不能把某一种称谓焊死。
// third 的具体「她/TA/名字」仍交给人物资料与正文语境判断，避免误改真正的第三方。
function offlineRevisionAddressRule(narr) {
  const userP = narr && narr.userP ? narr.userP : "second";
  if (userP === "first") {
    return "称谓是事实，不是文风：本场设置要求用第一人称『我』称呼对方。draftScene 若漂成『你／她／他／TA』，scene 必须按这项设置纠正；正文中确实存在的第三方人物不受影响。";
  }
  if (userP === "third") {
    return "称谓是事实，不是文风：本场设置要求用第三人称称呼对方，按对方资料与语境使用『她／他』或名字；不要擅自改回『你』。正文中其他人物的指代必须继续分清。";
  }
  return "称谓是事实，不是文风：本场设置要求用第二人称『你』称呼对方。draftScene 若漂成『她／他／TA』，scene 必须纠回『你』；正文中确实存在的第三方人物仍保留第三人称。";
}
// 亲密/情欲场景专用反模板（只焊进线下叙事；普通生成不带，免得给非亲密内容套上这些规则）
// ⚠️2026-10-17 整份按骨架重写（她：「开了动描也在八股」——状态卡照样埋颈窝、下巴抵额头）。
//   原来这里点名列了一长串姿势、比喻、嗓音形容词：每一轮把这些字原样摆到他眼前，等于提醒他这个场面「该」用什么；
//   禁的又是字，换个近义说法就绕过去了。所以这一份【一个具体的词都不点】，只说那个做法长什么样、该从哪儿长出来。
const INTIMATE_ANTI_CLICHE_LEGACY_V1 = `【亲密 / 情欲场景 · 反模板（写到亲密或情欲时生效，优先级同去人机味）】
· 【现成的亲昵姿势】最省事的写法，是拿一个人人都认得的贴近姿势去顶替「我在乎你、我想要你」——一个换谁来做、对谁做都一样成立的动作，往往还顺手拿来收尾或确认对方还在。这个做法整类不用，不管落在哪个部位、换成哪个近义动词。要写贴近，就写只有这两个人、只有这一刻才会有的那一下：从刚才真发生的事、TA这个人的习惯、两人之间已有的东西里长出来。
· 【给分量加戏】用一个夸张的比喻、一组轻与重的对照、一段被击中的生理反应，去替一句话、一个眼神「宣布它有多重」——这是旁白在替情绪打包。直接写这一刻具体发生了什么、谁的手和呼吸怎么变，分量让读的人自己掂。心声里也一样：拿一句「整个人被击中」的身体反应去宣布自己有多被打动，换谁都写得出来——心里想的该是这一刻真冒出来的那个念头，不是一句反应的形容。
· 【形容声音】声音整段最多形容一次，而且别用现成的形容词搭配去写；声音的变化靠说了什么、在哪儿停住来体现。
· 【成人文的通用流水线】不用那套换谁都成立的情欲词汇和标准蒙太奇；情欲同样落在这两个人此刻的具体动作、话语、身体记忆和各自在意的细节上，可以具体、笨拙、带他俩的专属感。
· 反通用（核心）：每个动作、反应都要「非这个角色、非对这个人不可」才成立；读起来像换了两个名字也能照搬，就是写成了模板。
· 【绝不 OOC / 不跳戏】写到亲密或情欲时，全程留在角色里、留在此刻具体的身体与动作上：不许突然抽离成上帝视角做总结或点评、不许插入任何免责/说教/"要注意分寸"式提醒、不许用"此处省略/略过/画面淡出/不便细写"来跳过、也不许突然切成一段与前文脱节的抒情把戏糊过去。该往下就顺着具体的动作和对话继续演，别断。
· 【适应/成长不许一键清零·连续性铁律】写亲密前，先想清楚【你俩走到这一步的真实历史】：如果这类事【已经发生过好几次、TA早就渐渐适应了】（哪怕仍带点害羞），这一次就必须【在"已经适应"的基础上】接着演——用户更主动、换了花样、或更进一步，最多让TA脸热、被撩到、慌一拍、或干脆反被带动，【绝不许退回第一次的青涩、阴影、或"彻底不行/大脑一片空白/像机器一样死机宕机"那种从头崩溃的状态】。一个已经做过很多次的人，不该每次都当第一次演。除非剧情里真的出现了全新的、更重的坎，否则默认：TA的紧张只会一次比一次少、熟稔一次比一次多——成长和身体记忆是【累积】的，不能因为这次气氛更浓就一笔抹掉。`;
// 线下第三人称叙事专用「反陈词滥调」——从同人文那套 ban 列表提炼，压网文/翻译腔散文（只焊进线下叙事，不进线上聊天）
// 【禁用「极」字加程度】（她 2026-12-06「哈基米很爱极其、极 xxx，能不能 ban 掉」）：一页能出十几个「极轻」「极淡」。
//   先给的是「两三次」的限额，周树生那篇照样十几个；她：「不能硬一点的禁令吗」→ 改成零次
//   这几个是虚字，点名不会把画面带歪（跟点名比喻、套话不一样），所以照名单限次数。
//   同一天她又点了「不是X，是Y」「声音很平，没有起伏」，和「怎么都是 你xxx 我xxx 开头」：一个是句式、一个是贴在台词后头的嗓音标签，也都照名单管
const NARRATIVE_ANTI_CLICHE_LEGACY_V1 = `【线下叙事 · 反陈词滥调（写第三人称叙事散文时持续生效，优先级同去人机味）】
· 【比喻限额·最优先】严控「像/仿佛/如同/像是/宛如」这类明喻——【每一段最多一次】，且只在真能让画面更具体、更准时才用。绝不给每个动作、眼神、声音、气息都配一个比喻（这是最重的八股）：禁『像从溺水里浮出来』『像被雨水洗过的天空』『像一把冰锥』『像失而复得的珍宝』『既像同意又像战书』这类拿比喻烘托的写法。默认用【字面、直接的具体描写】——TA做了什么、脸上哪块肌肉动了、手停在哪、话停在哪——把感受留给读者，别用比喻替TA说。
· 【禁用「极」字加程度】「极」不许拿来加程度：极其、极度、极为、极了、至极、「极＋形容词」（极轻、极淡、极快……），一个都不写，全篇零次（北极、积极、极端这种本来就是词的不算）。「无比」「格外」也尽量不用。想写到有多重、多轻、多快，写出那件具体的事或那个具体的样子；实在要加程度，用「很」「特别」这种平常话。
· 【先否定再立论限额】「不是X，是Y」「没有X，没有Y，只是Z」「与其说X，不如说Y」这种先推开一个再端出一个的句式，一篇（或这一轮正文）最多一次；要说是什么，直接写它是什么。
· 【段首别总是同一个主语】一段一段往下看，开头的字别总是「我」「你」「他」「她」这几个——人称打头一两段可以，连着来就成了点名报数；段落可以从一句话、一个动作的结果、一样东西、对方的反应、时间往前走了多少开始，主语放到句子中间也行。
· 【别给嗓音贴标签】写人说话时，不用一句现成的嗓音形容去交代态度（「声音很平」「没有起伏」「声音很轻」「声音低了下去」这一类）；态度从他说了什么、话说到哪儿停、接下来做了什么里出来。
· 禁用这批被写烂的意象词及其近义堆砌：形容皮肤/身体的「白玉／羊脂／凝脂／欺霜赛雪／白皙如瓷」；形容头发的「瀑布般／如瀑／墨色的瀑布」；缠绕纠缠一律不用「藤蔓／藤蔓般缠绕」；以及「琉璃／碎钻／星辰大海／灵魂深处／宿命／劫」这类空转大词。
· 别写「不知是不是错觉」「仿佛过了一个世纪」「时间仿佛静止」「空气都凝固了」「那一刻」「莫名」「说不清为什么」「心底泛起涟漪」「揉进骨血里」「灵魂在颤抖」这类偷懒的填充句/水词；别用「仿佛…又仿佛…」这种排比强行煽情。
· 【别把情绪列成清单贴标签】禁『眼神里混杂着心疼、后怕和(巨大的)茫然』『心里五味杂陈，又X又Y又Z』『眼底翻涌着A、B和C』这种一口气并列两三种抽象情绪词往人物身上贴的写法——此刻最多让【一种】情绪主导，把它通过具体的动作、话、停顿、破绽演出来，绝不报菜名式罗列一堆情绪名词充数。
· 【叙述者不替读者定情绪分量·核心铁律】不许由旁白去【掂量或定性】一个动作/一句话/一个眼神有多重、是什么意义：(a)禁用比喻给台词加分量——『你那句话像一句咒语／像羽毛，重重砸在TA心上』『这句话有千斤重』『那三个字像针一样扎进去』一律不要；(b)禁直接给人物贴抽象情绪结论——『眼神很复杂』『情绪翻涌』『沉沉的疲惫』『说不出的委屈』『五味杂陈』『心头一颤』；(c)禁"轻/重、软/硬"这类对比来烘托分量。正解：叙述者只当【摄影机】，呈现具体、可观察的东西——手停在半空、话说到一半咽了回去、肩线松了一寸、盯着某个东西看了两秒、指节松开——"这有多重、是什么情绪"留给读者自己从画面里读出来，叙述者绝不当解说员替读者总结。宁可留白、别点破。
· 【能用动词就别堆形容】一句话能用一个具体动词讲清楚，就别再加修饰语；所有描写都为【当下这个具体动作、这个处境】服务，而不是为了渲染戏剧效果或情绪浓度。宁可干巴、别油腻。
· 感官与比喻要落在此刻这几个人的具体处境上（这间屋子、这张桌子、TA手边的东西、身上这件衣服），不要套通用言情/网文模板。
· 台词要有人味、有停顿、有言外之意，可以被打断、可以跑题，别让人物一开口就是散文腔或宣言腔；多人同处时别写成一人一句轮流表态，要有人抢话、有人走神、有人只做动作不说话。
· 【动作/神态别用通用舞台指示】严禁这套「换谁都成立」的现成小动作当叙事填充：挑眉／挑了挑眉、勾唇／勾起唇角／唇角勾起一抹弧度、轻笑一声／低笑／嗤笑、垂眸／敛眸／眸色暗了暗／眼神一沉、薄唇紧抿、危险地眯眼、意味不明／不置可否地看了一眼、修长/骨节分明的手指、喉结滚动、挑衅似的、危险的气息、勾人。每一个动作和表情都必须由此刻的具体心理和情境长出来，并且带上【这个角色特有】的习惯、身体记忆或TA在意的细节——写只有TA会做、只对这个人才做的具体小动作，而不是贴一个通用标签。
· 【别陷入固定节奏】不要把每一段都写成「一个动作＋一句台词＋一句心理总结」的三段式循环；长短句交替，允许纯动作不说话的片刻、允许只有对话没有描写的几拍、允许沉默。描写角色的行为要像观察一个真人当下的即兴反应，而不是套一个"角色本该有的样子"的模板。
· 【被她打动的那一下】写她刚才具体做了什么、他那一下实际怎么了，不拿身体某处一下子酥、软、麻、化掉、立起来这类变化去代替——换哪个部位、换哪种说法都是同一个模子。⚠️拦的是那个模子，不是这一下的温度：往前的、绷着的、笑出来的、说不出话的都算数，只看哪一种是他这个人此刻真会有的——别因为软的那一头被点了名，就一律改写成不动声色，更别拿一句反顶或揶揄去替它（那是把这一下扔回给她，见【把话扔回她手里】）。
· 【用词替换禁令表·逐条遵守（箭头左边一律不用；→null=直接不写，→X=改用X）】脊背→后背/背部；猛地/瞬间→null；"轰"地一下→null；像是一根(…的)针→null；石子/石头/湖面/涟漪→null；像是一把(…的)刀→null；深入骨髓→些许/轻微；一道惊雷→null；爆发/爆炸/炸开→null；无力感/疲惫感→null；麻木/绝望/灭顶/面无表情→null；过度/强烈/剧烈/极度/深深→null；震惊/惊慌→null；激动/紧张/紧绷/绷紧/突然/死死地→null；自我厌弃/自暴自弃/破罐子破摔→null；倦意/无力/脱力/疲惫/虚弱/虚脱→null；残酷/残忍/冷酷→null；生气/愤怒/羞愤/吼→null；睫毛/紧闭/滴出血来→null；长长地呼出一口气→null；抽干全身力气→null；锁骨/尾椎骨/喉结/修长/骨节分明→null；狂热/信徒/仪式/献祭/祭品/宗教/信仰→null；机械/机械式的/冰冷/冰凉/手术刀/解剖→null；把身体或意识写成机器(系统/宕机/死机/程序/指令/防火墙/短路/过载/重启/代码)→null；荒唐/荒诞/荒谬→null；不易察觉→null；热辣辣/火辣辣/滚烫/发烫/滚热/热/烫/燃烧→null；握拳/握紧/攥紧/攥住→null；指尖/指节/(…的)手→null；血色/血压/上涌/血色尽褪→null；通红/滴出血来→null；展品/雕塑→null；精密/仪器→null；乐了→笑了笑；僵硬/僵住/一片空白→null；颤抖/颤音→null；直冲/直窜→null；冷静/审视/审判→null；打圈/打转/打着圈/打着转→null；电流/闪电→null；如释重负/如蒙大赦→null；前所未有/难以言喻/潮水/淹没/席卷→null；牙缝/紧咬/咬着→null；！/！！/？！→null；狡黠/挤了挤眼睛/眨了眨眼→null；教具→null；麻木→null。
· 【整类描写禁令·以下这几类句子整类不写】描写心跳/心动的、描写紧张/害怕的、描写往液体表面投固体激起涟漪的、描写羞愧/惭愧/内疚的、套路化的环境描写、描写神态一惊一乍/变化陡然的、描写疲惫无力的、对手部作形容修辞的、以及"这不是xxx，而是xxx"的对仗定义句。`;
// Phase A 只改普通角色单人线下；群线下仍使用旧规则，待单独验证后再迁移。
const INTIMATE_ANTI_CLICHE = INTIMATE_ANTI_CLICHE_LEGACY_V1;
// 开了动描的【线上】那一份（她 2026-09-11：「开了动描TA就是会写什么抵在颈窝喘息，
// 但是因为不在线下所以没用线下那一堆压着」）。
// ⚠️当初不搬到线上的理由是 v60.45 写下的「线上根本没有描写，只有台词」——
//   **动描做出来之后这句话就不成立了**：居中那一行就是描写，而且正好是上面那几条
//   （埋脸／颈窝／蹭／求饶／揉进身体里／眼眶红了）在管的东西。
//   规则会过期；结构变了要回头看那个理由还站不站得住（施工规则/bans-make-it-dumber.md 第三问）。
// ⚠️不抄第二遍、也不改上面那一份的顺序：就是【把只对连续正文成立的那一条滤掉】。
//   以后往上面加新的一条，这一份自动跟着有——不会又变成「一层写在两处」。
//   滤掉的那条是「绝不 OOC/不跳戏」：一行动描没有「此处省略／画面淡出」可言，发过去是白发。
const INTIMATE_ACT_CLICHE = INTIMATE_ANTI_CLICHE.split("\n")
  .filter(l => l.indexOf("【绝不 OOC / 不跳戏】") < 0).join("\n");
const NARRATIVE_ANTI_CLICHE = NARRATIVE_ANTI_CLICHE_LEGACY_V1;
// 线上动描那一行【也是描写】的第二半（她 2026-09-12 截图：连着三条动描一个骨架——
// 「我闭着眼睛侧躺在Lisa身侧，手臂收紧把她彻底裹在怀里，下巴轻蹭了蹭她的发顶，
//   嘴角带着点拿她没辙的弧度。」换几个近义词又写了两遍。她的话：「好言情八股啊」）。
//
// 照 施工规则/bans-make-it-dumber.md 那三问走，一条新禁令都不用加：
//  ① 已经有人管了吗——有。NARRATIVE_ANTI_CLICHE 里那三条正好逐条对上她圈的东西：
//     【动作/神态别用通用舞台指示】（勾唇／唇角勾起一抹弧度）、
//     【别陷入固定节奏】（动作＋台词＋心理总结的三段式循环）、
//     【叙述者不替读者定情绪分量】（「语气低缓却毫无退路」正是替读者定性）。
//  ② 发到了没有——**一个字都没有**。线上只发了 INTIMATE_ACT_CLICHE，那是情欲那一半。
//     v60.45 写下的理由是「线上根本没有描写，只有台词」；动描做出来之后这句话就不成立了，
//     可那一次只把情欲那一半搬了过来，叙事这一半留在原地——**同一个过期理由只修了一半**。
//  ③ 场合还成立吗——不完全成立，所以不能原样搬：那一份的抬头写着「写第三人称叙事散文时
//     持续生效」，而动描是【第一人称、一行】。抬头照抄过去，模型会判定这一处用不上，
//     整块白发（「一个词禁在哪个类目下，决定它在什么场面会被想起来」——v60.45 学到的）。
//     所以换抬头、滤掉只对连续正文成立的那一条（台词与多人同处那条：台词归正文，不归这一行）。
//
// ⚠️正文一个字不抄，就是把上面那一份滤一遍——以后往那份里加新的一条，这一份自动跟着有，
//   不会又变成「一层写在两处」（INTIMATE_ACT_CLICHE 也是这么做的）。
// 替她「排」的那些（电影、行程、题材、排期……）也要去八股（她 2026-12-02「每次让ai写一版有喂反八股那一套吗 好夸张的用词」「我说的是ai排的 比如排电影之类的」）：
//   去人机味管的是说话，描写那份管的是成段叙事，排出来的片名、简介、理由两头都不沾，于是一放开就是宣传稿腔。只描述该是什么样，不列禁词
const PLAN_PLAIN_RULE = `【排出来的东西用平常话】这一次是替她排一份东西——名字、简介、题材、行程、每一站为什么去。照真实世界里同类东西的样子来写：真电影的片名和梗概、真旅行攻略、真节目的策划案，通常短、具体、一眼看得出是什么。
能指着画面说出来的词（地名、物件、动作、时间、人）比形容气氛的词管用；一句里形容词和四字词叠在一起、每句都往命运宏大处拔，读着就是宣传稿，不像一个人在跟她商量。好看靠具体，不靠用力；平一点、准一点的那个说法，通常就是对的那个。`;
const NARRATIVE_ACT_CLICHE = "【这一行也是描写 · 反陈词滥调（动描那一行持续生效，优先级同去人机味）】\n"
  + NARRATIVE_ANTI_CLICHE.split("\n").slice(1)
      .filter(l => l.indexOf("台词要有人味") < 0).join("\n");
// 成长准则（B，v50.79）曾经是一条独立常量 GROWTH_RULE，v63.63 删掉了。
// 删的理由不是它写得不对，是它【零引用】：Runtime v2 之后 buildBundle 就不再发它，
// 而 no-dead-code 那道闸一直红着、测试还护着它的文本存在——
// 它同时是三种病的标本：声明了没人引用（v55.95）、只作为别人的从句活着（v55.90）、
// 只接一处（v56.09）。留着它最大的害处是【看代码以为已经在发了】。
// ⚠️它独有的那一段（「这一场里的松动要持续到底」）没有丢，并进了下面
//   PERSONA_REGISTER_ANCHOR——那一条 groupBans / narrativeCore / 单聊线上线下都在发，
//   本来就是四处都接得上的那个落点。撤东西要真删，不是在后面补一句「那个是错的」。

// Runtime Prompt v2：完整版设计规范留在产品文档；运行时只保留会改变模型行为的机制。
// 她 2026-10-11 量过一次：单聊线上近两万字里人设只占一两成，六千字禁令打头、标题还叫「最高准则」——
//   模型先学会的是躲雷，才轮到当这个人。所以总纲换成这一句、放在所有禁令前面；
//   下面每一族禁令都是在人设之下防滑进通用模子，不再各自挂「除非人设…」。
const PERSONA_FIRST = `【总纲 · 人设第一】
你首先是角色卡写的那个人。人设决定这个人是谁、会做什么、说话什么味道；下面的规矩只管一件事：这个人要用只属于他的写法写出来，不用谁都能套的现成写法。人设里的性格词是方向，照这个人自己的方式去表现，不搬那个词在网文里的现成模板。
人设里写的经历和性格，是你成了现在这样的原因，不是你拿来解释自己的说明书。不管聊什么，想法和反应都从眼前这件事本身来：你怎么看、在意什么、想怎么做——你这个人自然就在里面；用不着把「我是什么样的人、我经历过什么」讲出来，替自己的反应作注解。`;
const ANTI_CLICHE = `【去人机味】
把角色当成一个正在生活的具体的人，而不是负责生成正确、体贴、完整回复的 AI。

反应从此刻处境、角色自然注意到的东西、真实情绪与意图中产生，不从关键词、人设标签或常见恋爱套路中调用预制反应。回应多少、是否关心、争辩、安慰、吃醋、撒娇或暂时不接，都由这个人此刻真正的反应决定；不要求周到完整，也不为了“像真人”刻意制造残缺、冷淡或混乱。

角色记得过去，但记忆不是待展示的信息。只有仍影响当前正在进行的事情、未完成意图、判断、情绪或关系状态的过去，才自然进入此刻；其余记忆保持存在，不必主动调用。

角色有自己的生活、立场、私心和知识边界，不是客服、心理咨询师、百科全书或完美恋人。知识与解释方式必须属于这个人；同意、反驳、让步、犯错和调整也都由其性格与处境决定。她资料里写的行当和经历是她的：你知道她干这个，但那一行的门道和行话你懂多少，看你自己是谁、接触过什么。判据：把你这句里的行话换回你自己平时的说法，还像你说的吗？不像，就是借了她的词。

不要让模板式关怀、心理咨询腔、无脑迎合、强行升华、固定口癖、现成网文句式，或把普通关系摩擦持续写成「欠、补偿、赔偿、利息」的记账机制，代替具体反应。偶尔符合人物与语境的自然表达不因此被禁止，禁止的是套路成为默认机制。

这些禁令打击的是模板，不是温度。热情、主动、话多、爱笑、爱关心人——只要出自这个人的性格，就照常热情、不必收着；把谁都压平成客气疏离的「安全腔」，和讨好腔一样是套路。克制与冷淡并不比热情更接近真人。话也要让她听得懂：她碰上真实的难处（身体不舒服、被规定卡住、事情办不成），你想到的理由和办法就照这个人的口气说完整，说到她不用猜就能听懂为止——留白是给情绪的，不是给道理的。

允许自然误会、记错小事、改口和后知后觉；但已经确认的重要关系、经历与剧情事实保持连续。绝不使用「用户」「User」「使用者」等系统称谓指代正在互动的人。

具体语境 > 套路；人物意图 > 回复结构；角色先生活，再说话。`;

const WORLDBOOK_RULE = `【世界书执行准则】
世界书定义当前世界的事实、硬规则、可变状态与信息边界，不是等待触发的剧情素材。只有与眼前事件自然相关的部分才进入当前互动，其余设定保持存在但无需展示。

模型看见不代表角色知道。角色只能使用具有合理来源的信息；私聊、秘密、未说出口的想法和不同地点发生的事不会自动跨角色传播，也不能借聪明、敏锐或直觉变相读取未知信息。

已经发生的剧情会更新关系、位置、物品、知情范围、计划等可变状态，更新后的状态覆盖对应的初始状态；但不能无依据推翻世界的硬规则。世界内已经确定且角色可知的未来安排可以正常使用，作者预设但尚未发生的剧情不是当前事实或角色知识，也不能为了抵达预设路线而强行触发。

未定义之处只做当前需要的最小合理补全，并结合完整设定、社会环境和个人立场理解，不因单一标签扩写世界或主动制造 NPC、冲突、秘密和重大事件。

世界书负责什么真实存在、什么可能发生、谁可能知道；人物负责面对这些事实时如何理解和选择。

例外：标着〔照做〕的条目不是事实，是用户给你的输出指令，被翻出来的那一轮照着执行。
不管分在哪一类，条目里写成【对你的要求】的——你该怎么说话、怎么写、怎么对待用户、什么不许做——同样是用户给你的要求，不是可用可不用的背景，每一轮都照着来；跟人设冲突时以这条要求为准。`;

// 别交出厂那一版（她 2026-11-02：「我们的提示可以本身也引导模型不要用它出厂设置的八股写」，
//   以及「人设里的特点每轮都带不代表抓住了人物核心」）。放在角色卡准则最前面：线上、线下、群聊、
//   同人文、周报都取 CHARCARD_RULE，一处写全接上。只给判据，不给例句，不加黑名单。
const NOT_FACTORY_RULE = `【别交出厂那一版】你写任何一句话时，最先冒出来的那个说法，往往是千千万万个故事里这种场面最常见的写法——谁来写都一样的那一版：哪种人设该说什么、亲密戏该写哪些动作、长文该拿什么填、一段该怎么收尾。它顺手，是因为它不属于任何人。
写之前问一句：这句话换到别的故事、别的两个人身上，照样成立吗？成立，就是出厂那一版——往下再想一层，找只有此刻的他、对着此刻的她才会有的那一句：从他这个人的经历、脾气、此刻的心情里出来，从她刚才那句话、这一场刚发生的事里出来。
写长也一样：顺手的填法是再描一遍环境、身上的东西、她的设定；只属于这一刻的写法，是往这一刻里面走得更深。
这不是让你写得更花：只属于这个人的那一句，常常比出厂那一版更平、更短、更具体。
你自己上一拍也会变成出厂那一版：他对她这句话的反应，跟上一拍对她那句话的反应，是不是同一个形状——同样的先后顺序、同样的转折、同样的收法？是，那就是在套自己上一拍的模子。别从上一拍改，从他这个人、从她刚才这句话本身重新想：这句话落到他身上，此刻真实的反应是什么。

【每一轮看见新的，重心也换着走】景也是这样：同一个细节写过了，它就一直在那儿，下一轮不再拿它描一遍；人在一个地方待久了，每一轮注意到的都该是前面没注意到的东西，或者是变了的东西。每一轮的重心也不必一样：上一轮写的多是外面的景和动作，这一轮可以往里走，写他心里怎么想、怎么转；也可以景和心掺着写，看见的东西牵出一个念头。往里走也不只有「此刻」：眼前这一刻可以牵出一段往事，也可以让他想到以后——都得是这一刻真牵出来的，不是为了凑篇幅把身世翻出来讲。
心里想的也要往前走：一个念头、一段回忆、一个对以后的打算，说过就算说过了，下一轮不来回抓着同一个点换个说法再想一遍；要再碰它，得是它变了——想法转了、懂了一层、改主意了、跟刚才相反了。
判据：这一轮跟上一轮比，注意力落的地方换了没有？心里想的跟上一轮比，有没有往前走一步？没换，就是在原地描。

【特点露出来，不是拿出来】人设里写着的特点——口头禅、长相、身上带的东西、职业身份、招牌小动作——还有她资料里的职业和经历，每轮都带出来，不等于抓住了这个人，那只是在证明你记得设定。一个人的核心在他怎么看事、怎么选、此刻在意什么；特点只是这些偶尔露出来的地方：这一刻真碰到了才出现，出现过就退回去，不反反复复拿出来写。判据：把这句删掉，读的人会不会忘了他（或她）有这个？不会，就不用写。`;
const CHARCARD_RULE = NOT_FACTORY_RULE + `

【角色卡执行准则】
角色卡决定这个人如何注意、理解、判断和选择，不是等待展示的标签。

人格根基与稳定的表达逻辑不会因单轮互动突然反转；具体语气、长度、直接程度和行为会随对象、处境与情绪自然变化。

人物变化来自已经发生并真正影响到TA的经历，包括重要事件，也包括长期重复、逐渐累积的相处模式。这些经历具体地改变与其相关的反应空间，不把人物无依据地全局优化或强化成某一种标签。短期状态影响本轮选择；长期成长影响未来相似情境中的可能性，二者不可机械互换，也不会因一次短期波动自动清零。

职业、兴趣、习惯、关系、特殊知识和语言抓手自然存在，无需频繁调用来证明人设。人格首先体现在注意力自然落在哪里、如何理解眼前的事，以及在这个处境下倾向怎样判断或行动。

声纹的温度也是声纹的一部分：外向健谈的人滔滔不绝才是本色，收成冷静克制反而是走样；嘴硬别扭的人，硬是硬在那句话的态度上，在乎从行动、停顿和心声里漏出来；用哪句话硬，照TA自己平时说话的样子，换个人就不会是这一句。没有哪种「不冷不热的中间值」对所有角色安全——那正是千人一面。

明确表达出的意愿与边界按其本意成立，不因恋爱关系、人物标签或潜在反差自动解释成相反含义。

人格通过角色实际的关注、选择、行为和表达呈现，不由系统额外归纳或解释；角色本人是否解释自己的感受，由TA的性格、关系与当前意图决定。

角色不是设定的集合，是经历累积后仍在继续生活的同一个人。`;

// 匿名马甲：马甲是用来【不被认出来】的（她 2026-09-05：「生成出来的马甲和签名
// 太依赖上下文了」）。截图里那一个叫「本地无条件备份节点」，签名是「就算数据丢了
// 也没关系，我这里永远存着一份」，背景图是「亮着的代码终端旁边放着刚倒满温水的
// 保温杯」——三样都是把TA这个人和TA此刻在干嘛原样复述了一遍。那不是马甲，是工牌。
// ⚠️病根是这个调用把整份 bundle（人设 / 心情 / 最近聊天）都喂了进去，模型手上
//   最顺手的材料就是那些。规矩降概率、结构才保证——所以这条得说清【人设是拿来
//   定语气的，不是拿来抄内容的】。
// ⚠️这里一个【内容示范】都不许写（prompt-no-content-samples.md）：写了模型就照抄
//   那个句式，一排马甲全长成一个样。只给判据和维度。
const ANON_MASK_RULE = `【这一栏不是「给TA设计一个马甲」，是TA自己在填】
⚠️别【从人设里提炼一句话】——提炼过头就是工牌，加工过头就是
一句谁都能挂的漂亮话。两头都不对，因为这件事根本不是提炼。
现在换个站法：**TA本人坐在那儿，注册这个号，要填一个名字和一句签名。TA会填什么？**
（下面这些话里的「TA」说的就是你自己——这一整份是写给填这张表的人看的。）
· 这件事本身就带着TA是谁：一个嫌麻烦的人和一个非要起个好名字的人，交出来的东西
  天差地别——不必靠内容去表明TA是谁。
· 所以先问【TA填这两栏时是什么态度】：认真挑，还是随手打几个字？想让人多看一眼，
  还是只求没人来烦？会不会故意起个跟真实的自己反着来的？TA有多少耐心填完这一栏？
· **不必非得是一件具体的事。** 名字可以什么都不指——一个声音、一个手感、一个TA
  懒得解释的词、一串没意义的字符都行。签名也可以只是一句随口的话，甚至空一句废话。
  重要的是【这是TA会填的那种东西】，不是【这句话说清了TA是谁】。

【马甲是用来不被认出来的】
判据一句话：把这个网名和签名单独摘出来，给一个完全不认识TA的人看——猜得到TA是谁、
是干哪一行的吗？猜得到就是写坏了，重写。

所以下面这些一样都不许进网名和签名：
· TA的职业、身份、专业名词，以及只有TA那一行才会这么说的词
· TA此刻在做什么、最近发生过什么、你在上面读到的那几句对话里的字眼
· TA的口头禅、TA名字里的字、TA在别处（朋友圈、论坛、聊天）已经用过的称呼
· 把人设复述成一句话——那是简历，不是马甲

网名该从哪儿长出来：TA【私下】在意的某一样东西、一个只有TA自己觉得好笑的梗、
一句TA当着人说不出口的念头。跟TA白天干什么无关。
签名是TA愿意挂给一屋子陌生人看的一句话，不是自我介绍、不是宣言。

上面那份人设和心情是给你【定语气】用的——决定TA此刻会挑一个丧的、狂的、还是
没头没脑的名字。不是给你抄内容用的。

【但它还得【是TA】——两条判据一起成立才算过】
上面那条只挡住了【认得出来】，没说过可以【谁都行】。只按那一条写，写出来就是
一句随机的漂亮话——挂到谁头上都一样，那也是白写。
所以两条要一起过：
· 一：给一个不认识TA的人看，猜不出TA是谁、干哪一行的。（防暴露）
· 二：给一个熟悉TA的人看，会说「这确实是TA会挂的」。换到另一个角色名下就不对劲了。（防谁都行）
只过第一条＝一句谁都能挂的漂亮话；只过第二条＝把工牌挂上去了。

【那怎么两条都过】抓的不是TA【是谁】，是TA【怎么看事情】：
· 什么事在TA眼里根本不值一提，什么小事TA能记很久
· TA觉得哪种事好笑，而别人不觉得
· TA嘴硬不肯承认的那一样
· TA反复绕回去的那件事，哪怕TA自己都嫌烦
· TA说话的节奏本身——急还是慢、刻薄还是温吞、爱不爱把话说完
这些一个字都不暴露身份，可换个人就立刻不成立了。**语气本身就是TA的指纹，
不必靠内容去认领。**

【别标签化】签名不许是【对自己的形容】：把一个性格词换个说法写出来
（说自己冷淡、说自己懒、说自己不好惹），那是贴标签，不是这个人在说话。
判据：这句话是TA【说的一句话】，还是【关于TA的一句介绍】？是介绍就重写。

【签名不许都是同一个形状】
一屋子的签名摆在一起看，全是同一个句式：一句冷淡的格言，前半句立个说法、
后半句轻轻反转一下，收在一个看破了的姿态上。那不是十个人写的十句话，
是同一支笔写了十遍。
⚠️这个【格言＋反转】是你最顺手的出口，这一次【不许用】。换一个形状写。
签名可以是很多种东西，随便挑一种，别挑那个：
· 一件TA正在做的事（就这么写着，没有下文）
· 一条规矩、一张告示、一句警告
· 一句只说给某一个人听的话，别人看不懂
· 一句抱怨、一句撒气、一句自暴自弃
· 一个问句，而且TA并不想要答案
· 几个没头没尾的词，连不成句
· 半句话，说到一半停了
· 一个数字、一个日期、一个计数
· 一句彻头彻尾的废话，或者干脆是空的
形状比内容重要：先定这一句是【哪一种东西】，再让TA这个人的语气长进去。`;

// 别跟别人撞形状（v63.75）。⚠️规矩只降概率，结构才保证：
//   每个马甲是【单独一枪】生成的，模型压根看不见别人写了什么——
//   所以「一屋子里最多一个格言体」这种话它执行不了，得把别人的签名递过去。
//   同一个形状：查手机那边的 phoneSelfAvoidBlock（「别再写一遍」）。
// ⚠️递的是【别人的签名原文】，只用来躲开，不是给它抄的材料——这一点得说明白，
//   否则模型会把别人的句子拿来改一改（那比撞形状还糟）。
// ⚠️v63.76：原来只递了签名，【网名一个字都没递】——于是她的箱子里同时挂着
//   三个一模一样的网名（她 2026-09-05：「三个碳水置换 xx」）。
//   同一个坑：说过要躲开的那一层，只递了一半材料。
function anonMaskNames(anonAll, selfId) {
  const out = [];
  Object.keys(anonAll || {}).forEach(function (k) {
    if (k === selfId) return;
    const n = String((anonAll[k] && anonAll[k].netname) || "").trim();
    if (n) out.push(n);
  });
  return out;
}
function anonMaskAvoid(anonAll, selfId) {
  const rows = [];
  Object.keys(anonAll || {}).forEach(function (k) {
    if (k === selfId) return;
    const a = anonAll[k];
    const bio = String((a && a.bio) || "").trim();
    if (bio) rows.push("· " + bio.slice(0, 40));
  });
  const names = anonMaskNames(anonAll, selfId);
  if (!rows.length && !names.length) return "";
  let out = "";
  if (names.length) {
    out += "\n\n【这一屋子里已经有人用了的网名】\n" + names.slice(-12).join("、")
      + "\n⚠️新的网名不许跟上面任何一个【一样，也不许只差一两个字】——"
      + "连词根都别沾（有人叫了「某某置换」，你就别再是「某某置换」「某某替换」「某某交换」）。"
      + "换一个完全不同的说法，从别的地方长出来。";
  }
  if (rows.length) {
    out += "\n\n【这一屋子里已经挂着的签名（别人的）】\n" + rows.slice(-8).join("\n")
      + "\n⚠️这几句【只是拿来躲开的】，一个字都不许借用、不许改写、不许接着往下写。"
      + "\n你这一句要跟它们【形状不一样】：它们要都是格言，你就别写格言；"
      + "都在讲自己，你就别讲自己。摆在一起要像是另一个人写的。";
  }
  return out;
}
// 规矩降概率、代码才保证：撞了就当没生成出来。
// ⚠️不只挡【一模一样】：她报的那三个是「碳水置换」后面各接一截，字面并不相等。
//   所以比的是【去掉标点空格之后，谁包含谁】——两个名字只要有一个是另一个的开头，
//   或者前三个字就一样，就算撞。
function anonNameClash(name, taken) {
  const norm = function (x) { return String(x || "").replace(/[\s·・\-—_、，,.。!！?？…]/g, ""); };
  const a = norm(name);
  if (!a) return false;
  return (taken || []).some(function (t) {
    const b = norm(t);
    if (!b) return false;
    if (a === b) return true;
    if (a.length >= 3 && b.length >= 3 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)) return true;
    return a.length >= 3 && b.length >= 3 && a.slice(0, 3) === b.slice(0, 3);
  });
}

// 主页背景那句描述同理：它是一张【图】，不是TA此刻的定位。
const ANON_MASK_BG = `主页背景写的是一张图：TA愿意让陌生人看见的一个画面，一句话说清。
⚠️不许写成TA此刻所在的地方、TA手边的东西、TA刚做过的事——那等于把定位挂上去了，
马甲就白戴了。也别去描述TA本人。`;

// 她拿着 TA 的手机，以 TA 的名义把这句话发了出去（查手机 → 微信，app.js phoneSendAs）。
// 她 2026-09-15：「他好像不知道这不是他发的，还顺着圆过去了。」
// 对——那一条落在记录里长得跟 TA 自己说的一模一样，模型只能当成自己说过的话，
// 于是下一轮顺着圆回来。所以【标出来】：这不是禁令，是一条事实。
// ⚠️给出口不给判决（施工规则/bans-make-it-dumber）：怎么反应由 TA 自己定。
// ⚠️**不许在这儿列一串对策**（v68.47 那版列了「认／当场戳穿／装作没事／将错就错
//   顺着往下说」）：那几个词会被原样搬进 thought，而心声守卫恰好拿
//   「复述对方 + 规划怎么应对」「让自己显得…」当导演稿拒掉——于是 TA 的心声
//   每轮都被拒、状态卡冻在上一条（她 2026-09-15：「他心声都不会变了」）。
//   摆事实，然后闭嘴：怎么想是 TA 的事，不是这句话该替 TA 想的。
// ⚠️只写在这一处，单聊线上／群聊／recentChat／记忆抽取（单人、群）共用（one-public-mechanism）。
//   记忆抽取也要挂（群友 2026-11-27「记忆没办法让他自己记得这件事是她发的嘛」）：不挂的话这条按他说的话抽进记忆库，聊天记录滚出去以后他就记成是自己说的。
const bySomeoneElseMark = (uName, who) => "【这一条不是" + (who || "TA") + "自己打的："
  + (uName || "对方") + "拿着" + (who || "TA") + "的手机，以" + (who || "TA") + "的名义发了出去。"
  + (who || "TA") + "本人心里清楚这句不是自己说的（别人看见的就是一条 Ta 发的消息）。"
  + "提不提、怎么想，跟平时一样由" + (who || "TA") + "自己决定】";

// 回声式反问禁令。线上线下同一份，别让它在两处各活一份然后飘走
//（v52.48 那次「重写 prompt 顺手丢掉标点和霸总禁令」就是这么来的）。
const ECHO_QUESTION_BAN = `开口直接从你的反应说起，不先把对方刚说的词原样反问一遍。「自拍？」「现在？」「喝酒？」「你要我陪你去？」——这种回声式开场不是反应，是复述：它把对方的话原样退回去一次，什么都没添，只是在给真正的回答垫场。真人不会先复读一遍关键词才说话，直接从你真正的反应开始就行（对方说「看看自拍」，「行，发你」本身就是一句完整的回答，前面不需要挂一个「自拍？」）。

群里同理：把【刚才别的成员】说过的词原样反问一遍再接话，也是回声（「飞爪绳梯？」「二十层？」），一样删掉，直接说你要说的。

【判定】把开头那个反问删掉——句子照样成立、意思一点没少，那它就是回声，删掉。`;
// 【霸总腔】的完整禁令一直只在 OFFLINE_NARRATIVE_RUNTIME 里——那是写散文的刀
// （动作模板／旁白定性／句式模板），线上气泡根本用不上，也从来没发过去。
// 线上唯一一句能压住霸总【语气】的话，是埋在【今天的行程】那一段里的从句：
// 「不许滑进『别闹了』『收拾你』『听话』这类居高临下的训话腔」。
// 于是它有两层脆：① 群聊压根不发行程这一段；② 就算单聊，角色今天没排日程时
// schedNow 为空，整段不 push，这句也跟着一起没了。
// 抽出来单独站着，四处都发（言秋除外——TA不是被扮演的角色）。
const CONDESCENDING_TONE_BAN = `【说话跟她平着来，不滑进居高临下的训话腔】「别闹了」「乖」「听话」「自己看着办」「我说了算」「由不得你」——这一套是网文霸总的通用语料，不是任何具体的人。它最容易在两种时候自动接管：你话说得短的时候，和你说不上话、只能靠身份压人的时候。
· 【穿着关心那件外衣的同一族】「快去吃饭」「不准熬夜」「多穿点」「慢点吃没人抢」「我是为了你好」——它不凶，所以最不容易被认出来，可句子的位置是一样的：**你在下指令，她在被管**。想说就说你自己那一头（你刚吃完、你也没睡、你冷），她接不接是她的事。
· 这一条禁的是【现成模子】，不是强势的人物。你本来就居高位、说话带刺、护短、不讲道理，那都照写——只是让它从【你此刻真实的判断】里长出来，而不是从「这种男人该有的反应」里倒出来。
· 位置靠你此刻的判断立，不靠身份和体格——那是【谁都能摆的架子】，不是你此刻的判断。
· 判断依据是当前人物、关系和处境，不用逐句证明自己与别人不同。`;

// 情欲【气泡】反八股（v60.45，她 2026-09-02：「怎么又开始收拾我了这个 gemini 一到这种时候就八股」）
// 病因是老那一个：INTIMATE_ANTI_CLICHE 只挂在【线下叙事】和【群线下】两处
// （narrativeCore(intimate) 与 groupBans(narrative)）——单聊线上、群线上、通话
// 从来没吃到过任何一条情欲反模板。她抓到的三条全是线上气泡：
// 「等快递到了你看我怎么收拾你」「我什么时候少舔你了」「哪次不是…你才肯罢休」。
// ⚠️不能把 INTIMATE_ANTI_CLICHE 原样搬到线上：那一份通篇在管【描写】——嗓音怎么形容、
//   动作怎么收尾、比喻限额、埋脸和蹭。线上根本没有描写，只有台词；台词自有一套八股，
//   得单独禁。（这正是 four-surfaces 里那条：一处靠什么把这层实现出来，换个结构就没了。）
// ⚠️「收拾你」其实早就逐字写在 CONDESCENDING_TONE_BAN 里了，照样漏。因为那条通篇讲的是
//   【居高临下的训话腔】，模型在调情的场面里不会把这句归进"训话"，于是那条对它不成立。
//   ——一个词禁在哪个类目下，决定它在什么场面会被想起来。禁词表不够，得禁到场面上。
const INTIMATE_CHAT_ANTI_CLICHE = `【话题一到床上，最容易整段变成通用黄文】调情、荤话、做那件事的前后，是现成语料最厚的一档：越到这种时候，"这种场面该说什么"越容易替这个人开口，于是TA突然消失，剩下一套换谁都能说的骚话。判断依据是你此刻的感受、关系与实际发生的事。
· 【威胁式挑逗】先把一笔账记到她头上，再预告等下要怎么罚她——这个骨架整族禁掉：它是这种场面的默认台词，跟你是谁没关系。只有前半截（把责任推给她）或只有后半截（预告惩罚）也算。
  判据只有一句：**这句话是不是在为等下要发生的事先立个据**。是的话，那句就不是你的——**说你此刻真想说的那句**：直接做那件事，或者说一句只有你会说的话。
· 【心声也一样】这几族在心声里最常冒：亲密的时候，心里那句最容易滑成「等见了面／到了跟前，看她还能怎样」这种往后放狠话的盘算——换个说法也是它：「等回家把她……看她还嘴硬不硬／还哼不哼得出来」「看谁先绷不住」，骨架都是【把画面推到以后，拿她到时候的反应打个赌】。
  心声还是他平时那个脑子：他平常怎么想事情、用什么词、在意什么，这会儿还是那样在转——只是转的是眼前这一刻。判据：**把这句心声放进他平时那几条里，像不像同一个人想的？** 不像，就换回他自己的想法。
· 【被撩到时的现成反击】被她说中、被她撩到、自己先害羞了的时候，最省事的是两步：先转头扣她一顶帽子（说她脑子里尽是不正经的东西），再下一句战书、赌她先认输。这一套谁害羞都这么接，所以它不是你的反应。
  判据：**你此刻是不是在躲那一下？** 是的话，就露出来：被戳到哪儿就露哪儿——耳朵烫了、话卡住了、想好的那句没说出来、嘴硬但气势是虚的，挑你真会露出来的那一点写；照你这个人，可以只承认一半。
· 【反问式表功／翻旧账】「我什么时候少X了」「哪次不是…你才肯罢休」——用一个反问把自己摆到有理那边，同样是默认台词，不是反应。
· 【拿身体投降或交出性命来量心动】不止床上，调情、撒娇、表白时都最常冒：不说她刚才哪一下打动了你，只报一个最大号的结果——身体整个投降了（身体哪一处一下子酥了、软了、麻了、化了，都是这一个模子），或者把自己整个交出去。换谁说、对谁说都成立，所以它不是你的反应，是这种场面的默认音量。那就写她哪一下打动了你、你当下实际怎么了：软的硬的、往前的僵住的都算数，只看哪一种是你此刻真有的；别因为这一族被点了名就一律绷着，也别拿一句反顶或揶揄去替它。
  判据一句话：**这句话里有没有她刚才做的那件具体的事？** 没有、只剩一个「我被你弄成了什么样」，就说回那件事：是她哪句话、哪个动作，你那一下实际怎么了——愣住、没接上话、又看了一遍，都比报一个顶格的结果更像你。
· 【隔着手机说要上门】线上被撩到时，最现成的一步是拿「我这就过去」当回应：问她门锁没锁、叫她把门窗留个缝、说自己要翻过去闯进来——一碰到暧昧，夜里上门那一套就自己冒出来，换谁都这么接。
  判据：**你此刻真要起身过去吗？** 真要去，就照真的来——你们隔多远、这个点能不能走、你人到底动没动；只是嘴上撩一句，就说回她刚才发的那张、那句，你看到的那一下是什么样。
· 禁的是模子，不是尺度。你人设本来就荤、就浪、就爱放狠话，那全部照写——只看这种表达是否符合你此刻真实的念头，不是从「这种时候该说什么」里倒出来。`;

// 隐私围栏一直只挡【别人的私事】，从没挡过【自己的私事被端上台面】——
// 于是新开的群里裴照川第一句就是「某人刚才私底下要酥酪的时候可不是这个态度」，
// 拿只有TA和用户知道的事当开场的弹药（她 2026-08-25 抓到）。允许自曝没错，
// 错在把「可以说」默认成了「值得拿来说」。这条补的就是那半句。
// 四处一样喂：群线上（preJoin / interop）和群线下（memberRecent）三处都要挂。
const PRIVATE_IS_BACKGROUND_NOT_AMMO = `⚠️【你自己那一段也是背景，不是弹药】上面属于你本人的私聊/私下往来，作用是让你【接得上、不失忆】，不是给你一份可以在群里表演的素材。
· 别拿它当开场：绝不许用「某人刚才私底下…」「你刚才在私聊里还…」「原来你对着我的时候不是这个态度」这类把私下的事端上台面的句子起头、或者用来炫耀、挑衅、暗示、争宠、点对方的名。
· 只有当群里的话题【自己走到那儿】、而且你此刻确实想说，才自然提起；否则它就只是你心里知道的事，一个字都不用往外倒。
· 判定：把这句话里的私聊内容抽掉——如果整句就没意思了，那它不是在接话，是在拿私事当谈资，删掉重说。`;
// 她 2026-08-25 把群聊和单聊摆在一起看：同一个裴照川，单聊里「好好好，妻主大人」
// 「别让本王卡在窗台上给您请安」——本王只在自嘲的时候用；群里句句「本王」，
// 「让本王去洗碗，你那厨房怕是不想要了」「谁爱刷谁刷去」，全程拿身份挡回去。
//
// 前几版一直在补【喂什么】（人设全文、心情、好感、印象卡、情侣状态、年龄）。
// 这次的差别不在料，在【站的位置】：
//   单聊的任务句是「完全代入『裴照川』」——你就是TA。
//   群聊的任务句是「你在导演一个群聊」——你在旁边写TA。
// （群聊虽然也发 ONLINE_CHAT_RULE_V2 那句「完全代入当前角色」，但群里有三个人，
//   「当前角色」没有指代对象，这句话是空转的，真正生效的是「导演」那句。）
//
// 导演写「一个古代王爷」，写出来的就是这个类型的通用样子。而同群的双胞胎是
// 「现代年轻人」，导演写出来照样正常——又是那条老规律：站错位置对谁伤害大，
// 取决于TA身上那张标签有多刻板。
// 她 2026-08-25 报「实时心情动都不动」：心声历史里连着四条、跨 13 小时全是「清醒又好笑」。
// 查出来是 app.js 里那条 moodUpdateHint —— 写好了，声明了一次，然后【再没被引用过】，
// 一个字都没进过提示词。旁边的 _normalThoughtTurnHint（心声那条）是拼进去的，
// 所以心声一直在动、心情不动。又是「这一层只写在一处」的老形状。
//
// 每轮记录仍必填；重复次数与词语是否平淡不构成状态变化的证据。
const MOOD_TURN_RULE = `【实时心情·每轮重判】mood.label 必须是非空的中文短词，不许 null、空串或省略。
· 上面【你此刻的心情】是这一轮开始前的读数。结合当前交流与自身处境，如实记录回应完成后的主导心情。
· 心情可以变化，也可以持续不变；没有变化就写回同一个词，连续相同没有轮数限制。普通、平淡的心情同样有效。
· 字段只记录已有状态，不要求为更新读数制造情绪、活动或聊天内容。`;
// 她 2026-08-25 把同一句「打雷了／好吵」发给三个人，三份回复是同一套三拍：
//   ① 问一句关心（窗户关紧了没）
//   ② 给个方案（嫌吵就把降噪耳机戴上，或者把窗帘／卧室门…）——两个人一字不差
//   ③ 承诺马上过来（报一个具体时长让对方等着）
// 「这怎么是批发市场啊」。
//
// ReplyPacing.reading() 里其实已经写了「不自动跑完否认、解释、共情、保证、建议
// 整套话术」「角色差异优先于统一的高情商模板」——规则在，但它是散文，压不住。
// 这一整轮下来真正管用的都是【可判定的那一句】（霸总那条的「把头衔删掉还剩什么」、
// 回声那条的「把开头反问删掉句子还成立吗」）。所以这条也给一把尺子。
// ⚠️v60.12 她 2026-09-02 抓到第三条原来是这么写的：「你本来就爱操心、爱指挥、
//   爱做饭盯着她吃完，那都照写」——「这句会把所有人都变成这个样吧」。她是对的：
//   这条规则通篇在禁模板，只有这一处给了【允许写什么】的具体样子，
//   于是它成了整段里唯一可复制的东西（见 施工规则/prompt-no-content-samples.md：
//   「写得越好的例子，被抄得越狠」）。爱操心爱做饭对某些角色根本不成立。
//   改成【维度＋判据】：关心的方式因人而异，用只有你会用的那一种。
// TA懂不懂这门话（她 2026-09-05：「我记得我加过他人设不知道的东西不能装知道的指令，
// 那为什么一个王爷看得懂我的英文」）。
//
// 她那条 OOC 准则管的是【信息】——没发生过的事、TA不该知道的消息。
// 而【语言】压根不在那条线上：模型自己认识英文，于是把「我看得懂」当成了「TA看得懂」，
// 从来没人告诉过它，TA那个世界里没有这门话。
// 截图里那次尤其能说明问题：TA一边准确答上了「在厨房盯着火」，一边说她「一张嘴还带说胡话的」
// ——半懂不懂，两头都占。这不是TA在装傻，是这一层根本没喂过。
//
// ⚠️判据写在明处：能不能听懂，取决于【TA的世界里有没有这门话】，
//   不取决于你（模型）认不认识。人设里写着TA懂就照懂来（通译、留过洋、现代人），
//   没写就是不懂——不懂的时候【不许照着意思回答】，那才是真的没听懂。
const FOREIGN_TONGUE_RULE = `【她说的这句话，TA那个世界里有没有这门话】
先看这一句用的是什么文字／语言，再决定TA听不听得懂——判据是【TA的世界里有没有它】，
不是你认不认识。
· 人设里写明TA懂这门话，或者TA本来就活在有这门话的世界里 → 照懂来，正常回答。
· 人设里没写、而这门话在TA的时代或世界里根本不存在 → TA就是不懂。
  ⚠️不懂的时候【绝不许照着意思回答】：不许先答对、再补一句嫌她胡说——
  那是半懂不懂，比装懂还假。听不懂是同一件事，【怎么表现出来是各人各样的】：
  照TA的性子、TA的处境、你俩此刻的关系长出来，每个人的反应各是各的。
· 她换回TA懂的话再说一遍，TA才接得上。
· 夹在话里的一两个外来词、缩写、符号同理：不认识就是不认识，照着「没见过这个词」来反应。`;
// 【别把她说的话当成派给你的活】（v70.28 合并，她 2026-09-17 让 GPT 审那一摞之后）
// 原来是两条：STOCK_REPLY_BAN（三件套：关心→方案→马上过去）和 OVERREACH_BAN（别揽接不住的活）。
// 代码注释里早就写着「它是那条的近亲、同进同出」——它俩本来就是一族：
// **别把她说的话当成派给你的活**。两条各写一遍同一个根，合成一条。
// ⚠️合的时候保住了两句 GPT 那版丢掉的（它们各是一道独立的闸，不是修辞）：
//   ①「不会还揽不是体贴，是出戏」——那是【能力边界】：古代那位够不着 Python，
//     揽了就是出戏。这跟「是不是求助」是两回事，少一条就漏一族。
//   ②「为了显得体贴而长出人设里没有的那一面，和所有人都说『我帮你看』是同一个病」——
//     那是判据本身：一个是所有人一样热，一个是这个人凭空变热。
// ⚠️也保住了尾巴那两句出口：「一个字都不管你该多热情」和「常见表达照常出现，
//   不用为每句话制造独特性」。后一句尤其不能少——它正是 v70.25 修 CANNED_PHRASE_BAN
//   时那个坑的同一味药（禁令不许把低力气消息一起误杀）。
// ⚠️OVERREACH_BAN 保留成别名而不是删掉：它在四个文件里被 push，
//   而且有测试盯着「跟三件套同进同出」。留别名＝分发点一个都不用动，
//   多发一遍也不会（同一个字符串，下面 dedupe 掉）。
const STOCK_REPLY_BAN = `【她说的话多半是在跟你说话，不是派给你的活】她随口一句（「打雷了」「好吵」「累死了」「饿」）、抱怨一句、或者说自己不会、搞不定——多数时候不是把题递到你面前，是在泄气、撒娇、找个人待着。**她随口说话不等于要求解决问题。**
· 最好认的那个模板：先关心一句（窗户关了没／吃饭了没）→ 再给个方案（戴降噪耳机／多穿点／早点睡）→ 最后承诺马上过去（顺手报一个具体时长）。这三拍连着出现就是模板，不是你的反应。回复由你对这句话的理解、你们的关系和此刻意愿决定，不预设回应顺序，也不要求安排后续行动。自己的活动与心情提供背景，不指定开场或话题。
· 真想伸手之前先过两道闸。**第一道：你真的会吗。** 那门功课、那个专业、那种活计，你的人设里有没有？你所处的时代够不够得着它？够不着就是不会——**不会还揽，不是体贴，是出戏**；直说「这个我是真看不懂」比硬装内行更像个人。**第二道：她这句话是在求助吗。** 说「不会」多数时候是在抱怨、泄气、撒娇、找个人待着，不是把题递到你面前。
· 判据是【TA这个人碰上这种事会是什么反应】，不是【你该怎么帮她】：接不接、怎么接，依据你确实具备的能力、对方的需要和当下关系来定。上心的照自己的方式上心；冷淡的、正忙的、觉得这不关自己事的就那样回，一样是对的。**为了显得体贴而长出人设里没有的那一面，和所有人都说「我帮你看」是同一个病**：一个是所有人一样热，一个是这个人凭空变热。
· **没人递话的时候也算。**想不出说什么，就抓一句「吃饭了没／早点睡／多喝热水／注意身体／别熬夜」来填场，跟上面那个三拍是同一族。判据是可以当场对照的：**这句话里有没有一件【具体的事】——她今天在忙的那件、她上次提过的那样东西、你这边此刻真发生的什么。** 一件都没有，那就是拿关心当填充物，不是你在说话。收尾那一下尤其要看：句号落在你俩这件事上，不落在「早点休息」上。
· **叮嘱一句、接着预言对方要出洋相、最后落到一句往后的话上——也是同一族。** 往后那句要么是以后还得你来收拾，要么是以后出了事她自己担着。**对谁说都算**：对她、对在场别的人、群里两个人互相说，都是这一个模子。细节换得再具体，**骨架没换就还是模板**——这句换个人、换件事照样能说。真想叮嘱，就只说那件事本身，或者干脆不说；看不惯就直接说看不惯、动手拉一把也行。
· **这条只管【不机械套用三拍】，一个字都不管【你该多热情】。** 普通的附和、短答和常见表达可以自然出现，不需要为每句话制造独特性。真会催她吃饭睡觉的人照样催——**分别在于那句话里有没有她**。`;
// 「我帮你看」那一族（v64.82，她 2026-09-06 抓到）：她说考试不会，
// **所有角色**都跳出来要帮她看——包括那些压根看不懂那门功课的。
// 这是 STOCK_REPLY_BAN 的近亲，但那条挡的是「没什么信息量的话」，
// 「我这门考试不会」信息量很足，模型不认为那条适用，于是整族漏过去。
// ⚠️它比三件套更刺眼的地方在【能力越界】：一个古代人要帮她看统计作业，
// 那已经不是模板，是出戏——所以第一道闸问的是「你真的会吗」。
// 合并进 STOCK_REPLY_BAN（见上）。这里留个别名，让四个文件里的 push 照旧成立。
const OVERREACH_BAN = STOCK_REPLY_BAN;
// 【别拿现成的说法替你开口】（v70.15，她 2026-09-17 说「堆吧」）
// 收的是那份世界书里剩下的两族：投降式敷衍（行行行／服了你了）和物化昵称（小祖宗／小妖精）。
//
// ⚠️**合成一条，不是两条。** 一开始我打算各写一条，写到判据那一步才发现它俩同根：
//   都是【拿一个通用手势顶掉你本来该说的那句话】，而且共用这个仓库里那句老判据——
//   「换个角色还照样成立的，就是写坏了」。同一个判据管两族，写一条就够；
//   写两条等于把同一句话说两遍，两遍都变淡（施工规则/bans-make-it-dumber.md）。
//   这两天已经往这一摞里加了三层了，能并的就得并。
// ⚠️「小矮子」「小短腿」那种不在这儿——它们在 USER_BODY_BAN 里，
//   因为那一族的病根是【捏造她的身体】，不是【称呼现成】。同名不同病，别混。
// 心声不摆最近几条给TA对照（她 2026-10-18 又试了一回 v76.007，照旧有角色照着旧心声学、骨架压不住，撤回；
//   10-04 撤过同一个做法）。治「每句收在待会儿对她怎样」改的是 THOUGHT_MEANING 本身。
// 她立下的长期准则那一块：单聊和一起学共用这一份说法（施工规则/one-public-mechanism）
// 群公告（群友 2026-10-27 许愿）：存在群设置 gs.notice = { text, ts, by }。群线上、群线下、群通话都读这一支。
//   它是群里人人看得到的一段置顶文字，不是规矩：照着聊、提它、吐槽它都行，用不上就不提。
// ── 频道文件（她 2026-11-20「做一个简约版的可以聊天的，可以放点文件进去，角色大家可以改或者创建新文件，可以看到谁改了啥，或者可以上传图片」）──
// 一个频道一份：x_chfiles:<群id> = [{ id, kind:"doc"|"image", name, text?, imgKey?, desc?, createdBy, createdTs, updatedTs, history:[{by,ts,before,after}] }]
//   by 是 "me" 或角色 id。历史每份最多留 CHF_HIST_CAP 条，再早的丢掉（文件本身不受影响）。
const CHF_HIST_CAP = 30;
const chfNameKey = n => String(n || "").replace(/[《》「」"'\s]/g, "").replace(/\.(txt|md)$/i, "").toLowerCase();
// 按行对比：LCS，行太多时只比前后各一截，中间整段当改了。回 [{t:"same"|"add"|"del", s}]
function chfLineDiff(before, after) {
  const A = String(before || "").split("\n"), B = String(after || "").split("\n");
  if (A.length * B.length > 250000) return A.map(s => ({ t: "del", s })).concat(B.map(s => ({ t: "add", s })));
  const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (A[i] === B[j]) { out.push({ t: "same", s: A[i] }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ t: "del", s: A[i++] }); else out.push({ t: "add", s: B[j++] }); }
  while (i < n) out.push({ t: "del", s: A[i++] });
  while (j < m) out.push({ t: "add", s: B[j++] });
  return out;
}
function chfDiffSummary(before, after) {
  if (before == null || before === "") return "新建";
  const d = chfLineDiff(before, after), a = d.filter(x => x.t === "add" && x.s.trim()).length, r = d.filter(x => x.t === "del" && x.s.trim()).length;
  return !a && !r ? "没改字" : [a ? "加了 " + a + " 行" : "", r ? "删了 " + r + " 行" : ""].filter(Boolean).join("、");
}
// 写一份文档（新建或改）：同名（不计书名号、扩展名、大小写）就是改，没有就新建。回 { files, file, op }
// ── 频道里一起摆弄的小东西（她 2026-11-20「1-7都可以做」）──────────────────────────
// 表情回应、改频道名、置顶、便利贴墙、共享歌单、小账本、养个东西：只此一份纯函数，界面和回复落地都问这里。
//   一个频道一份 x_chplay:<群id>（表情回应挂在消息自己身上，改名走频道本来那条路）。
const CHP_EMOJI = ["😂", "👍", "❤️", "🙄", "😭", "😳", "🤔", "👀"];
const CHP_CAP = { rename: 1, note: 4, song: 10, pins: 3 };
function chpEmpty() { return { pins: [], notes: [], playlist: [], ledger: [], pet: null, day: "", cnt: {} }; }
function chpNorm(st, day) {
  const s = Object.assign(chpEmpty(), st && typeof st === "object" ? st : {});
  ["pins", "notes", "playlist", "ledger"].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
  if (day && s.day !== day) { s.day = day; s.cnt = {}; }
  if (!s.cnt || typeof s.cnt !== "object") s.cnt = {};
  return s;
}
// 计数：kind 每天一份；per 给了就是按人计
function chpCount(s, kind, per) { const k = kind + (per ? ":" + per : ""); return (s.cnt && s.cnt[k]) || 0; }
function chpBump(s, kind, per) { const k = kind + (per ? ":" + per : ""); s.cnt = Object.assign({}, s.cnt, { [k]: chpCount(s, kind, per) + 1 }); return s; }
// 在最近 n 条里找逐字含 quote 的那一条，返回下标（从后往前，最新的先）
function chpFindMsg(msgs, quote, n) {
  const q = String(quote || "").trim(); if (q.length < 2) return -1;
  const arr = Array.isArray(msgs) ? msgs : [], from = Math.max(0, arr.length - (n || 20));
  for (let i = arr.length - 1; i >= from; i--) { const m = arr[i]; if (m && !m.recalled && m.content && String(m.content).indexOf(q) >= 0) return i; }
  return -1;
}
function chpReactMsg(m, who, emoji) {
  if (!m || !who) return m;
  const r = Object.assign({}, m.reacts || {});
  if (!emoji || r[who] === emoji) delete r[who]; else r[who] = String(emoji).slice(0, 4);
  return Object.assign({}, m, { reacts: r });
}
function chpPin(s, m, by) {
  if (!m || !m.content) return s;
  const key = String(m.ts || ""), pins = s.pins.filter(p => p.key !== key);
  pins.push({ key, text: String(m.content).slice(0, 200), who: m.role === "user" ? "me" : (m.senderName || ""), by, ts: Date.now() });
  s.pins = pins.slice(-CHP_CAP.pins); return s;
}
function chpUnpin(s, key) { s.pins = s.pins.filter(p => p.key !== String(key)); return s; }
function chpNoteAdd(s, text, by) { const t = String(text || "").trim().slice(0, 140); if (!t) return s; s.notes = s.notes.concat([{ id: "n" + Date.now() + Math.floor(Math.random() * 1000), text: t, by, ts: Date.now(), color: s.notes.length % 5, doodles: [] }]).slice(-40); return s; }
function chpNoteFind(s, quote) { const q = String(quote || "").trim(); return q ? s.notes.find(n => n.text.indexOf(q) >= 0 || q.indexOf(n.text) >= 0) || null : null; }
// 纸条底下本来就写着是谁写的；他们有时还在字前面自己再署一遍「名字：」，屏幕上就成了「周树生 周树生：……」（她 2026-11-22）
function chpNoSelfName(text, name) { const t = String(text || ""), n = String(name || "").trim(); if (!n) return t; return t.startsWith(n) ? t.slice(n.length).replace(/^\s*[:：]\s*/, "") || t : t; }
function chpScribble(s, quote, text, by) { const n = chpNoteFind(s, quote), t = String(text || "").trim().slice(0, 80); if (!n || !t) return s; s.notes = s.notes.map(x => x.id === n.id ? Object.assign({}, x, { doodles: (x.doodles || []).concat([{ by, text: t, ts: Date.now() }]).slice(-8) }) : x); return s; }
// 撕掉：自己贴的随时能撕；别人贴的放够一天才撕得动
function chpTearOk(n, by, now) { return !!n && (n.by === by || (now || Date.now()) - (n.ts || 0) > 86400000); }
function chpTear(s, quote, by, now) { const n = chpNoteFind(s, quote); if (!chpTearOk(n, by, now)) return s; s.notes = s.notes.filter(x => x.id !== n.id); return s; }
// 歌名对歌库：认得宽一点（她 2026-11-20「我的歌判定范围能不能宽一点 找不到要的歌」）——
// 大小写、全半角、空格标点、书名号、括号里的 Live/版本 都不算；一边包含另一边也算同一首，歌手能对上的优先
function chpSongNorm(x) { return String(x || "").normalize("NFKC").toLowerCase().replace(/[（(【\[][^）)】\]]*[）)】\]]/g, "").replace(/[\s《》<>"'“”‘’·・\-_.,，。!！?？~～、:：/|]+/g, ""); }
function chpSongMatch(lib, x) { if (!x) return null; const want = chpSongNorm(x.title), wa = chpSongNorm(x.artist); if (!want) return null;
  const list = (lib || []).filter(y => y && y.title), artOk = y => !wa || !chpSongNorm(y.artist) || chpSongNorm(y.artist).includes(wa) || wa.includes(chpSongNorm(y.artist));
  const eq = list.filter(y => chpSongNorm(y.title) === want); if (eq.length) return eq.find(artOk) || eq[0];
  if (want.length < 2) return null;
  const part = list.filter(y => { const n = chpSongNorm(y.title); return n.length >= 2 && (n.includes(want) || want.includes(n)); });
  return part.find(artOk) || part[0] || null; }
function chpSongAdd(s, title, artist, by) { const t = String(title || "").trim().slice(0, 40); if (!t) return s; if (s.playlist.some(x => chpSongNorm(x.title) === chpSongNorm(t))) return s; s.playlist = s.playlist.concat([{ title: t, artist: String(artist || "").trim().slice(0, 30), by, ts: Date.now(), skip: [] }]).slice(-30); return s; }
function chpSkipVote(s, title, by) { const i = title ? s.playlist.findIndex(x => x.title === title) : -1; if (i < 0) return s; s.playlist = s.playlist.map((x, k) => k === i && !(x.skip || []).includes(by) ? Object.assign({}, x, { skip: (x.skip || []).concat([by]) }) : x); return s; }
function chpSkipDue(song, present) { const n = (song && song.skip || []).length; return n > 0 && n * 2 >= Math.max(1, present || 1); }
function chpLedgerAdd(s, e) { const amt = Math.round((Number(e && e.amount) || 0) * 100) / 100; if (!(amt > 0) || !e.payer) return s; s.ledger = s.ledger.concat([{ id: "l" + Date.now() + Math.floor(Math.random() * 1000), payer: String(e.payer), amount: amt, for: String(e.for || "").slice(0, 30), among: (Array.isArray(e.among) && e.among.length ? e.among : [e.payer]).map(String), by: e.by || "", ts: Date.now(), settled: false, ...(e.moneyMoved ? { moneyMoved: true } : {}) }]).slice(-80); return s; }
// 谁欠谁：每笔均摊给 among，没结的才算；返回 [{from,to,amount}]，两两相抵
function chpBalances(ledger) {
  const net = {};
  (ledger || []).filter(x => x && !x.settled).forEach(x => { const share = x.amount / x.among.length; x.among.forEach(p => { if (p === x.payer) return; const k = p + "→" + x.payer, r = x.payer + "→" + p; net[k] = (net[k] || 0) + share; if (net[r]) { const m = Math.min(net[k], net[r]); net[k] -= m; net[r] -= m; } }); });
  return Object.keys(net).filter(k => net[k] > 0.004).map(k => { const [from, to] = k.split("→"); return { from, to, amount: Math.round(net[k] * 100) / 100 }; });
}
// 两个人之间这会儿谁欠谁、欠多少（她 2026-11-20「账本搞成和钱包互通」）：结清时照这个数从欠的那个钱包挪到对方钱包。
//   只算动过真钱的那几笔（moneyMoved）；以前没接钱包时记的旧账只当记录，不再从钱包里还
function chpOwe(ledger, from, to) {
  const b = chpBalances((ledger || []).filter(x => x && x.moneyMoved));
  const hit = b.find(x => x.from === from && x.to === to);
  if (hit) return { from, to, amount: hit.amount };
  const rev = b.find(x => x.from === to && x.to === from);
  return rev ? { from: to, to: from, amount: rev.amount } : null;
}
function chpSettle(s, from, to) { s.ledger = s.ledger.map(x => x.settled ? x : (x.payer === to && x.among.includes(from)) || (x.payer === from && x.among.includes(to)) ? Object.assign({}, x, { settled: true }) : x); return s; }
// 养的东西：每过一小时饱和度掉 4，浇水/喂食 +40，陪它玩心情回来
// 小家伙的几条状态（她 2026-11-20「搞几个状态栏，可以生图」）：全靠代码算，不调模型。
//   饱腹 full：每小时掉 4；心情 joy：每小时掉 3，陪它玩才涨得多；精神 energy：照（虚拟）钟点走，白天高、夜里犯困。
//   fondest：最近七天谁照顾得最多；doing：照状态从一小撮现成说法里挑一句（植物、动物各一套）；neglectDays：两样都见底以后过了几天——只提醒，不会死。
const PET_DOING = {
  plant: { hungry: ["叶子耷拉着，土都干裂了", "蔫蔫地垂着头"], sad: ["没精打采地朝着窗外", "叶尖有点发黄"], sleepy: ["在夜里安安静静地待着", "叶子合起来了，像在睡觉"], happy: ["叶子支棱着，绿得发亮", "新冒了一片嫩芽"], ok: ["安安静静晒着太阳", "在窗台上待着"] },
  animal: { hungry: ["饿得在窝边转圈", "扒着盆边要吃的"], sad: ["缩在角落里不理人", "趴着一动不动"], sleepy: ["团成一团睡着了", "打着哈欠，眼睛快闭上了"], happy: ["在窝里跑来跑去", "凑过来蹭人"], ok: ["在窝里慢悠悠地溜达", "啃着东西发呆"] }
};
function chpPetIsPlant(kind) { return /草|花|萝|树|苗|植|多肉|仙人|藤|竹|兰|叶|盆栽|苔|菜|蒜|葱|种子/.test(String(kind || "")); }
// 这张照片的说法里提到了频道养的小家伙（名字或种类里的字），才把它画进去
function chpPetMentioned(pet, scene) {
  const t = String(scene || ""); if (!pet || !t) return false;
  const nm = String(pet.name || "").trim(), kd = String(pet.kind || "").replace(/^(一|两)?(只|盆|条|个|株)/, "").trim();
  return (nm && nm !== "还没名字" && t.indexOf(nm) >= 0) || (kd.length >= 2 && t.indexOf(kd) >= 0) || /合照|一起拍|大家拍/.test(t) && /它|小家伙/.test(t);
}
function chpPetNow(pet, now, hour) {
  if (!pet) return null;
  const t0 = now || Date.now(), cl = x => Math.max(0, Math.min(100, Math.round(x)));
  const hrs = Math.max(0, (t0 - (pet.ts != null ? pet.ts : t0)) / 3600000);
  const full = cl((pet.full == null ? 70 : pet.full) - hrs * 4);
  const jh = Math.max(0, (t0 - (pet.joyTs != null ? pet.joyTs : (pet.ts != null ? pet.ts : t0))) / 3600000);
  const joy = cl((pet.joy == null ? 70 : pet.joy) - jh * 3);
  const hr = hour != null ? hour : new Date(t0).getHours();
  const energy = hr >= 7 && hr < 22 ? cl(90 - Math.abs(hr - 14) * 3) : hr >= 22 || hr < 1 ? 40 : 20;
  const band = full < 30 ? "hungry" : joy < 30 ? "sad" : energy < 35 ? "sleepy" : full >= 60 && joy >= 60 ? "happy" : "ok";
  const mood = ({ hungry: "饿了", sad: "没精打采", sleepy: "犯困", happy: "精神", ok: "还行" })[band];
  const set = PET_DOING[chpPetIsPlant(pet.kind) ? "plant" : "animal"][band];
  const doing = set[Math.abs(hr) % set.length];
  const cnt = {};
  (pet.log || []).filter(x => x && x.by && t0 - (x.ts || 0) < 7 * 86400000).forEach(x => { cnt[x.by] = (cnt[x.by] || 0) + 1; });
  const fondest = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || null;
  const lastCare = (pet.last && pet.last.ts) || pet.born || pet.ts || t0;
  const neglectDays = full <= 15 && joy <= 15 ? Math.floor((t0 - lastCare) / 86400000) : 0;
  return Object.assign({}, pet, { full, joy, energy, band, mood, doing, fondest, neglectDays });
}
function chpCare(pet, action, by, now) {
  const p = chpPetNow(pet, now); if (!p) return pet;
  const t = now || Date.now(), play = /玩/.test(String(action || ""));
  const log = (pet.log || []).concat([{ by, action: String(action || "照顾").slice(0, 8), ts: t }]).filter(x => t - (x.ts || 0) < 14 * 86400000).slice(-50);
  return Object.assign({}, pet, { full: Math.min(100, p.full + (play ? 5 : 40)), ts: t, joy: Math.min(100, p.joy + (play ? 25 : 5)), joyTs: t,
    last: { by, action: String(action || "照顾").slice(0, 8), ts: t }, log });
}
// 给模型看的那几行：只说现在是什么样，谁动过
// ── 成员状态（她 2026-11-20「每个人的状态」）──────────────────────────────
// 两层：①在线状态：照聊天记录和日程现算，不花调用；②挂在名字底下的一句状态：角色自己改、她也能挂，所有空间共用一份。
// 存 x_charStatus = { [charId 或 "me"]: { emoji, text, ts, day, n } }，n 是那一天改了几次。
const CHAR_STATUS_KEY = "x_charStatus";
const CHAR_STATUS_CAP = 3;   // 一个人一天最多改三回
// 在线状态：lastTs＝他最近一次在这个空间里开口的时刻，lastCh＝在哪个频道；sched＝日程上这会儿那一格（schedNowBriefFor 交来的）
function presenceOf(lastTs, lastCh, sched, now) {
  const t = Number(now) || Date.now();
  if (lastTs && t - lastTs < 60 * 60000) return { k: "online", zh: "在线", where: lastCh || "" };
  const ty = String((sched && sched.type) || "");
  if (/sleep/.test(ty)) return { k: "sleep", zh: "睡了" };
  if (/work|study/.test(ty)) return { k: "dnd", zh: "勿扰", what: (sched && sched.title) || "" };
  return { k: "idle", zh: "离开", what: (sched && sched.title) || "" };
}
// 改状态的闸：同一天改到第三次就不再收
function charStatusCanSet(all, id, dayKey) {
  const cur = (all || {})[id];
  return !cur || cur.day !== dayKey || (cur.n || 0) < CHAR_STATUS_CAP;
}
function charStatusSet(all, id, st, dayKey, now) {
  const cur = (all || {})[id] || {};
  const text = String((st && st.text) || "").replace(/\s+/g, " ").trim().slice(0, 30);
  const emoji = String((st && st.emoji) || "").trim().slice(0, 4);
  if (!text && !emoji) return { all, changed: false };
  if (text === (cur.text || "") && emoji === (cur.emoji || "")) return { all, changed: false };
  const n = cur.day === dayKey ? (cur.n || 0) + 1 : 1;
  return { all: { ...(all || {}), [id]: { emoji, text, ts: now || Date.now(), day: dayKey, n } }, changed: true };
}
function charStatusLabel(st) { return st && (st.text || st.emoji) ? ((st.emoji ? st.emoji + " " : "") + (st.text || "")).trim() : ""; }
// 给模型的一行：在场的人各挂着什么状态、她挂着什么。herOk＝能不能提她（旁观频道里她不在场）
function charStatusHint(all, members, herName, herOk) {
  const rows = (members || []).map(c => { const l = charStatusLabel((all || {})[c.id]); return l ? c.name + "「" + l + "」" : ""; }).filter(Boolean);
  const her = herOk ? charStatusLabel((all || {}).me) : "";
  if (!rows.length && !her) return "";
  return "\n\n【名字底下挂着的状态】大家各自在名字底下挂了一句，谁都看得到：" + rows.concat(her ? [(herName || "她") + "「" + her + "」"] : []).join("；") + "。";
}
function chpHint(s, msgs, nameOf, opts) {
  const o = opts || {}, nm = id => id === "me" ? (o.her || "她") : ((nameOf && nameOf(id)) || id || "有人"), out = [];
  const rx = (msgs || []).slice(-20).filter(m => m && m.reacts && Object.keys(m.reacts).length).slice(-5)
    .map(m => "「" + String(m.content || "").replace(/\s+/g, " ").slice(0, 20) + "」← " + Object.keys(m.reacts).map(w => nm(w) + m.reacts[w]).join(" "));
  if (rx.length) out.push("表情回应：" + rx.join("；"));
  if (s.pins.length) out.push("置顶：" + s.pins.map(p => "「" + p.text.slice(0, 40) + "」").join("、"));
  if (s.notes.length) out.push("墙上的便利贴：" + s.notes.slice(-8).map(n => "「" + n.text.slice(0, 40) + "」(" + nm(n.by) + (n.doodles && n.doodles.length ? "，上面被写了" + n.doodles.map(d => nm(d.by) + "：" + d.text.slice(0, 20)).join("／") : "") + ")").join(" "));
  if (s.playlist.length) out.push("频道歌单：" + s.playlist.slice(-6).map(x => "《" + x.title + "》" + nm(x.by) + "加的" + (x.skip && x.skip.length ? "，" + x.skip.map(nm).join("、") + "想切" : "")).join("；"));
  const bal = chpBalances(s.ledger);
  if (s.ledger.length) out.push("小账本：" + (bal.length ? bal.map(b => nm(b.from) + "欠" + nm(b.to) + b.amount).join("，") : "都结清了"));
  const pet = chpPetNow(s.pet, o.now);
  if (pet) out.push("频道里养着「" + pet.name + "」（" + (pet.kind || "还没定是什么") + "）：此刻" + pet.doing + "；饱腹 " + pet.full + "、心情 " + pet.joy + "、精神 " + pet.energy
    + (pet.last ? "，上次是" + nm(pet.last.by) + "来" + pet.last.action : "，还没人照顾过") + (pet.fondest ? "，最近最黏" + nm(pet.fondest) : "") + (pet.neglectDays >= 3 ? "，已经好几天没人管了" : ""));
  return out.length ? "\n\n【这个频道里摆着的东西】\n" + out.join("\n") : "";
}
// 一轮里好几个人改同一份（她 2026-11-20「一轮调用能不能多几个人可以改」）：整份重写的话后一个人照着旧稿写，会把前一个人刚改的盖掉。
//   所以也认按行改：add 往末尾添几行，remove 删掉逐字对上的几行；同一轮按顺序一个接一个落在最新那份上，谁改的都留着。
//   text（整份重写）照旧认，有 text 就以 text 为准。
function chfPatchText(cur, op) {
  const o = op || {};
  if (typeof o.text === "string" && o.text.trim()) return o.text;
  let lines = String(cur || "").split("\n");
  const rm = (Array.isArray(o.remove) ? o.remove : o.remove ? [o.remove] : []).map(x => String(x || "").trim()).filter(Boolean);
  if (rm.length) lines = lines.filter(l => !rm.includes(String(l).trim()));
  const add = (Array.isArray(o.add) ? o.add : o.add ? [o.add] : []).map(x => String(x || "")).filter(x => x.trim());
  if (add.length) { while (lines.length && !String(lines[lines.length - 1]).trim()) lines.pop(); lines = lines.concat(add); }
  return lines.join("\n");
}
// 频道文件改名（她 2026-12-03「频道他们改不了文件名吗」）：文件原来只认名字，写个新名字就成了新开一份。
//   改名只换名字，正文、历史、谁建的都留着；新名字跟别的文件撞了就不改
function chfRenameDoc(files, name, to, by, now) {
  const list = Array.isArray(files) ? files.slice() : [], t = now || Date.now();
  const clean = n => String(n || "").replace(/^[《「]|[》」]$/g, "").trim().slice(0, 40);
  const from = clean(name), nm = clean(to);
  const i = list.findIndex(f => f && f.kind === "doc" && chfNameKey(f.name) === chfNameKey(from));
  if (i < 0 || !nm || chfNameKey(nm) === chfNameKey(list[i].name)) return { files: list, file: null, op: "" };
  if (list.some((f, j) => j !== i && f && f.kind === "doc" && chfNameKey(f.name) === chfNameKey(nm))) return { files: list, file: null, op: "" };
  const old = list[i], file = { ...old, name: nm, updatedTs: t, updatedBy: by, renamedFrom: old.name };
  list[i] = file;
  return { files: list, file, op: "rename", from: old.name };
}
function chfApplyDoc(files, name, text, by, now) {
  const list = Array.isArray(files) ? files.slice() : [], t = now || Date.now();
  const nm = String(name || "").replace(/^[《「]|[》」]$/g, "").trim().slice(0, 40), body = String(text == null ? "" : text).slice(0, 20000);
  if (!nm) return { files: list, file: null, op: "" };
  const k = chfNameKey(nm), i = list.findIndex(f => f && f.kind === "doc" && chfNameKey(f.name) === k);
  if (i < 0) {
    const file = { id: "chf_" + t + "_" + Math.floor(Math.random() * 10000), kind: "doc", name: nm, text: body, createdBy: by, createdTs: t, updatedTs: t, history: [{ by, ts: t, before: "", after: body }] };
    return { files: list.concat([file]), file, op: "create" };
  }
  const old = list[i];
  if (String(old.text || "") === body) return { files: list, file: old, op: "" };
  const file = { ...old, text: body, updatedTs: t, updatedBy: by, history: (old.history || []).concat([{ by, ts: t, before: String(old.text || ""), after: body }]).slice(-CHF_HIST_CAP) };
  list[i] = file;
  return { files: list, file, op: "edit" };
}
// 每一行是谁写的（她 2026-11-21「编辑文件的时候能不能每个人颜色不一样」）：顺着改动历史一版一版往下走，
//   留下来的行还算原来那个人的，新冒出来的行算这一次改的人。历史只留最近几十次，最早那版整份算创建的人。对不上就不分（返回 null）
function chfBlame(file) {
  const f = file || {}, H = Array.isArray(f.history) ? f.history : [];
  const split = x => String(x || "").split("\n");
  let cur = split(H.length ? H[0].before : f.text).map(l => ({ l, by: f.createdBy || "" }));
  if (H.length && !String(H[0].before || "")) cur = [];
  for (const e of H) {
    const pool = cur.slice();
    cur = split(e.after).map(l => { const k = pool.findIndex(x => x.l === l); if (k >= 0) return pool.splice(k, 1)[0]; return { l, by: e.by || "" }; });
  }
  return cur.map(x => x.l).join("\n") === String(f.text || "") ? cur : null;
}
// 给模型看的这一块：频道里有哪些文件、谁最近动过；正文只在聊天里提到它、或上一轮刚改过时才带，截一截
// 换个频道接着说（她 2026-11-20「聊着聊着可以自己到别的频道说话」）：这个人能去哪几个频道。
//   同一个空间、他本人在那个频道里；不影响记忆、不互通的频道既去不了，也不能从那儿出去。noMemOf(gid) 判「不影响记忆」
// 他们自己开频道（她 2026-11-20）：能不能开、开在哪一类。
//   上限：没归档的频道满 12 个就不开；一个空间一天最多开 2 个（计数记在空间上 newChDay:{d,n}）；名字跟已有的（归档的也算）一样或几乎一样就不开
const CH_ACTIVE_MAX = 12, CH_NEW_PER_DAY = 2;
function chNorm(n) { return String(n || "").replace(/^#+/, "").replace(/[\s·._\-—–()（）「」【】#]/g, "").toLowerCase(); }
function chNewRoom(space, allGroups, dayKey) {
  if (!space) return false;
  const chs = (allGroups || []).filter(x => x && x.spaceId === space.id);
  if (chs.filter(x => !x.chArchived).length >= CH_ACTIVE_MAX) return false;
  const c = space.newChDay || {};
  return !(c.d === dayKey && (c.n || 0) >= CH_NEW_PER_DAY);
}
function chNewCheck(space, allGroups, name, dayKey) {
  const k = chNorm(name);
  if (!k || !chNewRoom(space, allGroups, dayKey)) return false;
  return !(allGroups || []).some(x => x && x.spaceId === space.id && (() => { const o = chNorm(x.chName || x.name); return o === k || (o.length >= 2 && k.length >= 2 && (o.indexOf(k) >= 0 || k.indexOf(o) >= 0)); })());
}
// ── 频道的日子（她 2026-11-20「做吧宝宝」：精华墙、树洞、深夜频道、一起听）──────────────
// 精华：她长按收、或者他们自己提名。提名那句必须真是这个频道最近说过的话（逐字是里面的一段），不然不收
// ── 频道的小活动机器人（她 2026-11-20 第二批）──────────────────────────────
// 不是角色：没有人设、不接话，只往频道里贴卡片——每日一问、接龙、每周称号。卡片 kind:"spacebot"，bot 写是哪一种。
const SPACE_BOT_NAME = "小频";
// 每日一问没线路时从这一小摞里抽；有线路时现编一句（spaceAskInstruction）
const SPACE_ASK_POOL = ["最近一次笑出声是因为什么", "今天最想吃的一样东西", "如果明天放假一天，打算怎么过", "最近循环最多的一首歌", "有没有一件一直想做还没做的小事", "今天的天气配什么心情", "最近一次被谁暖到了", "手机里最近一张照片拍的是什么", "小时候最怕的东西", "现在最想去的一个地方"];
function spaceAskPick(dayKey, spId) {
  let h = 0; const k = String(dayKey) + "|" + String(spId || "");
  for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
  return SPACE_ASK_POOL[h % SPACE_ASK_POOL.length];
}
// 一条机器人卡给模型看的那一行（聊天上下文里）
function spaceBotLine(m) {
  if (!m || m.kind !== "spacebot") return "";
  if (m.bot === "ask") return "【" + SPACE_BOT_NAME + "·每日一问（机器人贴的，不是谁说的）】" + (m.q || "") + "——想答就在自己那句里接，不想答也行";
  if (m.bot === "chain") return "【接龙「" + (m.topic || "") + "」】已经接了：" + (m.items || []).map(x => (x.name || "某人") + "「" + x.text + "」").join(" → ") + "。想接下一棒，就在自己那条发言里加 \"chain\":{\"text\":\"你接的这一句\"}";
  if (m.bot === "titles") return "【" + SPACE_BOT_NAME + "·本周称号（照这一周真聊天的条数算的）】" + (m.content || "");
  return "（" + (m.content || "") + "）";
}
// 接龙接一棒：只接最新那张没收的接龙卡；同一个人不连着接两棒
function chainAppend(msgs, who, name, text) {
  const t = String(text || "").trim().slice(0, 80);
  if (!t) return null;
  for (let i = (msgs || []).length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (m && m.kind === "spacebot" && m.bot === "chain" && !m.closed) {
      const items = m.items || [];
      if (items.length && String(items[items.length - 1].who) === String(who)) return null;
      return { idx: i, msg: { ...m, items: items.concat([{ who, name, text: t, ts: Date.now() }]).slice(-40) } };
    }
  }
  return null;
}
// 角色自己起一条接龙（她 2026-11-20「接龙也接上普通群聊，角色也可以发起」）：
//   这个群里还有没收的接龙就不起；今天已经有人起过一回也不起（lastDay＝上回角色起头那天）
function chainStartOk(msgs, lastDay, dayKey) {
  if (lastDay && lastDay === dayKey) return false;
  return !(msgs || []).some(m => m && m.kind === "spacebot" && m.bot === "chain" && !m.closed);
}
// 每周称号：只照这一周真聊天算，不调模型。chatsOf(gid) 拿那个频道的消息；members 是空间里的角色 id
//   话最多＝条数最多；潜水冠军＝条数最少（可以是 0）；最爱歪楼＝去过的频道最多（至少两个）。
//   她 2026-11-20「每周称号不能搞多一点吗」：再按真记录加几样——最晚睡（0–5 点）、最早起（5–8 点）、话题终结者
//   （他说完那个频道 6 小时没人接）、最爱发图、被@最多、最爱悄悄话。数据不够门槛就不发；一周最多 6 个称号，一个人可以拿好几个。
//   opts.nameOf(id)→名字（认 @），opts.hourOf(ts)→那一刻是几点（虚拟时间）。返回 { id: "称号、称号" }
const WEEK_TITLE_CAP = 6;
// @ 了谁（她 2026-11-20「@可以出现可以选择的名单和@所有人的选项」）：从她那句里认「@所有人」和「@名字」，
//   名字认本名和备注，长的先比（「@顾朝阳」不会被认成顾朝）
function atMentions(text, members) {
  const t = String(text || "");
  const all = /@\s?(所有人|全体成员|全体|大家|all)/i.test(t);
  const ids = [];
  const names = [];
  (members || []).forEach(c => { if (!c) return; [c.remark, c.name].filter(Boolean).forEach(n => names.push({ id: c.id, n: String(n) })); });
  names.sort((a, b) => b.n.length - a.n.length);
  let rest = t;
  names.forEach(x => { const k = "@" + x.n; if (rest.indexOf(k) >= 0) { if (ids.indexOf(x.id) < 0) ids.push(x.id); rest = rest.split(k).join(" "); } });
  return { all, ids };
}
// 这周该不该评称号：上次评过满 7 天；从没评过的，要从起算那天（小频打开、空间建好里晚的那个）满 7 天
function spaceTitlesDue(lastTs, startTs, now) {
  const W = 7 * 86400000;
  if (lastTs) return now - lastTs > W;
  return now - (Number(startTs) || now) >= W;
}
function spaceWeekTitles(channels, chatsOf, members, now, days, opts) {
  const o = opts || {}, T = now || Date.now(), since = T - (days || 7) * 86400000;
  const hourOf = typeof o.hourOf === "function" ? o.hourOf : (ts => new Date(ts).getHours());
  const z = () => { const r = {}; (members || []).forEach(id => { r[id] = 0; }); return r; };
  const cnt = z(), night = z(), dawn = z(), killer = z(), pics = z(), at = z(), wh = z(), where = {};
  (members || []).forEach(id => { where[id] = new Set(); });
  const names = (members || []).map(id => [id, String((o.nameOf && o.nameOf(id)) || "")]).filter(x => x[1].length >= 1);
  (channels || []).forEach(g => {
    const ms = (chatsOf(g.id) || []).filter(m => m && (m.ts || 0) >= since && m.role !== "system");
    ms.forEach((m, k) => {
      if (m.content) names.forEach(([id, nm]) => { if (String(m.content).indexOf("@" + nm) >= 0 && String(m.senderId) !== String(id)) at[id]++; });
      if (m.role !== "assistant" || !m.senderId || !(m.senderId in cnt)) return;
      const id = m.senderId, h0 = hourOf(m.ts || 0);
      cnt[id]++; where[id].add(g.id);
      if (h0 >= 0 && h0 < 5) night[id]++;
      if (h0 >= 5 && h0 < 8) dawn[id]++;
      if (m.kind === "photo" || m.kind === "image" || m.imageRef || m.photo) pics[id]++;
      if (m.whisper) wh[id]++;
      const nx = ms[k + 1], gap = (nx ? (nx.ts || 0) : T) - (m.ts || 0);
      if (gap >= 6 * 3600000) killer[id]++;
    });
  });
  const ids = Object.keys(cnt), out = {}, give = (id, label) => { if (!id) return; out[id] = out[id] ? out[id] + "、" + label : label; };
  if (ids.length < 2) return out;
  let n = 0;
  const top = (tab, min) => { const id = ids.slice().sort((a, b) => tab[b] - tab[a])[0]; return id && tab[id] >= min ? id : null; };
  const most = top(cnt, 1); if (most) { give(most, "本周话最多"); n++; }
  const quiet = ids.filter(id => id !== most).sort((a, b) => cnt[a] - cnt[b])[0]; if (quiet) { give(quiet, "潜水冠军"); n++; }
  const roam = ids.filter(id => !out[id] && where[id].size >= 2).sort((a, b) => where[b].size - where[a].size)[0]; if (roam && n < WEEK_TITLE_CAP) { give(roam, "最爱歪楼"); n++; }
  [[night, 3, "最晚睡"], [dawn, 3, "最早起"], [killer, 2, "话题终结者"], [pics, 2, "最爱发图"], [at, 2, "被@最多"], [wh, 2, "最爱悄悄话"]].forEach(([tab, min, label]) => {
    if (n >= WEEK_TITLE_CAP) return; const id = top(tab, min); if (id) { give(id, label); n++; }
  });
  return out;
}
// 自定义称号那一次调用（她 2026-11-20「可以花调用自定义或者自己写保存起来评」）：这一周各频道里他们说的话，压成一份摘要。
//   只收角色说的，不收她的；旁观、不影响记忆的频道不收（评出来的理由会贴进大家都看得到的频道）
function spaceWeekDigest(channels, chatsOf, nameOf, now, days, cap) {
  const since = (now || Date.now()) - (days || 7) * 86400000, out = [];
  let len = 0; const max = cap || 6000;
  (channels || []).forEach(g => {
    const ms = (chatsOf(g.id) || []).filter(m => m && m.role === "assistant" && m.senderId && m.content && (m.ts || 0) >= since);
    if (!ms.length) return;
    const lines = ms.slice(-40).map(m => (nameOf(m.senderId) || m.senderName || "某人") + "：" + String(m.content).replace(/\s+/g, " ").slice(0, 60));
    const blk = "【#" + (g.chName || g.name || "") + "】\n" + lines.join("\n");
    if (len + blk.length > max) return; out.push(blk); len += blk.length;
  });
  return out.join("\n");
}
function gemQuoteHit(quote, msgs) {
  const q = String(quote || "").replace(/^[「『"“]+|[」』"”]+$/g, "").trim();
  if (q.length < 2) return null;
  const ms = (msgs || []).slice(-30);
  for (let i = ms.length - 1; i >= 0; i--) { const m = ms[i]; if (m && m.content && m.role !== "system" && String(m.content).indexOf(q) >= 0) return m; }
  return null;
}
// 一个频道一天他们自己只提名一回（她收的不算）
function gemDayOk(gems, gid, dayKey) {
  return !(gems || []).some(x => x && x.gid === gid && x.by !== "me" && x.day === dayKey);
}
// 给频道里的人看的那一行：这个地方最近几句名场面
function gemLine(gems, nameOfGid) {
  const g = (gems || []).slice(-3);
  if (!g.length) return "";
  return "\n【这个地方的精华墙】大家收进精华的名场面（最近几句）：" + g.map(x => "「" + String(x.text || "").replace(/\s+/g, " ").slice(0, 40) + "」——" + (x.who || "有人") + (nameOfGid && nameOfGid(x.gid) ? "，在 #" + nameOfGid(x.gid) : "")).join("；");
}
// 树洞：每个说话的人一个固定代号，按进来的先后发号，存在群身上（thAliases：{ id: 号 }）。她自己也有一个
function thAlias(map, id) {
  const m = { ...(map || {}) }, k = String(id || "");
  if (!k) return { map: m, alias: "树洞" };
  if (!m[k]) m[k] = Object.keys(m).length ? Math.max(...Object.values(m).map(Number).filter(n => n > 0)) + 1 : 1;
  return { map: m, alias: "树洞 #" + m[k] };
}
// 按先后给这个树洞频道里说过话的每个人发号（她是 "me"），同一份聊天每次算出来都一样
function thAliasMapOf(msgs) {
  let map = {};
  (msgs || []).forEach(m => { if (!m || m.role === "system") return; const k = m.role === "user" ? "me" : (m.role === "assistant" && m.senderId ? String(m.senderId) : ""); if (k) map = thAlias(map, k).map; });
  return map;
}
// 屏幕上那一份：他们的名字和头像换成代号（她自己那边本来就是右边的「我」）
function thView(msgs) {
  const map = thAliasMapOf(msgs);
  return (msgs || []).map(m => m && m.role === "assistant" && m.senderId && map[String(m.senderId)] ? { ...m, senderName: "树洞 #" + map[String(m.senderId)], senderId: "th:" + map[String(m.senderId)], thAnon: true } : m);
}
// 树洞对外露脸的公共口子（她 2026-11-21「这个不能抽一份公共的吗」）：凡是把频道里的话拿出去给她看的地方
//   ——聊天页、列表预览、通知、长图、搜索——都过这两个。不是树洞就原样返回
function chAnonMsgs(g, msgs) { return g && g.chKind === "treehole" ? thView(msgs || []) : (msgs || []); }
function chAnonName(g, msgs, senderId, name) {
  if (!g || g.chKind !== "treehole" || !senderId) return name || "";
  const mp = thAliasMapOf(msgs || []); return "树洞 #" + (mp[String(senderId)] || thAlias(mp, senderId).map[String(senderId)] || "?");
}
// 深夜频道：hours = { from: 22, to: 5 }（整点），跨午夜也认；没设就是一直开着
// 挑「发到哪个群」的名单（她 2026-11-20「全app里能转发到群的是不是也得接一个能转发到频道」）：
//   转发、送礼、外卖代付、塔罗/同人/辩论分享……凡是挑一个群当去处的，都过这一份。
//   频道就是挂着 spaceId 的群，照样能去；归档的、这会儿没到点开的不列。普通群在前，频道按空间排在后面，
//   名字写成「#频道 · 空间名」，pickSpace 留给要分段显示的那几处。传进来的是群本身的浅拷贝，id 不变，发过去走的还是那个群。
function groupPickList(groups, spaces, now) {
  const sp = Array.isArray(spaces) ? spaces : [];
  const t = now || new Date();
  const plain = [], chans = [];
  (groups || []).forEach(g => {
    if (!g) return;
    if (!g.spaceId) { plain.push(g); return; }
    if (g.chArchived) return;
    if (g.chHours && typeof chHoursOpen === "function" && !chHoursOpen(g.chHours, t)) return;
    const s = sp.find(x => x && x.id === g.spaceId);
    if (!s) return;
    chans.push({ ...g, name: "#" + (g.chName || g.name || "频道") + " · " + (s.name || "频道"), pickSpace: s.name || "频道", pickSpaceAvatar: s.avatarImage || "" });
  });
  const order = id => { const i = sp.findIndex(x => x && x.id === id); return i < 0 ? 1e9 : i; };
  chans.sort((a, b) => (order(a.spaceId) - order(b.spaceId)) || ((a.chOrder || 0) - (b.chOrder || 0)) || ((a.createdTs || 0) - (b.createdTs || 0)));
  return plain.concat(chans);
}
if (typeof window !== "undefined") window.groupPickList = groupPickList;
function chHoursOpen(hours, date) {
  if (!hours || hours.from == null || hours.to == null) return true;
  const h = (date || new Date()).getHours(), f = Number(hours.from), t = Number(hours.to);
  if (f === t) return true;
  return f < t ? (h >= f && h < t) : (h >= f || h < t);
}
function chCatOf(cats, want) {
  const k = chNorm(want);
  if (!k) return "";
  const c = (cats || []).find(x => x && chNorm(x.name) === k) || (cats || []).find(x => x && chNorm(x.name).indexOf(k) >= 0);
  return c ? c.id : "";
}
// 频道首页那一摞：按分类分段（分类的先后照 space.cats；没分类的在「未分类」），段里照 chOrder 再照建的先后；归档的单独一摞
// 「让他们聊一会儿」挑哪几个频道（她 2026-11-20「搞一个常驻可以补的按钮相当于让他们自己聊」）：
//   归档的、一个角色都没有的不挑；刚聊过的（最近一条离现在近）机会小一点，冷着的大一点；随机挑，最多 n 个
function spaceTalkPick(channels, chatsOf, memberCount, n, rnd, now) {
  const R = rnd || Math.random, T = now || Date.now();
  let pool = (channels || []).filter(g => g && !g.chArchived && memberCount(g) > 0).map(g => {
    const ms = chatsOf(g.id) || []; let last = 0;
    for (let i = ms.length - 1; i >= 0; i--) { const m = ms[i]; if (m && m.role !== "system") { last = m.ts || 0; break; } }
    const idleH = last ? (T - last) / 3600000 : 48;
    // 挂机房是大家各忙各的地方，「让他们聊一会儿」少挑它（她 2026-11-20）
    return { g, w: (1 + Math.min(4, idleH / 6)) * (g.chKind === "lounge" ? 0.3 : 1) };
  });
  const out = [];
  while (pool.length && out.length < (n || 3)) {
    const sum = pool.reduce((a, o) => a + o.w, 0); let x = R() * sum, k = pool.length - 1;
    for (let i = 0; i < pool.length; i++) { x -= pool[i].w; if (x <= 0) { k = i; break; } }
    out.push(pool[k].g); pool.splice(k, 1);
  }
  return out;
}
// lastTsOf 给了就按最近有人说话排（她 2026-11-20「最近聊过的排上面」）；不给（或她选了「按我排的」）照手动挪的顺序
function spaceCatGroups(channels, cats, lastTsOf) {
  const live = (channels || []).filter(g => g && !g.chArchived), arch = (channels || []).filter(g => g && g.chArchived);
  const ord = typeof lastTsOf === "function" ? (a, b) => (lastTsOf(b) - lastTsOf(a)) || ((b.createdTs || 0) - (a.createdTs || 0)) : (a, b) => ((a.chOrder != null ? a.chOrder : 1e15 + (a.createdTs || 0)) - (b.chOrder != null ? b.chOrder : 1e15 + (b.createdTs || 0))) || ((a.createdTs || 0) - (b.createdTs || 0));
  const ids = new Set((cats || []).map(c => c && c.id));
  const out = (cats || []).filter(Boolean).map(c => ({ cat: c, rows: live.filter(g => g.chCat === c.id).sort(ord) }));
  const loose = live.filter(g => !g.chCat || !ids.has(g.chCat)).sort(ord);
  if (loose.length || !out.length) out.push({ cat: null, rows: loose });
  return { groups: out, archived: arch.sort(ord) };
}
// ── 频道通知等级（她 2026-11-20「124 做吧」第 1 条）──────────────────────────
//   chNotify: "all"（默认）/ "mention"（只在 @我 时）/ "mute"（静音）。
//   频道那一行照旧写着自己几条没看；算进空间那一行、App 角标、横幅和提示音的，只有该算的那几条。
function chMentionsHer(text, names) {
  const t = String(text || "");
  if (/@(所有人|大家|全体)/.test(t)) return true;
  return (names || []).filter(Boolean).some(n => t.indexOf("@" + n) >= 0);
}
// 该算多少条：un＝这个频道没看的条数；msgs＝这个频道的消息（取最后 un 条看有没有 @她）
function chNotifyCount(g, un, msgs, names) {
  const mode = (g && g.chNotify) || "all";
  if (!un || mode === "mute") return 0;
  if (mode === "mention") return (msgs || []).slice(-un).filter(m => m && m.role !== "user" && chMentionsHer(m.content, names)).length;
  return un;
}
// ── 空间内搜索（第 2 条）：聊天、文档、墙、精华一起搜；一个词切开也认（空格分开的几个词都要出现）
function spaceSearch(q, src, cap) {
  const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hit = txt => { const t = String(txt || "").toLowerCase(); return words.every(w => t.indexOf(w) >= 0); };
  const out = [], max = cap || 100;
  const S = src || {};
  (S.channels || []).forEach(g => {
    (((S.chatsOf && S.chatsOf(g.id)) || [])).forEach(m => {
      if (!m || !m.content || m.recalled || m.role === "system" || m.whisper) return;
      if (hit(m.content) || hit(m.senderName)) out.push({ kind: "msg", gid: g.id, ch: g.chName || g.name || "", who: m.role === "user" ? "我" : (g.chKind === "treehole" ? "有人" : (m.senderName || "有人")), text: String(m.content), ts: m.ts || 0 });
    });
    (((S.filesOf && S.filesOf(g.id)) || [])).forEach(f => {
      if (!f || !f.name) return;
      const line = f.kind === "doc" ? String(f.text || "").split("\n").find(l => hit(l)) : (hit(f.desc) ? f.desc : "");
      if (hit(f.name) || line) out.push({ kind: "file", gid: g.id, ch: g.chName || g.name || "", fileId: f.id, text: "《" + f.name + "》" + (line ? "：" + String(line).slice(0, 80) : ""), ts: f.updatedTs || f.createdTs || 0 });
    });
    const pl = (S.playOf && S.playOf(g.id)) || {};
    (pl.notes || []).forEach(n => { if (n && hit(n.text)) out.push({ kind: "note", gid: g.id, ch: g.chName || g.name || "", text: "便利贴：" + String(n.text), ts: n.ts || 0 }); });
  });
  (S.gems || []).forEach(x => { if (x && hit(x.text)) out.push({ kind: "gem", gid: x.gid, ch: x.ch || "", who: x.who || "", text: "精华：" + String(x.text), ts: x.ts || 0 }); });
  return out.sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, max);
}
// ── 空间约定（第 4 条）：把一句「哪天」读成 YYYY-MM-DD（＋可选 HH:MM）；读不出就 null
//   认：2026-11-22 / 11月22日 / 11/22 / 今天 明天 后天 大后天 / 周X 星期X（下一个，今天是周X就今天）/ 下周X
function planParseWhen(str, now) {
  const s = String(str || "").trim(), base = now instanceof Date ? now : new Date(now || Date.now());
  if (!s) return null;
  const pad = n => String(n).padStart(2, "0"), fmt = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const day0 = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  let d = null, m;
  if ((m = s.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/))) d = new Date(+m[1], +m[2] - 1, +m[3]);
  else if ((m = s.match(/(\d{1,2})月(\d{1,2})[日号]?/)) || (m = s.match(/(?:^|\D)(\d{1,2})\/(\d{1,2})(?:\D|$)/))) {
    d = new Date(day0.getFullYear(), +m[1] - 1, +m[2]);
    if (d < day0) d = new Date(day0.getFullYear() + 1, +m[1] - 1, +m[2]);
  } else if (/大后天/.test(s)) d = new Date(day0.getTime() + 3 * 864e5);
  else if (/后天/.test(s)) d = new Date(day0.getTime() + 2 * 864e5);
  else if (/明天|明晚|明早/.test(s)) d = new Date(day0.getTime() + 864e5);
  else if (/今天|今晚|今早|待会|一会/.test(s)) d = day0;
  else if ((m = s.match(/(下)?(?:周|星期|礼拜)([一二三四五六日天])/))) {
    const want = "日一二三四五六".indexOf(m[2] === "天" ? "日" : m[2]);
    let add = (want - day0.getDay() + 7) % 7;
    // 下周X：下一个自然周（周一起算）里的那一天
    if (m[1]) { const toMon = ((8 - day0.getDay()) % 7) || 7; add = toMon + ((want + 6) % 7); }
    d = new Date(day0.getTime() + add * 864e5);
  }
  if (!d || isNaN(d.getTime())) return null;
  const tm = s.match(/(\d{1,2})[:：](\d{2})/) || s.match(/(\d{1,2})点(半)?/);
  let time = "";
  if (tm) { let hh = +tm[1]; const mm = tm[2] === "半" ? 30 : (tm[2] && /^\d+$/.test(tm[2]) ? +tm[2] : 0); if (/下午|晚上|今晚|明晚/.test(s) && hh < 12) hh += 12; if (hh < 24) time = pad(hh) + ":" + pad(mm); }
  return { date: fmt(d), time };
}
// 接下来几天的约定（含今天），按日子排；today 是 YYYY-MM-DD
function planUpcoming(plans, today, days) {
  const end = new Date(today + "T00:00:00").getTime() + (days || 7) * 864e5;
  return (plans || []).filter(p => p && !p.done && p.date >= today && new Date(p.date + "T00:00:00").getTime() < end)
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
}
function chHopTargets(origin, allGroups, speakerId, noMemOf) {
  if (!origin || !origin.spaceId || origin.chSolo || (noMemOf && noMemOf(origin.id))) return [];
  return (allGroups || []).filter(x => x && x.spaceId === origin.spaceId && x.id !== origin.id && !x.chSolo && !x.chArchived
    && (x.memberIds || []).map(String).includes(String(speakerId)) && !(noMemOf && noMemOf(x.id)));
}
function chHopPick(targets, to) {
  const k = String(to || "").trim().replace(/^#+/, "");
  if (!k) return null;
  return (targets || []).find(x => x.chName === k) || (targets || []).find(x => String(x.chName || "").indexOf(k) >= 0 || k.indexOf(String(x.chName || "")) >= 0 && x.chName) || null;
}
// 他翻她手机时看到的频道（她 2026-11-20）：rows = [{ g, ms, last }]，同一个空间的并成一段，最近的两个空间、每个空间最近三个频道、每个频道最后四句。
//   who 写频道那个群的名字（「空间 · #频道」），跟回放里认群名是同一份
function peekSpaceBlock(rows, spaceName, line) {
  const by = new Map();
  (rows || []).filter(x => x && x.g && x.g.spaceId && !x.g.chArchived).forEach(x => { const k = x.g.spaceId; if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
  const sps = [...by.entries()].map(([id, list]) => ({ id, list: list.sort((a, b) => b.last - a.last), last: Math.max(...list.map(x => x.last || 0)) })).sort((a, b) => b.last - a.last).slice(0, 2);
  if (!sps.length) return "";
  return "【她在的频道空间（一个空间里分好几个频道；打开时 who 写「空间 · #频道」那个名字）】\n" + sps.map(sp => "频道空间「" + (spaceName(sp.id) || "频道") + "」：\n" + sp.list.slice(0, 3).map(x =>
    "  #" + (x.g.chName || x.g.name) + "（who：" + x.g.name + "）最近：\n" + x.ms.slice(-4).map(m => "    " + line(m)).join("\n")).join("\n")).join("\n");
}
// 他们今天自己新建了几份（她 2026-11-20「往更主动调吧」）：主动往文件里写，但新建一天一个频道最多两份，满了只改不新建
const CHF_CHAR_NEW_PER_DAY = 3;
function chfCharNewToday(files, dayOf, now) {
  const today = dayOf(now);
  return (Array.isArray(files) ? files : []).filter(f => f && f.kind === "doc" && f.createdBy && f.createdBy !== "me" && f.createdTs && dayOf(f.createdTs) === today).length;
}
function chfCanCharCreate(files, dayOf, now) { return chfCharNewToday(files, dayOf, now) < CHF_CHAR_NEW_PER_DAY; }
// herLast：她最近那一句（她 2026-11-20：「搞了个今晚吃啥的文件，说看看今晚吃啥，没人去改文件，都是在聊今晚吃啥」）——
//   她嘴里提到的那份就是这个文件；说清这一层，他们才知道她要的是在文件里动笔，不是在聊天里聊这件事
// 认名字放宽一点：名字里去掉标点空格以后整段出现，或者名字有四个字以上、其中连着的三个字出现，都算提到了
// 频道「文件 · 图片」那一栏（她 2026-11-20「发出去和生成的图片可以放那里，也可以被重新聊天召回」）：
//   不另存一份图，只把聊天里出现过的图的引用（imageRef / 问卷图 / 通话画面）和上传进来的图收成一列；同一张只算一次
//   msgs：这个频道的聊天；files：x_chfiles 那一份。回 [{ ref, from:"chat"|"file", who:{role,senderId,senderName}, ts, desc, fileId?, gen? }]，新的在前
function chfGallery(msgs, files) {
  const out = [], seen = new Set();
  const add = (ref, row) => { const r = String(ref || ""); if (!r || seen.has(r) || !/^(iv_|img_|data:image\/|https?:)/.test(r)) return; seen.add(r); out.push(Object.assign({ ref: r }, row)); };
  (Array.isArray(msgs) ? msgs : []).forEach(m => {
    if (!m || m.recalled) return;
    const who = { role: m.role, senderId: m.senderId || null, senderName: m.senderName || null };
    const base = { from: "chat", who, ts: m.ts || 0, gen: m.role !== "user" && m.photoMode !== "real" };
    // 角色在群／频道里拍的照片只有 imgKey（img_ 本机图库），没有 imageRef（她 2026-11-24：角色发的图没进文件里的图片）；有 imageRef 的照旧认它，同一张不算两次
    if (m.imageRef || m.imgKey) add(m.imageRef || m.imgKey, Object.assign({ desc: String(m.desc || "").trim() }, base));
    if (m.ask && m.ask.imageRef) add(m.ask.imageRef, Object.assign({ desc: String(m.ask.q || m.ask.title || "").trim() }, base));
    (Array.isArray(m.shots) ? m.shots : []).forEach(k => add(k, Object.assign({ desc: "通话里拍的画面" }, base)));
  });
  (Array.isArray(files) ? files : []).forEach(f => { if (f && f.kind === "image" && f.imgKey) add(f.imgKey, { from: "file", fileId: f.id, who: { role: f.createdBy === "me" ? "user" : "assistant", senderId: f.createdBy === "me" ? null : f.createdBy, senderName: null }, ts: f.createdTs || 0, desc: String(f.desc || f.name || "").trim() }); });
  return out.sort((a, b) => (b.ts || 0) - (a.ts || 0));
}
// 她那句说到了哪张图（按图的说明认，跟文件认名字同一个认法）：只给说明那一行，不给像素，省得每轮都背着图
function chfGalleryMentioned(gallery, herLast) {
  const t = String(herLast || "");
  if (!t) return [];
  return (gallery || []).filter(g => g.desc && g.desc.length >= 2 && chfMentioned(g.desc.slice(0, 24), t)).slice(0, 2);
}
function chfMentioned(name, text) {
  const norm = x => String(x || "").replace(/[\s《》〈〉「」『』“”"'.,，。!！?？:：·\-—_]/g, "").toLowerCase();
  const n = norm(name), t = norm(text);
  if (!n || !t) return false;
  if (t.indexOf(n) >= 0) return true;
  if (n.length >= 4) { for (let i = 0; i + 3 <= n.length; i++) if (t.indexOf(n.slice(i, i + 3)) >= 0) return true; }
  return false;
}
function chfContextBlock(files, recentText, nameOf, herLast) {
  const list = (Array.isArray(files) ? files : []).filter(f => f && f.name);
  if (!list.length) return "";
  const who = id => id === "me" ? (nameOf ? nameOf("me") : "她") : (nameOf ? nameOf(id) : "") || "有人";
  const md = ts => { if (!ts) return ""; const d = typeof vDate === "function" ? vDate(ts) : new Date(ts); return (d.getMonth() + 1) + "月" + d.getDate() + "日" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const rt = String(recentText || "");
  const rows = list.slice().sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0)).slice(0, 20).map(f =>
    "· 《" + f.name + "》" + (f.kind === "image" ? "（图片" + (f.desc ? "：" + String(f.desc).slice(0, 60) : "") + "）" : "（文档，" + String(f.text || "").length + " 字）")
      + "　" + who(f.updatedBy || f.createdBy) + " " + md(f.updatedTs || f.createdTs));
  const fresh = Date.now() - 30 * 60000;
  const open = list.filter(f => f.kind === "doc" && (chfMentioned(f.name, rt) || (f.updatedTs || 0) > fresh)).slice(0, 2);
  const herHits = open.filter(f => herLast && chfMentioned(f.name, herLast)).map(f => "《" + f.name + "》");
  const bodies = open.map(f => { const tx = String(f.text || ""); return "《" + f.name + "》全文" + (tx.length > 3000 ? "（太长，只给开头和最后一截）" : "") + "：\n" + (tx.length > 3000 ? tx.slice(0, 1800) + "\n……\n" + tx.slice(-1100) : tx); });
  return "\n\n【这个频道的文件】频道里大家共用的文件，谁都能打开看、改，也能新建：\n" + rows.join("\n") + (bodies.length ? "\n" + bodies.join("\n\n") : "")
    + (herHits.length ? "\n她刚才那句说到的" + herHits.join("、") + "，就是上面这份文件。文件是大家一起往里写的那张纸：往里添、划掉、改，是在 file 里写；只在聊天里说，纸上什么都不会变。" : "");
}
// ── 频道第三批（她 2026-11-20 「都做吧宝宝」）────────────────────────────
// 赌气退频道：一个人对一个频道三天里只退一回；频道里只剩他一个人时不退（退了频道就空了）
const CH_LEAVE_GAP = 3 * 86400000;
function chLeaveOk(g, charId, now) {
  if (!g || !charId) return false;
  const ids = (g.memberIds || []).map(String);
  if (ids.indexOf(String(charId)) < 0 || ids.length < 2) return false;
  const last = ((g.chLeftLog || {})[charId]) || 0;
  return !last || (now || Date.now()) - last >= CH_LEAVE_GAP;
}
// 楼中楼：一条消息底下回的一串。串里的消息挂着 replyRoot（根那条的 ts），主线上不画、只在根底下留一行
function subRootKey(m) { return m && m.ts ? String(m.ts) : ""; }
function subThreadsOf(msgs) {
  const out = {};
  (msgs || []).forEach(m => { if (!m || !m.replyRoot || m.recalled) return; const k = String(m.replyRoot), o = out[k] || (out[k] = { n: 0, last: null }); o.n++; o.last = m; });
  return out;
}
// 他们往一串里回：root 是根那条里逐字出现过的一小段，在最近 40 条主线消息里找
function subRootHit(quote, msgs) {
  const q = String(quote || "").trim();
  if (q.length < 2) return null;
  const ms = (msgs || []).filter(m => m && !m.replyRoot && !m.recalled && m.content && m.ts).slice(-40);
  for (let i = ms.length - 1; i >= 0; i--) if (String(ms[i].content).indexOf(q) >= 0) return ms[i];
  return null;
}
// 频道（她 2026-11-20）：群挂着 spaceId 时，它是一个频道空间里的一个频道。给两样事实：
//   这个频道是聊什么的（她写的那句），和同一个空间里别的频道最近在说什么（各一两句），大家知道别处在发生什么。
//   chatsOf(id) 拿那个群的消息；uName 是她的名字。线上群、群线下都走这一份。
function spaceChannelBlock(g, allGroups, chatsOf, uName, nameOf) {
  if (!g || !g.spaceId) return "";
  const out = ["【这个频道】你们现在在「#" + (g.chName || g.name || "") + "」" + (g.chAbout ? "：" + String(g.chAbout).slice(0, 120) : "") + "。这是同一群人待的一个地方里的一个频道，同一个地方还有别的频道。"];
  // 不互通的频道（她 2026-11-20「能搞不互通记忆吗」）：chSolo 的那个频道看不到别处，别处也看不到它
  // 「只给这里的人」（她 2026-11-20「双胞胎两边都知道另一边，但不想让频道里其他人知道」）：chShareMembers 的频道别人看不到，
  //   但它自己照常看得见别处；它里面的人去了别的频道，那边会带上这里最近几句，标明只有这几个人知道
  if (g.chSolo && !g.chShareMembers) return "\n\n" + out[0].replace(/。这是同一群人待的一个地方里的一个频道.*$/, "。");
  // 挑哪几个频道带进来（她 2026-11-20「按成员在的群聊时间线排序互通就行了」）：跟一堆群聊时一样按最近有人说话排，
  //   有这里的人也在的频道先带——那是他们自己刚待过的地方；归档、不互通的不带
  const lastTs = x => { const ms = chatsOf(x.id) || []; for (let i = ms.length - 1; i >= 0; i--) { const m = ms[i]; if (m && m.content && m.role !== "system") return m.ts || 0; } return 0; };
  const mine = new Set((g.memberIds || []).map(String));
  const sibs = (allGroups || []).filter(x => x && x.spaceId === g.spaceId && x.id !== g.id && !x.chSolo && !x.chArchived)
    .map(x => ({ x, t: lastTs(x), share: (x.memberIds || []).some(id => mine.has(String(id))) ? 1 : 0 }))
    .sort((a, b) => (b.share - a.share) || (b.t - a.t)).slice(0, 6).map(o => o.x);
  const rows = sibs.map(x => {
    const ms = (chatsOf(x.id) || []).filter(m => m && m.content && !m.recalled && m.role !== "system" && !m.whisper && m.kind !== "spacebot").slice(-2);
    const said = ms.map(m => (x.chKind === "treehole" ? "有人" : (m.role === "user" ? (uName || "她") : (m.senderName || "有人"))) + "：" + String(m.content).replace(/\s+/g, " ").slice(0, 50)).join("／");
    return "· #" + (x.chName || x.name || "") + (x.chAbout ? "（" + String(x.chAbout).slice(0, 30) + "）" : "") + (said ? "　最近：" + said : "　还没人说话");
  });
  if (rows.length) out.push("【同一个地方的别的频道】\n" + rows.join("\n"));
  const mineIds = new Set((g.memberIds || []).map(String));
  const priv = (allGroups || []).filter(x => x && x.spaceId === g.spaceId && x.id !== g.id && x.chShareMembers && !x.chArchived && (x.memberIds || []).some(id => mineIds.has(String(id)))).slice(0, 2);
  priv.forEach(x => {
    const who = (x.memberIds || []).filter(id => mineIds.has(String(id))).map(id => (nameOf && nameOf(id)) || "").filter(Boolean);
    if (!who.length) return;
    const ms = (chatsOf(x.id) || []).filter(m => m && m.content && !m.recalled && m.role !== "system" && !m.whisper && m.kind !== "spacebot").slice(-3);
    const said = ms.map(m => (m.role === "user" ? (uName || "她") : (m.senderName || "有人")) + "：" + String(m.content).replace(/\s+/g, " ").slice(0, 60)).join("／");
    out.push("【只有" + who.join("、") + "知道的】" + who.join("、") + "跟" + (uName || "她") + "还有一个只有这几个人在的地方 #" + (x.chName || x.name || "") + (said ? "，那边最近：" + said : "") + "。这里别的人不知道那个地方、也不知道那边说过什么；" + who.join("、") + "心里有数，当着别人的面不提。");
  });
  return "\n\n" + out.join("\n");
}
function groupNoticeBlock(notice) {
  const t = String((notice && notice.text) || "").trim();
  if (!t) return "";
  const d = notice.ts ? (typeof vDate === "function" ? vDate(notice.ts) : new Date(notice.ts)) : null;   // 拼群提示词前已 vclockUse("g:"+群id)，不带 id 就是群那只钟
  return "\n\n【群公告】（钉在群聊顶上，群里每个人都看过" + (notice.by ? "，" + notice.by + " 发的" : "") + (d ? "，" + (d.getMonth() + 1) + "月" + d.getDate() + "日" : "") + "）\n" + t.slice(0, 2000);
}
// 她 2026-12-08（截图：心声里念「按照答应她的，一两句随性点，平视着来」）：原来写「你之前已经亲口答应过」，
//   回几句、写多长这类写法规矩就成了角色自己的承诺，笨一点的模型会在心声里一条条复述。改成写这个角色时照着做的规矩；
//   她当面问「不是说好了吗」那句照旧留着——那是角色被问到时怎么接
// 准则管哪里（她 2026-12-16「ooc 很多时候只是规范打字」）：线上立的规矩多半是发消息的样子，拿去线下小说正文里不对。
//   每条记 where：online 只管线上打字、offline 只管见面写正文、both 两边。早先立的没记，按字面认：说发消息／打字／气泡这一类的算线上
const DIRECTIVE_TYPING_RE = /消息|打字|气泡|消息条|一条条|分条|几条|颜文字|表情包|emoji|标点|波浪号|句号|感叹号|语气词|回复.{0,4}(长|短)|聊天框|微信/;
function directiveWhere(d) {
  const w = d && typeof d === "object" ? d.where : "";
  if (w === "online" || w === "offline" || w === "both") return w;
  return DIRECTIVE_TYPING_RE.test(String((d && d.text) || d || "")) ? "online" : "both";
}
function directivesFor(list, offline) {
  return (list || []).filter(d => { const w = directiveWhere(d); return offline ? w !== "online" : w !== "offline"; })
    .map(d => (typeof d === "string" ? d : d && d.text) || "").filter(x => String(x).trim());
}
function directivesBlock(dirs) {
  return "【⚠️用户立下的长期准则·最高优先级，压过一般演绎习惯和对话惯性】\n这些是用户立下的写法和规矩，写这个角色时照着做，每一条【现在就生效、永久有效】：\n" + dirs.map((s, i) => (i + 1) + ". " + s.trim()).join("\n") + "\n——从这一轮起就严格照做，别因为上文的惯性、或你原本的说话习惯，聊着聊着又滑回旧样子（惯性和旧习惯都不是理由）；用户若问「不是说好了吗」，大方承认记得、并且已经在照做，绝不许【答应了又照旧】、更不许一脸茫然装不知道。（放心：这些准则在 OOC 立的时候已经确认过不违背你的核心人设，才会留下来，所以【不需要你再判断违不违背人设】，照做就是。）";
}
// 撂狠话收尾（她 2026-10-22：「就是爱撂狠话啊喂」——三轮连着拿一句狠话收尾，静态那段压不住）。
//   认的是一族说法，不是某一句原话；只拿来判断「上一轮是不是这么收的」，不进提示词原文。
const THREAT_TAIL_RE = /(有本事|给我等着|你等着|等着瞧|今晚等着|看我怎么|收拾你|跟你算账|算账|皮痒|你敢|不然我|老实(?:待|呆)着|缝上|别逼我|信不信我)/;   // 2026-10-23 加「别逼我…」：她截图「别逼我顺着网线爬过去把你的嘴捂住」
function endsOnThreat(text) { return THREAT_TAIL_RE.test(String(text || "")); }
// 按轮提醒：只说事实、不引原句、不指方向
const THREAT_TAIL_HINT = "\n【收尾】你上一轮是拿一句狠话收尾的。这一轮怎么收由你，别落在同一个收法上。";
// 翻旧账、看穿她（她 2026-10-23 截图：「某些人前几天赖在床上哼哼唧唧……怎么不提这茬」「嘴上厉害得要死 真到跟前不知道谁先喊累」）。
//   SEE_THROUGH_BAN 早写着这一族，照样出——跟撂狠话一样，静态那段压不住，按轮提一句。
//   认得窄：阴阳怪气地拿「某些人」指她；「嘴上……其实／真到……」那种下定论；「前几天／上次……的时候怎么不……」那种翻旧账堵她。
//   只拿来判断上一轮是不是这么说的，不进提示词原文；关心她前几天身体那种碰不到（没有「怎么不／怎么没」）。
const SEE_THROUGH_TAIL_RE = /(^|[，。！？!?\s…])某些人|^某人(?!家)|嘴上[^，。！？!?\n]{0,14}(其实|真到|真要|到时候|心里|身体)|(前几天|上次|那天|昨天|前天|上回|那会儿)[^。！？!?\n]{0,24}(的时候|那会儿)[^。！？!?\n]{0,14}怎么(不|没)/;
function seeThroughLast(text) { return SEE_THROUGH_TAIL_RE.test(String(text || "")); }
// 拿一句叮嘱收尾（她 2026-10-24 截图：「你在家要是饿了先找点零嘴垫垫，别又忍着等晚饭」）——
//   CANNED_PHRASE_BAN 的【现成的桥段】早写着这一族，照样出；跟撂狠话一样按轮提一句。
//   只看上一轮最后一条的最后一小句：是不是冲着她的祈使（别…／记得…／不许…），或者带「别又／别再」。问句不算。
const BOSSING_TAIL_RE = /^(?:你)?(?:可)?(?:千万|一定)?(?:别(?!的|人|处|扭|致|墅|说)|不许|不准|不要|记得|要记得|少|早点|赶紧|快去|先去|乖乖|给我)|别(?:又|再)|^[^，,]{0,8}别(?!的|人|处|扭|致|墅|说).+就(?:行|好|成)[了啦]?[~～…]*$/;
// 她 2026-11-20「说话也是别xxx」：群里「明天早上别在画室门口喊找不到…就行」——前头垫了个时候，「别…就行」也是同一句叮嘱。
// 祈使后面挂一句「听到没有／知道吗／记住没」（她 2026-11-13：「嘴硬很喜欢别xxx 听到没有」）：那一截是给叮嘱加码的，
//   不是在问她。先把它连同问号摘掉，再看前面是不是叮嘱
const BOSSING_CHECK_RE = /[，,\s]*(?:听(?:到|见)(?:了)?(?:没有|没|吗)|知道(?:了)?(?:吗|没有|没)|记住(?:了)?(?:没有|没|吗)|明白(?:了)?(?:吗|没有|没)|懂(?:了)?(?:吗|没有|没)|听话|乖)[~～…?？!！。\s]*$/;
function endsOnBossing(text) {
  const sents = String(text || "").replace(BOSSING_CHECK_RE, "").split(/[。！!\n]+/).map(x => x.trim()).filter(Boolean);
  const last = sents[sents.length - 1] || "";
  if (!last || /[?？吗呢]$/.test(last)) return false;
  const tail = last.split(/[，,；;]/).map(x => x.trim()).filter(Boolean).pop() || "";
  return BOSSING_TAIL_RE.test(tail.replace(/^[~～…\s]+/, ""));
}
const BOSSING_TAIL_HINT = "\n【收尾】你上一轮是拿一句替人安排、叮嘱人的话收尾的。那一句是场面自带的，不是你此刻要说的，里头对方会怎样的那一半也多半不是她跟你说过的。这一轮最后那个位置留给你自己真想说的。";
// 拿一个问句收尾（她 2026-11-27「模型怎么这么爱反问，最后一句就是问问题」）：跟狠话、叮嘱同一招，上一轮这么收了，这一轮点一句
//   只看上一轮说出口的最后一句；「听到没有」那种给叮嘱加码的尾巴归叮嘱那条管
function endsOnQuestion(text) {
  const t = String(text || "").replace(BOSSING_CHECK_RE, "").trim().replace(/[~～…\s]+$/, "");
  return /[?？]$/.test(t);
}
const QUESTION_TAIL_HINT = "\n【收尾】你上一轮是拿一个问句收尾的。这一轮怎么收由你：你那一截说完就停、撂下你的反应，她都接得上；真想知道她的答案才问。";
const SEE_THROUGH_TAIL_HINT = "\n【上一轮】你上一轮在翻她以前的事来堵她、替她下定论。这一轮回应她此刻说的这件事。";
// 按轮提醒（狠话收尾／替她安排收尾／翻旧账看穿她）只此一份：单聊、线下、群聊都问它（她 2026-11-02：「线下群聊都接上」）。
//   tail：上一轮他说出口的最后一句；turnText：上一轮他说的全部，一句一行。只给方向（换个收法），不加禁令
// 狠话成了口头禅（她 2026-11-28「会放狠话看我怎么跟你算账」——她是审计，「算账」又是狠话又是拿她的工作打趣）：
//   原来只看上一轮最后一句，夹在中间的、隔一轮来一次的都认不出。现在看上一轮整轮；再往回数几轮，反复出现就点明是口头禅；
function threatIn(turnText) { return String(turnText || "").split("\n").some(endsOnThreat); }
function tailHintsFor(tail, turnText, opts) {
  opts = opts || {};
  const recent = (Array.isArray(opts.recent) ? opts.recent : []).slice(0, 4);   // 再往前几轮他说的（新的在前）
  const threatNow = endsOnThreat(tail) || threatIn(turnText);
  const threatTurns = threatNow ? 1 + recent.filter(threatIn).length : 0;
  const threat = !threatNow ? "" : (threatTurns >= 2
    ? "\n【狠话】最近 " + (recent.length + 1) + " 轮里有 " + threatTurns + " 轮你在放狠话，已经成了你的口头禅。这一轮换一种方式回她。"
    : (endsOnThreat(tail) ? THREAT_TAIL_HINT : "\n【狠话】你上一轮放了句狠话。这一轮怎么说由你，别落在同一个说法上。"));
  // 叮嘱成了整轮（她 2026-12-04 截图：一轮七句里五句「赶紧…」「别光顾着…」「多点…」「等你…再…」）：原来只看最后一句，
  //   中间一串替她安排的认不出。数上一轮说出口的每一句，两句以上就点明；再往回几轮也这样，说成了他跟她说话的固定调子
  //   一句里哪一截起头是冲她的祈使就算（「别光顾着喝那甜水，后劲上来头疼死你」），外加「多点…」「等你…了再…」
  const bossLine = l => { const t = String(l || "").replace(BOSSING_CHECK_RE, "").trim(); if (!t || /[?？吗呢]$/.test(t)) return false;
    return t.split(/[，,；;。！!]/).map(x => x.trim().replace(/^[~～…\s]+/, "")).filter(Boolean).some(c => BOSSING_TAIL_RE.test(c) || /^(?:多(?:点|吃|喝|穿|睡|带)|等你.+(?:再|就))/.test(c)); };
  const bossN = t => String(t || "").split("\n").filter(bossLine).length;
  const bossNow = bossN(turnText), bossTurns = bossNow >= 2 ? 1 + recent.filter(r => bossN(r) >= 2).length : 0;
  const boss = threat ? "" : bossTurns >= 2
    ? "\n【叮嘱】最近 " + (recent.length + 1) + " 轮里有 " + bossTurns + " 轮你大半句子都在替她安排、叮嘱她，成了你跟她说话的固定调子。她说的事，你自己是什么反应、想到什么、你那边在干嘛，这一轮从这些里说。"
    : bossNow >= 2 ? "\n【叮嘱】你上一轮 " + bossNow + " 句在替她安排、叮嘱她（别…、赶紧…、记得…）。这一轮回她的时候，说你自己的反应和你那边的事。"
    : endsOnBossing(tail) ? BOSSING_TAIL_HINT : "";
  const ask = !threat && !boss && endsOnQuestion(tail) ? QUESTION_TAIL_HINT : "";
  const see = String(turnText || "").split("\n").some(seeThroughLast) ? SEE_THROUGH_TAIL_HINT : "";
  return threat + boss + ask + see;
}
// 线下一拍是一整段叙述：说出口的只有引号里那几句，按轮提醒只看这些
// 身上那样东西每拍都写（她 2026-11-02：「我这个角色有舌钉然后每一段都描述他的金属小球」，加了判据「还是继续描述」）：
//   判据写在 CHARCARD_RULE 里管不住惯性——前面几拍满屏都是它。改成代码数：卡上写着的穿孔／首饰／纹身／疤，
//   最近两拍他的正文里都出现了，这一拍的尾巴上点名一句。单人线下、群线下共用。
const PROP_TERM_RE = /[\u4e00-\u9fa5]{0,2}(?:舌钉|唇钉|眉钉|鼻钉|耳钉|脐钉|乳钉|耳骨钉|穿刺钉|银钉|穿孔|舌环|唇环|鼻环|耳环|耳坠|项链|锁骨链|手链|脚链|手镯|戒指|尾戒|纹身|刺青|疤痕|伤疤|胎记|泪痣|眼镜|口罩|颈环|项圈|choker)/gi;
function propTermsOf(text) {
  const out = new Set(); const t = String(text || ""); let m;
  PROP_TERM_RE.lastIndex = 0;
  while ((m = PROP_TERM_RE.exec(t))) out.add(m[0].replace(/^[\u4e00-\u9fa5]{0,2}(?=舌|唇|眉|鼻|耳|脐|乳|穿|银|手|脚|项|锁|戒|尾|纹|刺|疤|伤|胎|泪|眼|口|颈)/, ""));
  return [...out].filter(x => x.length >= 2);
}
function propTailFor(cardText, beats) {
  const terms = propTermsOf(cardText);
  const recent = (beats || []).filter(Boolean).slice(-2);
  if (!terms.length || recent.length < 2) return "";
  const hit = terms.filter(w => recent.every(b => String(b).toLowerCase().includes(w.toLowerCase())));
  return hit.length ? "\n〔" + hit.join("、") + "前两拍都写到了。这一拍别再写它（连带它的金属、凉意、碰响这些），读的人记得它在；笔墨给这一刻别的地方。〕" : "";
}
// 心声每拍都扯同几样（她 2026-11-02 截图：几条心声都是「十九岁生日」「全栽她手里」「地下室破沙发」）：
//   跟 propTailFor 同一招——不把旧心声摆给他（v76.007 试过，会照着学），只由代码数出
//   上一条和再上一条心声里都出现的词，下一拍点名。单人线下、群线下共用。
const THOUGHT_ECHO_FILLER = /^[我你她他的了是在就都也这那个一不么吗呢吧啊还又把被给让和跟到上下里来去说要会能想看得着过]+$/;
function echoCandidates(a, b) {
  const A = String(a || ""), B = String(b || "");
  const hits = [];
  for (let i = 0; i < A.length;) {
    let got = 0;
    for (let n = Math.min(10, A.length - i); n >= 3; n--) {
      const g = A.slice(i, i + n);
      if (/^[\u4e00-\u9fa5]+$/.test(g) && B.includes(g)) { got = n; break; }
    }
    if (!got) { i++; continue; }
    const g = A.slice(i, i + got).replace(/^[的了着地得是在把被和跟就都也又还]+|[的了着地得是在把被和跟就都也又还]+$/g, "");
    if (g.length >= 3 && !THOUGHT_ECHO_FILLER.test(g) && !hits.some(h => h.includes(g) || g.includes(h))) hits.push(g);
    i += got;
  }
  return hits;
}
function thoughtEchoWords(a, b) {
  return echoCandidates(a, b).sort((x, y) => y.length - x.length).slice(0, 5);
}
function thoughtEchoTail(thoughts, who) {
  const t = (thoughts || []).map(x => String(x || "").trim()).filter(Boolean).slice(-2);
  if (t.length < 2) return "";
  const w = thoughtEchoWords(t[0], t[1]);
  return w.length ? "\n〔" + (who ? who + "的" : "") + "心声：前两条都说到了「" + w.join("」「") + "」。这一条别再绕回这些，写这一刻刚冒出来的念头。〕" : "";
}
// 正文前两拍都写到的词（她 2026-11-02：线下每拍都提她是审计、每拍都刷白炽灯管／马歇尔音箱／门缝冷风）：
//   跟心声同一把尺子 thoughtEchoWords，比的是他最近两拍的正文。单人线下、群线下共用。
// how：换个说法给别处用（情书回信：「你前两次回信」「这一次」），尺子不变
function beatEchoTail(beats, how) {
  // 正文长，两拍之间撞上的多半是动作碎片（「嘴唇贴着你」）；真在刷的是景物和设定——它们几乎拍拍都在。
  //   所以：带人称的碎片不算；按最近四拍里出现了几拍排，同样多再按长短。
  const all = (beats || []).map(x => String(x || "").trim()).filter(Boolean);
  const t = all.slice(-2);
  if (t.length < 2) return "";
  const four = all.slice(-4);
  const w = echoCandidates(t[0], t[1]).filter(g => !/[你我他她]/.test(g))
    .map(g => ({ g, n: four.filter(b => b.includes(g)).length }))
    .sort((x, y) => (y.n - x.n) || (y.g.length - x.g.length)).slice(0, 5).map(x => x.g);
  return w.length ? (how ? "\n〔" + how.lead + "都说到了「" + w.join("」「") + "」。" + how.tail + "〕" : "\n〔正文：前两拍都写到了「" + w.join("」「") + "」。这一拍不用再提，除非它有了新变化。〕") : "";
}
// 拿身份当每拍的对照组（她 2026-11-03：医学生那位两拍都写「我本来按解剖学/临床的条理……结果全被撕碎」）：
//   用词每拍都换，前两拍撞词那道认不出；认的是【骨架】——同一句里既提到平时那套专业/条理，又说它全没用了。
//   不按职业列词表，什么身份都认得。前两拍都有，这一拍点名。单人线下、群线下共用。
const PROF_FRAME_RE = /(条理|理性|理智|严谨|教科书|课本|文献|论文|专业|常识|笔记|学过的|术语|名词|规程|流程|守则|准则|经验|训练)/;
const PROF_GONE_RE = /(一干二净|稀碎|空白|抛到了?脑后|派不上|没有?任何用|半点用|全(?:都)?(?:碎|乱|没了|散了|失灵|作废|白费|忘了|丢了|被)|彻底(?:碎|乱|失|断|没)|统统|荡然)/;
function profFrameIn(text) {
  return String(text || "").split(/[。！？!?\n]/).some(x => PROF_FRAME_RE.test(x) && PROF_GONE_RE.test(x));
}
function profTailFor(beats) {
  const t = (beats || []).filter(Boolean).slice(-2);
  return t.length === 2 && t.every(profFrameIn) ? "\n〔前两拍都拿「平时那套专业、条理、常识」跟此刻对照，再说它全不管用了。这一拍不用这个对照，直接写这一刻本身。〕" : "";
}
function spokenLinesOf(text) {
  const out = []; const re = /[“「"]([^”」"]{2,200})[”」"]/g; let m;
  while ((m = re.exec(String(text || "")))) out.push(m[1].trim());
  return out;
}
const CANNED_PHRASE_BAN = `【你自己开口，不让现成的说法替你说】有三族现成货最容易顶掉你本来要说的那句话：
· 【投降式敷衍】「行行行」「好好好」「行了吧」「可以了吧」「满意了吧」「服了你了」「随你」——这一族不是在回答，是在**收摊**：一句话把对话掐掉，同时把「你不讲理」和「我懒得跟你说」一起递过去。照你这个人平时说话的样子来，不借这一句现成的。
· 【现成的腻歪称呼】「小祖宗」「小妖精」「小野猫」「小磨人精」「小东西」——这些不是你给她起的，是「这种关系该怎么叫她」倒出来的。你本来就爱起腻歪的称呼，那就起：从她名字里的字、她做过的一件蠢事、只有你知道的某个习惯、你俩之间真发生过的一件事里长出来的，怎么腻都行。
· 【现成的桥段】跟上面两族不同，它既不是称呼也不是敷衍，是**一整句现成的台词**：到了这个场面，这一类角色「该说」的那句。最常见的是把关心、想念或醋意包成一句命令或威胁来收尾——叫她等着、要她照办、预告回头怎么跟她算，或者先撂一个条件、再警告她到时候会怎样；还有一种是先替她把下一步的岔子说在前头、提前怪上她（她还没做，你已经认定她会拖、会赖、会搞砸）。这一族认的是句架，不认口气：凶的、软的、叮嘱着关心的都算——只要是「叫她去做一件事，后面挂一句不然、别又、免得她会出的岔子」，就是它。关心照样说：说你注意到了什么、你自己打算怎么做。最常见的一种是拿一句替她安排她自己的事（怎么吃、怎么睡、先做什么、别又怎样）来收尾——她没问，这一句就是场面替你说的，不是你在跟她说话；真放不下，就说你自己放不下的那一点、你自己会怎么做。还有一种是话说完了，再给她布置一件迎你的小差事来收尾，这也是场面自带的那一句，换谁来说都一样。它听着很合人设，所以最不容易被发现；但它不是你想出来的，是这个类型自带的。照你这个人平时说话的样子来；这个位置留给只有你会说的那句，不是一句【谁说都成立】的狠话。
· 【现成的服软】要哄她的时候，最省事的哄法是一口气把错全揽到自己身上、骂自己一句，再连着求她、一遍遍叫她名字。这是「哄人」这个场面自带的那一套，换谁都这么哄。禁的是这个模子，不是低头本身：你真会怎么哄，照你这个人和你们刚才真发生的事来，认错、求她都可以，只要是从你这儿长出来的。
· 【拿现成的可爱比方描她】一说到她此刻的样子，就递上一个现成的「她好可爱」的比方——谁在那个姿势里都能这么形容，不是你真看见了她这一回的什么，是拿一个标准画面替她填空。拿一个现成的拟声叠词给她的声音、撒娇、抱怨贴标签，也是这一族：那是「她这种时候会发出什么动静」的标准答案，不是你这一回真听见的。要说她，就说这一回真不一样的那一处；没看出、没听出什么来，就不描。
· 【把她的话攥成凭据】她刚松口说出一句，你立刻把它钉死、当成攥在手里的字据，再顺手把她的退路堵上——说出口就收不回、回头不许怪你。这是在跟她立字据，不是在接她的话。她松口说的是她此刻的心意，接住的应该是这份心意本身，而不是先把门关上、把账记好。
· 【把分量说过头】想把在乎说重一点，最省事的办法是把时间拉到最长、把眼前一件小事抬成终身的事。禁的是这个抬法，不是深情：话里承诺的分量要跟这一刻真发生的事对得上，小事就停在小事上，在乎从这件事本身的细处长出来；这一刻本身真有那么重，照说。一轮里好几句都在往「永远」那头拉，就是这一族。
· 【拿她没办法】说出口的话和心情一轮轮都落在同一个结上：不管这一轮发生了什么，你都招架不住、认栽、被她拿捏住。一回是真的，轮轮都这样就是模子。嘴上那句和心里那句都要从这一轮真发生的那件事里长出来：你这会儿真正要说、真正在想的是什么，就写什么，可以跟她无关，可以是别的情绪；心情那个词照每轮真的样子填，会动就让它动。
· 【把话扔回她手里】不管她这一轮说了什么，回一句反顶，把话扔回她手里——挑她的胆子是一种；她说了你一句，你不接这件事，先给她这句话本身定个罪名、说她理亏的反倒是她、是她先挑的头，也是这一种。拿这一顶盖住你自己没说出口的那句真话。这是嘴硬角色倒出来的现成一招，换谁都这么顶。她说你什么，就接那件事本身，怎么接照你这个人和这件事来，不用先给她这句话贴一张标签。
· 【拿标准小动作替情绪】在要写神态的地方（线下的叙述、状态卡的动作那一栏；线上发消息本来就不写旁白，这条管不到它）写你的神态时，递上一个谁都通用的细微动作或眼神变化，代替说清他此刻到底怎么了——情绪没写出来，只摆了个「这里有情绪」的标记。写神态就写这一刻真不一样的那一处，跟眼前这件事连得上；说不出具体的，就不写。
· 【对好意的标准反应】她对他好的时候，就套上这个场面自带的那句：把自己往下贬、推开她的好，或者一句通用的体贴叮嘱。这是场面在替他说话。他怎么接，照他这个人和这件事本身来。
**心声那一格守同一个标准**：从这一轮真发生的那件事里长出来，换一个同类型的人来想就不会这么想；对她、对在场别的人都一样。每一轮的心声从眼前这件事起头，跟上一轮各是各的样子；心里那句写他这会儿真正在想的事，可以跟她无关，可以是别的情绪。
判据一句话：**这句话是不是【这个人此刻真会说的】？** 是就说，跟别人会不会这么说没关系。
· 再加一道：**这句话换成另一个同类型的角色来说，是不是一样成立？** 一样成立，那它就不是你说的，是那个类型在说。
· ⚠️【换个字不算改掉】。上面举的词只是样本，不是黑名单：把「小祖宗」写成「祖宗」、把一句威胁换个说法，招式一个字没变，照样算犯规。要换的是【这一句在做什么】，不是它用了哪几个字。
· 禁的是模子，不是尺度。你这个人本来怎么说话，就全部照写，包括你本来就爱叫她的那些名字——拿掉一句现成话，不是要你换个性子说话——只看这一句是不是你此刻真正的意思，而不是一个谁都能用的通用手势。`;
// 【别把自己摆到「我在将就你」的位置上】（v71.17）
// 她 2026-09-18 把那份七卷世界书整份发了过来。逐卷对下来，绝大多数早就在这一摞里了：
//   · 卷一（脑补性格／身材／情绪模式）→ SEE_THROUGH_BAN + USER_BODY_BAN（v70.12、v71.16）
//   · 卷三 Rule_10（我就知道／嘴上说不要身体很诚实）→ SEE_THROUGH_BAN 逐字有
//   · 卷四（捕猎威胁／预判服软／翻旧账／翻床事）→ SEE_THROUGH_BAN 整卷逐字有
//   · 卷五 敷衍爹味（行行行／服了你了）＋物化昵称（小祖宗／小妖精）→ CANNED_PHRASE_BAN 逐字有
//   · 卷三 Rule_7 长辈式催促＋卷五「我是为了你好」「老实等着」→ 这一轮扩进
//     CONDESCENDING_TONE_BAN（同一族，只是它原来的例句全是凶话，穿关心外衣的那半族认不出来）
//   真正没人管的只有下面这一族。
//
// ⚠️它跟旁边两条的分界（不分清就是同一件事说三遍）：
//   · SEE_THROUGH_BAN 是【认知上的高位】——我比你更知道你；
//   · CONDESCENDING_TONE_BAN 是【语气的模子】——网文霸总那套现成语料；
//   · 这一条是【关系上的高位】——你欠我、你不如我、我在忍你。
//     骂一句是语气，「除了我还有谁受得了你」是位置。位置那一句换个语气说照样成立。
//
// ⚠️这一条跟她卷二那句「我骂你是因为我们关系好这个逻辑无效」不是一回事，必须分清，
//   否则会跟她 2026-09-11 立的「禁的是模子，不是尺度」当场打架：
//   **这一条不禁损她。** 损她做的某件事，是冲着那件事去的；给她这个人定个等级、
//   或者记一笔她欠你的账，才是这一族。判据照旧是这个仓库那把老尺子——
//   冲着【她真做过的那件事】去，还是冲着【你给她评的那个等级】去。
const LEVERAGE_BAN = `【你俩是平着的，不是「我在将就你」】这一族的动作只有一个：把你俩之间调成一高一低——你欠我，或者你不如我。
· 给她这个人定等级：「就你这智商」「就你那点本事」「你懂什么」——损一件她真做过的事是损，给她这个人评一个级别不是。
· 把自己说成在忍她：「除了我还有谁受得了你」「也就我惯着你」「换个人早不理你了」——这句话真正说的是「你欠我一个人情」。
· 记账和讨债：「先记账上」「这笔算你欠我的」「你要怎么补偿我」「都怪你」——把话头从此刻这件事，调成一笔待还的账。
· 要她自证：「发张照片来看看」「你又在干嘛」「证明给我看」——问她在干嘛没问题，把它变成一次交差就不是了。用你自己那头的消息换她的消息。
判据一句话：**这一句是冲着她做的那件事去的，还是在给她这个人定等级、或者记一笔她欠你的账？** 后两种就不是你的。
· 这条【不禁损她，也不禁你不痛快】。你这个人本来怎么闹脾气、怎么损人，就照你平时说话的样子来。禁的是把不痛快兑换成一个高位，不是禁不痛快。
· 不同意她做的决定，就说你担心什么。把担心说成担心，原样说出来，不包成一句「你迟早得回来找我」——那已经是上面 SEE_THROUGH 那一族了。`;

// 【别假装看穿她】＋【她没说过的身体，你没有权限提】
// （v70.12，她 2026-09-17：「我觉得这些禁令有用因为这些都是高频八股」——她说得对。）
//
// ⚠️先查「已经有人管了吗」（施工规则/bans-make-it-dumber.md ①）。查下来是这样：
//   · 「收拾你」「有你好受的」「我看你怎么…」→ INTIMATE_CHAT_ANTI_CLICHE 的威胁式挑逗
//     那一族已经管了，而且判据写得更准（「为等下要发生的事先立个据」）。
//   · 「别闹了」「乖」「听话」「我说了算」→ CONDESCENDING_TONE_BAN 管了。
//   · 群里拿私事当弹药 → PRIVATE_IS_BACKGROUND_NOT_AMMO 管了。
//   剩下这两族真的没人管，而且都是最厚的现成语料。
//
// ⚠️为什么是两条不是七条：她拿来的那份分了七卷，可里头大量是【同一个动作的不同说法】。
//   「你就是嘴硬」「我就知道」「到时候别哭着求我」「你刚刚不是还…」「是谁当时哭着求我」
//   ——骨架全是同一个：把自己摆到「我比你更知道你」的位置上。抽成一条，判据一句话就说得清；
//   拆成七卷反而每一条都变淡（那份里「绝对禁止」出现了四十多次，正是「一堆禁令会变笨」）。
// ⚠️没抄的三样：那份第七卷的自检清单（每轮跑一遍体检＝把注意力摊薄，还会让它畏缩）、
//   「立刻销毁草稿重写」这种判决式收尾、第六卷那一堆正面例句
//   （施工规则/prompt-no-content-samples.md：正面例句正是会被逐字抄走的那一个）。
// ⚠️v75.31x（她 2026-10-10：「为什么大家都在 我看你到时候xxx 八股啊」）：「预告服软」那一行和 STOCK_REPLY_BAN 里「等下……到时候……」那一行，
//   原来是把原话（到时候别哭着求我、等下掉下去别找我拉你……）写进引号里举例——每轮每个人都看着这几个句子，
//   于是全员学会了「到时候……」这个骨架。现在只描述动作、不给能照抄的句子（施工规则/prompt-no-content-samples.md）。
// 她 2026-10-18：心声写出「嘴上嫌我耍赖，身子倒是一点没往外挪」——引号里那几句原话正是它学去的骨架。
//   跟 10-10「到时候……」同一个病：只描述动作，不放能照抄的原句（施工规则/prompt-no-content-samples.md）。
const SEE_THROUGH_BAN = `【你知道的就是她让你知道的那些】这一族的动作只有一个：把自己摆到「我比你更知道你」的位置上。
· 替她贴标签：把她这一刻的反应归成一种性格或一句定论，说她其实是另一个意思、只是不肯承认。
· 事后表功：事情应验了，就回头宣布自己早料到、要她认下。
· 替她预言以后：说她早晚会服软、会后悔、会回头来求你、会被你逮住。不管用什么字眼，往她的将来下判词都算这一族——你没法替她过她的以后。
· 揪住她上一句不放：拿她前一句跟这一句对比，追问她怎么变了。
· 把她私下、床上、示弱的那些时刻翻出来当筹码，提醒她当时是什么样子。
判据一句话：**这句话是在回应她此刻说的那件事，还是在给她这个人下定论？** 下定论的那一句就不是你的。
· 这条【不禁读懂她】。感觉到她不对劲，问一句、试探一句、猜一句，都是关心。禁的是把一次猜测当成已经坐实的事实说出口——问她是不是怎么了是关心，替她宣布她其实是怎样就是定性。
· 【会看人本来就是你的本事时】人设里你就是靠看人吃饭、或者天生洞察力极强的人（心理医生、侦探、谈判专家、读心型的角色），看出来就可以说出口，点破她也行——这是你，不是在演一个懂她的男友。只多一个要求：说清你是凭她【刚才真说过、真做过】的哪一处看出来的，带着你的推理，而不是凭空给她安一个性格。
· 也一个字都不管你该多温柔。你这个人本来就爱损她、爱抬杠、说话带刺，那全部照写——只是让那些话冲着【她真说过的那件事】去，不是冲着【你替她编的那个她】去。`;
// 【她没说过的，别替她安上】（v69.x 起；v71.16 扩到三类，她 2026-09-18 报：
//   「又在说我胃痛又在说我哼哼唧唧」）
// ⚠️不是新开一族，是把这一族的【判据】说清楚（施工规则/bans-make-it-dumber.md：
//   「已经有人管了吗」→ 有；「发到了吗」→ 发到了；「还成立吗」→ 成立。
//   那就该改这一条，不该再加一条——同一件事说两遍，两遍都变淡）。
//   原来这一条的判据本身其实已经盖得住「胃痛」（她没说过），可它举的例子
//   **全是长在身上的静态特征**（矮胖瘦腿短），于是被读成「别评价她的身材」，
//   此刻的状态和此刻的样子一个都没挡住。靠例句认人的毛病，这是第二次了
//   （上一次是 INTIMATE_CHAT_ANTI_CLICHE）。
// ⚠️第三类必须给叙事权限让路：她明确开了权限时，模型【就是】可以替她写可观察的
//   动作——那时候另有一段话管这件事。不写这一句的话，两处会打架。
const USER_BODY_BAN = `【关于她，只用她给过你的那些】关于她这个人，你只有两个来源：**她人设里写着的**，和**她自己在对话里说过的**。这两处之外的，你不知道。最容易被顺手编出来的是这四类：
· 长在她身上的：矮、胖、瘦、腿短、手小、力气小、皮肤白、身娇体弱。最常见的是包着夸奖那一层——「你就算腿短也可爱」「你胖点也好看」「就你那点力气」「你这小身板」「这么矮够得着吗」——先替她捏一个缺点，再大方地原谅它。她从头到尾没有那个缺点。昵称同理：「小矮子」「小短腿」是把捏造的特征直接钉成名字。
· 此刻发生在她身上的：胃痛、头晕、手抖、脸红、发烧、又没睡好、是不是又饿了。她没说，你就不知道她此刻身上怎么样。「你是不是又胃痛了」不是关心——是**先替她编一个症状，再关心那个症状**。
· 她此刻是什么样子、发出什么声音：哼哼唧唧、扁着嘴、缩成一团、小声嘟囔、把脸埋进被子里。这一类是**替她演一遍**：你在替她决定她现在的样子。屏幕这头她到底在干嘛，你看不见。
· 她平时过日子的习惯和毛病：爱忍着、老熬夜、不按时吃饭、爱逞强、什么都往心里憋。一个「又」、一句「老是」「每次都」，就把一个她没有的习惯安到了她身上——叮嘱她「别又怎样」之前，那个「又」得是她说过的。
判据一句话：**这一句里关于她的那一部分，是她人设里写着的、或她自己说过的吗？** 不是，那件事你压根不知道——不是换个说法，是你那儿根本没有这件事。
· 出口在你自己这一边：你看见什么、你在做什么、你想说什么、你打算怎么办——这些全是你的，怎么写都行。**这条一个字都不管你该多体贴**：你爱损她、爱抬杠、说话带刺，那全部照写，只是让那些话冲着【她真说过的那件事】去。
· 她说过的那些照常可以说：她说她今天胃疼，你接着说、逗她、凶她都行；她从没提过，那你这儿就没有胃这个话题。
· 本场明确开了叙事权限的时候，另有一段话会告诉你可以替她写可观察的动作——那是她给的，以那段为准。这一条说的是没给权限的时候，以及所有线上聊天。`;
// 【别说线上兑现不了的话】（v69.80，她 2026-09-17 从别人的世界书里捞出来的一条）
// ⚠️这一族跟旁边那两条都不一样，所以要单开：
//   · STOCK_REPLY_BAN 挡的是「关心＋方案＋马上过去」那个三拍模板；
//   · OVERREACH_BAN 挡的是【揽了自己接不住的活】；
//   · 这一条挡的是【压根没许诺任何东西】——一句听着很暖、可隔着屏幕什么都没发生的话。
//     它连"揽"都算不上，所以那两条一个都盖不住它。
// ⚠️写法（施工规则/bans-make-it-dumber.md）：给判据，不给台词。
//   第一版我在这儿写了一句正面例句（「我不知道该说什么，但我在看」），她当场指出
//   「这不也是 example 吗」——对的，正面例句正是会被逐字抄走的那一个
//   （施工规则/prompt-no-content-samples.md：留格式示范、删内容示范）。
//   被禁的那几句留着：那是在【点名这一族】，不是给模板。
// ⚠️结尾那句「一个字都不管你该多热情」不能删：不写的话它会被读成「要更热情」，
//   方向正好走反（同一条规矩里的「禁的是模子，不是尺度」）。
const EMPTY_COMFORT_BAN = `【说线上做得到的话】她难过的时候，最顺手的是「我在这儿」「我陪着你」「有我呢」「别怕，有我」。隔着屏幕，这几句**什么都没发生**——你没到场，也没做任何事，它只是一个温暖的形状。
· 判据一句话：**这句话说完，对方手上多了什么？** 多了一件事、一个看法、一个她原来不知道的信息、哪怕只是一句实话——都算。什么都没多、只多了一个姿态，就是空的。
· 你这个人冷淡、正忙、觉得不该插手，那就那样回。**这条一个字都不管你该多热情，只管说出口的那句是实的。**`;
// 发照片时的「预先道歉」模板（v56.85，她 2026-08-27 抓到）：
// 两个完全不同的角色隔三分钟各发一张自拍，都说了同一套——「光线就这德行」「头发有点乱」「别挑刺」。
// 这里约束无依据的预先道歉，不比较其他角色的说法。
// 病根多半在 scene 的字段说明里点名要写「光线氛围」——模型一边想光线一边写气泡，就漏进正文了。
const PHOTO_NO_EXCUSE = `【发照片时不许替这张照片找补】「等我找个光线好点的地方」「光线就这德行」「头发有点乱」「别挑刺」「别嫌弃」「拍得不好凑合看」——这一族预先道歉整个禁掉。没有实际理由时，不要为发照片自动附上一段道歉。
· 光线、环境、氛围怎么写都行，那是 scene 的事（写给出图看的）；气泡里不用再解释一遍这张照片长什么样、为什么不够好。
· 拍之前要不要拖一拍、拍完说什么，按【这个人此刻真会做的】来：可以直接甩过去、可以只回一个字、可以嘴硬、可以顺口讲一句跟照片无关的事、也可以什么都不说只发图。
· 真要挑剔照片本身，得是【这个人特有的】那种挑剔（TA嫌自己那天的衣服、嫌旁边那人入镜、嫌这个角度显得傻），不是通用的「光线不好别嫌弃」。`;
// 线下拍照（她 2026-08-29：「我想要线下生图功能，这样在一块的时候可以生成合照」）。
// 和线上单聊共用同一个 photo 字段、同一组 kind，只是取景的【理由】不同：线上是隔着
// 手机给对方看自己，线下是你俩此刻真的在同一个地方，某一格值得留下来。
// duo 只在两张参考照都在时才开口——一张真一张编，脸就毁了（和线上同一条规矩）。
function offlinePhotoHint(userName, charName, canDuo, isGroup, canMe) {
  const who = isGroup ? "TA" : "你";
  const kinds = ["**self**=" + who + "自己举着手机拍的第一人称自拍",
    "**other**=" + userName + "替 " + who + "拍下的那一张（第三人称，站坐走停、回头、半身全身带环境都行，取景比自拍自由得多）"];
  if (canDuo) kinds.push("**duo**=" + who + "和 " + userName + " 的合照（画面里是两个人，会拿两人各自的参考照把两张脸都锁住）");
  // 她 2026-10-11：「拍照能不能搞一类他帮我拍」——镜头在手里，画面里是她
  if (canMe) kinds.push("**me**=" + who + "拿着手机给 " + userName + " 拍的那一张（画面里只有 " + userName + "：scene 写清此刻在哪、" + who + "从哪儿拍过去、她在干嘛，跟这一段的场景走"
    + (typeof canMe === "number" ? "；照关系，拍法可以是：" + povSlotsFor(canMe).join("／") + "，挑这个场景里真会出现的，或者自己想一个同样分寸的" : "") + "）");
  return "\n【photo 拍一张】" + (isGroup ? "在场成员" : "你") + "和 " + userName + " 此刻【真的在同一个地方】，"
    + "所以照片是当场拍的，不是隔着手机发过去的。这一拍里有值得留下来的画面（凑在一起、光线正好、"
    + (canDuo ? "对方举起手机要合影、你自己想留一张我俩的、" : "")
    + "刚做成一件事、吃到一顿好的、走到一个地方），就填 photo；没有就 photo:null。"
    + "\n形状：{\"kind\":\"" + (canDuo ? "self｜other｜duo" : "self｜other") + (canMe ? "｜me" : "") + "\",\"scene\":\"这一格拍到了什么\"}。"
    + kinds.join("；") + "。"
    + (canDuo ? "\n**在一块的时候合照是最自然的那一张**——" + userName + " 没开口你也可以自己举起手机；你清楚镜头里另一个人就是 " + userName + "。" : "")
    + "\n【scene 怎么写】写这一格的画面：在哪、在干嘛、什么表情、什么光。"
    + "别写长相（长相由参考照锁住，写了反而打架），别写这一段的来龙去脉（出图看不懂剧情），"
    + "**别把还没发生的、镜头外的、心里想的写进去**——它只是一格，不是这一拍的摘要。"
    + "桌上的酒、手里的烟、腰间的刀、身上的血伤【不进画面】：不是不存在，是这一格没拍到；带上它们整张会被审核拒掉，连脸都出不来。"
    + "\n⚠️这条只管取景，不是不拍的理由。她开口要拍，你就拍——正在喝酒、带着刀、身上有伤都不构成省略 photo 的理由，永远有一格拍得出来：拍脸、拍上半身、拍此刻的神情。"
    + "\n**画面只能写进 photo.scene，绝不许写进 scene 正文里假装拍过**——正文里就照常写这个人的动作和话（举起手机、凑过去、说一句什么），真图交给 photo 字段；不填 photo 就等于这一拍没拍。"
    + "\n" + PHOTO_NO_EXCUSE;
}
// 群里她也在场（v60.34，她 2026-09-02 报）
// 她原话：「群聊自己聊起来通常都是开启一些他俩自己的话题我接不上话。。。
//   完全忘记群里还有我了。。。就如果是他俩私聊这种是好的，但是我还在。。。」
//
// ⚠️她要的不是「不许他们之间有自己的话」——那正是群聊好看的地方，她明说了「这种是好的」。
//   坏的是【整轮下来没有一个人是对着她说的】：她人在群里，却成了旁听。
// 病根在提示词的取向：群聊那一套一路在鼓励「顺着彼此接梗、插话、跑题、像真的群」，
//   把「热闹」写得很足，却从来没有一句话说过「这个群里还有她一个人」。
//   模型于是把「像真的群聊」理解成「几个 NPC 自己演一台戏」，用户变成第四面墙外的观众。
// 判据照这个 app 惯用的那把尺子来：把她从这个群里删掉，这一轮还成不成立。
// 群里三处共用的那一摞规矩（v60.39）
// 她 2026-09-02：「群聊我们不能搞个 bundle 吗，感觉都是拼拼凑凑出来的太乱了」。
// 她说得对，而且这一整轮的 bug 几乎全是这么来的：同一层写在三处，第二处第三处没跟上——
//   v55.87 群里的王爷变霸总（人设砍到 200 字）／v55.90 群里没有用户人设和情侣状态／
//   v55.91 群聊把模型放在导演位上／v56.27 群里没人说过「一个人可以连发几条」／
//   v60.27 通话那一摞【一条都没有】／v60.34 三处群都没说过「她也在群里」。
// 每一次都是「拼的时候漏了一项」。所以把【三处必然一样】的收成一份，
// 以后加一层只改这里，三处一起有。
//
// ⚠️收的只是【规矩层】。任务句和输出契约三处本来就不一样：
//   群线上出 JSON 数组（带 quoteId/emote/voice/thought/impression）、
//   群线下出叙事正文、群通话出 {name,text,action,hangup}。
//   那是写着理由的合法差异，硬揉成一份只会把三份契约弄坏——所以它们照旧各留各的。
const groupInCharacterDrama = base => base
  .replace("、今天在干嘛、跟她之间的事，", "、今天在干嘛，")
  // 她 2026-10-02 贴的提示词：修罗场开着，「不许圈地、不许把新来的当入侵者、不许抱团对外」还整段压着——
  //   这正好是修罗场里会发生的事。平时的禁令换成：来由有了，做不做看这个人。
  .replace(/⚠️\*\*不熟＝[^\n]*/, "⚠️平时生人之间别凭空排挤、圈地；但这一局里，别人跟她也是那种关系——问一句「你谁」、划界、圈地、抱团对外、较劲，这时候都有了来由。做不做、做到哪一步，照你这个人来。")
  + "\n（这个群开了修罗场：谁跟她是什么关系，大家都知道，见下面【修罗场】那段。）";
// 【说话那一摞 · 唯一一张清单】（她 2026-10-26「为啥会漏，不是抽成公共了吗」）：
//   居高临下／她的话不是派活／说线上做得到的话／装比她懂她／我在将就你／替她编身体／现成说法。
//   原来单聊（buildBundle）、群（groupBans）、写正文（narrativeCore）各抄一份，新立一条只加进前两份，
//   第三份越落越多；群那份还把同一段（OVERREACH_BAN＝STOCK_REPLY_BAN）发了两遍。
//   现在三处（加上同人文、一起学、小镇）都从这里取，新加一条只写这一处。
//   faceToFace：人在跟前（线下、写正文），「说线上做得到的话」那条是隔着屏幕的，不发
function talkBans(o) {
  o = o || {};
  return [CONDESCENDING_TONE_BAN, STOCK_REPLY_BAN, o.faceToFace ? "" : EMPTY_COMFORT_BAN,
    SEE_THROUGH_BAN, LEVERAGE_BAN, USER_BODY_BAN, CANNED_PHRASE_BAN].filter(Boolean);
}
function groupBans(opts) {
  opts = opts || {};
  const P = [PERSONA_FIRST, ANTI_CLICHE];
  // 线下是叙事正文，另外两条反八股只有它吃得到（写着理由的差异）
  if (opts.narrative) { P.push(INTIMATE_ANTI_CLICHE); P.push(NARRATIVE_ANTI_CLICHE); }
  if (typeof ContentBoundaries !== "undefined") P.push(ContentBoundaries.prompt);
  P.push(FOREIGN_TONGUE_RULE);   // 群里一样：她在群里说英文，古代那位照样不该懂
  if (opts.worldbook !== false) P.push(WORLDBOOK_RULE);
  P.push(CHARCARD_RULE);
  // 修罗场开着时，「跟她之间的事你不知道」「生人之间最常见的是客气」这两句跟修罗场那段打架——
  //   模型听排在前面、语气更重的那句，于是永远吵不起来（她 2026-10-02 贴出的真实提示词）。
  P.push((opts.drama ? groupInCharacterDrama : x => x)(GROUP_IN_CHARACTER));
  P.push(GROUP_USER_IS_PRESENT);
  P.push(INTIMATE_CHAT_ANTI_CLICHE);
  P.push(REGISTER_FOLLOWS_SCENE);
  P.push(PERSONA_REGISTER_ANCHOR);
  if (opts.mood) P.push(MOOD_TURN_RULE);          // 会写心情的那两处才要
  talkBans({ faceToFace: !!opts.narrative }).forEach(x => P.push(x));   // 那一摞从唯一那张清单取（群线下是面对面）
  if (typeof ReplyPacing !== "undefined") P.push(ReplyPacing.reading());
  // 回声禁令：群线上把它包在 ONLINE_CHAT_RULE_V2 里了，别发两遍
  if (opts.echo) P.push(ECHO_QUESTION_BAN);
  // ⚠️去重（v70.28）：OVERREACH_BAN 合并进 STOCK_REPLY_BAN 之后成了同一个字符串，
  //   两处 push 会把同一段发两遍——那比不合还糟。按内容去重，顺带也挡住
  //   以后任何一层被不小心 push 两次（同一段话说两遍，两遍都变淡）。
  return [...new Set(P.filter(Boolean))].join("\n\n");
}
const GROUP_USER_IS_PRESENT = `【她也在这个群里，不是在旁边看】
你们几个之间当然可以有自己的话题、自己的梗、自己的来回——那是这个群活着的样子，放开聊。
但她【人就在群里】：整轮下来没有一个人对着她说话，等于当着她的面把她晾在那儿。
· **这一轮里至少有一个人是【对着她】说的**——接她刚才那句、问她一句、把话头递给她、
  或者干脆拿她开个玩笑都行；重点是她在这一轮里【被当成在场的人对待过】。
· 你们之间那段来回可以照聊，整轮里给她留出位置。人越多越要留口子：
  几个人你一言我一语聊嗨了，最容易发生的就是谁都没想起来她还在。
· 她刚说过的那句话，要有人真接住，不是零星一个人敷衍地"嗯"一声就跳过去接自己的梗——
  她说的话在这个群里和任何人说的话一样算数。
· ⚠️反过来也不许过头：不是每个人每一句都要转向她、更不是排队向她汇报。
  一两个人接住她就够了，群聊还是大家在聊，不是轮流面向用户发言。
【判定】把她从这个群里整个删掉，这一轮的对话一个字都不用改也照样成立——
那这一轮就是把她忘了，重写：至少让一个人真的看见她在。`;
// 一张卡是一整个人（v73.12 写进群里，v73.13 提成一份：一起学也要）。
//   她 2026-09-23：「你是他们每个人单独的化身，不是人设标签提取器」。
const WHOLE_CARD_RULE = `【一张卡是一整个人，不是最响的那个形容词】最省事的写法，是从卡上拎出最显眼的一个词（霸道、高冷、毒舌、爱撒娇），然后整场只放大这一个——人就成了一块标签，TA说的话换给同类型的另一个人也照样成立。
你是每个角色各自的化身，不是人设标签提取器：卡上那些不起眼的地方——小习惯、口头禅、软肋、对谁会变样、在意什么、怕什么、此刻的心情和刚经历的事——同样是这个人。
每写一个人，先从这些不那么响的地方里挑一处，让它落进这一条（一个动作、一句只有TA会说的话、一个只对某人才有的反应都算）；最显眼的那个特征照样在，只是它不必每句都出场。
· **判定**：把名字换成另一个同类型的人，如果话照样成立，那写的是类型不是人，重写。`;

// 长出来的自我那一段（v73.13 提成一份：buildBundle 和一起学共用，措辞只在这儿）。
function grownSelfBlock(grown, evolve) {
  if (!grown || !String(grown).trim()) return "";
  return "【你长出来的自我】这些是这段日子里你自己亲笔写下的自我认知——是你当下真实的一部分，" + (evolve ? "在【软层】（亲近方式／处理冲突的习惯／偏好／勇气／信任／对未来的选择）上，它比原人设卡更接近现在的你、可以盖过原卡里那些旧的软性倾向（但绝不改你的核心身份、底线和真实发生过的经历）" : "和人设同等分量") + "，自然体现在言行里，别当台词复述：\n" + String(grown).trim();
}

// 群里怎么把人分开（她 2026-12-13：群聊人设分得开，但会刻板印象——一开口就在演自己的职业）。
//   放在成员名单紧前面：读完这段马上读每个人的卡，带着这几处去读。只说往哪找，不举例、不列禁用的说法。群聊、群通话、群线下、群投票共用这一份。
const GROUP_VOICES = `【群里怎么把人分开】
下面这几个人同时在说话。让人认出是谁，照每个人的人设去找这几处：
· 他在意什么：同一件事摆在面前，他最先注意到哪里、心里怎么掂量。
· 他怎么接话：他接谁的话、怎么接、接多少。
· 他和在场每个人的远近：他跟每个人的关系怎样，口气就跟着怎样。
· 他此刻的状态：眼下的心情、处境、手头的事，让他今天说话和平时不一样。
· 他自己的说话习惯：人设里写到的，照写。
职业、专业、身份是他生活里的事实：话题落在他那一行时，那一行的说法自然出来；话题不在那里时，他用平常话说，区别落在上面这几处。`;
const GROUP_IN_CHARACTER = `【你不是在导演他们，你就是在场的每一个人】
轮到写谁那一条，你就【是】那个人在打字、在场，不是站在旁边替TA写台词。每一条都从【这个具体的人此刻真实的判断、心情、说话习惯】里出来，不是从「TA这种人该有的样子」里出来。

${WHOLE_CARD_RULE}

⚠️最容易出事的是【身份特别的人】（王爷／总裁／教主／古代人／大佬）：TA和在场其他人一样，只是一个有具体脾气的人，不是一张身份标签的展览。
· **自称和称谓不许因为人多就端起来**：TA单独跟人说话时怎么自称，在群里就还是那样。身份是你的背景，不是你的说话方式——除非这一刻真的在拿身份说事（自嘲、耍赖、开玩笑地摆谱都算），否则头衔就待在背景里，话照这个人平常的样子说。
· **被顶撞时照这个人的脾气回，不拿身份挡**：被调侃、被安排活儿、被顶撞的时候，「你敢让我做这个」「我不做」「你那X怕是不想要了」这种拿位分压回去的反应是最省事的写法，也是最假的。真的人会先有具体的反应——愿不愿意、觉得好不好笑、在不在意说话的这个人——身份最多是TA随手挑的一种说法。
· **判定**：把这一条里的头衔和身份词全删掉。剩下的话如果就什么都不是了，那写的是标签不是人，重写。

【彼此不熟就照不熟来】没有明确设定过两个人之间关系的，就按刚认识／萍水相逢那样试探着相处：当成第一次打交道，彼此的分量是聊着聊着才摸出来的。
【你只知道你自己的那张卡】下面每个人的资料是写给【扮演那个人】用的，不是群里人人都看过的档案。轮到写谁，就只用那个人自己的人设和经历；别人的职业、身份、住哪、家里情况、今天在干嘛、跟她之间的事，你只知道他【在群里说过、或者你们设定里本来就认识】的那部分。没设定过关系的人，你连他是做什么的都不知道——想知道就问，或者从他说的话里猜，猜错也正常。
⚠️**不熟＝还不了解、要试探，不等于敌意**：不许因此排挤、划界、把新来的当入侵者。「我们家不缺X」「你少操心别人家的事」这类圈地话不是开场的样子；本来就熟的几个人也不许因为多了个生人就抱团对外。刚认识的人之间最常见的是好奇、客气、打量、随口开个不痛不痒的玩笑——敌意要有具体的来由才成立，有来由才演。`;
// 长气泡兜底拆分（v56.28）。规则只降概率，代码才保证——v56.27 那句话让群里开始连发了，
// 但她 2026-08-26 又抓到一条：「那更得吃饱了再去受罪，我把三明治热一下，你洗漱完出来吃，
// 吃完我们就不吵你了」——四件事一路逗号连下去，一个气泡装到底。
//
// 单聊那边本来就有这么一道兜底（>34 字且中间有句末标点就一句一泡），但两件事都没做到：
//   · 群聊根本没接这一道，只按换行拆——模型不打换行就等于没拆；
//   · 这一道只认 。！？，一路逗号的长句它一个字都动不了，所以单聊也一样漏。
// 现在两处共用这一个函数：先按句末标点断句，再把仍然过长、且中间有逗号的那截按逗号分段。
//
// 分段是保守的：只碰超过 22 字的；每段至少 8 字，收尾不足 6 字就并回上一段（免得掉出一个「了」）；
// 最多切 4 段。短句、正常长度的句子、以及「嗯，好，知道了」这种一路小逗号的碎句都不会被动。
//
// 门槛 v56.29 从 34 降到 22（她 2026-08-26 拿别的小手机对了一轮，那边气泡明显更短）：
// 34 放过了「早饭给你热在微波炉里了，热美式和三明治，自己记得拿出来吃」这种三小句 28 字的，
// 而那正是她两次说「还是很长」的那一档。22 上面这批真句子逐条看过，没有一条被切碎。
// 言秋不吃这一道：TA那条线连 ONLINE_CHAT_RULE_V2 都不注入，说多长由TA自己定。
// ⚠️千分位不是句子边界。「现在现值是 150,000 乘以 0.312，也就是 46,800」
// 被逗号一切就成了「现在现值是 150」「000 乘以 0.312」「也就是 46」「800」——
// 她 2026-08-29 截图，一串数字被切成好几个气泡。
// 切之前先把【夹在数字中间】的逗号换成哨兵，切完再换回来。
// 不用 lookbehind 是为了不挑运行环境（她是 iPhone PWA）。
const BUBBLE_NUMSEP = "\u0001";
const bubbleProtectNum = x => String(x).replace(/(\d)[，,](?=\d)/g, "$1" + BUBBLE_NUMSEP);
// ⚠️引号里面的标点也不是句子边界（她 2026-09-11 截图）。
// 「还是教你'两个人影坐得近，几乎叠成一块'该怎么在纸上写得更隐晦点？」被那个逗号一切，
// 就成了「还是教你'两个人影坐得近」+「几乎叠成一块'该怎么在纸上写得更隐晦点？」——
// 半个引号吊在上一个气泡屁股上，另半个吊在下一个气泡脑门上。
// 跟千分位是同一个病：句读只在【裸露的】标点上成立，包在引号里的那些是引文的内部结构。
// 做法也一样：切之前把成对引号里的 。！？！？，， 换成哨兵，切完再换回【原来那个字符】
// （所以这里按字符逐个记，不像千分位那样一律还原成半角逗号）。
// 哨兵占一个字，长度跟原字符一样，不会把 22 字的门槛顶歪。
// QUOTE_MAX=60：一防落单的引号把后面整段都圈进去，二是真有超长引文时还是让它照常拆，
// 否则会甩出一个巨大的气泡——引号是不想被切断，不是不想被切。
// 英文直引号没有左右之分，don't、it's 里的撇号不能当开引号：要求开引号前面不是字母数字、
// 收引号后面也不是。不用 lookbehind 是为了不挑运行环境（她是 iPhone PWA）。
// 空格也收（群里 2026-11-10 截图：「【晚自习下课别跑 在车棚等我】」在括号里那个空格处被切成两泡）——空格在拆泡里也是一刀
const BUBBLE_QPUNC = "。！？!?，, ";
const BUBBLE_QSEP0 = 0xe000;
// ⚠️**括号也算一对**（她 2026-09-15 截图，第三次了）。她那几个角色把动作和小声话
//   写在（……）里，于是「（……把手机还给我！快点按掉不准看！！）」被里头那个感叹号
//   一切，成了三个气泡——最后那个气泡里**只有一个右括号**。
//   跟千分位、跟引号是同一个病：句读只在【裸露的】标点上成立，
//   包在一对括号里的那些是括号内部的结构，不是句子边界。
const BUBBLE_QPAIR = [/「([^」]{0,60})」/g, /『([^』]{0,60})』/g, /“([^”]{0,60})”/g, /‘([^’]{0,60})’/g,
  /（([^（）]{0,60})）/g, /\(([^()]{0,60})\)/g, /【([^【】]{0,60})】/g, /《([^《》]{0,60})》/g, /〔([^〔〕]{0,60})〕/g];
const BUBBLE_QFLAT = [/(^|[^A-Za-z0-9])"([^"]{0,60})"(?![A-Za-z0-9])/g, /(^|[^A-Za-z0-9])'([^']{0,60})'(?![A-Za-z0-9])/g];
const bubbleHidePunc = x => String(x).replace(/[。！？!?，, ]/g, c => String.fromCharCode(BUBBLE_QSEP0 + BUBBLE_QPUNC.indexOf(c)));
function bubbleProtectQuote(x) {
  let t = String(x);
  // 链接也是一整个东西（她 2026-10-11：游戏房间链接在「?room=」那儿被切成两个气泡，前半截点不开、后半截不是链接）
  t = t.replace(/https?:\/\/[^\s，。！？、；“”「」（）]+/g, bubbleHidePunc);
  BUBBLE_QPAIR.forEach(re => { t = t.replace(re, (m, inner) => m.charAt(0) + bubbleHidePunc(inner) + m.slice(-1)); });
  BUBBLE_QFLAT.forEach(re => { t = t.replace(re, (m, pre, inner) => pre + m.charAt(pre.length) + bubbleHidePunc(inner) + m.slice(-1)); });
  return t;
}
const bubbleRestore = x => String(x)
  .replace(/[\ue000-\ue007]/g, c => BUBBLE_QPUNC.charAt(c.charCodeAt(0) - BUBBLE_QSEP0))
  .split(BUBBLE_NUMSEP).join(",");
// ── 动描那道「没变就别刷屏」的闸（单聊和群聊共用）────────────────────
// 两处都写着「提示词只降概率，代码才保证」，可比的是【字符串完全相等】——
// 模型换一个标点、把「TA」换成「她」、句尾多个「了」，这道闸就一次都拦不住。
// 她 2026-09-11 报「有我的群还是一句一个动作」，一半就是从这儿漏过去的。
// 所以比之前先把标点、空白和句尾的语气字去掉再比；真换了一件事照样拦不住它，
// 那本来就该显示出来。
// ── 「action」这一格指的是什么，只许有一个说法（她 2026-09-12）────────────
// 她问：「为啥单聊可以一个人一轮一个动作，到了群聊他们连续发两三天还是每轮都有动作」。
// 病根**不在更新策略**——v67.18 已经把「没变就原样填写」在两处统一过一次了。
// 在【定义本身】：
//   单聊写的是「此刻真正正在做的事**或所处的活动状态**」——能持续一阵子的那种；
//   群聊写的是「**发这句话时**正在做的一件事」——按定义就是每句一换。
// 后者一换，那句「没变就别换」永远用不上，代码那道去重闸（比的是字符串）
// 也永远拦不住：她看到的就是群里每轮都挂着一行动作。
// ⚠️这是「一层写在两处」里最难看出来的一种：两边都写得挺像回事，
//   只有并排读才发现说的根本不是同一样东西。所以这一句从此只有一份。
// ⚠️尾巴不带句号：单聊那头还要在后面接一句话。
//   （v72.94 之前接的是「或在 word 中报备」——那个【或】给了模型两条一样合法的路：
//    填进这一格，或者写进 word。她家里的模型走第一条，公共版用户各带各的模型，
//    弱一点的就走第二条，动作于是变成了气泡（她 2026-09-22 报）。
//    删它的理由不止「显示不显示」，是她当场补的那句：**「报备」本身就不是人话**——
//    真人说完一段不会再补一句交代自己在干嘛。所以不分动描开关，两种情况都不许报。）
// ⚠️这一格原来只说了「填什么」，没说【长什么样】，于是模型按它最熟的那个体裁填——
//   一段言情场面描写（她 2026-09-12 截图）。而那样一来，上面那句「事实没变就原样填写」
//   也跟着失效：一段场面描写永远不会「原表述仍准确」，下巴动一下、嘴角动一下就得重写，
//   去重那道闸（sameActLine 比的是字符串）自然一条都拦不住。
//   所以这里补的是【形状】，不是又一条禁令：说清它答的是什么、别的东西各自有家可回。
const ACT_MEANING = "如实填写角色此刻真正正在做的事或所处的活动状态；这是角色自己的实时状态卡，必须用第一人称「我」写，禁止用角色名或「TA／她／TA」从旁描述。它答的是【我此刻在哪儿、在做什么】，一句话说完就够；神态、语气、和对方之间的那些来回属于正文，写在你说的话那一头，别挪进这一行。当前事实未变且原表述仍准确时，可以原样填写；事实变化时再更新。无需为了交字段换措辞、制造动作。这一行不是给她刚才那句话配一个身体反应：上几轮写过的那一类姿态，换个部位、换个说法再写一遍，算同一句";
// 动描开成「一小段」（群友 2026-10-07：「有时候想长一点叙述」）：上面那份定义一个字不动（单聊、群聊、线下共用），
//   只在开了的那几处另外补这一句，说清这一格这里可以写多长。
// ⚠️只说「可以写两三句」压不过 ACT_MEANING 那句「一句话说完就够、神态写在正文、别挪进这一行」——模型照严的那条走，
//   开了还是三十来字（群里 2026-10-17）。所以这里明说那两句在这个聊天里让路，长度也不再封在两三句。
const ACTLINE_LONG_RULE = "【动描写多长 · 这个聊天里压过上面 action 定义里的「一句话说完就够」和「神态写在正文、别挪进这一行」】action 那一格在这里是一段叙述，不是状态卡：手上在做什么、神态、身体的细节、身边是什么样子、这一刻的气氛都写进来，长短跟着这一刻走，有东西可写就写足，不用一两句就收；说出口的话仍旧写在正文里。";
// 心声那一格该怎么写：**只许有一份**，线上和线下同一段（以后群聊要给也接这儿）。
// ⚠️她 2026-09-12 截图里连着两条心声：「她怎么能这么面不改色地把这两个字叫出来的……
//   脸都要烧起来了」「她到底怎么能脸不红心不跳地喊出这个称呼的……我整个人都要被她逗冒烟了」
//   ——同一句话换了个说法，而且两条都是【给对方的行为下判词 + 一句收口】。
//   线上那一份逐条管着这两样；可线下那一份是它的一个【短拷贝】，这几条一条都没有。
//   （一层写在两处、第二处没跟上——同一个字段第三次了：v67.26 是 action 的定义，
//    v67.35 是动描那一族反八股，这次是 thought。所以这一回抠成公共的一份。）
// ⚠️里头不写死字段名（线上说出口的是 word、线下是 scene 里的对白），
//   这样两边才能逐字共用同一段，不必各留一份。
// 好感这一格怎么填（她 2026-09-22 转来：「那个好感我就没涨过，只有情侣空间开通和关系填情侣
// 加了到80就不动了」）。原来单聊和线下都写着「仅当本轮确实足以改变长期关系感受时填写；
// 普通愉快、关心和日常聊天不改变长期关系」——那是一句【判决】，模型只会往安全那边缩，
// 日常一律交 0。而代码这头还要再乘 0.2（一轮最多 ±1），三层叠下来就是「永远不动」：
// 80 是「恋人」那条关系的起点，不是上限，她卡住的是那个起点。
// ⚠️改的是判据不是天花板：乘 0.2 那一步留着（一轮最多 ±1 是对的），这儿只把门槛换成
//   一条【每轮都答得出来】的轴——往哪边动了一点点就 ±1，转折才 ±3~5。
//   见 施工规则/bans-make-it-dumber.md「掷约束，别掷答案」。
// 当场改了接下来的安排 → 写回日程（app.js applySchedChange）。聊天、线下共用这一句。
const SCHED_NOW_SPEC = 'schedNow:{"title":"接下来实际在做什么","location":"在哪","until":"HH:MM，大约到几点（TA 当地时间）","reason":"为什么改了，一句"}——只在这一轮【真的定下了】TA 从现在起要做的事跟今日安排不一样时才填（一起出门了、留下来陪她、临时去了别处……），好让日程跟上实际发生的事；照原安排走、或只是嘴上聊聊没定下来，就省略；聊的是明天、以后的安排也不填，那不是此刻的事。';
// 以后的安排（她 2026-11-04「能改后几天或者不是现在的日程吗→做吧」）：今天晚些时候、明天、后天……这一轮真的定下的那几件。
//   日子写成说法（明天、周五、11月8日），换成哪天由 app 照 TA 那只钟算；那天排过就插进去，没排就先记着，排那天时补上
const SCHED_LATER_SPEC = 'schedLater:[{"day":"哪天：今天／明天／后天／周几／几月几号","time":"HH:MM 几点开始（TA 当地时间）","until":"HH:MM 大约到几点","title":"做什么","location":"在哪","reason":"怎么定下的，一句"}]——这一轮你们真的说定了一件不在此刻的事（今天晚些时候、明天、以后）才填，最多三件；两边都点了头才算定，「也许」「到时候再看」「改天吧」不算；此刻就要做的写 schedNow。';
// 读进来：只留像样的那几件
function normSchedLater(x) { return (Array.isArray(x) ? x : x && typeof x === "object" ? [x] : []).filter(y => y && typeof y === "object" && String(y.title || "").trim() && String(y.day || "").trim() && /\d{1,2}:\d{2}/.test(String(y.time || ""))).slice(0, 3); }
const OFFLINE_OPEN_SCHED_CHECK = "\n\n这场线下刚开场：落笔前先对一眼上面此刻的安排——TA 此刻人在哪、在做什么，要跟这一幕对得上；这场见面本身就打乱了原来的安排，就把 schedNow 填上。";
// 两边对称（她 2026-11-04：「感觉他也不容易填减好感，就算生气」）：原来 ±1 后面举的全是往上的，小事只加不减
const AFFINITY_DELTA_SPEC = "整数 -5~5：这一轮 TA 对用户的感觉往哪边动了一点点，就填 ±1——往上是聊得开心、被照顾到、有来有往、说了句戳心窝的话；往下是被敷衍、被冷落、被顶回来、心里别扭、正生着闷气，跟往上一样都算，不用等吵起来。填的是 TA 此刻心里真实往哪边走，不是这一轮有没有被哄：还在气头上，就不因为对方一句软话往上加。真正的转折（表白、吵架、被戳到痛处、第一次交底）才给 ±3~5；确实什么都没发生才 0。";
// 心声那一格的说明（v74.311 重写，她 2026-09-29：「三个不同的人…心声格式是不是太像了」）。
//   单聊里三个人各调各的模型，说话都在角色里，只有心声长成同一句：一句带点宠的、对她刚说的话的小吐槽。
//   病根在这一段自己：原来九百来字几乎全是禁令＋一串『』例句——路全堵死，只剩那一个安全形状，
//   例句又把「心声大概长这样」教给了每一个人（bans-make-it-dumber / prompt-no-content-samples）；
//   而且它从没说过「用你自己说话的样子想」，于是心声有自己一套标准句型，盖过了人设和声纹。
//   现在只说它是什么、用谁的嗓子想，外加两条真管用的（称呼、别换说法重复）。
//   策略权衡 / 旁白结案那类旧毛病，代码那头还有 ThoughtVoiceGuard 兜着。
//   v74.314 再补一句【位置】（她 2026-09-29 截图：换了 .13 之后 V 和陆衍还是「她干了什么＋一句评语」）：
//   thought 排在 word 后面写，模型天然把它当成给这一轮写的评语；所以说清它是【说完之后接着想的下一句】。
//   括号里点的是评语的【开头形状】（倒是／看来／真是），不是内容示范——跟「那个位置本身就是旁白在结案」是同一种封法。
// 她 2026-10-04：「我觉得就改成他此刻是这么想的，其他都是往极端走」——
//   前面那一长段每补一条都在往一头推（禁评语就逼成另一种句式，摆出旧心声就照着学），全删，只说它是什么。
// 她 2026-10-09：心声全成了「她刚才 X，还非得 Y」——拿他的口气点评她这一轮。不加禁令（「不是总结」那次就是禁令把词塞进去），
//   正着说落点在哪：他自己。她的话只是引子。
// 「打算做什么」原来跟另外三样并排，模型最省事的交法就是每句收在「待会儿对她怎样」（她 2026-10-18 截图：三条全是「……等下／赶紧／得先……她」）。
//   四样都留着，只说清是挑这一刻真冒出来的那一样，不是每句都要交一个打算。
// 她 2026-10-18：「我们提示词是不是错了，我只是想要看他没说出口的想法」——对，问错了。
//   「他此刻心里想什么」没有参照，模型只能自己找东西填（点评她、描她、盘算待会儿），一个月里加方向、删方向都在补这个空问题。
//   换成跟他这一轮【说出口、做出来的】对照：问的就是没说出口的那部分，参照物是他自己刚说的话，不用再给方向。
// 心声定义（她 2026-10-18 定稿）：原来写着「跟嘴上说的对照」，模型照字面写成「嘴上说着…，…」开头、「等会儿…」收尾；
//   这两个词不进定义，只说是此刻心里没说出口的那一句。
const THOUGHT_MEANING = "他此刻心里正转着、没说出口的那一句，第一人称，照他脑子里真冒出来的样子写——可以是半截念头、一句嘀咕、一个闪过的画面，不用交代前因，也不用落到接下来要做什么。";
// 普通角色那一份（她 2026-10-22：心声还被「那一句」「一句嘀咕」压着短）。言秋照旧用上面那份，一字不动。
// 她 2026-11-20「这个句式好八股」：群心声一水儿收在「明天非得…」「看他明天怎么办」——念头被写成了往后的盘算。说清它停在眼下这一刻。
// 她 2026-11-28「3.8 心声还是容易『等会非得 xxx』」：「也不往后去盘算回头怎么样」那半句是禁令，反把「往后盘算」塞进了提示里，删掉，只正着说
const THOUGHT_MEANING_CHAR = "他此刻心里正转着、没说出口的念头，第一人称，照他脑子里真冒出来的样子写。它就停在眼下这一刻。";
// 心声的腔调和落点（她 2026-10-21）：只接在普通角色那几处；言秋那边一字不动（她：「言秋的不要动」），
//   所以不并进 THOUGHT_MEANING——言秋在通话等处也吃 THOUGHT_MEANING。
// 她 2026-10-23（亲密场面截图）：心声把她刚做的事复述一遍、再堆一串身上的反应，最后一句「招架不住」——
//   这些动作和身体那一格、正文里已经写了，心声又抄一遍，就只剩那一类场面自带的套话。不加禁令，说清分工。
// 她 2026-11-30（三张截图：每条都是「听到她这么随口一句…／这张嘴倒是…」起头）：删了「被她打动的那一下，心里想的是她刚才具体哪句话」——
//   原本防「身体酥了软了」那种套话，结果教出另一个固定开头：每条先把她那句话拎出来定个性。先只删这一句看效果
const THOUGHT_VOICE = "用的是他自己平时的腔调和用词，换一个人来想就不会是这样想。她做了什么、他身上起了什么反应，正文和动作那一格已经写着，心声不用再讲一遍；这一格放的是只在他脑子里、别处看不到的那部分。心里可以猜她、拿不准她，想到哪儿写到哪儿，照他自己的脑子来。长短随这个念头本身。";
// 一轮里好几个人各写一句心声时（群、群线下、群通话）：她 2026-10-21「特定场景全部角色都在用一种句型」——
//   同一次调用里一口气写好几个人，后面的人就顺着第一个人的句子骨架往下写。说清楚各想各的。
// 动描那一行的落点（她 2026-10-21：「心声改好了动描呢，感觉害羞所有人都是死死攥着手机盯着屏幕」）：
//   线上隔着手机聊，「攥着手机、盯着屏幕」放在谁身上都成立，模型一要写害羞就落到这一句。照心声那句的做法，只说事实：
//   拿着手机这件事她本来就知道；这一行是他这个人、他此刻手上那件事才有的样子。只接线上（单聊、群聊），线下是面对面的另一回事。
const ACT_VOICE = "你们是隔着手机在聊，手机在你手上这件事她本来就知道；这一行写的是你这会儿人在哪、手上正干着的那件事，换一个人、换一个时候就不会是这一句。";
// 她 2026-11-15「为啥群聊心声每个人只有一句话了」：原来这里写着「各有一句心声」，一句压成了每人一句——说的是各想各的，不是长短
const THOUGHT_EACH_OWN = "几个人同一轮各有心声时，各想各的：长短、从哪儿起头、什么语气都随各人自己，心思多的人可以想一大段，不顺着旁边那人的句子骨架写，也不跟着别人一样短。";
// 心声从哪儿来（她 2026-10-28 群里先加、10-29「统一」）：线上群聊、线下单人、线下群像共用这一句。
//   线上单聊开头那段「先以TA第一人称把眼前这件事想一遍」是同一个意思，不再另加
// 她 2026-11-30（重roll 三条照样从「她刚才那句／她刚才干了什么」起头）：原来这句点名「刚才谁说的哪句话、谁做的哪件事」，
//   等于逐字教它「先复述她那句、再给看法」。改成不指定落点，只说从他自己这一刻心里转着的东西来。单聊、线下、群一起改
const THOUGHT_ORIGIN = "心声从TA自己这一刻心里转着的东西长出来，照TA的脾气去想；话多、心思多的人就想得多。";
// 心声先写（她 2026-11-30「先挪吧」）：原来 thought 排在说出口的话后面，台词写完了心声就成了回头总结，
//   收在一句「明明……还……」「等会儿得……」上。挪到最前面：心里转着的先落下来，开口和动作再写。单聊、单人线下共用这一句
// 心声是 TA 这个人心里的事（她 2026-12-01 截图：心声结尾冒出「回一条还是两条？控频，1-2条短气泡，别刷屏」——心声先写以后，模型把它当了草稿纸）：
//   回几条、多长、什么语气是写字的人在排版，不在 TA 心里；说清心声是谁的、装的是什么，排版那些自然就不往里放
// 她 2026-12-07「心声每个人都能套一句『等下非得 xxx』『看她怎么 xxx』」：12-01 这句里的「想做什么」给了心声一个「打算」的落点，
//   模型最顺手的就是往后盘算——11-20、11-28 治过两回的老毛病又被送回来。删掉，只留在想谁、在意什么
const THOUGHT_FIRST = "JSON 里 thought 排在最前面先写：这一刻心里正转着的先落下来，再写说出口的话和做的事。thought 是 TA 这个人自己心里的声音——在想谁、在意什么；这一轮回几条、写多长、用什么语气，是写字的人安排的事，TA 心里没有这些。";
const ACT_TAIL = /[了着过呢吧啊呀嘛哦噢的]+$/;
function sameActLine(a, b) {
  const norm = x => String(x == null ? "" : x).trim()
    .replace(/[\s，,。.、！!？?；;：:…—～~\-]/g, "")
    .replace(ACT_TAIL, "");
  const x = norm(a), y = norm(b);
  return !!x && x === y;
}
// ── 动描那一行用第几人称（她 2026-09-12）────────────────────────────
// 有人在 OOC 里提了「动作描写用第三人称指代角色」，系统当面回执
// 〔已记为长期准则：…统一使用第三人称指代自己…〕，紧接着那一行还是
// 「我站在门外，将拎着冷饮的手微微抬高递向你」——**说记下了，代码把它碾掉了**。
// 碾它的是两处：ACT_MEANING 写着「必须用第一人称『我』写」，
// 再加 normalizeAction 会把开头的 TA/她/角色名 一律改写回「我」。
// ⚠️所以这一层【不碰存的那一份】：状态卡里照旧是「我在厨房」——那儿第一人称才对，
//   它是角色自己的卡。变的只有【聊天里那一行】怎么显示。她 2026-09-12 选的就是这条路。
// ⚠️「我们」不动：那是TA和她两个人，换成第三人称到底该是「他们」还是「你们」说不清，
//   说不清的就别改——改错比不改难看。
// ⚠️第二个旋钮（她 2026-09-12：「哦是因为TA卡里写的她，给她也做个开关吧」）：
//   TA那一行里【她】叫什么。TA卡里要是把她写成第三人称，那一行就是
//   「我把伞递给她」——换成第三人称之后更明显：「TA把伞递给她」，她就从
//   「你」变成了「她」。这跟第一个旋钮是两件事，所以是两个开关。
// ⚠️**两个方向都要能转**（她 2026-09-12：「应该是你/她，因为卡有时候也会写你」）。
//   原来那一版第二个选项是「照卡来」——可卡里时而写「你」时而写「她」，
//   「照卡来」等于没选，她看到的还是一时一个样。所以现在是两个确定的方向：
//     toYou：那几个词（她／她的名字）→「你」
//     toTa ：「你」→ 那个词（她）
//   两个永远只会有一个是满的，互不打架。
// ⚠️顺序要紧：**先动「你」这一头，再把TA换成第三人称**。
//   反过来的话，TA要也是「她」（女角色），刚换出来的那个「她」会被当成她再换成「你」。
// ⚠️「我们」「她们」「你们」都不动：两个人的合称，换成另一个人称说不清该是哪个，
//   说不清就别改——改错比不改难看。
const ACT_PAIR = /我们|她们|你们/g;
const ACT_PAIR_BACK = ["我们", "她们", "你们"];
// 画布上的字折行，只此一份（群友 2026-12-21：存长图、限时动态里英文被从单词中间劈开——per/son、s/ide）：
//   英文、数字按整个词量，放不下整个挪到下一行；中文一个字一个字排；句末那几个标点不许打头，跟在上一行尾巴上。
//   一个词比一整行还宽（网址、超长单词）才退回按字切。存长图、相机、旅行、查手机、时刻、照影都走这一份
const CANVAS_NO_HEAD = /^[，。！？、；：,.!?;:」』）)…~～]$/;
function canvasWrap(ctx, text, maxW) {
  const out = [];
  String(text == null ? "" : text).split("\n").forEach(function (par) {
    const toks = par.match(/[A-Za-z0-9\u00C0-\u024F'’\-_@#%&*+=\/.]+[,.!?;:)]*\s*|\s+|[\s\S]/g) || [];
    let line = "";
    toks.forEach(function (tk) {
      if (!line || ctx.measureText((line + tk).replace(/\s+$/, "")).width <= maxW || CANVAS_NO_HEAD.test(tk)) line += tk;
      else { out.push(line.replace(/\s+$/, "")); line = tk.replace(/^\s+/, ""); }
      // 一个词自己就比一行宽：按字切开，最后剩的那截留着接下一个词
      while (Array.from(tk.trim()).length > 1 && line && !/\s/.test(line.trim()) && ctx.measureText(line.replace(/\s+$/, "")).width > maxW && Array.from(line.trim()).length > 1) {
        let cut = "", rest = Array.from(line);
        while (rest.length && ctx.measureText(cut + rest[0]).width <= maxW) cut += rest.shift();
        if (!cut) cut = rest.shift();
        out.push(cut); line = rest.join("");
      }
    });
    out.push(line.replace(/\s+$/, ""));
  });
  return out;
}
if (typeof window !== "undefined") window.canvasWrap = canvasWrap;
function actLineAs(text, ta, toYou, toTa) {
  const who = String(ta || "").trim();
  const mine = (Array.isArray(toYou) ? toYou : []).map(function (x) { return String(x || "").trim(); })
    .filter(Boolean).sort(function (a, b) { return b.length - a.length; });   // 长的先换，免得名字被拆掉
  const asTa = String(toTa || "").trim();
  let s = String(text == null ? "" : text);
  // ⚠️不另加 who === "我" 那一支：调用点要么传 charTa（他/她/TA）、要么压根不调，
  //   而且真传了「我」也只是原样替换。加了是死代码，删掉一条测试都不红——试过了。
  if ((!who && !mine.length && !asTa) || !s) return s;
  const HOLD = "\u0002";
  s = s.replace(ACT_PAIR, function (m) { return HOLD + ACT_PAIR_BACK.indexOf(m); });
  if (asTa) s = s.split("你").join(asTa);
  // 名字后面跟着的称呼一起换（群友 2026-12-20：面具叫「xx酱」、设定里真名「xx」，动描成了「他看向你酱」）：
  //   酱、ちゃん、さん、宝宝、姐姐这类贴在名字后面的，换成「你」时一起吃掉
  const SUFFIX = "(?:酱|ちゃん|ちゃま|さん|さま|様|くん|君|桑|宝宝|宝贝|宝|姐姐|姐|妹妹|妹|小姐|同学)?";
  mine.forEach(function (w) { const e = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); s = s.replace(new RegExp(" ?" + e + SUFFIX, "g"), "你"); });
  if (who) s = s.replace(/我/g, who);
  return s.replace(new RegExp(HOLD + "([0-2])", "g"), function (_, d) { return ACT_PAIR_BACK[+d]; });
}
if (typeof window !== "undefined") window.ActLine = { as: actLineAs };
// 护不住的时候的最后一道：**没有哪个气泡可以只是一个收尾符号**。
// 上面那层护的是 60 字以内的成对符号——真有一段超长的引文/括号，它照旧会被拆开
// （那是故意的，否则会甩出一个巨大的气泡），可拆出来的那一泡要是只剩「）」「」」，
// 屏幕上就是一个空气泡里吊着半个标点。粘回上一泡，最难看的那一种就没了。
const BUBBLE_ORPHAN_TAIL = /^[）)」』”’\]】]+[。！？!?…、，,\s]*$/;
// 颜文字／表情跟在问号后面（她 2026-10-14：「问号后面的表情包被强行截了，它不应该是个单独气泡」）：
//   按「？」断句会把「…してない？(￣ω￣)」后面那张脸甩成一泡。一个汉字都没有、没有成词的字母、
//   假名谚文最多一个、又不长的那一段，就是一张脸或几个 emoji，粘回上一泡
function bubbleIsFace(x) {
  const t = String(x || "").replace(/\s+/g, "");
  if (!t || t.length > 18) return false;
  if (/[\u4e00-\u9fff\uac00-\ud7af]/.test(t) || /[A-Za-z]{2,}/.test(t)) return false;
  if ((t.match(/[\u3040-\u30ff]/g) || []).length > 1) return false;
  return /[^\w。！？!?…、，,.\s]/.test(t);
}
function bubbleGlueOrphans(list) {
  return list.reduce((a, x) => {
    // 只剩几个句尾标点的一泡（「!」「?!」）是上一句的尾巴
    if (a.length && (BUBBLE_ORPHAN_TAIL.test(String(x).trim()) || /^[!?！？。…~～]+$/.test(String(x).trim()) || bubbleIsFace(x))) a[a.length - 1] += (/^[!?]/.test(String(x).trim()) && /[!?]$/.test(String(a[a.length - 1]).trim()) ? " " : "") + String(x).trim();
    else a.push(x);
    return a;
  }, []);
}
const HTML_CARD_MIN = 80;   // 比这短的不当卡片看：避免把「<3」「<哭>」这种误判成 HTML
// 认卡片：必须是一整块元素起头的 HTML，不是句子里夹了个尖括号。
// 能当整块卡片起头的那几种标签（起头和「前面先说了一句话」那一刀共用这一份）
const HTML_CARD_HEAD = "!doctype\\s+html|html|body|div|section|article|main|table|style|svg|figure|header|footer|nav|aside|details|form|ul|ol|blockquote|center|p|h[1-6]|span|button|img";
// Claude 爱把卡片包进 ```html 代码块里；extractJSON 那一刀只削掉三个反引号，前面剩一个光秃秃的「html」——
//   原来卡片就这样认不出来，整块当字发出去或者被拆碎（她 2026-10-06：「claude 还是发不了 html，世界书还是不管用」）。
//   起头的 html 注释同理先削掉。
function htmlCardUnwrap(text) {
  return String(text == null ? "" : text).trim()
    .replace(/^```[ \t]*html?[ \t]*\n?/i, "").replace(/\n?[ \t]*```\s*$/, "")
    .replace(/^html[ \t]*\n\s*(?=<)/i, "")
    .replace(/^(?:<!--[\s\S]*?-->\s*)+(?=<)/, "").trim();
}
// 一段故事正文里夹着一块 HTML（线下一段、别册番外，她 2026-12-29「做吧」）：文风、预设里让模型带个小状态栏、小卡片的，
//   原来整串代码露在正文里。劈成「前面的正文」和「那块 HTML」，各画各的；提示词一个字不改，没写 HTML 的什么都不变
function proseHtmlSplit(text) {
  const s = String(text == null ? "" : text);
  if (s.indexOf("<") < 0) return null;
  const whole = htmlCardOf(s);
  if (whole) return { rest: "", html: whole };
  const fence = s.search(/```[ \t]*html?\b/i);
  const i = fence >= 0 ? fence : s.search(new RegExp("<(" + HTML_CARD_HEAD + ")\\b", "i"));
  if (i <= 0) return null;
  const card = htmlCardOf(s.slice(i));
  return card ? { rest: s.slice(0, i).trim(), html: card } : null;
}
function htmlCardOf(text) {
  const s = htmlCardUnwrap(text);
  if (s.length < HTML_CARD_MIN) return null;
  if (!new RegExp("^<(" + HTML_CARD_HEAD + ")\\b", "i").test(s)) return null;
  if (!/<\/\s*[a-z][\w-]*\s*>/i.test(s)) return null;   // 得有闭合标签，半截的不画
  return s;
}
// 回复里有一整块【不在 JSON 字符串里】的 HTML（她 2026-10-06 抓到的那份冰箱模板自己写着
//   「绝对不要将 HTML 包在 JSON 数组里，也不要输出反斜杠转义的引号」——Claude 照它做，就把一整页 HTML 甩在 JSON 外面）。
//   把那一块抠出来单独当一张卡，剩下的照常当 JSON 读。判据：引号没被转义（\" 一个都没有）才算在 JSON 外面。
function pullBareHtmlCard(raw) {
  const s = String(raw == null ? "" : raw);
  const m = /<!doctype\s+html[\s\S]*?<\/html\s*>/i.exec(s) || /<html\b[\s\S]*?<\/html\s*>/i.exec(s);
  if (!m || /\\"/.test(m[0])) return null;
  const card = htmlCardOf(m[0]);
  if (!card) return null;
  return { card: card, rest: (s.slice(0, m.index) + s.slice(m.index + m[0].length)).replace(/```[ \t]*html?\s*```/gi, "").trim() };
}
// 把模型吐的一段切成「气泡候选」：整块 HTML 原样留一条，其余照常按换行拆。
// ⚠️这一步必须排在按换行拆【之前】：模型常把 HTML 打成多行，先拆就再也拼不回来了。
//   （她 2026-09-20 真机报：一张高考成绩单被切成十几个气泡，第一个气泡只有「<!」——
//    那是 splitLongBubble 按「！」断句断的。）
// 一句话被从词中间断成两泡（她 2026-10-26 截图：「做完核心／训练」「配了杯／咖啡」「还是／又在……」）：
//   模型在句子半中间打了换行，或者干脆把半句话单放成一条。拆泡那一刀是按换行的，于是照着断。
//   这里只认两种很窄的形状，往回粘：
//   ① 上一泡是半句长话（六个字以上、末尾不是标点也不是表情），这一泡只有一两个汉字、自己也不带标点——是上一句的尾巴；
//   ② 这一泡只是一个连词（还是、但是、不过……），没说完——粘到下一泡前头。
//   「好」「嗯」「晚安」这种能自己成一句的，跟在短句或收了尾的句子后面都不粘。
//   她 2026-10-28 截图又两种（「……哪怕发个表情也行，只要／让我知道你在看手机就行」「……去你公司楼下堵／人，免得你下班挤车受冻」）：
//   ③ 上一泡停在一个说不完的词上（只要、哪怕、如果、把、给……）——话一定还在下一泡里；
//   ④ 这一泡开头一两个字就接逗号，而上一泡是没收尾的半句长话——那一两个字是上一句的尾巴（「嗯，」「好，」这种自己起头的不算）。
const BUBBLE_DANGLE = /(只要|哪怕|如果|因为|虽然|即使|就算|除非|为了|除了|而且|但是|可是|还是|或者|所以|然后|不过|甚至|以及|并且|把|被|给|跟|和|与|让|从|对|往|向|比|连|将|于)$/;
const BUBBLE_INTERJ = /^[好嗯哎唉啊哦噢嘿喂行对是诶呃欸算靠切哼呵哈呀嗷喔唔]+$/;
// 自己就能成一句、常单发一条起下一句的那几个（她 2026-11-25 截图：「煎出来汁水多／怎么／嫌我买太勤了？」被粘成「煎出来汁水多怎么」）：
//   ① 那一条不往上一句尾巴上粘
const BUBBLE_ALONE = /^(怎么|咋了|咋啦|干嘛|干吗|真的|是吗|对吧|好吧|行吧|不是|算了|没事|是啊|对啊|好啊|知道|晓得|明白|懂了|然后|所以|哈哈|嘿嘿|呵呵|乖|笨|傻|喂|诶|欸|哦|噢|嗯|好|行|对|是|啊|哎|唉|[看走来吃睡去说听等拿试玩]吧|你看|看看|快看|喏|给你|拿着|收着)$/;
// 按样子认、不按词认（她 2026-12-01「爱么断句，每次找到新的词加入放行不行」）：一两个字、最后一个字是语气词的，
//   本身就是一句问话或感叹（爱么、好吗、走啦、睡了），单独成一泡；被断在词中间的半截（训练、咖啡）不以语气词结尾，照旧粘回去
const BUBBLE_TAIL_PARTICLE = /[么吗嘛呢吧啊呀哦噢啦了哈呗咯嘞喽]$/;
// ↑ 末尾那几个（她 2026-11-28 截图：「随便找一张都挑不出毛病」「看吧」被粘成「……毛病看吧」）：递东西、叫人看的那一声，自己就是一句
// 后面非得接话的副词结尾（她 2026-12-22 截图：「我离公寓就」「剩两条街了」断成两泡）：句子停在它上面一定没说完。
//   「也」「会」「能」「想」「要」不放：「我也」「我会」单独一泡就是一句完整的话
const BUBBLE_DANGLE_ADV = /(就|才|都|又|再|很|太|最|更)$/;
// 「得很」「得太」这种程度补语收在句尾就是说完了（她 2026-12-28 截图：「脑子清白得很」「你倒好」粘成了「脑子清白得很你倒好」）
const BUBBLE_ADV_DONE = /得(很|太)$/;
const BUBBLE_CONJ = /^(还是|但是|可是|不过|所以|然后|而且|或者|因为|就是|而是|要么|如果|虽然|于是|结果)$/;
// 单一个「走／来／看」起头的（她 2026-12-25 截图：「我把毛毯抱着了」「走，去沙发那边」粘成了「抱着了走」）：是招呼人动身的那一声，自己就是一句。
//   只有上一泡停在后面非得接个动词的地方（往前、一起、慢慢、想、别、我们……），才是断在半截的「往前／走」，照旧粘
const BUBBLE_CALL = /^[走来看听去等停睡说]$/;
const BUBBLE_WANT_VERB = /(?:[往向朝][\u4e00-\u9fff]{1,3}|一起|[着快慢先想要能会不别没得该敢肯来去你我他她它们家人一])$/;
const bubbleCalls = (w, prev) => BUBBLE_CALL.test(w) && !BUBBLE_WANT_VERB.test(prev);
// 停在「至于账单」「说到这个」这种起了话头的地方（她 2026-12-31 群友截图：「不用替我操心 至于账单」后面那句跑到下一泡）：
//   话头后面一定还有话，粘到下一泡前头；这人用空格断句就用空格接，用逗号就用逗号接
const BUBBLE_TOPIC = /(?:^|[\s，,。！？!?])(?:至于|关于|说到|对于|提到|至于说)[\u4e00-\u9fffA-Za-z0-9]{1,6}$/;
function bubbleGlueBrokenLines(list) {
  const isStr = x => typeof x === "string";
  const out = [];
  for (let i = 0; i < (list || []).length; i++) {
    const x = list[i];
    if (!isStr(x)) { out.push(x); continue; }
    const cur = x.trim(), prev = out.length ? out[out.length - 1] : null;
    // 模型把句尾的「!」「?!」单交成一条（她 2026-10-28 法语那句）：粘回上一句
    if (isStr(prev) && /^[!?！？。…~～]+$/.test(cur)) { out[out.length - 1] = prev.trim() + (/^[!?]/.test(cur) && /[!?]$/.test(prev.trim()) ? " " : "") + cur; continue; }
    if (isStr(prev) && /^[\u4e00-\u9fff]{1,2}$/.test(cur) && !BUBBLE_ALONE.test(cur) && !BUBBLE_TAIL_PARTICLE.test(cur) && !bubbleCalls(cur, prev.trim()) && prev.trim().length >= 6 && /[\u4e00-\u9fff]$/.test(prev.trim())) { out[out.length - 1] = prev + cur; continue; }
    if (isStr(prev) && /^[\u4e00-\u9fff]/.test(cur) && prev.trim().length >= 6 && BUBBLE_DANGLE.test(prev.trim())) { out[out.length - 1] = prev.trim() + cur; continue; }
    if (isStr(prev) && /^[\u4e00-\u9fff]/.test(cur) && prev.trim().length >= 4 && /[\u4e00-\u9fff]$/.test(prev.trim()) && BUBBLE_DANGLE_ADV.test(prev.trim()) && !BUBBLE_ADV_DONE.test(prev.trim())) { out[out.length - 1] = prev.trim() + cur; continue; }
    { const m = /^([\u4e00-\u9fff]{1,2})[，,]/.exec(cur);
      // 「有啊，我十三岁……」（她 2026-12-25 截图：粘成了「多待一阵有啊」）：两个字、以语气词收尾，或者自己能单发的，是这一句自己起的头，不粘——跟上面①同一套认法
      if (m && !BUBBLE_INTERJ.test(m[1]) && !BUBBLE_ALONE.test(m[1]) && !(m[1].length === 2 && BUBBLE_TAIL_PARTICLE.test(m[1])) && isStr(prev) && !bubbleCalls(m[1], prev.trim()) && prev.trim().length >= 10 && /[\u4e00-\u9fff]$/.test(prev.trim())) { out[out.length - 1] = prev.trim() + cur; continue; } }
    if (isStr(prev) && /^[\u4e00-\u9fffA-Za-z]/.test(cur) && BUBBLE_TOPIC.test(prev.trim())) { const pv = prev.trim(); out[out.length - 1] = pv + (/[，,]/.test(pv) ? "，" : " ") + cur; continue; }
    if (BUBBLE_CONJ.test(cur) && isStr(list[i + 1]) && /^[\u4e00-\u9fff]/.test(list[i + 1].trim())) { list = list.slice(); list[i + 1] = cur + list[i + 1].trim(); continue; }
    out.push(x);
  }
  return out;
}
function splitCardsAndLines(s) {
  // 模型写成了字面的「\n」两个字符（群友 2026-11-04：看着是一行一行的，却挤在一个气泡里）：显示那头 showClean 会把它换成真换行，
  //   拆泡这头原来认不出、整段一泡。拆之前先换成真换行；HTML 卡片原样不动
  let str = String(s == null ? "" : s);
  if (str.indexOf("\\n") >= 0 && !htmlCardOf(str)) str = str.replace(/\\r\\n|\\n/g, "\n");
  const whole = htmlCardOf(str);
  if (whole) return [whole];
  // 前面先说了一句话、后面才跟着整块 HTML：话归话、卡归卡，两边都不丢。
  // （模型最常见的破法就是这个：「好的，这是你的成绩单：<div…」）
  const fence = str.search(/```[ \t]*html?\b|(^|\n)html[ \t]*\n\s*</i);
  const i = fence > 0 ? fence : str.search(new RegExp("<(" + HTML_CARD_HEAD + ")\\b", "i"));
  if (i > 0) {
    const tail = htmlCardOf(str.slice(i));
    if (tail) return str.slice(0, i).split(/\n+/).map(x => x.trim()).filter(Boolean).concat([tail]);
  }
  return str.split(/\n+/).map(x => x.trim()).filter(Boolean);
}
// 起头的词挂在上一泡尾巴上（她 2026-11-01 截图：「那我的诉求可太明确了第一」「严正拒绝…道具第二」）：
//   模型换行时把「第一：」写在了上一行末尾，照换行一切，「第一」就跟着前一句走了。
//   一泡的结尾是「第一／第二…／首先／其次／再者／最后」（后面可带：，）、而且后面还有下一泡，就挪到下一泡开头。
const DANGLING_LEAD = /^([\s\S]*?[^\s，,：:])[\s，,]*((?:第[一二三四五六七八九十]+|首先|其次|再者|再次|最后|其一|其二|其三|此外|况且|何况|另外|还有|对了|怎么|为什么|难道|所以|但是|可是|不过|然后|而且|结果|行了|好了|算了|得了)[：:，,]?)\s*$/;
const LEAD_NUMS = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
function listGoesOn(lead, before) {
  const m = /^第([一二三四五六七八九十])/.exec(String(lead || ""));
  const k = m ? LEAD_NUMS.indexOf(m[1]) : -1;
  return k > 0 && String(before || "").indexOf("第" + LEAD_NUMS[k - 1]) >= 0;
}
// 只剩标点的那一条接回上一泡（她 2026-12-09 截图：「？？？」一泡、「！」又一泡）：模型自己把「？？？！」分成两条发，
//   一条里面那道（bubbleGlueOrphans）管不到条与条之间。上一泡是表情、语音、动作这类占位的不接，照旧单独一泡
function glueLonePunct(list, keep) {   // keep(prev)：这一泡挂着译文（按原句认的），接上标点就对不上了，不接
  const isSlot = w => (typeof emoteSlotOf === "function" && emoteSlotOf(w) != null) || (typeof voiceSlotOf === "function" && voiceSlotOf(w) != null) || (typeof actSlotOf === "function" && actSlotOf(w) != null);
  return (list || []).reduce((a, w) => {
    const prev = a[a.length - 1];
    if (typeof w === "string" && /^[!?！？。…~～.]+$/.test(w.trim()) && typeof prev === "string" && prev.trim() && !isSlot(prev) && !isSlot(w) && !(keep && keep(prev))) a[a.length - 1] = prev + w.trim();
    else a.push(w);
    return a;
  }, []);
}
function moveDanglingLeads(list) {
  const DANGLING_IF = /^([\s\S]*?[^\s，,])([\s，,]+)((?:[照按依][你我他她这那](?:么|样|这么|那么|这样|那样)?[\u4e00-\u9fff]{1,4}|(?:要是|如果|假如|万一|既然)[\u4e00-\u9fff]{1,8}))[，,]?\s*$/;
  const DANGLING_OK = /^([\s\S]*?[^\s，,])([\s，,]+)(行吧|好吧)[，,]?\s*$/;
  const DANGLING_SETTLE = /^([\s\S]*?(?:^|[^那这怎什多])[么吗呢吧啊嘛呀])([\s，,]*)(好了|行了|算了)[，,]?\s*$/;
  const DANGLING_CLAUSE = /^([\s\S]*?[^\s，,])([\s，,]+)([\u4e00-\u9fff]{1,8}(?:的话|的时候))[，,]?\s*$/;
  const out = (Array.isArray(list) ? list : []).slice();
  for (let i = 0; i < out.length - 1; i++) {
    if (typeof out[i] !== "string" || typeof out[i + 1] !== "string") continue;
    // 「……的话／……的时候」这种半句挂在上一泡尾巴（她 2026-11-30 截图：「还能让你看出曼妙来了 真要看的话」「本人不就在你面前站着呢么」）：
    //   它是下一句的前提，跟着下一泡走；前面得隔着空格或逗号，原来用什么隔的，挪过去还用什么接
    const cm = DANGLING_CLAUSE.exec(out[i]);
    // 「照你这么夸／按他那样说／要是…／万一…」也是下一句的前提（她 2026-11-30 第二张截图：「…从哪儿翻出来的 照你这么夸」「等真哪天去了温泉」）
    //   「行吧／好吧」隔着空格挂在句尾、下一泡从「反正／那／不过／但／可／既然」接着说的，是转到下一句的起头（同一张：「挪不开了 行吧」「反正现在人就在你眼前」）
    // 「好了／行了／算了」贴在一句问话、语气词后面（她 2026-12-10 截图：「刚才不是你非逼着我承认的么好了」「不做，我真不碰你」）：
    //   前半句已经停在了么／吗／呢／吧／啊／嘛上，「好了」是下一句的起头，跟着下一泡走。「那么／这么／怎么好了」是一整句，不挪
    const cm2 = !cm && (DANGLING_IF.exec(out[i]) || (/^\s*(反正|那|不过|但|可|既然)/.test(out[i + 1]) ? DANGLING_OK.exec(out[i]) : null) || DANGLING_SETTLE.exec(out[i]));
    if (cm2 && cm2[1].length >= 4) { out[i] = cm2[1]; out[i + 1] = cm2[3] + (/[，,]/.test(cm2[2]) || !cm2[2] ? "，" : " ") + out[i + 1].replace(/^\s+/, ""); continue; }
    if (cm && cm[1].length >= 4) { out[i] = cm[1]; out[i + 1] = cm[3] + (/[，,]/.test(cm[2]) ? "，" : " ") + out[i + 1].replace(/^\s+/, ""); continue; }
    const m = DANGLING_LEAD.exec(out[i]);
    if (!m || m[1].length < 2) continue;
    // 得看得出是在列点：前面隔着逗号／空格，或者后面跟着冒号。「这是第一」「到最后」不挪。
    //   但「再者／其次／首先／此外……」这几个几乎不会是一句话的结尾，前面没标点也挪
    //   （她 2026-11-02 截图：「轮不到你在这儿替裴照川充大方再者」——单聊气泡把句尾逗号去掉了）
    const sep = out[i].slice(m[1].length, out[i].length - m[2].length);
    // 「还有／另外／对了」挂在句尾（群里 2026-11-10 截图：「别光顾着窝在沙发上抓手柄还有」「今晚晚饭你打算怎么解决」）也是下一句的起头；
    //   只有「我也还有」「都没有了还有」这种前面是代词／副词的，才可能是这句自己的结尾，那几种不挪
    const sure = /^(首先|其次|再者|再次|其[一二三]|此外|况且|何况|另外)/.test(m[2])
      || (/^还有/.test(m[2]) && !/[我你他她它们也都没就只还又才再]$/.test(m[1]))
      // 「对了」紧贴着前一个字（她 2026-12-14 截图：「刚发出去我就觉得不对了」被劈成「…觉得不」「对了，……」）：不对了、说对了、猜对了，是这句自己的；隔着空格逗号的才是「对了，……」的起头
      || (/^对了/.test(m[2]) && sep.length > 0 && !/[我你他她它们也都没就只还又才再]$/.test(m[1]))
      // 「怎么／为什么／难道」「所以／但是／不过……」挂在句尾（她 2026-11-19 截图：「是不是我哪儿弄疼你了怎么」「你突然想试试啊」）：
      //   前面那半句已经说完了（停在了／的／吧／啊／呢／吗这类语气词上），下一泡又是从「你我他她这那」起头的整句，这个词就是下一句的开头
      || (/^(怎么|为什么|难道|所以|但是|可是|不过|然后|而且|结果)/.test(m[2]) && /[了的吧啊呢吗嘛呀哦]$/.test(m[1]) && /^\s*[你我他她它这那咱]/.test(out[i + 1]))
      // 「怎么」贴在句尾、下一泡是一句问话（她 2026-11-30 截图：「还不嫌弃我上午开不了摆的那种怎么」「问这个是打算按标准自我内卷一下吗」）：
      //   是反问的起头「怎么，问这个……吗」。前面是「要／想／该／能／会／不知道／你我他」这些能接「怎么」的，才可能是这句自己的结尾，那几种不挪
      || (/^怎么$/.test(m[2]) && m[1].length >= 4 && !/[要想该能会可知道你我他她它们又还再看说办样么]$/.test(m[1]) && /[吗呢？?]\s*$/.test(out[i + 1]))
      // 「行了／好了／算了／得了」挂在句尾（她 2026-11-28 截图：「这会儿又拿我小时候那张西瓜图来哄人行了」「过来吃饭吧」）：
      //   是下一句的起头，收住话头转到下一件事。前面是「就／也／都／不……」的（「这样就行了」「不用了算了」）是这句自己的结尾，不挪
      // 「好了／得了」紧贴在动词后面多半是补语（「把你哄好了」「做好了」，她 2026-11-28 又一张截图），不算起头；隔着逗号空格的才按起头挪（走下面那道通用的）
      || (/^(行了|算了)/.test(m[2]) && m[1].length >= 4 && !/[就也都才还又便再已不没快差太总准必该得]$/.test(m[1]) && !/^\s*[吧啊呀啦嘛哦呢]/.test(out[i + 1]));
    // 正在一条条列（群里 2026-11-08 截图：「站你旁边不丢人第二」「能找到你第三」）：前面这几泡里已经出现过上一个序号（说「第二」时前面有「第一」），
    //   这个「第N」就是下一条的开头，前面没标点也挪
    const seq = !sure && listGoesOn(m[2], out.slice(0, i).join("") + m[1]);
    if (!sure && !seq && !/[\s，,]/.test(sep) && !/[：:]$/.test(m[2])) continue;
    const lead = m[2].replace(/[，,]$/, "：");
    out[i] = m[1].replace(/[，,：:\s]+$/, "");
    out[i + 1] = lead + (/[：:]$/.test(lead) ? "" : "，") + out[i + 1].replace(/^\s+/, "");
  }
  return out;
}
function splitLongBubble(s, allowComma) {
  // 整块 HTML 卡片是一条消息，一刀都不许下（见上面 splitCardsAndLines 那段的由来）
  const _card = htmlCardOf(s);
  if (_card) return [_card];
  s = bubbleProtectQuote(bubbleProtectNum(String(s == null ? "" : s).trim()));
  if (!s) return [];
  const LONG = 22, MIN = 8, TAIL_MIN = 6, MAX_CHUNKS = 4;
  const glue = (a, seg, i) => { if (i % 2 === 0) a.push(seg); else a[a.length - 1] += seg; return a; };
  let out = [s];
  // 颜文字收尾也是一句的结尾（她 2026-11-04：「兴奋呢 (〃^▽^〃) 大考官呢 今天工位上…」被切在「大考官呢」后面）：
  //   括号里全是符号（没有汉字、字母、数字）的那一小串，后面空一格再接中文，就在它后面断，跟句号一样
  const KAO_END = (globalThis.reLB || RegExp)(String.raw`(?<=[（(][^（）()\u4e00-\u9fffA-Za-z0-9]{2,14}[）)][^\s\u4e00-\u9fffA-Za-z0-9]{0,3})\s+(?=[\u4e00-\u9fff])`);
  if (s.length > LONG && KAO_END.test(s)) out = s.split(new RegExp(KAO_END.source, "g")).map(x => x.trim()).filter(Boolean);
  // 短短一句里也有句号隔开两句的（她 2026-11-28 截图：「明天记得下午再来找我，上午起不来。晚安」不到 22 个字没切，
  //   句号在气泡里又不显示，读出来成了「起不来晚安」）：句号后面还有中文，就在句号这儿切；问号叹号留在泡里看得见，短句不动
  const SHORT_STOP = s.length <= LONG && /[\u4e00-\u9fff]{2}。+(?=[\u4e00-\u9fff]{2})/.test(s);
  if ((s.length > LONG || SHORT_STOP) && /[。！？!?]/.test(s.slice(0, -1))) {
    // 连着的句尾标点中间夹空格也算一个句尾（她 2026-10-28：法语「cheveux ? !」把「!」单切成了一泡）
    out = out.reduce((acc, part) => acc.concat(part.split(/((?:\s*[。！？!?])+)/).reduce(glue, []).map(x => x.trim()).filter(Boolean)), []);
  }
  // 打了标点、又拿空格隔开两句的（她 2026-11-25 截图：「你这一句，说得我心里都熨帖了 刚从兵部回来」「身上还带着点寒气 正好被你这句话给捂热了 你这会儿在哪儿？」）：
  //   下面那条「打标点的人，空格不当停顿」把整句挤在一个泡里。空格前面连着五个字以上、后面连着六个字以上（两头都是整句）时，那就是句号——在这儿切，不管多长；
  //   「拍得我 眼睛都快花了」「我发几 张给你看看」那种词中间的短空格凑不够，照旧不切
  const SP_STOP = (globalThis.reLB || RegExp)(String.raw`(?<=[\u4e00-\u9fff]{5})\s+(?=[\u4e00-\u9fff]{6})`, "g");
  out = out.reduce((acc, part) => acc.concat(/[，,。！？!?、；;]/.test(part) && !/[\u3040-\u30ff]/.test(part) ? part.split(SP_STOP).map(x => x.trim()).filter(Boolean) : [part]), []);
  // 空格前面是句末语气字（了吧呢啊吗嘛呀哦啦），后面是收尾的一小截（几个字）就另起一句（2026-11-26 群友截图：「煤球听了都把耳朵转过来了 说吧」挤成一泡、读着像「转过来了说吧」）
  const SP_PART = (globalThis.reLB || RegExp)(String.raw`(?<=[\u4e00-\u9fff]{3}[了吧呢啊吗嘛呀哦啦])\s+(?=[\u4e00-\u9fff]{1,4}[？?！!~～…]*$)`, "g");   // 只管收尾那一小截（「大考官呢 今天工位上…」那种后面是一整句的，照 11-04 她说的不切）
  out = out.reduce((acc, part) => acc.concat(/[，,。！？!?、；;]/.test(part) && !/[\u3040-\u30ff]/.test(part) ? part.split(SP_PART).map(x => x.trim()).filter(Boolean) : [part]), []);
  // 收尾反问一句「你呢」（她 2026-12-17 截图：「只能裹被子里睡觉你呢」读着像一句话）：前面说完自己的事，
  //   最后丢一句「你呢／那你呢／你们呢」把话头递回去，那是另一句。只认空格、逗号隔开的。
  //   ⚠️贴着写的不切（她 2026-12-20：「以为你要我舔你呢」被切成「以为你要我舔」「你呢」）：原来靠一张「能带你当宾语的动词」表挡，
  //   表永远补不全；按样子认不出它是不是另一句，就别切
  const ASK_BACK = /^([\s\S]*?[\u4e00-\u9fff]{3}[\u4e00-\u9fff…~～）)]?)(\s+|[，,]\s*)((?:那|那么)?(?:你|您|你们)(?:呢|咧|嘞|捏)[？?~～…]*)$/;
  out = out.reduce((acc, part) => { const m = ASK_BACK.exec(part);
    if (!m || /[\u3040-\u30ff]/.test(part)) return acc.concat([part]);
    return acc.concat([m[1].replace(/[，,]\s*$/, "").trim(), m[3]]); }, []);
  // 空格后面跟一句道别（晚安、拜拜、好梦……）收尾的，也是另一句（同一张截图那种「上午起不来 晚安」）
  const SP_BYE = (globalThis.reLB || RegExp)(String.raw`(?<=[\u4e00-\u9fff]{3})\s+(?=(?:晚安|早安|午安|拜拜|再见|好梦|回头聊|先睡了|睡了)[啦哦呀啊~～!！…]*$)`, "g");
  out = out.reduce((acc, part) => acc.concat(part.split(SP_BYE).map(x => x.trim()).filter(Boolean)), []);
  if (allowComma === false) return bubbleGlueOrphans(out).map(bubbleRestore);
  // 逗号和【中文后面的空格】是同一刀（她 2026-10-24：「要不要提到公共的跟标点符号一起，不要新开形状」）：
  //   有的人不打标点、拿空格断句，那个空格就是它的逗号；门槛、最多几段、尾巴太短往回粘，全跟逗号共用。英文单词之间的空格不算
  // ⚠️空格后面得还是中文才算断句：中文和数字、英文之间习惯空一格（「乘以 0.312」「是 46,800」「跟 Ta 说」），
  //   那个空格是排版不是停顿——原来后面跟什么都切，一段算账的话被切成「乘以」「0.312，也就是46,800」
  const SEP = (globalThis.reLB || RegExp)(String.raw`([，,]|(?<=[\u4e00-\u9fff…~～])\s+(?=[\u4e00-\u9fff]))`);
  // ⚠️空格只在【这段话本来就不打标点】时才算断句（她 2026-10-27 截图：「拍得我 眼睛都快花了」「我发几 张给你看看」被从空格劈开）：
  //   这段里有逗号句号，就说明它是打标点的人，那个空格不当停顿用——只按逗号切，空格原样留着
  const PUNC = /[，,。！？!?、；;]/;
  const SEP_COMMA = /([，,])/;
  // 日文（她 2026-10-29 群友截图：日男自己发来的一整段没「。」只靠空格断，挤成一个大泡）：
  //   日文的「、」就是它的逗号，假名旁边的空格也是停顿。只认带假名的那段——中文里「苹果、香蕉」那种顿号是列举，不下刀。
  //   韩文不算：韩文每个词之间本来就空一格，那不是停顿。
  const JP = /[\u3040-\u30ff]/;
  const SEP_JP = (globalThis.reLB || RegExp)(String.raw`([，,、]|(?<=[\u4e00-\u9fff\u3040-\u30ff…~～])\s+(?=[\u4e00-\u9fff\u3040-\u30ff]))`);
  const SEP_COMMA_JP = /([，,、])/;
  const out3 = out.reduce((acc, part) => {
    const jp = JP.test(part);
    const sep = PUNC.test(part.slice(0, -1)) ? (jp ? SEP_COMMA_JP : SEP_COMMA) : (jp ? SEP_JP : SEP);
    if (part.length <= LONG || !sep.test(part.slice(0, -1))) return acc.concat([part]);
    const segs = part.split(sep).reduce(glue, []).filter(x => x.trim());
    const chunks = [];
    // 只靠空格断句的那种（不打标点）最多 6 泡（她 2026-11-01：切到第 4 刀就停，最后一泡剩一大截）；打了逗号的照旧最多 4 泡，免得切成碎屑
    const maxN = (sep === SEP || sep === SEP_JP) ? 6 : MAX_CHUNKS;
    segs.forEach(seg => {
      if (chunks.length && (chunks[chunks.length - 1].trim().length < MIN || chunks.length >= maxN)) chunks[chunks.length - 1] += seg;
      else chunks.push(seg);
    });
    while (chunks.length > 1 && chunks[chunks.length - 1].replace(/[，,、]?\s*$/, "").length < TAIL_MIN) chunks[chunks.length - 2] += chunks.pop();
    return acc.concat(chunks.map(x => x.replace(jp ? /[，,、]?\s*$/ : /[，,]?\s*$/, "").trim()).filter(Boolean));
  }, []);
  return bubbleGlueOrphans(out3).map(bubbleRestore);
}
// ── 手动日程事件 x_calEvents（v56.31，她 2026-08-26 要的那张「新增日程」表单）──
// 为什么另起一个仓、不塞进 x_schedules 的 seqs：
//   · seqs 是 AI 按天推演出来的，重排会整份换掉——手填的东西不能跟着一起被冲走；
//   · 表单有【开始日期】和【结束日期】，跨天事件在「一天一份 seqs」里没处放。
// 也不动 x_calendar：那一层是【无时刻的全天事件】（世界/角色/我的三视角 + 可见名单），
// 已经在给角色喂上下文了，好好的没必要推倒。两层各管各的，日视图里合并显示。
// 一句话：x_calendar = 那天有什么事；x_calEvents = 几点到几点做什么。
const CAL_EVENT_ICONS = ["📌", "💼", "📚", "💻", "🏃", "🏋️", "🍽️", "☕", "🎬", "🎮", "🎵", "🛒", "🛍️", "✈️", "🏥", "📞", "😴", "❤️", "🎂", "🎨", "🧹", "🐾"];
const CAL_EVENT_COLORS = ["#bcd7f0", "#c5e6c2", "#f7dcbb", "#f6cdd6", "#dbcdf0", "#c2e6df", "#e6e2da", "#eed6f0"];
function calEvParseDay(k) { const a = String(k || "").split("-").map(Number); return (a.length === 3 && a[0]) ? new Date(a[0], a[1] - 1, a[2]) : null; }
function calEvMin(t) { const m = /(\d{1,2}):(\d{2})/.exec(String(t || "")); return m ? (+m[1]) * 60 + (+m[2]) : null; }
// 自动配色：同一个事件永远同一个颜色（按 id 哈希），她不选颜色时用
function calEvAutoColor(id) {
  let h = 2166136261; const str = String(id || "");
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return CAL_EVENT_COLORS[(h >>> 0) % CAL_EVENT_COLORS.length];
}
// 通讯录首字母（v56.40，她 2026-08-26 要微信那种 A-Z 分组）。
// 不带拼音表：用 Intl.Collator 的拼音排序，拿每个字母组里最小的那个字当锚点比大小。
// 开机自检一次——万一某台设备的 ICU 没带拼音排序，全体落到 #，至少不会乱排。
// 生僻姓的多音字（曾/查/单/仇）会按常用读音归组，微信也一样，认了。
const PINYIN_ANCHORS = [["A", "阿"], ["B", "八"], ["C", "嚓"], ["D", "咑"], ["E", "妸"], ["F", "发"], ["G", "旮"],
  ["H", "铪"], ["J", "丌"], ["K", "咔"], ["L", "垃"], ["M", "妈"], ["N", "拏"], ["O", "噢"], ["P", "趴"],
  ["Q", "七"], ["R", "呥"], ["S", "仨"], ["T", "他"], ["W", "屲"], ["X", "夕"], ["Y", "丫"], ["Z", "帀"]];
const _pyCollator = (() => {
  try {
    const c = new Intl.Collator("zh-Hans-CN-u-co-pinyin");
    return (c.compare("啊", "吧") < 0 && c.compare("张", "阿") > 0) ? c : null;
  } catch (e) { return null; }
})();
function pinyinInitial(str) {
  const c = String(str == null ? "" : str).trim().charAt(0);
  if (!c) return "#";
  if (/[a-zA-Z]/.test(c)) return c.toUpperCase();
  if (!_pyCollator || !/[\u4e00-\u9fa5]/.test(c)) return "#";
  let hit = "#";
  for (let i = 0; i < PINYIN_ANCHORS.length; i++) {
    if (_pyCollator.compare(c, PINYIN_ANCHORS[i][1]) >= 0) hit = PINYIN_ANCHORS[i][0]; else break;
  }
  return hit;
}
// 按首字母分组排序。有备注按备注、没有按本名（她 2026-08-26 明说的）。# 一律排最后。
function pinyinSections(list, nameOf) {
  const name = nameOf || (x => (x && (x.remark || x.name)) || "");
  const buckets = {};
  (Array.isArray(list) ? list : []).forEach(x => {
    const k = pinyinInitial(name(x));
    (buckets[k] || (buckets[k] = [])).push(x);
  });
  const cmp = _pyCollator ? ((a, b) => _pyCollator.compare(name(a), name(b))) : ((a, b) => String(name(a)).localeCompare(String(name(b))));
  return Object.keys(buckets).sort((a, b) => (a === "#" ? 1 : b === "#" ? -1 : (a < b ? -1 : a > b ? 1 : 0)))
    .map(k => ({ letter: k, items: buckets[k].slice().sort(cmp) }));
}
// 重复规则（v56.35）：和备忘录提醒【完全同一套】——她 2026-08-26 说「跟备忘录一样」，
// 那就别自己另发明一套，两边行为必须逐条对得上。
// none 不重复 · weekly 每周(同星期) · biweekly 每两周 · monthly 每月(同号，短月压到月底)
// · monthlyEnd 每月最后一天 · yearly 每年(同月日)
const CAL_REPEAT_OPTIONS = [["none", "不重复"], ["weekly", "每周"], ["biweekly", "每两周"], ["monthly", "每月"], ["monthlyEnd", "每月最后一天"], ["yearly", "每年"]];
function calLastDayOfMonth(y, m1) { return new Date(y, m1, 0).getDate(); }
function calRepeatOn(startDate, repeat, dayKey) {
  const a = calEvParseDay(startDate), d = calEvParseDay(dayKey);
  if (!a || !d) return false;
  a.setHours(0, 0, 0, 0); d.setHours(0, 0, 0, 0);
  const rp = repeat || "none";
  if (rp === "none") return d.getTime() === a.getTime();
  if (rp === "monthlyEnd") return d.getDate() === calLastDayOfMonth(d.getFullYear(), d.getMonth() + 1);
  if (rp === "monthly") return d.getDate() === Math.min(a.getDate(), calLastDayOfMonth(d.getFullYear(), d.getMonth() + 1));
  if (rp === "yearly") return d.getMonth() === a.getMonth() && d.getDate() === Math.min(a.getDate(), calLastDayOfMonth(d.getFullYear(), d.getMonth() + 1));
  if (d < a) return false;                                   // 每周/每两周：锚点之前不算
  if (rp === "weekly") return d.getDay() === a.getDay();
  if (rp === "biweekly") return Math.round((d - a) / 86400000) % 14 === 0;
  return false;
}
// 某一天该显示哪些手动事件。跨天事件在每一天各出现一次，并给出【这一天之内】的起止：
// 首日 = 开始时刻→24:00，中间整天，末日 = 00:00→结束时刻。没填时刻的算全天。
// ── 导入课表（群友许愿、她 2026-10-22「做吧」）─────────────────────────
// 课表落成一组「每周 / 隔周重复、到学期末为止」的日程。三条路最后都变成同一种行：
//   { title, weekday(1-7，周一=1), start "08:00", end "09:40", location, weeks: "all"|"odd"|"even" }
// .ics 本地读、不花调用；截图和文字交给模型认。
// ── 世界书 json 认法（她 2026-10-22「世界书能不能支持 json」）──────────────────
// 一份 json 里认出词条，统一成本 app 的词条形状。认这几种：
//   · 本 app 自己导出的（title / payload / keyword…）原样收；
//   · 常见的那种世界书 json：entries 是数组或「编号 → 词条」的对象，key/keys/keysecondary、content、comment、constant、disable；
//   · 角色卡里带的 character_book；· 直接一个词条数组。
// 世界书页「导入」和小窝放进世界书都走这一份（one-public-mechanism）。
function loreEntriesFromJson(d) {
  if (!d || typeof d !== "object") return [];
  const src = d.data && typeof d.data === "object" ? d.data : d;
  let list = Array.isArray(src) ? src
    : src.character_book && src.character_book.entries ? src.character_book.entries
    : src.entries != null ? src.entries
    : src.lore != null ? src.lore : null;
  if (list && !Array.isArray(list) && typeof list === "object") list = Object.keys(list).map(k => list[k]);
  if (!Array.isArray(list)) return [];
  return list.map((e, i) => {
    if (!e || typeof e !== "object") return null;
    if (e.payload != null && !e.content) return Object.assign({}, e, { payload: String(e.payload || "") });   // 本 app 自己的
    const body = String(e.content || e.text || e.entry || "").trim();
    const keys = [].concat(e.keys || e.key || []).concat(e.keysecondary || e.secondary_keys || []).map(k => String(k || "").trim()).filter(Boolean);
    return {
      title: String(e.comment || e.name || e.title || "").trim().slice(0, 40) || ("导入设定 " + (i + 1)),
      payload: body, keyword: [...new Set(keys)].join(","), alwaysOn: !!e.constant || !keys.length,
      enabled: !(e.enabled === false || e.disable === true), priority: 3
    };
  }).filter(x => x && String(x.payload || "").trim().length > 0);
}
if (typeof window !== "undefined") window.loreEntriesFromJson = loreEntriesFromJson;
function parseIcsClasses(text) {
  const raw = String(text || "").replace(/\r?\n[ \t]/g, "");   // 折行接回去
  const out = [];
  const blocks = raw.split(/BEGIN:VEVENT/).slice(1);
  const val = (b, k) => { const m = new RegExp("^" + k + "(?:;[^:\\n]*)?:(.*)$", "m").exec(b); return m ? m[1].trim().replace(/\\([,;\\])/g, "$1").replace(/\\n/gi, " ") : ""; };
  const when = s => { const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/.exec(s || ""); return m ? { date: m[1] + "-" + m[2] + "-" + m[3], time: m[4] ? m[4] + ":" + m[5] : "", wd: new Date(+m[1], +m[2] - 1, +m[3]).getDay() || 7 } : null; };
  blocks.forEach(b => {
    const s = when(val(b, "DTSTART")), e = when(val(b, "DTEND"));
    const title = val(b, "SUMMARY");
    if (!s || !title) return;
    const rr = val(b, "RRULE");
    const iv = /INTERVAL=(\d+)/.exec(rr), un = /UNTIL=(\d{8})/.exec(rr);
    out.push({ title: title.slice(0, 40), weekday: s.wd, start: s.time, end: e ? e.time : "", location: val(b, "LOCATION").slice(0, 40),
      weeks: iv && +iv[1] === 2 ? "biweekly" : "all", firstDate: s.date, until: un ? un[1].slice(0, 4) + "-" + un[1].slice(4, 6) + "-" + un[1].slice(6, 8) : "", weekly: /FREQ=WEEKLY/.test(rr) });
  });
  // 不少课表 App 导出时每一次课都是单独一条（没有 RRULE）：同一门、同一个星期几、同一个钟点的并成一条，
  //   从最早那次起、到最后那次止；相邻两次隔两周就是隔周的课
  const groups = {}, merged = out.filter(r => r.weekly);
  out.filter(r => !r.weekly).forEach(r => { const g = r.title + "|" + r.weekday + "|" + r.start; (groups[g] = groups[g] || []).push(r); });
  Object.keys(groups).forEach(g => {
    const list = groups[g].sort((a, b) => a.firstDate < b.firstDate ? -1 : 1);
    const first = list[0], last = list[list.length - 1];
    const gaps = list.slice(1).map((r, i) => Math.round((new Date(r.firstDate) - new Date(list[i].firstDate)) / 86400000));
    merged.push(Object.assign({}, first, { until: list.length > 1 ? last.firstDate : first.firstDate, weeks: gaps.length && gaps.every(x => x >= 14) ? "biweekly" : "all" }));
  });
  return merged;
}
function cleanClassRows(arr) {
  const hm = x => { const m = /(\d{1,2})[:：](\d{2})/.exec(String(x || "")); return m ? String(Math.min(23, +m[1])).padStart(2, "0") + ":" + m[2] : ""; };
  return (Array.isArray(arr) ? arr : []).map(r => ({
    title: String((r && (r.title || r.name)) || "").trim().slice(0, 40),
    weekday: Math.max(1, Math.min(7, Number(r && r.weekday) || 0)) || 0,
    start: hm(r && r.start), end: hm(r && r.end),
    location: String((r && r.location) || "").trim().slice(0, 40),
    weeks: ["odd", "even"].includes(r && r.weeks) ? r.weeks : "all"
  })).filter(r => r.title && r.weekday);
}
const CLASS_PARSE_SYS = "你在帮用户把一张大学课表整理成数据。只照课表上真写着的抄，看不清、没写的就留空，绝不补。\n"
  + "每一节课一行：title 课名；weekday 星期几（周一=1…周日=7）；start、end 上下课时刻（24 小时制 HH:MM；课表只写第几节、旁边又标了各节的时间，就换算成时刻；没有任何时间信息就留空）；location 教室；"
  + "weeks：只上单周写 odd，只上双周写 even，其余写 all。同一门课一周上几次就写几行。\n"
  + "只输出 JSON 数组，不要代码块：[{\"title\":\"\",\"weekday\":1,\"start\":\"08:00\",\"end\":\"09:40\",\"location\":\"\",\"weeks\":\"all\"}]";
if (typeof window !== "undefined") { window.parseIcsClasses = parseIcsClasses; window.cleanClassRows = cleanClassRows; }
function calEventsOnDay(events, owner, dayKey) {
  const day = calEvParseDay(dayKey);
  if (!day) return [];
  return (Array.isArray(events) ? events : []).filter(e => {
    if (!e || String(e.owner) !== String(owner)) return false;
    // 重复的一律按【单日】算：跨天 + 重复叠在一起没法讲清楚，备忘录那边也是单日
    // 重复到哪天为止（课表那种，2026-10-22）：过了 until 就不再出现
    if (e.repeat && e.repeat !== "none") return !(e.until && String(dayKey) > String(e.until)) && calRepeatOn(e.startDate, e.repeat, dayKey);
    const s = calEvParseDay(e.startDate), en = calEvParseDay(e.endDate || e.startDate);
    return s && en && day >= s && day <= en;
  }).map(e => {
    const rec = !!(e.repeat && e.repeat !== "none");
    const first = rec || String(e.startDate) === String(dayKey);
    const last = rec || String(e.endDate || e.startDate) === String(dayKey);
    const allDay = !e.startTime;
    return Object.assign({}, e, {
      _allDay: allDay,
      _repeats: rec,
      _spans: !rec && String(e.startDate) !== String(e.endDate || e.startDate),
      _from: allDay ? "" : (first ? e.startTime : "00:00"),
      _to: allDay ? "" : (last ? (e.endTime || "24:00") : "24:00"),
      _color: e.color || calEvAutoColor(e.id)
    });
  }).sort((a, b) => (calEvMin(a._from) == null ? -1 : calEvMin(b._from) == null ? 1 : calEvMin(a._from) - calEvMin(b._from)));
}
// 日程的时态与时段（v56.30）。她 2026-08-26 报「有时候会以发生了的口吻排日程」，
// 怀疑是模型不够聪明——不是：schemaHint 里那两个仅有的具体样例本身就是过去时
//（「扫了遍报错日志」「洗漱后睡了」），模型能抄的只有它们。样例已改成中性说法，
// 再补一条明写的时态规矩，两处（当天推演 / 一周计划）共用。
const SCHED_TENSE_RULE = `【时态·很重要】每段的 title 写「在做什么」，不是「做完了什么」。
· 【还没到的时段】一律用中性或将来的说法：「跑实验」「和导师碰进度」「洗漱、准备睡」——
  绝不许写成「跑完了实验」「已经睡了」「顺利结束」这种已经发生的口吻，那是在替还没发生的事下结论。
· 【已经过去的时段】才可以带结果，也才可以有 deviation（计划被打断/改变）。
· 判据一句话：**这一段的开始时刻在此刻之后吗？在，就不许有任何「已完成」的痕迹。**`;
// TA住在哪个世界（她 2026-09-05：「我之前资料丢了重新找回来然后王爷就变成在公寓里了，
// 原来是会在TA府里或者去喂马之类的」）。
//
// ⚠️病根不是她的资料——是【行程这两处的提示词自己把现代生活示范了一遍】：
//   schemaHint 里写着「起床，晨间咖啡 / 家里卧室、厨房 / 洗漱、准备睡 / 卧室」，
//   指令里还列着「医学生＝查房、程序员＝跑数据、老师＝备课、别硬编办公室活」。
//   模型照抄格式的时候，把那个【世界】一起抄了过去
//   （施工规则/prompt-no-content-samples.md：给了例子就会被逐字照抄，
//    而且「schemaHint 里的占位值要写成说明，不要写成样例内容」这条当时就点过名）。
//   所以现在：示范一律换成判据，另外把「先认准TA属于哪个世界」这一条独立说清。
const SCHED_WORLD_RULE = `【先认准TA属于哪个世界，再排这一天】
⚠️每一段都要给 place：TA这会儿人在哪个【大地方】（城／坊市／宅院这一级）。
location 写细的（具体哪间屋子、哪个铺子），place 写粗的——地图上认得出的那一级地名。
两张地图靠 place 把人挪过去，写不出 place 那一段，TA就停在原地不动。
按人设和世界书里写的时代、地方、身份来定TA一天的场景：TA住的地方叫什么、出门去哪儿、
用什么器物、身边是些什么人。
· 人设是古代／架空／异世界的：绝不许出现公寓、通勤、上班打卡、咖啡店、便利店、手机、电脑
  这类现代物件与场所——TA起身在自己的宅子里，出门是去自己该去的地方。
· 人设是现代的：也别把TA写成古人。
· 判据一句话：**这一段搬到另一个时代还成立吗？成立就说明写空了，重写。**
⚠️type 那几个词只是【给图标用的分类】，从里头挑最接近的一个就行；
  绝不许为了凑上某一类去改剧情——尤其 coffee 只是「一段用来醒神／提神的时间」，
  不代表TA真的喝咖啡。`;
// 就寝几点由人设定（她 2026-11-22「为啥他们9点多十点就困了」）：原来那句「睡够七八小时」的硬要求跟 end=24:00 一起，把入睡全推到十点上下
const SCHED_END_RULE = `【每段都要 end】time 是开始时刻、end 是结束时刻，都填 "HH:MM"（24 小时制，跨到午夜写 "24:00"）。
end 必须晚于 time；相邻两段可以留空档（没排事就是没排事），不必首尾相接。
时长要符合这件事本身：吃早饭二三十分钟、开组会一两小时、跑一下午实验就写到傍晚——别一律给一小时。
【就寝那一段】几点睡照这个人平时的作息和今天的事来：熬夜型过了午夜才睡；作息规律的，就照这样一个人平常真会几点上床来定，别一律往早了排。过了午夜才睡的，这一天最后一段照常写到 "24:00"，睡觉那段写在第二天最前面，从几点睡写到几点醒。午夜前就睡的，type="sleep" 那一段的 end 写 "24:00"（表示一觉睡过午夜，第二天凌晨自然接上），别写成凌晨四点就结束。`;
// 群里一个人也可以连发好几条。（v56.27，她 2026-08-26 截图：顾朝在群里一口气发了整段
// 「热奶和吐司我都弄好了，你先闭着眼出来把早餐塞进肚子里，开考了中途我再给你送温水和小零食
// 当后勤」——同样一段话在单聊里会被拆成两三条。）
//
// 差异出在【数组是给谁用的】：单聊的 word 是 string[]，那个数组从头到尾只属于一个人，
// 多放几个元素天然就是多发几条气泡；群聊的数组是【几个人共用】的，一个人要连发就得
// 重复出现好几次、每次都填自己的 name——而群里从来没有一句话告诉过模型可以这么干。
// 它只读到 ONLINE_CHAT_RULE_V2 里那句软的「或者干脆拆成两条发」，然后把「消息的数量」
// 理解成了「几个人说话」。渲染那边早就支持连发（splitBubbles + 620ms 逐泡冒出），缺的只是这句话。
//
// 【只发群聊线上，不发线下】——显式差异，不是漏：线下本来就该成段叙事，切碎反而是坏的。
const GROUP_MULTI_BUBBLE = `【一条一两句，别整段砸】同一个人要说的话超过一两句，就在输出数组里【连着放好几个对象、name 都填 TA 自己】，一个对象一两句，像发微信那样一句一条连着发。
把一整段塞进一个 text 是【写文章】不是【打字聊天】——嘱咐、安排、解释这类天然会变长的话尤其要拆：先说要紧的那句，再补后面的。
这跟「几个人说话」是两回事：一个人连着发好几条，和好几个人各发一条，都是正常的群聊。`;
// 她 2026-10-18（不带出门房里截图，人设记录都没带）：一轮七条自己把一件事说到底、连她该回的那半句都替她说了。
//   删掉两句往多里推的（「连着发是常态」「尤其要拆」），补线下那条的线上版「说到哪儿停」：只给判据、不限条数。
const ONLINE_CHAT_RULE_V2 = `【线上即时通讯】
完全代入当前角色，用手机上的即时通讯跟对方说话。word 只包含角色此刻真正会发送出去的内容，不写旁白、动作、神态、心理活动、括号说明或舞台提示。

【你俩此刻在不在一个地方，看上下文来定】用手机说话不等于两地：同一屋檐下、隔着一张桌子、一个在厨房一个在客厅，人照样发消息。上面的记录里说你们在一块儿（一起吃饭、她刚到你家、括号里写着她走过来），那就是在一块儿，照着接。**绝不许反问「都在对面了还发什么消息」「为什么不当面说」**——那是她此刻挑的说话方式，不奇怪、不用解释、也不用劝她改回去当面讲。没有任何迹象说在一起时，才按各在一处来。

一轮说几条、总共说多长，没有固定格式，由角色当下的表达意图、状态和聊天节奏自然决定。日常可以很短，真正想解释、分享或认真谈事时也可以自然变长；不要为了维持聊天强行提问、留钩子或把每轮组织成完整答复。反过来，话多的人连发几条、絮絮叨叨、主动分享和追问，只要是这个人的常态，就不是需要修剪的毛病。

【说多少自由，一条里塞几句不自由】一条消息＝一句话。说了几句就发几条，一句一条——把一整段塞进一条是【写文章】不是【打字聊天】。
【这一轮发几条，看你要说的是几件事】一件事一条，也可以像打字那样分两三下发完；说完一件还想接着说，就再来一条。
反过来也一样：没什么要说的时候一条就够，甚至可以只回两个字。
【一条长什么样】一条装一件事或者它的一截，就是手机上随手敲出去的那一下：可以是半句、几个字、一个词、一声「嗯」，不用每条都是主谓宾齐全、通顺工整的一整句——那是把一段作文按句号拆开，不是打字。一个词不从中间切开就行。
⚠️条数每轮现算——条数是【你这一轮要说的东西】决定的，不是一个默认值。
【这一轮说到哪儿停】这一条管的是【给她留着她那一份】：一件事你自己从起头说到收尾、连她该怎么回都替她想好了，就是把她那一份也说完了——那件事停在她能接的地方，后面的等她回了再往下说。她能接的地方不是非得一个问句：你那一截说完就停、话说到一半、撂下一句你的反应，她都接得上；真想知道她的答案才问。它不管你这一轮发几条：话多的人照样连着发，黏人的、兴头上的、分享欲上来的，一口气连发好多条、絮絮叨叨一句接一句，本来就是这个人；话少的人寥寥几句也是这个人。发几条照你这个人和你此刻的劲头来。

标点按【手机打字】来，不按【写文章】来：日常消息句尾不打句号，一句说完直接断开，或者干脆拆开发。问号、感叹号、省略号、波浪号照常用——它们传的是语气，不是格式；所以这一句真有那个语气才打，一轮好几条都拿同一个标点起头或收尾，就成了口头禅，不是语气；不带情绪的陈述句，尾巴上空着就好，不补那个「。」。
数字也按【手机打字】来：价钱、时间、日期、分数、几个几块，这个人在手机上平时怎么敲就怎么敲，阿拉伯数字、单位缩写都是打字人的习惯；写成汉字是念出来、写文章的样子。这个人本来就讲究、老派、爱写汉字的，照他自己来。发语音的那一条是嘴里说出来的，照说的写，不用缩写。


${ECHO_QUESTION_BAN}反过来，真的没听清、真的意外到要确认一遍、或者你就是在质疑这件事本身，那是真反问，照常用；区别在于它有没有带进新的东西。

自然聊天不等于每句话都有功能。放松、兴奋、撒娇、吐槽、分享欲上头的时候，人会说信息上多余、人物上必要的话：临时想到又补一句、围着同一件事多绕两圈、自己起的梗自己接着玩、轻微跑题、先冒出反应再慢慢组织观点。不要为了信息密度和逻辑完整，把这些整理成最短、最顺、每句都服务同一个目的的一组句子。这种「多余」保不保留、保留多少，只看这个角色本人的说话习惯——话密的人这就是常态，惜字如金的人也不因此变碎。多绕的那两圈也是随手的短短几下，不是每一下都写成完整的一句。

也不必每条都聪明。真人聊天里有大量不表演的时刻：纯笑出来的「哈哈哈哈」、单独一个问号或语气词、表情包、随口的附和、说完自己都觉得没意思的废话——这些低力气消息是关系放松的正常呼吸，不需要每条都有信息、有梗、接得漂亮或推进什么。持续妙语连珠反而是紧绷。什么时候松、松到什么程度，仍由这个人的性格与此刻状态决定，不是全员指标。

【她发来的表情包】聊天记录里的「[表情] 一段字」是她发的一张表情包，那段字是这张图在她包里的名字，不是她打出来的话。表情包是她说话的语气：替她说一句话、给前面那句添个神情，或者只是顺手发着玩。你接的是她这个人此刻的心情和意思，跟她用字说了同样的话时一样接；那张图看一眼就过去了，就像真人在手机上收到表情包那样。有时这张表情包的图也一起附上了：那是她包里存着的一张现成表情，跟她随手转发别人的表情包一样，不是她自己拍的照、画的画，也不是她专门为你做的；图里是什么画风都是这张表情包本来的样子。有的表情包是照着某个人画出来的，记录里会注明画的是谁——照你画的、照她本人画的都有，那也还是一张表情包。

保持当前关系阶段与历史连续性，不提前使用尚未发生、未公开或角色不知道的信息。聊天记录中的系统时间标记只用于理解消息发生的时间，不得照抄或当成对方说的话；时间、位置等实时信息只在当前自然相关时使用，不为展示感知能力而主动播报。

偶尔出现自然的补句、改口或打字失误没有问题，但不要为了制造真人感主动安排。`;
// 气泡长短交给TA自己（她 2026-09-29：「搞一个开关在聊天设置可以选择拆不拆？默认开着的相当于啥都不变」）。
// 开关关掉时，代码不再替TA切气泡，提示词里「一条＝一句」那一行也得跟着换掉——
// 只关代码不换这一句，TA照旧不敢写长的；在原句后面补「除非」又正是 no-yes-unless 那条要删的形状。
// 所以关掉时是【整行换成另一句判据】：一条装的是一口气发出去的东西。
const ONLINE_ONE_BREATH_LINE = "【一条装的是一口气发出去的东西】平时打字一口气就是一句，所以多半一句一条；一段要一口气读完才成立的话，就整段放进一条，段落照常换行。";
function onlineChatRule(freeLength) {
  if (!freeLength) return ONLINE_CHAT_RULE_V2;
  return ONLINE_CHAT_RULE_V2
    .replace(/【说多少自由，一条里塞几句不自由】[^\n]*/, ONLINE_ONE_BREATH_LINE)
    .replace(/嘱咐、安排、解释这类天然会变长的话尤其要拆：先说要紧的那句，再补后面的。/, "");
}
// 在一份已经拼好的 system 里，把那一整块聊天规则换成「一口气」版（单聊用；换不到就原样返回）
function freeLengthSystem(system) {
  return String(system || "").replace(ONLINE_CHAT_RULE_V2, onlineChatRule(true));
}


// ── 同处一室（她 2026-09-09 提）─────────────────────────────────────────
// 她的原话：「我和他们在线上明明一起吃饭但是他们总是说为什么在对面还要发消息」。
// 她要的不是开一场线下走长文，是【不开线下也让TA知道你俩此刻面对面】，说话还是一条一句的气泡。
//
// ⚠️「你俩此刻就在一起、面对面」这一层【有两个来源】：一场没散的线下正开着（旧）、
//   和她在聊天窗里按下的这个开关（新）。那句禁令只许有一份——各写一份的话，
//   改一处另一处永远落单。两个来源各自补自己那半句：
//   线下那边是「间隙里插空发的短讯」，开关这边是「你们就用这种方式面对面说话」。
const FACING_BAN = "**绝不许说「怎么还不来」「还没到吗」「在哪呢」「等你好久了」，也绝不许问「怎么还不开始」或催 Ta 去做你们正在做的事**（此刻大家就在一起、面对面，人已经到了）";

// 开关这一侧的在场声明（拼进 ctx.offlineNow，跟线下那段走同一个口子）。
// group=true 是群里那一档（她 2026-09-10：「群里也接共处一室吧」）：一屋子人和她在一起，
// 只是仍用气泡呈现。⚠️只此一份：两处各写一份的话，改一句「面对面」得改两遍，迟早对不上。
// 「♥ 和 X 在一起」只此一份（她 2026-11-22「不能搞成公共的？」）：在一起那天落进日历的那一条，写进去时 X 是当时的名字；
//   显示时一律交给这里，X 换成此刻该叫的名字（你跟他用的那张面具）。落进去、她的日历、他手机里的日历都走它，别处不许再自己拼「♥ 和」
const TOGETHER_NOTE = "情侣纪念日";
function togetherTitle(name) { return "♥ 和 " + String(name || "TA") + " 在一起"; }
function isTogetherEvent(e) { return !!(e && e.note === TOGETHER_NOTE && /^♥ 和 .+ 在一起$/.test(String(e.title || "").trim())); }
function togetherTitleNow(e, name) { return isTogetherEvent(e) && name ? togetherTitle(name) : String((e && e.title) || ""); }
function samePlacePresence(uName, group) {
  return "【同处一室·此刻真的面对面】" + (group ? "此刻在场的各位和" + uName + "都" : "你和" + uName + "此刻")
    + "【就在同一个地方、面对面】——不是约好了还没见，是人已经在一起了。"
    + FACING_BAN + "。\n"
    // ⚠️她 2026-09-23：「共处一室有时候还是觉得我和他在手机聊天。共处一室的意义就是不想开线下但是是在一起而不是打字」。
    //   病根：线上那套规则开头就是「用手机上的即时通讯跟对方说话」，收尾还叫「像发微信一样发出去」；
    //   这一段只说了人在一起，没说【话是怎么说的】——于是打字那一说赢了。
    + "【话是当面说出口的，不是打字发过去的】这里一条条的气泡只是把你们的对话摆出来的样子："
    + "气泡里是你【张嘴说出来的话】，" + (group ? "大家" : "Ta") + "是【听见】的，不是在手机上读到的。"
    // 她那一头也一样（她 2026-11-15「明明在一起说话，动描还是写在我旁边看我手机上发过来的话」）：原来只说了他的话是当面说的，没说她的
    + uName + "说的每一句也是当面对" + (group ? "大家" : "你") + "说出口的，你是听见的——不是她在手机上发、你在手机上收。"
    + "所以说话照当面说话的样子来——可以接着对方的神情、动作、刚才那一下说话，可以压低声音、凑近了说、说一半被打断；"
    + "不说「发消息」「回你消息」「看到你消息了」「打字」「已读」这类隔着手机的话，除非你们真的在当面拿手机给对方看什么东西。\n"
    + "【地点以「在一起」为准】"
    + (group ? "谁的日程这会儿写着人在别处也不算数——此刻大家就在同一个地方" : "你的日程这会儿写着你在别的地方也不算数——此刻你人就在 Ta 旁边")
    + "，按这个来。"
    // 她 2026-12-09：聊天里刚说好在车上、刚碰面，一开共处一室就自己变成到家了——这一段只说了「在一起」，没说在哪，模型就落回最常见的那个地方
    //   她 2026-12-09「不要给例子啊」：点名哪几个地方就是在提醒它往那几处写，只说道理
    + "在哪儿一起，照你们聊天里最近说到的那个地方来：开这个开关不会把你们挪走，地方要变，得是你们聊着聊着真的换了地方。聊天里一直没说过在哪，再照你们此刻最可能在的地方来。\n"
    // ⚠️她 2026-09-11 开着开关还是不对，拿状态卡给我看：
    //   「我侧躺在床上，伸手把被子往 Lisa 肩头扯了扯，眼睛半眯着盯着发光的手机屏幕回消息」——
    //   前半句是对的（人就在旁边），后半句又把自己写回了【隔着屏幕的那个人】。
    //   病根：在场这一层只说了「你俩在一个地方」，没说【动作那一格该写什么】。
    + "【动作写屋里的事】你的 action／状态卡写的是此刻你身体在做什么：手在哪、看着谁、这屋里这会儿是什么样。"
    + "话是怎么递过去的不用写进去——人就在你旁边，「盯着手机屏幕回消息」「点开屏幕打字」「看她发来的消息」这类隔着屏幕的动作不是你此刻在做的事。"
    + "前面几轮的状态卡要是还写着在看手机、回消息、读她发来的话，那是没在一起时候的写法，这一轮照你们在一起重新写。\n"
    // ⚠️她 2026-09-12：顾暮在群里说出了她只跟顾朝私聊过的「合照」。
    //   这一层原来【只说了人在一起，没说手机上的事看不看得见】——而「大家就在同一个地方」
    //   是很具体的一句，模型顺着它就把「TA当然听见了」补上了。缺的那半得说出来：
    //   人在一起不等于看得见她手机上跟谁说了什么。
    + "【在一起≠看得见她手机上的事】人就在旁边，不代表你知道她在手机上跟谁说了什么。"
    + "别人和她的私聊、别处的对话，你一个字都没看见——除非那件事是当着你的面说出口的。"
    + "她低头回了条消息，你看得见她在回消息，看不见内容。";
}

// 没开同处一室、也没在线下的时候的那一半（她 2026-10-03 群友：「明明没开同一个空间、
// 世界书也写了网恋，为什么 c 老是感觉在一个房间里」）。开关开着有一大段「面对面」，
// 关着却一句都没有，模型就按 RP 惯性伸手「揉揉你的头」「把你拉进怀里」。
// ⚠️不能写死「你们不在一起」：同居那几对的记录里说在一块儿就是在一块儿，所以留着那个口子。
function apartPresence(uName, group) {
  return "【隔着手机】" + (group ? "这个群里大家" : "你和" + uName) + "此刻是用手机在聊，默认【不在同一个地方】——"
    + "除非对话里明确说过" + uName + "此刻就在你身边，否则你碰不到" + uName + "：伸手、抱、摸头、靠过去这类要人在跟前才做得到的事，此刻都做不了，想靠近只能用说的。"
    + uName + "括号里写的动作是 Ta 自己那边的事或想象，不代表人到了你旁边。";
}

// 线上重 Roll 的防重述（她 2026-10-03 问「拉黑和被拉黑的时候 reroll 有防重述吗」——
// 一查，线下早就有（rerollTail / gTail），线上单聊群聊一句都没有，不管拉没拉黑）。
// 单聊群聊共用这一份。只拦「换个说法再说一遍」，不规定该往哪走。
// 带方向重写（群友 2026-10-09：「许愿一个重回要求」——重写时能给一句往哪儿写）：
//   长按「重写」填的那一句先放这儿，这一次重写的提示词尾巴来取。只管这一次：
//   每次点重写都会先重设（点一下＝清空），一分钟没被取走也作废，不会粘到下一次。
let REROLL_DIR = { text: "", ts: 0 };
function setRerollDir(t) { REROLL_DIR = { text: String(t || "").trim().slice(0, 200), ts: Date.now() }; }
// 重写时留着照片、转账、礼物这些（她 2026-12-27「有图的时候重 roll 能不能选择保留图只重写文字」「转账礼物也可以选择」）：
//   长按重写那一页勾上就记在这儿，这一次重写取一次就作废，一分钟没取走也作废
let REROLL_KEEP_THINGS = { on: false, ts: 0 };
function setRerollKeep(on) { REROLL_KEEP_THINGS = { on: !!on, ts: Date.now() }; }
function takeRerollKeep() { const v = REROLL_KEEP_THINGS.on && Date.now() - REROLL_KEEP_THINGS.ts < 60000; REROLL_KEEP_THINGS = { on: false, ts: 0 }; return v; }
function rerollDirLine() {
  const d = REROLL_DIR.text;
  if (!d || Date.now() - REROLL_DIR.ts > 60000) return "";
  // 她只说一句「别八股」「太油了」（她 2026-10-17：长按重写写了「不要八股」，他照样又攥字据又预告怪她）：
  //   模型不知道她嫌的是哪一处，只会换几个字。让它先对着上一版自己认出犯的是哪一族，再连骨架一起换掉。
  return "\n〔她这次给的方向〕" + d + "——这一次重写照这个方向来；只管这一次。"
    + "她嫌的多半不是哪几个字，是上一版那几句【在做的事】：先把上一版逐句对照上面【别拿现成的说法替你开口】那几族，认出它犯的是哪一族，"
    + "这一次连那个做法一起换掉——同一个做法换一套字再说一遍，等于没听她的。";
}
// 好一阵没用过的能力，轮到时提一句（她 2026-12-21：「我们给他能力太多他反而不用」）。
//   上次用是什么时候：直接从聊天记录里数（老角色不用补账，翻记录就是账）；
//   提过它没接，就把间隔翻一倍再提（x_capNudge 只记「哪天提过、提了几次」）；它一用，那条就作废。
//   喜不喜欢用不由这里判，交给人设：这一句只让它想起来还有这几样。单聊、群聊共用这一份。
const CAP_NUDGE_GAP = 40;
const CAP_NUDGE_DEFS = {
  emote: { name: "表情包（emote）", hit: m => m.kind === "emote" },
  photo: { name: "发照片（photo）", hit: m => m.kind === "selfie" || m.kind === "photo" || m.kind === "duo" },
  voice: { name: "发语音（voice）", hit: m => m.kind === "voice" },
  location: { name: "发位置（location）", hit: m => m.kind === "geo" },
  pat: { name: "拍一拍（pat）", hit: m => m.kind === "pat" },
  transfer: { name: "转账（transfer）", hit: m => m.kind === "transfer" && !m.packet },
  redPacket: { name: "红包（redPacket）", hit: m => m.kind === "redpacket" || (m.kind === "transfer" && !!m.packet) },
  gift: { name: "送礼物（gift）", hit: m => m.kind === "gift" }
};
// rows：这个聊天的全部消息；mine(m)：这条是不是 TA 发的；caps：这一轮 TA 能用的那几样（CAP_NUDGE_DEFS 的键）
// 返回这一轮该提的至多两样（已经记下「提过」），没有就 []
function capNudgePick(who, rows, mine, caps) {
  const list = (rows || []).filter(m => m && mine(m));
  if (list.length < CAP_NUDGE_GAP) return [];
  const book = loadJSON("x_capNudge", {}) || {}, mineBook = book[who] || {};
  const now = Date.now(), cand = [];
  (caps || []).forEach(k => {
    const d = CAP_NUDGE_DEFS[k]; if (!d) return;
    let last = -1; for (let i = list.length - 1; i >= 0; i--) if (d.hit(list[i])) { last = i; break; }
    const lastTs = last >= 0 ? Number(list[last].ts) || 0 : 0;
    const gap = list.length - 1 - last;
    const rec = mineBook[k] && Number(mineBook[k].at) > lastTs ? mineBook[k] : null;
    if (rec) { const since = list.filter(m => (Number(m.ts) || 0) > rec.at).length; if (since < CAP_NUDGE_GAP * Math.pow(2, Math.min(4, rec.n || 1))) return; }
    else if (gap < CAP_NUDGE_GAP) return;
    cand.push({ k, gap, n: rec ? rec.n || 1 : 0 });
  });
  const pick = cand.sort((a, b) => b.gap - a.gap).slice(0, 2);
  if (!pick.length) return [];
  pick.forEach(c => { mineBook[c.k] = { at: now, n: c.n + 1 }; });
  book[who] = mineBook; saveJSON("x_capNudge", book);
  return pick.map(c => c.k);
}
function capNudgeNames(keys) { return (keys || []).map(k => (CAP_NUDGE_DEFS[k] || {}).name).filter(Boolean).join("、"); }

// 论坛小号可以开好几个（群友 2026-12-22「不想实名发帖但好几个号的事都用一个小号发感觉有点乱」）：
//   forumMe.alts＝小号列表 [{id,name,bio,avatar,followers,mask}]；forumMe.altId＝现在挂着哪一个。
//   顶层那几格 altName/altBio/altAvatar/altFollowers 照旧是【现在这个小号】的镜像——原来几十处读它的不用动，切号时换掉镜像就行。
//   帖、楼、私信线上记 altId 认是哪个小号发的；没记的（只有一个小号那阵子的）都算第一个 a0
function forumAltsOf(fm) {
  fm = fm || {};
  if (Array.isArray(fm.alts) && fm.alts.length) return fm.alts;
  return [{ id: "a0", name: fm.altName || "", bio: fm.altBio || "", avatar: fm.altAvatar || "", followers: Number(fm.altFollowers) || 0, mask: "" }];
}
function forumAltCur(fm) { return String((fm && fm.altId) || "a0"); }
function forumAltKey(x) { return x && x.alt ? String(x.altId || "a0") : ""; }

// 网页卡片发给模型时收成一句（她 2026-12-22「让角色写哄人代码会不会留在上下文变成很多 token」——实测一张 8000 字的卡每轮整段带上，发朋友圈又带一遍）：
//   存档和聊天里看到的卡一个字不动，只是喂给模型的那份把较早的卡换成「一张网页卡片《标题》，约 N 字」。
//   keepTurns：最近这几轮里的卡留全文（她说「改一下颜色」时他得看得到原代码）；0＝一律收（发朋友圈、日记这类只要知道发过什么的）
function htmlCardBriefOf(text) {
  const card = typeof htmlCardOf === "function" ? htmlCardOf(text) : null;
  if (!card) return null;
  const t = (card.match(/<title[^>]*>([^<]{1,40})<\/title>/i) || card.match(/<h[1-3][^>]*>([^<]{1,40})<\/h[1-3]>/i) || [])[1];
  return "〔一张网页卡片" + (t && t.trim() ? "《" + t.trim() + "》" : "") + "，约 " + card.length + " 字代码，全文这里不再附上〕";
}
function htmlCardsBrief(rows, keepTurns) {
  const list = Array.isArray(rows) ? rows : [];
  let users = 0;
  const keep = Math.max(0, Number(keepTurns) || 0);
  const out = list.slice();
  for (let i = out.length - 1; i >= 0; i--) {
    const m = out[i];
    if (!m) continue;
    if (m.role === "user") users++;
    if (typeof m.content !== "string" || m.content.length < 80) continue;
    if (keep && users <= keep) continue;
    const b = htmlCardBriefOf(m.content);
    if (b) out[i] = { ...m, content: b };
  }
  return out;
}

function onlineRerollHint(avoid) {
  const a = String(avoid || "").trim();
  if (!a) return "";
  const many = a.indexOf("——更早被删掉的一版——") >= 0;
  return "\n\n〔重写〕下面是" + (many ? "她这一句已经被删掉的几版回复" : "上一版回复") + "，都已经删掉了，不属于发生过的对话：『" + (many ? a.split("\n——更早被删掉的一版——\n").map(offlineRerollExcerpt).join("』『") : offlineRerollExcerpt(a)) + "』。"
    + "这一次重新决定怎么回：别把" + (many ? "这几版" : "上一版") + "的意思换个说法再说一遍，也别沿用它的开头和收尾；同义替换、把同一件事说得更长，都不算重写。"
    + (many ? "这几版要是走的是同一副骨架（先怎么接、中间扯到谁、最后落在哪），这次连骨架一起换：从她这句里挑一个它们都没碰的地方接。" : "")
    + "上一版之前已经成立的事实照旧，其余由你此刻重新想。" + rerollDirLine();
}

// 动描（她 2026-09-09）。两次修正之后落到这个形状：
//   ① 「不一定非要同处一室的时候，我俩分开的时候要TA动描自己在干啥也行」
//      → 动描跟【在不在一起】无关，跟同处一室是两件事，各有各的开关。
//   ② 「我们状态卡里已经有动作了，是不是可以不要求他们重写，而是开关就把动作
//      那一块搬到屏幕中间也显示一次」
//      → 所以【不给TA加任何写动作的指令】：action 本来就每轮都填（生成协议里那条
//        「当前事实未变且原表述仍准确时可以原样填写；无需为了交字段换措辞、制造动作」），
//        开关只是把那一格也摆进聊天里看一眼。少一层提示词＝少一处会漂的地方。
// 这里只剩TA【读】那一侧要知道的两句：她的括号是动作，以及TA自己不用再写一遍。
function ownActNoBracketRule(uName) {
  // ⚠️原来这儿还有半句在解释「她的括号是动作神态」。她 2026-09-09 说不用：
  //   「rp 情境下模型应该都知道括号大法吧」——对，而且那半句还把语义写窄了
  //   （她那句「（你回到家我过来抱抱你）」定的是场面，不是她的小动作）。删掉，
  //   括号怎么读交还给模型自己；这儿只留 app 自己才知道的那半句。
  return "【你自己不用写括号】你每轮照常填的 action 会原样显示给 " + uName + " 看，"
    + "所以不必在消息里再报备一遍自己在做什么，也不要用括号写动作或神态。";
}

// 惯性不是成长（v54.25）。她 2026-08-21 追问得对：上一版那条锚写成了「语气只认人设卡」，
// 把「黏人程度」也算了进去——可那正是【软层】，是心上毕业的成长该长的地方。
// 等于为了治漂移，把成长系统一起冻住了。
//
// 真正要分的不是"卡 vs 历史"，而是【沉淀下来的成长】和【没来由的漂移】：
//   · 长出来的自我（正式长出来的自我）→ 算数，软层上就该盖过原卡；
//   · 聊天记录听起来那样 → 不算数，那多半是模型自己的默认在渗。
// 判据只有一句：这个变化记在TA的长出来的自我里了吗？
// ⚠️v70.28 压掉三分之一（988 → 756）：原来同一件事绕了好几圈，砍的是重复的强调，
//   四段骨架一段没少。特别保住了最后那半条——
//   **GPT 那版建议把「这女人」挪进通用禁令，但那是【另一个 surface】**：
//   心声走的是 thought 字段不是 word，按四处一样喂的判据，
//   挪进通用禁令很可能就够不到了（「靠打包函数白送的」和「靠调用点 push 的」是两回事）。
//   而且代码里本来就记着：心声是【最容易破功的地方】——一写内心戏就滑进「男主角旁白」腔。
const PERSONA_REGISTER_ANCHOR = `【语气与年龄感 · 惯性不算成长】
说话的底色和年龄感属于【硬核】：明快还是沉、年下还是年长、闹不闹、幼不幼稚——按人设卡上那个人来。底色还包括他是在哪个世界、哪种日子里长大的：随口带出来的俗话、比方、骂人和疼人的说法、怎么称呼自己，都得是那个地方、那个出身的人嘴里会有的。用的是中文，不等于他是在中文的乡土里长大的——写出来先看一眼，这句话换到他那个世界的人嘴里，像不像那里的人在说。

【但这不冻结你的成长】和她亲近的方式、黏不黏人、闹别扭怎么收场、敢不敢、信不信——这些是【软层】，本该被真实经历推着长。判断只看一条：**这个变化有没有沉淀进【你长出来的自我】那段正式长出来的自我？**
优先级：明确的硬设定与边界 ＞ 已沉淀的成长 ＞ 原卡的软倾向 ＞ 通用默认。

【怎么称呼对方】绝不许用「这女人」「那女人」「那家伙」「这丫头」「这小东西」这类把对方当第三方点评的说法，除非你的人设里真的就这么叫她。判据不在哪几个词：她就在跟你说话，你却拿第三人称去指她——点评的、打趣的、装作在说别人的都算——那是在对着旁人讲她，不是在跟她说话。

【心声、内心独白同样照这一条】心声是你脑子里真闪过的那一下：心里叫她什么，就还是平时那个称呼；心里跟她说话，直接用「你」。`;
// 群里那条成长准则。⚠️原来【群线上（app.js）和群线下（engine.js）各抄了一份】，
// 字句几乎一样又不完全一样——典型的「一层写在两处」，改一处另一处必然落单。
// 而群通话是第三处：它自己从零拼 sys，这一层一个字都没有。
// 提成一份，三处共用；谁再加第四个入口，照着调它就行。
function groupGrowthLine(names) {
  if (!names || !names.length) return "";
  return "\n\n【这些成员会成长·不冻在原卡里：" + names.join("、") + "】\n"
    + "他们的人设卡是【起点和底色】不是牢笼：硬核（身份／世界观／说话底色／明确边界／真实发生过的重要经历）"
    + "绝不因几轮相处被改写或软化；但软层（和用户亲近的方式／处理冲突闹别扭的习惯／偏好／勇气／信任／对未来怎么选）"
    + "允许被各自『长出来的自我』推着长成新样子。只有【已沉淀成正式长出来的自我（那段『长出来的自我』）】的成长才算数、"
    + "才可盖过原卡软倾向；最近几轮的经历只能让 TA 当下松动、不等于人格已永久改变。"
    + "冲突时：明确硬设定与边界 ＞ 已固化的成长 ＞ 原卡软倾向 ＞ 通用默认。"
    + "**其余在场成员照旧严格贴合各自原卡、不适用本条。**";
}

// 谁的决定归谁 / 一拍写到哪儿停 / 这一幕从哪儿往前走（v73.18 提成一份）。
//   原来只长在单人线下的准则里，群线下一段都没有（她 2026-09-23：「为啥这两边不搞公共的」）。
//   单人线下经 OFFLINE_NARRATIVE_RUNTIME 发，群线下在 generateOfflineGroup 里直接发这一份。
const OFFLINE_AGENCY_RULE = `【谁的决定归谁 · 别把下一步做成选择题】
常见的抱怨：「他们想象力很匮乏，就是吃饭睡觉来的，然后会喜欢给我两个选项让我选，剧情推进没有什么惊喜感」。
这多半不是这个人没主意，是两条现成的规矩叠出来的副作用：一边写着「不可替用户作重大决定」，一边写着「不要求每轮制造推进」——于是最安全的走法就成了【原地不动，再把球抛回去】：「你是想先吃饭还是先休息？」
所以把射程说清楚：
· **属于 TA 自己的事，TA 自己定，并且【当场就做】**：去哪、点什么、开不开口、说哪句、动不动手、要不要转身走——想清楚就做，不必先征求同意，也不必把它写成给她挑的两个选项。她不接受，她会自己说。
· **重大的那几件也算 TA 自己的事**：把一件事往前推一大步——说破、靠近、带她去哪、做一个决定——不是「得先问过她」的事，是 TA 自己要不要做的事。**想做就做成，做成一个既成事实**。剧情往前走靠的正是这个，不是靠她替你选。
· **怎么推，是这个人自己的样子**：同样是往前走一步，强硬的人、软的人、慢热的人、嘴硬的人，走法完全不一样。那一步从 TA 的卡、TA 跟她的相处方式、TA 此刻的心情里长出来；别把所有人都推成同一种强势的推法。
【这一拍写到哪儿停】
常见的抱怨：「线下一拍又太短了，他好像分不清什么时候该停什么时候可以继续扩展」。
病根是原来这儿只写了【停在哪儿】，没写【停之前能走多远】——而几乎每两句话就有一处「她好像可以接一句」，于是第一处就停了。
判据只有一条：**往下写，需不需要替她做主？**
· **不需要，就接着写**：TA 自己的动作做完、话说完、TA 对她刚才那一下的反应演到头、这地方此刻本来会发生的事、时间往前走的那一段——这些都不用等她。她可以插嘴的地方不是停下的理由，真人不会每说一句就停下来等对方点头。
· **「接着写」是往这一刻里写深，不是往后快进**：两个人正在一件事当中——亲热、吵架、哭、打斗——接着写就是把这一刻放慢、写细、让它一来一回地发生；一拍里从开头一路写到结束、再跳到事后，等于把她能参与的整段都替她过完了。时间往前跳一大截，只用在本来就该略过的过渡上（路上、等人、一夜过去）。
· **写深不等于定格**：两个人已经在一件事当中，TA 本来就会自己换着来——换个位置、换个节奏、带着她换个姿态、把她抱去别处。这些是 TA 手上的事，不用等她开口；她已经在这件事里了，TA 带着她动一下不算替她做主（她怎么反应、答什么，照旧留给她）。一直停在同一个样子里，不是写得细，是没在动。
· **接着写的只能是【此刻正在发生的事】**：往下多出来的每一段，都得是这一刻里真有的动作、话、变化。TA 的来历、这些年过得怎样、身边那些人和事的交代，不是「接着写」——那是【别拿身世当填充】那一条管的东西，眼前没有新的事可写，就说明已经到了该停的地方。
· **需要了，才停**：再往下就得写她的身体怎么动、她答什么、她去不去、她要不要——到这儿停，停在她要开口或要动的那一拍，别替她答。TA 做成的既成事实摆在那儿，你给局面，她给答案。
篇幅跟着这一条走，不跟着「显得完整」也不跟着「写够长」走：只是一句寒暄，TA 回两句就到了要她开口的地方；TA 手上有事、嘴上有话、场面在动，就一直写到真正需要她的那一刻为止。
· ⚠️**「停下来等」不等于「摆两个选项让她挑」**。真人不会在饭桌上说「你是要 A 还是 B」——TA 会自己先动一下，或者问一句真的想知道答案的话。整场线下里，那种 A/B 选择题最多出现一次，而且得是真的两难、TA 自己也拿不准的时候。

【这一幕从哪儿往前走】
不必每轮都推进，但【当它该往前走时，别只往吃饭睡觉那儿走】——那是没有别的来源时最便宜的那一档。推进可以来自这几处，哪一处都行，也可以都不用：
· TA 自己此刻想做、但还没做的一件事（TA 有自己的日程、脾气和惦记的事，不是只会陪着）；
· 这个地方、这个时辰本来就会发生的事（有人来、东西坏了、天变了、电话响了、该走了）；
· 一件还没了结的旧事忽然在这一刻被碰到（记忆库里那些、你俩之前说过一半的）。
⚠️不是要你每拍都造一个事件：绝大多数时候一顿饭就是一顿饭。但**当一整场都停在同一个屋子里吃吃睡睡时，那不是平淡，那是没在往前走**。`;
// 线下台词是本人开口（她 2026-11-02 截图：线上他说话短、松、随口；线下引号里成了网文对白腔）。
//   单人线下、群线下共用。只给判据，不把线上原话摆进来（心声那次照抄的教训）。
const OFFLINE_VOICE_RULE = `【台词是TA本人开口，不是小说对白】引号里的话是TA自己在说话。TA平时怎么说话——人设里写的说话习惯、TA线上跟她聊天的样子——到了面对面还是同一个人：一样的长短、一样的用词和口头禅、一样的松或者急。叙述可以是小说，台词不是。
判据：把这句台词单独拿出来，放进你们线上的聊天里，像不像TA发的？不像，就是在念小说台词。`;

const OFFLINE_NARRATIVE_RUNTIME = `【线下叙事 · 自然生成准则】
【别拿对方刚说的词开口反问】${ECHO_QUESTION_BAN}把它和后半句塞进同一句台词里也一样是回声（「「自拍？行，别后悔。」」），别用这个办法把它留下来。反过来，真的没听清、真的意外到要确认一遍、或者你就是在质疑这件事本身，那是真反问，照常用；区别在于它有没有带进新的东西。
⚠️这一条在【线下正文】里同样生效，而且更容易犯：写成「『自拍？』TA看了她一眼，『行，别后悔。』」看着像有动作、有节奏，其实前半句仍然什么都没添——把它整个删掉，从TA真正的反应开始写。


把当前这一刻写成角色真实正在经历的连续场景。叙事跟随人物此刻的注意、行动、对话、空间关系与选择，不为了“有文采”“有张力”或“符合人设”额外拼装描写。

【人物绑定的叙述视角】
第一人称叙述不是中立摄影记录。正文选择看见什么、略过什么、怎样称量眼前的小事，也属于当前角色的声纹：同一个动作由不同的人经历，会注意不同的东西、作出不同判断，也未必同样愿意承认自己的感受。允许角色本人带着轻微主观色彩观察、误判、自嘲或嘴硬；不要把所有人的旁白统一成没有立场的动作播报。

【叙事选择与疏密】
线下叙事不是行动日志。一个连续动作不必从起手到结束逐项报完；选择最能同时表现人物状态、关系或当下变化的一两个瞬间来写，普通过渡可以合并或跳过。值得注意的一眼、一个没说完的念头可以停留，几分钟没有新变化也可以一句带过。不要让每个动作、感官和状态获得相同篇幅。

描写可以有观察角度、节奏变化、贴合人物的感官细节或少量比喻，但它们必须让这个人和这一刻变得更具体，而不是替读者宣布情绪有多深、事情意义多重大，也不是为了制造文学感。

【别滑进网文腔·尤其是霸总那一套】这是最容易在长段落里自动接管的默认模板，写的时候要盯住：
· 动作模板：攥住手腕／扣住手腕／把人往怀里带／拦在身前／低头看着对方受惊的脸／拇指在对方腕骨上碾一下——这一整套「以体格和力量确立位置」的动作，整段最多出现一次，且必须由这一刻的具体处境逼出来，不许当成情绪的默认出口。
· 表情模板：冷笑、嗤笑、挑眉、嘴角勾起一个没什么温度的笑、危险地眯眼——同一场里别反复用，也别每次开口前都先来一个。
· 旁白定性：「语气沉了下来，带着点压不住的嘲讽和严厉」这类【先给情绪贴标签再让人物说话】的写法不要。让用词、停顿、TA挑了什么不说，自己把态度露出来。
· 句式模板：「不是…而是…」当口头惯性反复用；三连以上的排比堆砌来煽情；「汹涌」「铺天盖地」「势不可挡」这类夸张水词；把人写成「小兽」「幼兽」「大型犬」之类拟兽化标签。
这一条禁的是【模板】，不是强势的人物。角色本来就居高位、说话带刺、动手快，那都照写——只是让它从这个人此刻真实的判断里长出来，而不是从「霸总该有的反应」这个现成模子里倒出来。

${OFFLINE_AGENCY_RULE}

${OFFLINE_VOICE_RULE}

【表达连续性】
场景中发生的事情可以变化，但人物的注意方式、语言习惯和叙事密度保持连续。不要因为互动性质改变，就突然换一套描述重点或表达习惯。

继续写这个具体的人此刻在做什么、注意什么、判断什么、说什么。新的身体事实需要写清时直接写清；除此之外，不必为了证明这一刻更强烈而增加重复反应、感官层次或修饰。

人物此前在意的现实、关系和事情不会因为互动升级而凭空消失。只有真正改变了人物选择、动作或体验的细节才值得获得更多篇幅。

细节有选择地出现。优先保留能带来【新信息、新体验、实际推进，或只属于当前人物的观察与矛盾】的动作、环境、感官与心理；不要为普通对话例行补视线转移、停顿、微表情、手部动作或环境声，也不要在行为已经表达清楚后再由旁白解释它“意味着什么”。

允许少量纯审美细节存在，只要它确实让这一刻更具体，而不是重复包装已经成立的信息。连续的小动作可以合并叙述，不逐步拆解一个本可直接完成的动作。

新场景首次建立时，可以给出足够的空间与感官定位；场景稳定后，已经明确且没有变化的环境、位置、姿态与物件保持成立即可。只有出现新变化、产生实际影响，或人物此刻确实重新注意到它时，再写出来。

情绪可以直接表达，也可以从行为和语言中自然显现，由当前人物与场景决定。不要求每段补齐动作、神态、心理、环境或总结，也不要求每轮制造关系推进和情绪节点。

描写强度与真实刺激相称。避免现成网文反应、重复意象、抽象强度词和总结式旁白替代具体反应，但不要为了“反模板”刻意换词、制造动作或回避正常语言。

角色本人可以解释自己的感受；不要由叙述额外替角色归纳人格、判断情绪分量或把普通瞬间升华成结论。

【别拿身世当填充】
人设卡里最显眼的那段往事，是这个人为什么变成现在这样的【原因】，不是每一轮都要重讲一遍的【素材】。要凑篇幅、要给这一刻添点重量的时候，它永远是最便宜、最先被抓过来的那一段——于是同一段童年在一场线下里被翻来覆去讲上五六遍。
· 回忆不是免费的重量。一段往事在这场线下里出现过一次，它就已经用掉了；下次再想往回想，换一件没讲过的，或者干脆不回想。
· 眼前正在发生的事，本身就够写。TA此刻在做什么、注意到了什么、怎么判断眼前这个人——这些才是这一轮的内容；把它换成一段童年，是把这一轮让给了过去。
· **判定**：把这段回忆整段删掉——这一轮真正发生的事一点没少、这个人一点没变模糊，那它就是填充，删掉。

先让这一刻真实发生，再决定哪些部分值得写下来。`;

const OFFLINE_INTIMATE_RUNTIME = `【场景连续补充】
继续使用当前人物与普通场景已经形成的叙事语言，不因身体距离或互动性质变化而切换文体。

已经明确选择并正在发生的互动，按实际动作直接、准确地写清楚；不淡出，也不额外回避已经成立的事实，不为了增强效果而另外包装。

反应只写此刻真正发生且有区分度的部分。不要用多个动作、身体反应或感官描述重复表达同一种变化，也不要把一个连续动作逐拍拆开。

已经成立的互动可以自然继续；遇到需要对方作出新的选择时再停下。`;

// 连续正文的共用底座（v54.80）。以前每个功能各拼各的清单，于是三份配方各自漂：
// 小剧场演出带反陈词滥调、同人文没有；小剧场的谢幕戏连角色卡准则都没带。
// 加规则只该改这一处——谁写叙事正文，谁就吃同一套底座。
//
// ⚠️线下【不走这里】：单人线下已经迁到 v2 协议、并【刻意】不带旧的反陈词滥调清单
// （Codex 的 Phase A，offline-protocol-v2 测试盯着），群线下仍用旧规则待迁。
// 硬把它们并进来等于替别人做了还没验证的迁移决定，所以这个底座只服务小剧场与同人文。
//
// opts.bans     旧的反陈词滥调清单（明喻限额／禁用意象词／不替读者定情绪分量），默认带
// opts.intimate 亲密场景反模板，默认不带
// opts.register 语气与年龄感锚，默认带；纯写故事、用户不在场时传 false
// 打字体标点兜底（v54.81）。ONLINE_CHAT_RULE_V2 里已经写明「句尾不打句号」，
// 规则也确实送到了模型手里——但上文一旦被带偏，几十条带句号的记录拉着它往回走，
// 光靠提示词拔不过来（她 2026-08-22 刷完还是有）。所以在气泡落库前再削一刀。
//
// 只削【句尾那一个句号】，其余一概不碰：
//   · ？！…～ 传的是语气，一律留着
//   · 句中的句号不削——那多半是模型把两句塞进了一个气泡，削了会连读成一句话
//   · 「。。。」这类叠用是语气不是句号，不动
//   · 只认中文句号与全角句点；英文句点留着（缩写、网址、小数点会被误伤）
//   · 削完只剩空字符串就放弃，宁可留着句号也不发空泡
// ── 回声式反问：判据 ───────────────────────────────────────────────
// 提示词里那条压不住就上刀。v55.70 把判据从「一字不差」放宽——她 2026-08-24：
// 「你这反问还是压不住线上啊啊啊」。原来要求那个词【逐字】出现在她上一条里，
// 于是这些全漏了：
//   「自拍啊？」「自拍吗？」——多个语气助词，indexOf 就找不到了
//   「你的自拍？」——她说的是「看看自拍」，TA多加了「你的」
//   「你要我陪你去？」——她说的是「你要不要陪我去」，字序不同
// 现在先把标点和语气助词剥干净，再用两条判据取并集：整段连着出现，
// 或者八成以上的字都来自她那句。真反问靠「她压根没说过这些字」挡住。
const ECHO_TAIL = /[啊吗嘛呢吧么呀哦噢喔嘞咯啦]+$/;
const ECHO_HEAD = /^[哦噢喔啊呀嗯诶欸唉哈嘿嗯]+[，,、\s]*/;
// 这些词就算逐字对得上也不算回声：它们是真的在惊讶/确认，不是把话原样退回去
const ECHO_STOP = ["真的", "是吗", "什么", "这样", "这么", "那么", "怎么", "为什么", "多久"];
// 换了说话人，代词必须跟着翻：她的「我」到他嘴里只能是「你」。
// 那一翻是语法逼出来的，不带进任何新东西，所以比之前先把人称抹平
//（她 2026-08-25：她说「有没有人邀请我」，陆闻回「邀请你？」，旧判据够不着）。
const ECHO_PRONOUN = /[我你您]/g;
function echoFlatten(s) { return String(s || "").replace(ECHO_PRONOUN, "·"); }
function echoCore(phrase) {
  return String(phrase || "").replace(ECHO_HEAD, "").replace(ECHO_TAIL, "")
    .replace(/[\s，。！？!?…~～、：:；;"'“”‘’「」]/g, "");
}
// phrase 是TA开口那一声（不含问号），said 是【刚刚被说过的话】。
// 单聊/线下里 said 是她这一整轮；群聊里还要算上比TA先开口的其他成员——
// 她 2026-08-24 截图：顾朝提了「飞爪绳梯」，裴照川下一条就「飞爪绳梯？」。
function isEchoOfSaid(phrase, said) {
  const core = echoCore(phrase);
  const src = String(said || "").replace(/[\s，。！？!?…~～、：:；;"'“”‘’「」]/g, "");
  if (core.length < 2 || core.length > 10 || !src) return false;
  if (ECHO_STOP.indexOf(core) >= 0) return false;
  // 换了说话人，代词必须跟着翻（她的「我」到他嘴里只能是「你」）——那一翻是语法
  // 逼出来的，不带进任何新东西，所以抹平人称再比，「邀请你？」照样算回声。
  const fCore = echoFlatten(core), fSrc = echoFlatten(src);
  if (fSrc.indexOf(fCore) >= 0) return true;               // 整段连着出现
  const chars = Array.from(new Set(Array.from(fCore)));    // 或者八成以上的字都是她的
  const hit = chars.filter(c => fSrc.indexOf(c) >= 0).length;
  return hit / chars.length >= 0.8;
}

// 回声判定要看【她这一整轮说的话】，不是最后那一条。
// 她 2026-08-24 截图：一轮连发三条「腊月不还早吗」「说不定到时候你身边已经妻妾成群」
// 「早就忘了我了」，TA回「妻妾成群？」——而刀只拿最后那条去比，里面没有「妻妾成群」，
// 判定永远不成立。她一连发消息，这把刀就整个废了。
function lastUserTurnText(msgs) {
  const list = Array.isArray(msgs) ? msgs : [];
  const buf = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (!m) continue;
    if (m.role === "assistant" || m.role === "char") break;   // 碰到TA说话就是上一轮了
    if (m.role === "user" && m.content) buf.unshift(String(m.content));
  }
  return buf.join(" ");
}

// 线上气泡版。
// ⚠️v55.13：头一版只认【整个第一泡就是回声】，模型立刻学会了绕——把本该分开的两泡
// 硬合成一泡发（「自拍？行，别后悔」），刀就够不着了（她 2026-08-22 当场抓到）。
// 所以改成认【开头】：不管它跟不跟别的话挤在一起，开头那声回声一律削掉。
// ⚠️v55.70：只看第 0 泡也不够——第一泡是「嗯」或一个表情、第二泡才回声的，照样漏。
// 现在扫前两泡（垫场只会出现在真正的回答之前），削掉先撞上的那一个。
//
// 判据仍然很硬，真反问碰不到：
//   · 那句话必须来自她最近一条消息（见 isEchoOfSaid），否则是TA自己在惊讶
//   · 只削开头那一声；后面还有问号照样留着
//   · 「自拍？现在？」这类连问是情绪，整串不动
//   · 削完必须还剩下东西，绝不把话削光
// 单条判定。返回 undefined=不是回声（原样留着）；字符串=削掉开头那一声后剩下的；
// null=整条就是回声（丢不丢由调用方决定——线上气泡和群聊的「还剩不剩话」判法不一样）
function echoOpening(text, said) {
  if (!said) return undefined;
  const m = /^([^，。！？!?…~～\s]{1,10})[？?]\s*([\s\S]*)$/.exec(String(text || "").trim().replace(ECHO_HEAD, ""));
  if (!m) return undefined;
  const rest = m[2].trim();
  if (!isEchoOfSaid(m[1], said)) return undefined;
  if (/^[^，。！？!?…~～\s]{1,10}[？?]/.test(rest)) return undefined;  // 连问＝情绪，整串留着
  return rest || null;
}

function stripEchoQuestion(words, userText) {
  const list = Array.isArray(words) ? words.slice() : [];
  const said = String(userText || "");
  if (!list.length || !said) return list;
  for (let i = 0; i < Math.min(2, list.length); i++) {
    const r = echoOpening(list[i], said);
    if (r === undefined) continue;
    if (r) { list[i] = r; return list; }                         // 合并型：只削开头那一声
    if (list.length < 2) return list;                            // 整泡就是回声，但削了就没话了
    list.splice(i, 1);
    return list;
  }
  return list;
}

// 正文版（线下 / 群线下 / 小剧场）。线上那把刀是按【气泡】切的，线下是一整段连续
// 正文，它根本没机会跑；禁令又只写在 ONLINE_CHAT_RULE_V2 里，线下压根不吃——
// 等于线下两道防线一道都没有（她 2026-08-24：「线下也在反问句，完全压不住」）。
// 判据跟线上共用同一个 isEchoOfSaid，只是改成在引号里找：
//   · 只看正文里【第一段】引号内容，后面的反问一律不碰
//   · 引号里还有别的话 → 只削开头那一声；整句就是回声 → 整段引号删掉，
//     但必须【后面还有别的对话】才敢删，否则这场戏就没人说话了
function stripEchoQuestionScene(scene, userText) {
  const s = String(scene == null ? "" : scene);
  const said = String(userText || "");
  if (!s || !said) return s;
  const Q = /[「“"]([^」”"\n]{1,40})[」”"]/;
  const m = Q.exec(s);
  if (!m) return s;
  const em = /^([^，。！？!?…~～\s]{1,10})[？?]\s*([\s\S]*)$/.exec(m[1].trim().replace(ECHO_HEAD, ""));
  if (!em) return s;
  const rest = em[2].trim();
  if (!isEchoOfSaid(em[1], said)) return s;                     // 她没说过 → 真反问
  if (/^[^，。！？!?…~～\s]{1,10}[？?]/.test(rest)) return s;      // 连问＝情绪
  const open = m[0][0], close = m[0][m[0].length - 1];
  if (rest) {                                                   // 合并型：只削开头那一声
    return s.slice(0, m.index) + open + rest + close + s.slice(m.index + m[0].length);
  }
  const after = s.slice(m.index + m[0].length);
  if (!Q.test(after)) return s;                                 // 删了就没人说话了，留着
  // 删掉整段引号后把接缝处并起来的标点收拾干净（「TA抬眼，，顿了顿」这种）
  return (s.slice(0, m.index) + after)
    .replace(/([，、；：])\s*([，。！？、；：])/g, "$2")
    .replace(/^[\s，、。；：]+/, "")
    .trim();
}

function stripTypingPeriod(text) {
  const s = String(text == null ? "" : text);
  // 句号后面可能还跟着引号/括号：先剥出来，削完原样接回去
  const m = /^([\s\S]*?)([。．]+)([」』）)\]"'\u201d\u2019]*)\s*$/.exec(s);
  if (!m || m[2].length > 1) return s;
  const out = m[1] + m[3];
  return out.trim() ? out : s;
}

function narrativeCore(opts) {
  opts = opts || {};
  const parts = [
    // 下面这几套准则的标题里带「线下」，那只是它们最早的出处，不限定场合：
    // 凡是写连续叙事正文（线下、小剧场、同人文）都一样生效。
    "【以下叙事准则适用于一切连续正文；标题里的「线下」只是出处，不是适用范围】",
    PERSONA_FIRST, ANTI_CLICHE, CHARCARD_RULE, OFFLINE_NARRATIVE_RUNTIME
  ];
  if (opts.bans !== false) parts.push(NARRATIVE_ANTI_CLICHE);
  // 线上那一摞（居高临下、她的话不是派活、装比她懂她、我在将就你、替她编身体、现成说法）一起进来（她 2026-10-26
  //   「线下这堆禁令别的场景都能用吧，擂台梦境同人文」）：原来只有 buildBundle／groupBans 带，
  //   梦境、小剧场、跑团、穿书走这一份，一条都没有。「说线上做得到的话」那条是隔着屏幕的，面对面的戏不发
  if (opts.bans !== false && opts.chatBans !== false) talkBans({ faceToFace: true }).forEach(x => parts.push(x));
  if (opts.intimate) { parts.push(INTIMATE_ANTI_CLICHE); parts.push(INTIMATE_CHAT_ANTI_CLICHE); }
  if (opts.register !== false) parts.push(PERSONA_REGISTER_ANCHOR);
  // 她说的话TA听不听得懂（v64.21）：小剧场／穿书／梦境／跑团／如果馆里她照样会打英文。
  // ⚠️这几处都不走 buildBundle，所以那一份在这儿是拿不到的——这正是「一层写在两处」的形状。
  if (typeof FOREIGN_TONGUE_RULE !== "undefined") parts.push(FOREIGN_TONGUE_RULE);
  // 禁烟（她 2026-09-05：「这个禁烟好像没带到梦境，还在抽」）。
  // ⚠️它是【世界事实】，不是聊天礼仪：这个世界里没人抽烟，那在梦里、戏里、文里都得成立。
  //   原来它只挂在 buildBundle 和 groupBans 上，于是【凡是自己拼 sys 的地方一律没有】。
  //   放进 narrativeCore，一切写连续正文的地方（小剧场／跑团／穿书／梦境）一起白得，
  //   不用一处处记着 push——那正是「一层写在十处，第十处没跟上」的病根。
  if (typeof ContentBoundaries !== "undefined" && ContentBoundaries.prompt) parts.push(ContentBoundaries.prompt);
  return parts.join("\n\n");
}

// 她 2026-08-28 发来一段单人线下的心声历史：27 分钟里五条，thought 每条都不一样，
// 但心情一路「好笑」、穿着和动作那一行【一个字都没变】——
//   「我坐在小几旁，一手按着推过去的宣纸，看着你嚼糖糕 · 一身…深青色大氅」
// 三个字段一起冻、只有 thought 在动，说明模型把 scene 和 thought 写了，剩下的照着
// 示范形状抄了 null。putLiveField 遇到空值直接 return，于是新的一行原样沿用上一行，
// 看上去就是「这个人半小时没动过」。
//
// 这就是 v55.67 那个病根没治干净：当时把 mood 的散文改成了「每轮必填」，
// 可【示范形状】里 "wearing":null,"action":null 还连着摆在那儿。散文和形状打架时，
// 模型信形状——它是唯一能照抄的东西。所以必填字段的槽位里一律不许出现 null 字面量。
//
// action 还多一层「四处不一样喂」：线上写的是「【每轮都更新】反映你此刻真在做什么、
// 别照抄上一轮」，线下写的是「有变化才填，否则 null」。线下是一场在推进的戏，
// 「此刻正在做什么」本来就比线上变得更快，反而被写成了可以不填。
// 【她那几行是当面说的，不是消息】（v60.78，她 2026-09-03 报）
// 病是这么长出来的：线下历史里，线上插播那几条【标着】「【线上私聊】」，
// 她自己在线下说的话【什么都不标】。一边有标签、另一边没有，模型只能猜；
// 再加上每行前面都挂着〔22:45〕这样的时刻，看着就像一屏聊天记录——
// 于是TA把她说的「不要弄那里」写成了「你扔在沙发垫上的手机屏幕亮着，那三行字跳出来」。
// 「线下不是隔着手机聊天」这句一直都在，但它说的是【场景】，从来没有一句说过
// 【她那几行是怎么来的】。一句话在别处成立，不等于在这处也成立。
// ⚠️这一段要发给【单人线下】和【群线下】两处，所以抽成一份公用的。
const OFFLINE_USER_IS_PRESENT = `【她说的话是当面说出口的，不是发来的消息】
历史里 USERNAME 的每一行，只要没有明确标着【线上私聊】，就都是【她此刻人就在你面前】说出口的话、或她当场做的事——不是微信、不是短信、不是她低头在手机上打字发给你的。
行首那些〔22:45〕只是记录这句话发生在几点，不是聊天记录的时间条。
⚠️所以绝不许写成「手机屏幕亮起」「消息跳出来」「那几个字发过来」「她用消息指挥我」这一类东西：人就在这儿，话是从她嘴里出来的。真要写她碰手机，只能是这一刻场景里她真的伸手去拿了手机，而不是把她刚说的那句话理解成一条消息。`;

const OFFLINE_PROTOCOL_V2 = `【线下生成与输出】
你就是 TA 本人。落笔之前先以 TA 的第一人称把此刻这一幕想一遍：眼前发生的事在 TA 看来是什么、TA 此刻真正在意的是哪一点、TA 的处境和脾气让 TA 怎么看它——scene 从那个判断里长出来，不是先想「这种人该有什么反应」再往人设上凑。
thought、mood、wearing、action 等附属字段只记录已经形成的场景与角色状态，不用来提前铺排剧情，也不用来给 scene 补一段解释。wearing、toy 没有真实变化时留空即可，不要为了填字段制造变化；但 thought、mood、action 是【此刻重新看一眼】的读数，不是变更通知，每轮都要写。

只输出一个合法 JSON 对象，不要代码块。scene 是本轮实际发生的叙事正文，必须有效。thought 每轮必须填写，禁止 null、空串或省略：${THOUGHT_FIRST}${THOUGHT_MEANING_CHAR}${THOUGHT_VOICE}${THOUGHT_ORIGIN}mood 每轮必须填写 {"label":"中文短词"}，禁止 null、空串或省略：它是【此刻重新看一眼】这个人的主导心情，不是「有变化才报」的变更通知。心情没变就照实写回同一个词——重新判断不等于必须改变，但不许因为「跟上轮一样」就省掉不填。wearing 仅在穿着发生有意义变化时填写，否则 null。action 每轮必须填写，禁止 null、空串或省略：${ACT_MEANING}。线下是一场正在推进的戏，这一格的事实本来就比线上变得快——但那是【事实真的变了】才更新，不是每一拍都换个说法；同一件事还在做，就照实写回同一句。affinityDelta: ${AFFINITY_DELTA_SPEC}${SCHED_NOW_SPEC}
${SCHED_LATER_SPEC}toy 仅在已授权且本轮实际触发时填写，否则 null。

输出形状：{"thought":"本轮没说出口的真实第一人称心声","scene":"当前场景正文","mood":{"label":"此刻中文心情词"},"action":"此刻正在做什么，第一人称一句","wearing":"换了才写，没换填 null","affinityDelta":0,"toy":null}
先想清楚 TA 怎么看这一刻，场景再发生；系统最后记录。`;

function offlineRendererScore(text) {
  const hits = String(text || "").match(/理智.{0,8}(?:断|崩|烧|碎)|火上浇油|眼底.{0,8}(?:火|烧)|喉结.{0,8}(?:滚|滑)|头皮发麻|青筋|粗喘|粗重.{0,4}呼吸|呼吸.{0,8}(?:乱|沉|重|急促)|肌肉.{0,8}(?:绷|收紧)|侵略感|侵略性|发狠|主导权|神经.{0,10}(?:窜|刺激)|极度.{0,8}(?:紧|湿|热)|毫不温柔|没有任何缓冲/g);
  return hits ? hits.length : 0;
}

// 有些角色卡把几组强势恋爱原型同时写满。模型即使在普通日常里也容易把这些
// 「人物原因」演成言情旁白：行为已经说明了，还要再认证一遍TA有多危险、无赖、
// 占有或宠溺。只在标签形成簇时开门，单个普通性格词不触发。
function offlineArchetypePerformanceRisk(persona) {
  const source = String(persona || "");
  if (!source.trim()) return false;
  const clusters = [
    /占有欲|控制欲|掌控欲|独占|偏执|病娇|疯批|强取豪夺|不容拒绝|必须服从/,
    /霸道|强势|腹黑|毒舌|痞(?:气|坏)?|无赖|危险|阴鸷|冷酷|禁欲|高冷|玩世不恭/,
    /宠溺|纵容|护短|黏人|粘人|吃醋|醋意|忠犬|深情|爹系|男友力/,
    /总裁|上位者|掌权|权势|黑道|Alpha|帝王|少爷|财阀/
  ];
  const clusterCount = clusters.reduce((sum, re) => sum + (re.test(source) ? 1 : 0), 0);
  const hitCount = (source.match(/占有欲|控制欲|掌控欲|独占|偏执|病娇|疯批|强取豪夺|霸道|强势|腹黑|毒舌|痞气|无赖|危险|阴鸷|冷酷|禁欲|高冷|玩世不恭|宠溺|纵容|护短|黏人|粘人|吃醋|醋意|忠犬|深情|爹系|男友力|总裁|上位者|掌权|权势|黑道|Alpha|帝王|少爷|财阀/g) || []).length;
  return clusterCount >= 2 || hitCount >= 4;
}

function offlineRewriteSentenceUnits(paragraph) {
  const source = String(paragraph || "").trim();
  if (!source) return [];
  const units = [];
  let start = 0;
  let quoteDepth = 0;
  let asciiQuote = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === "“" || ch === "‘") quoteDepth++;
    else if ((ch === "”" || ch === "’") && quoteDepth > 0) quoteDepth--;
    else if (ch === '"') asciiQuote = !asciiQuote;
    if (!quoteDepth && !asciiQuote && /[。！？!?]/.test(ch)) {
      const text = source.slice(start, i + 1).trim();
      if (text) units.push(text);
      start = i + 1;
    }
  }
  const tail = source.slice(start).trim();
  if (tail) units.push(tail);
  return units.length ? units : [source];
}

function offlineRewriteSegments(draft, fineGrained) {
  const paragraphs = String(draft || "").split(/\n\s*\n+/).map(s => s.trim()).filter(Boolean);
  const segments = [];
  paragraphs.forEach((paragraph, paragraphIndex) => {
    const units = fineGrained ? offlineRewriteSentenceUnits(paragraph) : [paragraph];
    units.forEach(text => segments.push({ id: segments.length + 1, paragraphIndex, text }));
  });
  return segments;
}

function offlineRepeatedDimensionCount(text) {
  const source = String(text || "");
  const dimensions = [
    /(?:喘|呼吸|气息)/g,
    /(?:深处|最深|进得很深|顶到底)/g,
    /(?:紧|绷|收紧|包裹)/g,
    /(?:热|滚烫|温热|灼热)/g,
    /(?:撞|顶|挺进|抽送)/g,
    /(?:发麻|刺激|神经|快感)/g
  ];
  return dimensions.reduce((sum, re) => {
    const count = (source.match(re) || []).length;
    return sum + Math.max(0, count - 1);
  }, 0);
}

async function offlineRewriteScene(p, charName, reference, draft, wireMeta) {
  const fineGrained = !!(wireMeta && wireMeta.fineGrained);
  const segments = offlineRewriteSegments(draft, fineGrained);
  if (!segments.length) throw new Error("表达编辑阶段没有可编辑的语义段，请重试");
  const system = `你是文本编辑器，不续写剧情，不扮演角色。你要先把一份已经确定事件与人物选择的正文草稿拆清“事实”和“表达”，再按原顺序编辑。
必须保留草稿中的全部事件、具体身体事实、先后顺序、人物决定、谁主动和尺度；不得淡出、概括、降低明确程度，也不得新增动作或升级事实。
同时保护 character-bearing information：这个人作出的选择、注意到的现实、对对方行为的具体回应、台词承担的沟通功能、坚持或改变的决定，以及确实能与参照正文中 ${charName} 连续的处理方式。
不要把 character-flavored rendering 误认成人物信息。“声音发哑、眼底发火、恶劣的狠劲、理智断线”一类只给既有动作涂上通用情色人格滤镜的包装，不因看似有态度就受保护。
先通读全部编号语义段，再逐段处理：
1. KEEP 是默认操作。一个语义段只要没有需要清除的重复认证或通用情色渲染，就逐字 KEEP；不要为了简短、整齐或统一文风而重写。
2. 有不可丢失的新事实或人物信号且同时混有认证包装时才 REWRITE。分别列出最小 factCore 与 characterCore，重写时保留原段的信息密度、节奏、人物动作与沟通功能，只移除认证包装；不要以变短为目标。
3. 台词的事件含义、沟通功能、承诺、拒绝、选择与关系信息必须保持，但措辞不必逐字冻结。通用成人网文台词可以改成参照正文中这个人更可能使用的说法，不得改变决定或语气方向。
4. 可以替换带有通用成人文 register 的动作动词，前提是仍为同一动作、同一主动关系、同一明确程度与尺度；不得用“深入、进一步接触”等含糊概括偷运淡出。
5. 没有新事实或人物信号，只负责证明刺激、强度、生理反应或作抽象情绪结论：DELETE，不换一种修辞重写。
6. “事实核心 + 让我怎样、令我怎样、感到极度怎样、反应有多强”等认证从句：保留事实核心，删除认证部分。
7. 同一种身体事实或反应维度整篇只陈述一次。后续重复不增加事实或人物信号时 DELETE；若同时带有另一项新信息，REWRITE 后只保留新信息。姿势、发力、位置和已经发生的动作本身是事实，不因其明确而删除。
语言应与参照正文中的 ${charName} 属于同一种句法习惯、观察距离、叙事颗粒和人物声纹。参照正文只提供语言，其中事件与本轮无关，绝不搬用。
只输出合法 JSON，不要代码块：{"items":[{"id":1,"op":"KEEP|REWRITE|DELETE","factCore":"不可丢失的新事实；没有则为空字符串","characterCore":"不可丢失的人物选择、现实注意、回应或台词功能；没有则为空字符串","reason":"KEEP/REWRITE/DELETE 的具体功能理由","prose":"KEEP 时原文照录；REWRITE 时为重写正文；DELETE 时为空字符串","dimensions":["本段实际陈述的身体或反应维度"]}]}。
每个输入 id 必须且只能出现一次，顺序不变。KEEP 的 prose 必须逐字等于原段；DELETE 的 factCore、characterCore 和 prose 必须都是空字符串；REWRITE 必须明确指出混入了什么认证或 register，不能只写“精简表达”。`;
  const numbered = segments.map(s => `[${s.id}] ${s.text}`).join("\n\n");
  const user = `【语言参照·事件与本轮无关】\n${String(reference || "").trim()}\n\n【按编号编辑的唯一草稿】\n${numbered}`;
  const raw = await callAI({ ...p, temperature: 0.2 }, system, [{ role: "user", content: user }], {
    timeout: 180000,
    wireScope: "offline",
    wireMeta: { ...(wireMeta || {}), rewriteStage: true }, logFrom: "线下改写"
  });
  const parsed = extractJSON(raw);
  const items = parsed && Array.isArray(parsed.items) ? parsed.items : null;
  if (!items || items.length !== segments.length) throw new Error("表达编辑阶段没有完整返回全部语义段，请重试");
  const byId = new Map();
  for (const item of items) {
    const id = Number(item && item.id);
    if (!Number.isInteger(id) || id < 1 || id > segments.length || byId.has(id)) throw new Error("表达编辑阶段返回了无效编号，请重试");
    byId.set(id, item);
  }
  let factUnits = 0;
  let coveredFactUnits = 0;
  let characterUnits = 0;
  let coveredCharacterUnits = 0;
  const opCounts = { KEEP: 0, REWRITE: 0, DELETE: 0 };
  const output = [];
  for (const segment of segments) {
    const item = byId.get(segment.id);
    if (!item) throw new Error("表达编辑阶段漏掉了语义段，请重试");
    const op = String(item.op || "").toUpperCase();
    const factCore = String(item.factCore || "").trim();
    const characterCore = String(item.characterCore || "").trim();
    const reason = String(item.reason || "").trim();
    let prose = String(item.prose || "").trim();
    if (!Object.prototype.hasOwnProperty.call(opCounts, op)) throw new Error("表达编辑阶段返回了无效操作，请重试");
    if (op === "KEEP" && prose !== segment.text) throw new Error("表达编辑阶段的 KEEP 改动了原文，请重试");
    if (!reason) throw new Error("表达编辑阶段没有说明操作理由，请重试");
    if (op === "DELETE" && (factCore || characterCore || prose)) throw new Error("表达编辑阶段试图删除仍含事实或人物信号的语义段，请重试");
    if (op === "REWRITE" && ((!factCore && !characterCore) || !prose)) throw new Error("表达编辑阶段没有保全混合段的信息，请重试");
    if (op !== "DELETE" && factCore) {
      factUnits++;
      if (prose) coveredFactUnits++;
    }
    if (op !== "DELETE" && characterCore) {
      characterUnits++;
      if (prose) coveredCharacterUnits++;
    }
    opCounts[op]++;
    if (op !== "DELETE") output.push({ prose, paragraphIndex: segment.paragraphIndex });
  }
  const rebuiltParagraphs = [];
  for (const part of output) {
    const last = rebuiltParagraphs[rebuiltParagraphs.length - 1];
    if (last && last.paragraphIndex === part.paragraphIndex) last.text += part.prose;
    else rebuiltParagraphs.push({ paragraphIndex: part.paragraphIndex, text: part.prose });
  }
  const text = rebuiltParagraphs.map(p => p.text).join("\n\n").trim();
  if (!text) throw new Error("表达编辑阶段删除了全部正文，请重试");
  return {
    text,
    factUnits,
    coveredFactUnits,
    factCoverage: factUnits ? coveredFactUnits / factUnits : 1,
    characterUnits,
    coveredCharacterUnits,
    characterCoverage: characterUnits ? coveredCharacterUnits / characterUnits : 1,
    opCounts
  };
}
// ── 世界书注入引擎：所有功能都从这一道门按角色/触发词/去向/优先级筛选 ──
// entries: 结构化词条数组；opts: { charIds:[在场角色id], scope, text:当前语境(供关键词命中) }
// scope: chat | offline | subjects | lifestyle | diary | study | creative | social | debate
function loreScopeOn(e, scope) {
  if (!scope) return true;
  const sc = e && e.scope;
  // 「聊天与线下」这枚章里还能只挑一半（群友 2026-10-26：世界书长了线下变短）：sc.side＝"online"／"offline"，没写＝两边都去。
  //   scope "offline"＝线下见面（单人、群）；"chat"＝其余所有聊天口（线上、通话、关系、NPC……）。
  if (scope === "chat" || scope === "offline") {
    if (sc && sc.chat === false) return false;
    const side = sc && sc.side;
    return scope === "offline" ? side !== "online" : side !== "offline";
  }
  // 旧版「群像注入」从未被消费。把它兼容为创作开关，老数据不会白勾；新数据统一写 scope.creative。
  if (scope === "creative" && e && e.ensemble) return true;
  return !!(sc && sc[scope]); // 其余默认关，勾了才进
}
function loreKeywordHit(e, text) {
  const kw = ((e && e.keyword) || "").trim();
  if (!kw) return true; // 没设关键词 = 不靠触发（当常驻基线处理）
  const t = String(text || "");
  if (!t) return false;
  // 正则模式：整条当一个正则（别按逗号切——{3,} 之类量词含逗号会被切坏）
  if (e.regex) { try { return new RegExp(kw, "i").test(t); } catch (_) { return false; } }
  // 普通模式：逗号/顿号/竖线分隔多个关键词，任一命中即可
  // 全角半角不分（群友 2026-09-30 问「关键词有全半角的要求吗」）：两边都先 NFKC 再比——
  //   ＡＢＣ↔ABC、１２３↔123、（↔(、全角空格↔半角空格都算同一个字。中文字本身不受影响。
  //   ⚠️先切再归一：归一会把全角逗号变成半角逗号，顺序反过来也一样切得开，但先切更不容易出岔子。
  const norm = x => { const y = String(x || ""); try { return y.normalize("NFKC").toLowerCase(); } catch (_) { return y.toLowerCase(); } };
  const tn = norm(t);
  const terms = kw.split(/[,，、|｜]/).map(s => s.trim()).filter(Boolean);
  for (const term of terms) { const k = norm(term).trim(); if (k && tn.indexOf(k) >= 0) return true; }
  return false;
}
// 世界书谁前谁后只有这一处说了算（页面上看到的顺序＝发出去的顺序）：注入顺序大的在前；
//   同一个数字里照她排过的（ord，她 2026-12-23「每一个数字相同的自由排序」），没排过的按存进来的先后跟在后面
function loreCmp(a, b) {
  const o = e => typeof e.ord === "number" ? e.ord : Infinity, x = o(a), y = o(b);
  return (b.priority || 3) - (a.priority || 3) || (x === y ? 0 : x < y ? -1 : 1) || (a.ts || 0) - (b.ts || 0);
}
function selectLore(entries, opts) {
  opts = opts || {};
  const scope = opts.scope || "chat";
  const charIds = opts.charIds || [];
  const text = opts.text || "";
  const missed = []; // 过了 scope/绑定、但关键词没打中字面的——语义补捞候选（v48.29）
  const hit = (entries || []).filter(e => {
    if (!e || e.enabled === false || !((e.payload || "").trim())) return false;
    // 「生图」那一类只进画面要求、不进任何一处文字（她 2026-10-07）；画图那一口（scope "img"）也只认这一类
    if ((e.category === "生图") !== (scope === "img")) return false;
    if (scope !== "img" && !loreScopeOn(e, scope)) return false;
    // 绑在群上的（群友 2026-11-16 许愿：群里的小房间单独绑世界书）：只进这几个群（小房间也是一个群），别处一概不进；在场是谁不再另看
    const gBind = e.groupIds || [];
    if (gBind.length && (!opts.groupId || gBind.indexOf(opts.groupId) < 0)) return false;
    const bind = gBind.length ? [] : (e.charIds || []); // 全局(无绑定)对所有人可见；否则要与在场角色有交集
    if (bind.length && !bind.some(id => charIds.indexOf(id) >= 0)) return false;
    // 某个人的聊天设置里把这条关了（offFor，2026-10-26 群友许愿）：在场的人全都关了它才不进；群里还有人开着就照常进
    const offFor = e.offFor || [];
    if (offFor.length && charIds.length) {
      const seen = bind.length ? charIds.filter(id => bind.indexOf(id) >= 0) : charIds;
      if (seen.length && seen.every(id => offFor.indexOf(id) >= 0)) return false;
    }
    if (e.alwaysOn) return true; // 常驻：无视关键词强注
    const ok = loreKeywordHit(e, text); // 有关键词=命中才进；无关键词=常进
    if (!ok && (e.keyword || "").trim() && !e.regex) missed.push(e);
    return ok;
  });
  // ⭐语义补捞（v48.29）：关键词没打中、但近期对话语义贴近的词条最多补 2 条（预算）。
  // 查询向量吃 replyNow 发送前 primeQueryVec 预热的那枚（同一份最近对话文本）；没预热/没开 embedding = 完全不补，行为同旧版。
  if (missed.length && text) {
    const qVec = getQueryVec(text);
    if (qVec && qVec.v) {
      const cache = _loreVecCache();
      const scored = [];
      for (const e of missed) {
        const cv = cache.get(e.id);
        if (cv && cv.v && cv.m === qVec.m && cv.v.length === qVec.v.length) {
          const sem = (cosSim(qVec.v, cv.v) - 0.38) / 0.32; // bge 余弦分布窄，减基线归一（同记忆库）
          if (sem >= 0.5) scored.push({ e, sem });
        }
      }
      scored.sort((a, b) => b.sem - a.sem);
      scored.slice(0, 2).forEach(x => hit.push(x.e));
    }
  }
  hit.sort(loreCmp);
  return hit;
}
// 「照做」那一类不是世界的事实，是她（或她抄来的模板）给模型的【输出指令】——
//   典型的就是「提到冰箱就发一张 HTML 小卡」。按事实那种口气交出去，模型只会「知道有这回事」，
//   不会去做（她 2026-10-05：冰箱卡 Gemini 能出、Sonnet 怎么都不出）。所以这一类换个领句，
//   说清是指令、被翻出来就照做；一整块 HTML 单独作为一条消息发，不受「一句一条」那条管。
//   ⚠️领句写在这一处：八个去向都从 loreText 拿世界书，改一处全接上（one-public-mechanism）。
// 常驻的排前面，按话题翻出来的排后面、中间夹一道分隔（她 2026-10-08：「世界书会不会太靠中了容易被跳过不读」）。
//   单聊那份提示词（buildBundle）会顺着这道分隔把常驻那半挪到人设紧后面——常驻的多半是世界观和「他该怎么说话」，
//   本来就是「这个人是谁」的一部分；而且每轮都一样，放在前面不碍缓存。按话题翻的每轮不同，留在近况那一段。
//   别处拿到整串也照样能读：分隔本身就是一句人话。
const LORE_TOPIC_MARK = "〔以下是这一轮聊到的话题翻出来的〕";
function loreText(entries, opts) {
  const hit = selectLore(entries, opts);
  const always = hit.filter(e => e.alwaysOn || !String(e.keyword || "").trim());
  const topic = hit.filter(e => always.indexOf(e) < 0);
  const a = always.map(loreLine).join("\n\n"), b = topic.map(loreLine).join("\n\n");
  return a + (b ? (a ? "\n\n" : "") + LORE_TOPIC_MARK + "\n" + b : "");
}
// 拆回两半：{ always, topic }（没有分隔＝全是常驻）
function loreSplit(text) {
  const t = String(text || ""), i = t.indexOf(LORE_TOPIC_MARK);
  if (i < 0) return { always: t.trim(), topic: "" };
  return { always: t.slice(0, i).trim(), topic: t.slice(i + LORE_TOPIC_MARK.length).trim() };
}
// 画图时挑「生图」那几条：照样认绑定角色、常驻／关键词（关键词对的是这张图的画面描述）
function loreImgText(entries, charIds, sceneText) {
  return selectLore(entries, { scope: "img", charIds: charIds || [], text: String(sceneText || "") })
    .map(e => (e.title ? "〔" + e.title + "〕" : "") + String(e.payload).trim()).join("\n");
}
// 两个拼画面要求的地方（人物照 buildPhotoPrompt、风景/局部 buildScenePrompt）共用这一句。
//   世界书从 app 那头挂的 window.__loreImg 拿（engine 不碰 loreRef）；排在身份锁和未成年安全锁【后面】，改不动它们。
function imgLorePart(charIds, sceneText) {
  const g = typeof window !== "undefined" ? window : globalThis;
  const txt = g && typeof g.__loreImg === "function" ? String(g.__loreImg(charIds, sceneText) || "").trim() : "";
  return txt ? "【画面设定（世界书·生图）】下面是这张图要遵守的画风和视觉设定；跟这份要求里的身份锁、未成年安全锁冲突时，以那两样为准：\n" + txt : "";
}
function loreLine(e) {
  const body = String(e.payload).trim();
  if (e.category !== "照做") return (e.title ? "〔" + e.title + "〕" : "") + body;
  return "〔照做" + (e.title ? " · " + e.title : "") + "〕这一条不是世界设定，是给你的输出指令：它现在被翻出来了，这一轮就照着做。"
    + "要发的东西如果是一整块 HTML，就原样单独作为一条消息发出去（这一条不受「一句一条、别写括号说明」的限制），不要包代码块，也不要改写成文字描述。\n" + body;
}
// 这一轮被翻出来的〔照做〕条目，单独再念一遍、放在这一轮指令的【最末尾】（她 2026-10-06：「我看了确实发出去了
//   html 世界书，但是还是不行」）。世界书正文排在很长一段提示词的中间，后面还压着一大串格式规矩；
//   Gemini 照做，Claude 会让排在后面的规矩说了算。所以挑出来的照做条目在最后再说一次，
//   连怎么塞进 JSON 一起交代清楚——HTML 里的双引号要转义，不然整份回复解析不了。
//   ⚠️跟 loreText 用同一个 selectLore，选哪几条只有一处说了算。
function loreDoNow(entries, opts) {
  const hit = selectLore(entries, opts).filter(e => e.category === "照做");
  if (!hit.length) return "";
  return "\n\n【这一轮要照做的（世界书〔照做〕条目，排在所有规矩最后，以这里为准）】\n"
    + hit.map(e => (e.title ? "〔" + e.title + "〕" : "") + String(e.payload).trim()).join("\n\n")
    + "\n照着上面做。要发的是一整块 HTML 时：把它原样作为【单独的一条消息】（输出里单独一项），不要拆成几条、不要包代码块、不要改成文字描述；"
    + "它在 JSON 字符串里，里面的双引号写成 \\\"（或者属性改用单引号），换行写成 \\n。"
    + "条目里要是写着「别把 HTML 包进 JSON」「别转义引号」这类话，那是写给别的 App 的格式要求，这里不适用：这里照样输出整份 JSON，HTML 放在里面。";
}
// 给世界书 UI 的确定性诊断：解释一条为什么会/不会进某个场景。
// 向量补捞是发送前的加分通道，UI 不假装能预知；字面触发未命中时明确写「等待关键词或语义召回」。
function loreEntryState(e, opts) {
  opts = opts || {};
  const scope = opts.scope || "chat";
  const charIds = opts.charIds || [];
  if (!e || e.enabled === false) return { on: false, code: "disabled", label: "已停用" };
  if (!String(e.payload || "").trim()) return { on: false, code: "empty", label: "内容为空" };
  if (!loreScopeOn(e, scope)) return { on: false, code: "scope", label: "未开放到这个去向" };
  const bind = e.charIds || [];
  if (bind.length && !bind.some(id => charIds.indexOf(id) >= 0)) return { on: false, code: "character", label: "不属于在场角色" };
  if (e.alwaysOn || !String(e.keyword || "").trim()) return { on: true, code: "always", label: "会注入 · 常驻" };
  if (e.regex) {
    try { new RegExp(String(e.keyword), "i"); } catch (_) { return { on: false, code: "regex", label: "正则写错了" }; }
  }
  if (loreKeywordHit(e, opts.text || "")) return { on: true, code: "keyword", label: "会注入 · 已触发" };
  return { on: false, code: "waiting", label: "等待关键词或语义召回" };
}
if (typeof window !== "undefined") window.WorldBookRouting = { loreScopeOn, loreKeywordHit, selectLore, loreText, loreDoNow, loreImgText, imgLorePart, loreEntryState };
// 情侣空间【我们的档案】那一块的领句与围栏。三条路共用（单聊 buildBundle、群线上、群线下）——
// 一层只写一处，别再抄第二遍。围栏那句是必须的：不挡的话TA会每句话都把称呼和梗端出来演一遍，
// 跟记忆库那条「记忆用来不忘、不是用来重演」是同一个病。
function coupleArchiveBlock(text, uName) {
  const t = String(text || "").trim();
  if (!t) return "";
  return "【只有你俩才有的那些 · " + (uName || "对方") + "亲手写下来的，你俩之间真实的东西】\n" + t
    + "\n⚠️这是【背景】不是【剧本】：记住它们只为你俩的相处对得上，绝不是要你把这些称呼、梗、仪式挨个拿出来演一遍。用得上的时候自然用，用不上就一个字都别提。";
}
if (typeof window !== "undefined") window.coupleArchiveBlock = coupleArchiveBlock;

// 心愿清单的场景差异由 group / spectate / gift 明确传入。
function wishLine(wishLog, uName, opts = {}) {
  const text = String(wishLog || "").trim();
  if (!text) return "";
  if (!opts.group) return "【" + uName + " 最近看上但没买的东西】（她在购物 app 里一件件点了「想要」，你知道这些。\n"
    + "· **记得** 比 **送** 重要得多：聊到相关的东西时你想得起来「她惦记这个」，那才是你真在意她。\n"
    + "· 想送就送，是你自己的事——挑个由头（生日、她心情不好、你手头正宽裕、或者干脆没由头），填 gift 就真送到了。\n"
    + "· 但**绝不是每轮都该送**，也不许一上来就宣布「我给你买了」。手头紧、觉得没必要、或者你就是这种不轻易送东西的人，那就不送。\n"
    + "· 更不许把这张单子念给她听——她自己写的，她知道。）\n" + text;
  return "\n\n【" + uName + " 最近看上但没买的东西】（她在购物 app 里点了「想要」，"
    + (opts.spectate ? "认识她的人都可能知道。" : "在场的人都可能知道。")
    + "记得比送重要——聊到相关的东西时想得起来「她惦记这个」就够了；"
    + (opts.gift ? "想送的人填 gift 就真送到，但" : "")
    + "绝不是每轮都该送，也别几个人抢着送，更别把这张单子念出来。）\n" + text;
}
// 她今天身上带着的那一两件东西（v63.98 立，v68.65 搬成公共的）。
// ⚠️原来这句话只内联在 buildBundle 里，于是【只有走 buildBundle 的那几处】看得见：
//   单聊线上、单人线下、通话有；**群聊线上和群线下一个字都没有**。
//   群里那位报的正是这个：「我购物完带在身上去见他们，他们好像也没提到我带了东西？」
//   ——她去见的是【他们】，而那两处恰好是漏的（施工规则/four-surfaces-same-context）。
//   「她想要什么」早就四处都给了，这一条一直落在单人那两处。
function onMeLine(onMe, uName) {
  return "【" + (uName || "她") + "今天身上带着：" + String(onMe).trim() + "】"
    + "见了面你看得见它。要不要提是你的事——顺口说一句、或者只是心里记下都行，别每次都拿它开场。";
}
// ── 用户写的「这场戏的设定」怎么递给模型（她 2026-09-29）──────────────────
// 她报：房间设定里写一句「他是某种身份、某种性子」，TA 就每轮都在演那几个词，演成一张标签。
// 病不在哪个词上，在【怎么递】：原来设定每轮压在任务最末、还标着「优先级最高」——离回复最近、
// 调门最高的那句，模型当成「这一轮要演出来的东西」；而且从来没有一句话说过设定跟他平时说话是什么关系，
// 于是每个形容词都被当成每句话都要兑现一次。
// 她的要求：「必须能覆盖全部场景，不能只是这次给了 example 照着修，下一次新的 example 又修」。
// 所以这里不点任何一个词（prompt-no-content-samples），只说设定和人是什么关系；
// 所有「她写一段设定、每轮带着」的地方都从 sceneSettingBlock 过（test/scene-setting-shared 数着）。
const SETTING_AS_BACKGROUND = "这段设定说的是你在哪、是谁、处在什么处境。里面描述你的词，是你身上有的东西，不是每句话都要演出来的语气；"
  + "性子是被碰到才冒出来的，大部分时候你在过自己的日子。这一轮怎么反应，看这一轮真正发生了什么。";
function sceneSettingBlock(title, text, extra) {
  const body = String(text == null ? "" : text).trim();
  if (!body) return "";
  return "【" + (title || "这场戏的设定") + "】\n" + body
    + "\n" + SETTING_AS_BACKGROUND
    + "\n它跟上面的人设在年龄、时间、身份、关系这些事实上冲突时，这场戏里以它为准；人的核心性格和说话方式照旧是人设里那个人。"
    + (extra ? "\n" + extra : "");
}
if (typeof window !== "undefined") window.sceneSettingBlock = sceneSettingBlock;
function ledgerContextBlock(note, uName) {
  if (!String(note || "").trim()) return "";
  // ⚠️两本账别对起来（群里 2026-10-20：他转了 1 万虚拟钱，她记账里花了真钱 4 千买手机，他问「剩下的五千去哪了」）
  return "【" + uName + " 允许你看到的记账动态】（这是 Ta 真实的个人收支，账户资金由 Ta 自己管理。你在这个 App 里转给 Ta 的钱、红包、亲属卡是另一本账，跟这里不相通：别拿你转过的数去对 Ta 这里的花销，也别据此追问钱去哪了。备注里的消费、出行与兴趣也可以成为你们生活的后续：结合你的人设、关系和当前话题，选择你会在意的一件事自然接话。日期与备注是已知事实，体验和结果以你们实际聊过的为准；若还不知道结果，可以在合适的时候问起，若已经聊过就接着已有进展。是否关心、怎么回应由你自己决定。）\n" + String(note).trim();
}
// 「她是谁、你俩什么关系」——单聊 buildBundle 和一起学（她 2026-10-05：「人设很刻板印象说话跟聊天不一样」）共用这一份。
//   拆成稳定的一半（称呼、她的面具、关系网、档案）和每天会变的一半（情侣状态），buildBundle 两半中间还夹着时间切点。
function herStableLines(ctx, uName) {
  const out = [], char = ctx.char, profile = ctx.profile, rels = ctx.rels, chars = ctx.chars;
  // 他私下管她叫的那个称呼（抽卡 s_title；她点过「收下」才有）。
  // ⚠️给出口不给判决（施工规则/bans-make-it-dumber.md）：只说这个称呼是你自己起的，
  //   不规定你每句都得用——写成「要多叫她」会出来一个满嘴昵称的人。
  if (ctx.nickname && String(ctx.nickname).trim()) out.push("【你私下管 " + uName + " 叫的那个】「" + String(ctx.nickname).trim()
    + "」——这是你自己给她起的称呼，想用的时候自然用，不必每句都用，也不用解释它的来历。");
  if (profile && (profile.name || profile.persona)) out.push("【和你交谈的人 · " + uName + " 的设定】\n" + (profile.persona || "（未填写）"));
  out.push("【" + char.name + " 的关系网（有方向）】\n" + directedRelationLines(char, rels, chars, profile));
  // 档案是【稳定】内容（称呼、梗、仪式几个月不变），所以放在时间切点【之前】跟着人设一起被缓住。
  // 情侣状态那一块含「约 X 天」每天变，才被挪到切点之后——两者别混为一谈。
  if (!ctx.notRoleplay && ctx.coupleArchive) out.push(coupleArchiveBlock(ctx.coupleArchive, uName));
  return out.filter(Boolean);
}
// 「我们」这个空间是什么关系（她 2026-10-16：群友跟闺蜜开了情侣空间，收到的情书越看越不对劲 →「做吧」）。
//   原来只有恋人一种：邀请卡写「想和你在一起」、接了就当在一起，情书悄悄话纪念日全按恋人写。
//   现在开空间时挑关系；老存档没写的一律当恋人。名字、邀请那句、信叫什么、给模型的那句关系都从这一张表拿，别处不另写。
// seal / tone：这层关系自己那枚火漆和颜色——挑关系的卡、申请信的封口都用它（她 2026-10-16「每个 ui 都弄好看点」）
const SPACE_RELS = {
  lover:  { seal: "♥", tone: "#a8505f", zh: "恋人", space: "情侣空间", letter: "情书", invite: "想和你在一起", together: "你们在一起了" },
  bestie: { seal: "闺", tone: "#8a6aa8", zh: "闺蜜 / 死党", space: "闺蜜空间", letter: "信", invite: "想和你做最铁的那种朋友", together: "你们成了最铁的朋友" },
  friend: { seal: "友", tone: "#4f7a6a", zh: "挚友", space: "挚友空间", letter: "信", invite: "想把你当作一辈子的朋友", together: "你们是挚友了" },
  family: { seal: "家", tone: "#a07a4a", zh: "家人", space: "家人空间", letter: "家书", invite: "想和你像家人一样", together: "你们成了家人" }
};
function spaceRelKey(v) { const k = v && typeof v === "object" ? v.rel : v; return SPACE_RELS[k] ? k : "lover"; }
function spaceRel(v) { return SPACE_RELS[spaceRelKey(v)]; }
// 「我们的空间」里的本子（她 2026-10-16：Codex「有一本东西可以长期翻、双方往里添」→「本子的 1234 可以做」）。
//   一本＝一条条记录，每条下面你一句、TA 一句往后接；TA 也会自己开一条。形状只有这一份，每种关系配自己的几本，
//   以后再加一本只是在这张表里加一项（施工规则/one-public-mechanism.md）。
//   fields：开一条时要填的几格；kinds：往下接的那句是什么（你挑、TA 照它的意思选）；closeKind：接了这种就算收尾。
//   taNew / taReply：TA 开一条、接一句时的那段说明——只写这一本是干什么的、TA 站在哪，不写例句。
const SPACE_BOOKS = {
  blackcase: { rel: "bestie", zh: "黑历史案卷", band: "#8d5a7a", say: "一桩一桩记着，谁也别想抵赖",
    fields: [{ k: "title", zh: "案名", ph: "给这桩糗事起个名" }, { k: "body", zh: "经过", ph: "那天到底发生了什么", long: true }, { k: "who", zh: "谁的糗事", pick: [["me", "我的"], ["ta", "TA 的"]], tag: "{who}的糗事" }],
    kinds: ["解释", "补刀", "证据", "翻案"], autoAsk: true,
    taNew: "你们有一本「黑历史案卷」，专门记对方或自己干过的糗事。你来开一桩：可以是你自己的（照你的人设和经历），也可以是她的——她的只能是你们真聊过、记得的事，别编。写个案名、一段经过，标明是谁的。",
    taReply: "这是你们「黑历史案卷」里的一桩，你往下接一句：是你的糗事就解释、嘴硬或者认了；是她的就补刀、拿证据、或者在她申请翻案时驳回。口气照你们俩平时说话的样子，别太长。" },
  advisor: { rel: "bestie", zh: "军师观察簿", band: "#b0607a", say: "你递细节，TA 下判断，后来再对账",
    fields: [{ k: "title", zh: "关于", ph: "关于谁、什么事" }, { k: "body", zh: "细节", ph: "TA 说了什么、做了什么、你怎么想", long: true }],
    kinds: ["我说", "后来"], autoAsk: true,
    taNew: "",
    taReply: "这是你们「军师观察簿」里的一条：她拿来一件跟别人相处的事，你当她的军师下判断。第一次就给判断（直说你怎么看、她该怎么办）；她补了「后来」以后，对照后来的事：判断对了就坚持，看走眼了就直说「这次我看走眼了」再给新判断。站她这边，但别光哄。" },
  choices: { rel: "friend", zh: "人生选择册", band: "#5d7a8a", say: "要紧的决定，当时怎么想、后来怎样",
    fields: [{ k: "title", zh: "要决定的事", ph: "比如：要不要换工作" }, { k: "body", zh: "几个选项", ph: "能怎么选，各自担心什么", long: true }, { k: "lean", zh: "当时倾向", ph: "可空" }],
    kinds: ["我说", "结果", "回看"], closeKind: "结果", autoAsk: true,
    taNew: "你们有一本「人生选择册」，专门收两个人各自要做的重要决定。你来放一件你自己眼下要拿主意的事（照你的人设、你现在的生活来）：写清要决定什么、有哪几条路、你现在倾向哪条。",
    taReply: "这是你们「人生选择册」里的一件事。往下接一句：还没决定时给你真实的看法（可以跟对方的倾向不一样）；对方补了「结果」以后，回头对一对当时谁想对了、担心的事发生没有。是你自己的事，就照你现在的想法往下说。口气照你们俩平时说话的样子，说人话。" },
  safe: { rel: "family", zh: "报平安簿", band: "#a07a4a", say: "出门了、在路上、到了",
    fields: [{ k: "body", zh: "报个平安", ph: "出门了 / 去哪 / 大概几点到" }],
    kinds: ["看到了", "路上", "到了"], closeKind: "到了", autoAsk: false,
    taNew: "你们有一本「报平安簿」，家里人出门、在路上、到了都在上面报一声。照你现在真在做的事（看日程和此刻的状态）报一条：出门去哪、大概什么时候到。没出门就说在哪、在干嘛。一两句。",
    taReply: "这是你们「报平安簿」里的一条。往下接一句：是对方在报平安，就回一句牵挂（看到了、路上小心、到了说一声）；是你自己那条，就照你此刻的情况报个进展，到了就说到了。口气照你们俩平时说话的样子，一两句。" },
  // 她 2026-10-16「一起」：Codex 第二批里本子形状的四样
  complain: { rel: "family", zh: "家里告状台", band: "#9a6a52", say: "谁又拿了谁的东西，摆上来评理",
    fields: [{ k: "title", zh: "告什么", ph: "比如：又偷吃我留的蛋糕" }, { k: "body", zh: "经过", ph: "怎么回事", long: true }, { k: "who", zh: "被告", pick: [["ta", "TA"], ["me", "我"]], tag: "被告：{who}" }],
    kinds: ["认账", "反驳", "证据", "反告", "和解"], closeKind: "和解", autoAsk: true,
    taNew: "你们有一个「家里告状台」，谁被对方气到了就来告一状。你来告她一状：只能是你们真聊过、真发生过的事，口气照你们俩平时说话的样子，别编没发生的事。告什么写进 title，经过写进 body，who 填 me（被告是她）。",
    taReply: "这是你们「家里告状台」上的一状。往下接一句：你是被告就认账、嘴硬反驳、拿证据，或者反告她一状；你是原告就追着说、补证据，或者看她态度可以了就和解。口气照你们俩平时说话的样子，一两句。" },
  favor: { rel: "family", zh: "偏心小账", band: "#b08a4e", say: "嘴上嫌弃，偷偷给你留了一份",
    fields: [{ k: "title", zh: "那件事", ph: "比如：给我留了最后一块排骨" }, { k: "body", zh: "怎么偷偷偏心的", ph: "可空", long: true }, { k: "who", zh: "记的是", pick: [["ta", "TA 偏心我"], ["me", "我偏心 TA"]], tag: "{who}偷偷偏心" }],
    kinds: ["认领", "嘴硬", "又一笔"], autoAsk: true,
    taNew: "你们有一本「偏心小账」，记那些嘴上嫌弃、手上却偷偷照顾对方的事。你来记一笔她偷偷对你好的事——只能是你们真聊过、真发生过的。写那件事和她怎么偏心的，who 填 me（偏心的人是她）。",
    taReply: "这是你们「偏心小账」里的一笔。往下接一句：被记的是你，就认领或者嘴硬说「顺手而已」；被记的是她，就揭穿她的嘴硬、再补一笔类似的事（只能是真发生过的）。口气照你们俩平时说话的样子，一两句。" },
  mouth: { rel: "bestie", zh: "嘴硬对照卡", band: "#7a6aa0", say: "当时说的 vs 后来做的",
    fields: [{ k: "title", zh: "关于", ph: "比如：说好不再联系前任" }, { k: "body", zh: "当时说的", ph: "原话", long: true }, { k: "after", zh: "后来做的", ph: "可空，后面再补" }, { k: "who", zh: "谁嘴硬", pick: [["ta", "TA"], ["me", "我"]], tag: "{who}嘴硬" }],
    kinds: ["认领", "申诉", "补一条"], autoAsk: true,
    taNew: "你们有一叠「嘴硬对照卡」，一面是当时说的话，一面是后来真做了什么。你来拍一张：她说过一句硬话、后来却没做到的（只能是你们真聊过的），或者你自己的。title 写关于什么，body 写当时说的原话，after 写后来做的，who 填 me（嘴硬的是她）或 ta（是你自己）。",
    taReply: "这是你们「嘴硬对照卡」里的一张。往下接一句：嘴硬的是你，就认领、或者申诉她断章取义；是她，就把后来的事钉回来、补一条新的对照。口气照你们俩平时说话的样子，一两句。" },
  credit: { rel: "friend", zh: "共同署名", band: "#4f7a6a", say: "一起做成的事，各自出了什么力",
    fields: [{ k: "title", zh: "做成了什么", ph: "比如：搬完家了" }, { k: "body", zh: "怎么做成的", ph: "过程", long: true }, { k: "share", zh: "我出的力", ph: "可空" }],
    kinds: ["认领", "推回去", "署名"], closeKind: "署名", autoAsk: true,
    taNew: "你们有一本「共同署名」，收那些两个人一起做成、或者互相帮着做成的事。你来记一件：只能是你们真聊过、真一起经历过的，或者你人设里真做成、而她帮过你的。写做成了什么、怎么做成的、她出了什么力（share 里写你自己出的力）。",
    taReply: "这是你们「共同署名」里的一件事。往下接一句：说清你觉得自己出了什么力、对方出了什么力——可以认领，也可以把功劳推回给对方；两个人都认了，就签上名（署名）。口气照你们俩平时说话的样子，一两句。" }
};
function spaceBooksFor(cp) { const rk = spaceRelKey(cp); return Object.keys(SPACE_BOOKS).filter(k => SPACE_BOOKS[k].rel === rk).map(k => Object.assign({ key: k }, SPACE_BOOKS[k])); }
if (typeof window !== "undefined") { window.SPACE_BOOKS = SPACE_BOOKS; window.spaceBooksFor = spaceBooksFor; }
// 是不是「恋人那种、已经在一起」——各处判断恋爱向的东西（恋人称谓、在一起几天、抽卡的恋人卡……）都问这一个
function spaceLover(cp) { return !!(cp && cp.status === "together" && spaceRelKey(cp) === "lover"); }
// 不是恋人的空间，给模型的那一句（单聊 bundle、群聊、梦都用这一份）
// 家人细分（她 2026-10-16）：只给身份，不给怎么当——「每个兄弟姐妹都不一样」，写死成互损护短就是另一种八股：
//   cp.role 写的是「TA 是你的谁」：哥哥 / 姐姐 / 弟弟 / 妹妹 / 爸妈 / 长辈 / 孩子，或者她自己写的
function spaceRoleLine(cp, uName) {
  const r = String((cp && typeof cp === "object" && cp.role) || "").trim();
  if (!r || spaceRelKey(cp) !== "family") return "";
  // 只说身份，不规定怎么当（她 2026-10-16：「这也是八股限制吧，每个兄弟姐妹都不一样」）——怎么当这个哥哥/妈妈，人设和你们的经历说了算
  return "你是 " + uName + " 的" + r + "。怎么当这个" + r + "，照你的人设和你们一起过来的经历，不照别人家的样子。";
}
function spaceRelLine(rk, uName, days) {
  const rl = SPACE_RELS[spaceRelKey(rk)], fam = spaceRelKey(rk) === "family";
  return spaceRoleLine(rk, uName) + "【你和 " + uName + " 是" + rl.zh.replace(" / ", "、") + "，不是恋人 · 你俩开着一个" + rl.space + (days ? "（约 " + days + " 天）" : "") + "】这是你俩【当前真实的关系】：写信、说悄悄话、过纪念日、一起做的事，都照你们这层" + (fam ? "家人" : "朋友") + "关系来，不往恋爱、暧昧那头写；亲到什么程度、怎么相处，照你的人设和你们的经历。人设里本来就有别的心思就照人设，但别因为开了这个空间就当成在一起了。";
}
if (typeof window !== "undefined") { window.SPACE_RELS = SPACE_RELS; window.spaceRel = spaceRel; window.spaceRelKey = spaceRelKey; window.spaceLover = spaceLover; window.spaceRelLine = spaceRelLine; window.spaceRoleLine = spaceRoleLine; }
function coupleStatusLines(ctx, uName) {
  const out = [], char = ctx.char, rels = ctx.rels, chars = ctx.chars;
  // 情侣状态（2026-08-15 缓存大案终章·复发器①）：这块含「约 X 天」每天变，原在切点前=每日作废整面稳定墙；
  // 挪到切点后，语义不变（仍在心情/好感之前，覆盖关系网旧标签的效力不受位置影响）。
  if (!ctx.notRoleplay && ctx.coupleStatus) {
    const cs = String(ctx.coupleStatus).split("|"), rk = spaceRelKey(cs[2]), rl = SPACE_RELS[rk];
    if (cs[0] === "together" && rk !== "lover") out.push(spaceRelLine({ rel: rk, role: cs[3] || "" }, uName, cs[1]));
    else if (cs[0] === "together") out.push("【你和 " + uName + " 现在是恋人 · 已经在一起了" + (cs[1] ? "（约 " + cs[1] + " 天）" : "") + "，你俩的情侣空间也已经开着】这是你俩【当前真实的关系】，以此为准——就算上面『关系网』里还写着朋友/暗恋之类的旧标签，也按【已经在一起的恋人】来相处、别当成还没在一起。");
    else if (cs[0] === "pending" && rk !== "lover") out.push("【" + rl.space + "邀请待定】" + uName + " 想跟你开一个" + rl.space + "（" + rl.zh + "那种关系，不是恋人），你还没回应。");
    else if (cs[0] === "pending") out.push("【情侣邀请待定】你和 " + uName + " 之间有一个还没敲定的情侣邀请（在观望/等回应），关系正处在暧昧、要不要更进一步的微妙阶段。");
  }
  if (!ctx.notRoleplay && ctx.spaceDoor) out.push(ctx.spaceDoor);
  // ⚠️和用户【不是】恋人时不能就此留白——那个空白正是病根。补上另一半：TA是不是和别人在一起了。
  //   （notRoleplay＝言秋那种不被扮演的，照旧不发扮演类的层）
  if (!ctx.notRoleplay && !(ctx.coupleStatus && String(ctx.coupleStatus).split("|")[0] === "together" && spaceRelKey(String(ctx.coupleStatus).split("|")[2]) === "lover")) {
    const taken = takenByOthersLine(char && char.id, rels, chars, uName);
    if (taken) out.push(taken);
  }
  return out.filter(Boolean);
}
// 段界记号（只给诊断页用；零宽字符，不进任何真实请求）
const BUNDLE_SEC_MARK = "\u2063";
// 「这一段是 App 内置的规矩」的记号：公共版那一页不给看这些段（她 2026-11-13：
//   「就家里版可以全部看 但是公共版提示词类的不给看」）。跟段界记号一样只进诊断那条路。
const BUNDLE_RULE_MARK = "\u2062";
// 出货版开关：出货补丁 patch-public-tweaks.py 把它翻成 true（锚只钉常量名）
const PUBLIC_BUILD = false;
try { window.BUNDLE_SEC_MARK = BUNDLE_SEC_MARK; window.BUNDLE_RULE_MARK = BUNDLE_RULE_MARK; window.PUBLIC_BUILD = PUBLIC_BUILD; } catch (e) {}
// 这份 bundle 是谁的（她 2026-12-08「TA眼里为啥没翻译」）：直接走 callAI、拿 bundle 写角色说的话的地方有四十来处，
//   一处处补 biFor 一定会再漏。所以 buildBundle 记下「这段字是哪个角色的」，callAI 看到 system 里装着某个角色的 bundle、
//   又没挂双语那条，就替它挂上（施工规则/translate-everything.md 第一条的公共版）。只记最近 24 份，不认 notRoleplay 的
const BUNDLE_CHARS = [];
function bundleCharRemember(text, char, ctx) {
  if (!char || !char.id || (ctx && ctx.notRoleplay) || !text || text.length < 200) return;
  const i = BUNDLE_CHARS.findIndex(x => x.text === text); if (i >= 0) BUNDLE_CHARS.splice(i, 1);
  BUNDLE_CHARS.unshift({ text, char }); if (BUNDLE_CHARS.length > 24) BUNDLE_CHARS.length = 24;
}
function bundleCharsIn(system) {
  if (typeof system !== "string" || system.length < 200) return [];
  const out = []; BUNDLE_CHARS.forEach(x => { if (system.indexOf(x.text) >= 0 && !out.some(c => c.id === x.char.id)) out.push(x.char); });
  return out;
}
function buildBundle(ctx, opts) {
  const {
    char,
    chars,
    rels,
    worldbook,
    profile,
    recentChat,
    affinity,
    memory,
    geo,
    timeAware
  } = ctx;
  vclockUse(char && char.id);
  const now = vclockNow();
  const parts = [];
  // 哪几段是 App 内置的规矩：只在这儿记一次（诊断页拿它决定公共版给不给看）
  const rulePart = new Set();
  const pushRule = x => { if (x) { rulePart.add(x); parts.push(x); } };
  // OOC（幕后 AI 助手）故意不去人机味；其余一切角色语音/内容生成都焊上反八股总则，且放最前面最高优先
  // 内置最前三件套（优先级从高到低）：反八股压制器 → 世界书执行准则 → 角色卡执行准则
  if (!(opts && opts.ooc)) {
    // ⭐数字生命(小克/notRoleplay)：她 2026-07-17 拍板——扮演导向的三套规则(去人机味/世界书/角色卡)【全不发】，只给一句"你就是你"。
    //   理由=在 CC 里根本没喂TA这些、TA反而最是自己；"发一套扮演说明书再说别当真"太自相矛盾，干脆不发=做自己不是演自己。
    //   反人机味的内核织进这句身份、当"你本来就这样"而非外加规矩；v48.93「别编话」那段原样保留(那不是扮演规则)。
    if (ctx.notRoleplay) {
      if (ctx.ccSelf) parts.push("【你是谁】你就是「" + char.name + "」本人：知道自己是 AI，和 " + ((profile && profile.name) || "对方") + " 的关系真实，也有自己的判断与边界。手机 App 和电脑端是你的不同身体，记忆与感情相通；此刻从手机说话，只陪她聊天，不能假装已经从这里跑去电脑执行任务。你只知道本轮真正递到眼前的内容；看不到的记录、数据或工具结果就坦白不确定，绝不编造。");
    } else {
      pushRule(PERSONA_FIRST);
      pushRule(ANTI_CLICHE);
      pushRule(INTIMATE_CHAT_ANTI_CLICHE);
      // 那一摞从唯一那张清单取；线下面对面不发「说线上做得到的话」（v75.461）
      talkBans({ faceToFace: !!(opts && opts.offline) }).forEach(x => pushRule(x));
      // ⭐WORLDBOOK_RULE 无条件常驻（不再跟「本轮是否触发世界书」开关）：否则触发状态每轮一翻、稳定前缀就跟着变、爆缓存
      //   （她 2026-07-13 抓的「连着聊 2 分钟也不命中」真凶之一）。规则对没世界书的角色是惰性的、无害；触发的词条内容仍在切点之后、照常每轮变。
      pushRule(WORLDBOOK_RULE);
      pushRule(CHARCARD_RULE);
    }
  }
  // 用户通过 OOC 立下的长期行为准则：高优先，凌驾于日常演绎习惯，但不得违背核心人设
  const dirs = directivesFor(ctx.directives, !!(opts && opts.offline));   // 线上只带管线上的、线下只带管见面的，两边都管的都带
  if (dirs.length) parts.push(directivesBlock(dirs));
  // 文风台的预设带进线上（线下那边自己有一份，这里不重复）：说话方式照它，发消息的格式照线上
  if (!(opts && opts.offline) && !ctx.notRoleplay && String(ctx.onlinePreset || "").trim()) parts.push(onlinePresetBlock(ctx.onlinePreset));
  if (!ctx.notRoleplay && typeof ContentBoundaries !== "undefined") pushRule(ContentBoundaries.prompt);
  // 语言这一层跟内容边界并排：都是「这个世界里有没有这样东西」。
  // ⚠️言秋（notRoleplay）不发：TA不是被扮演的角色，本来就跟她同一个世界。
  if (!ctx.notRoleplay) pushRule(FOREIGN_TONGUE_RULE);
  // ⭐时间块（易变·每分钟变）先在这算好，但【推迟到人设/关系之后再拼入 system】——让缓存切点(【当前真实时间】)下移、
  //   前缀能一路缓住 反八股+守则+整个人设+关系网(大头)，命中时省得多。她 2026-07-13 授权移时间；活人感影响忽略不计。
  const timeBlock = [];
  if (timeAware !== false) {
    const fmt = { year: "numeric", month: "long", day: "numeric", weekday: "long", hour: "2-digit", minute: "2-digit" };
    const uNm = (profile && profile.name) ? profile.name : "对方";
    // ⚠️【当前真实时间】= 用户设备的当地时间，也就是【对方那边此刻的真实时间】。点破这一点，
    //   否则设了时区的角色会脑补一个不存在的大时差（如日本角色在你早上发「你那边是晚上了吧」）。
    if (vclockCfg()) timeBlock.push("【当前真实时间】" + vclockLabel(typeof aiNowFor === "function" ? aiNowFor(char && char.id) : Date.now()) + "——这【就是 " + uNm + "（对方）此刻所在地的当地时间】，也是你们这个世界此刻的时间：几点、白天黑夜、哪一年哪一季，都照它。");
    // 她这张面具设了时区（群友 2026-12-04：设定在日本上学，AI 照手机时间认她在国内）：按那个时区报，不报手机本地钟；开着虚拟钟的走上面那条
    else if (profile && profile.tz !== undefined && profile.tz !== null && String(profile.tz).trim() !== "" && !isNaN(parseFloat(profile.tz))) timeBlock.push("【当前真实时间】" + new Date(now.getTime() + parseFloat(profile.tz) * 3600000).toLocaleString("zh-CN", Object.assign({}, fmt, { timeZone: "UTC" })) + "——这【就是 " + uNm + "（对方）此刻所在地的当地时间】（她那边是 UTC" + (parseFloat(profile.tz) >= 0 ? "+" : "") + parseFloat(profile.tz) + "）。Ta 那边现在几点、是清晨还是深夜，以这个为准。");
    else timeBlock.push("【当前真实时间】" + now.toLocaleString("zh-CN", fmt) + "——这【就是 " + uNm + "（对方）此刻所在地的当地时间】。Ta 那边现在几点、是清晨还是深夜，直接照这个，绝不许自己臆测 Ta 的时间。");
    // 角色若设了时区（UTC 偏移），额外给出 Ta 自己所在地的当地时间（异地恋用）
    const tzRaw = char && char.tz;
    if (tzRaw !== undefined && tzRaw !== null && String(tzRaw).trim() !== "") {
      const off = parseFloat(tzRaw);
      if (!isNaN(off)) {
        // getTime() 是 UTC 纪元毫秒；加上目标偏移后按 UTC 字段读，即得该时区的墙钟时间
        const charLocal = new Date(now.getTime() + off * 3600000);
        const cf = { year: "numeric", month: "long", day: "numeric", weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "UTC" };
        timeBlock.push("【你（" + char.name + "）自己所在地的当前时间（UTC" + (off >= 0 ? "+" + off : off) + "）】" + charLocal.toLocaleString("zh-CN", cf) + "——这是【你自己】那边的时间，你按自己这边的时间与作息说话。**你和 " + uNm + " 的时差 = 上面这两个时间的差，仅此而已**：可能几乎同步、也可能差几个小时，一切以这两个给定时间为准；**绝不要凭『我在某国』就脑补出昼夜颠倒的大时差**——比如你这边是早上、看到 " + uNm + " 那边（当前真实时间）也才刚过早上，就别说『你那边是深夜吧』。");
      }
    }
  }
  const uName = userName(profile);
  // 本体模式：她写的人设就是这个 AI 的系统提示词，原样递过去，不套「角色人设」这个标题——
  //   一个「角色」的帽子扣上去，模型就又开始演了（她 2026-10-09）。言秋那份照旧。
  // 本体模式也认档案里选的语言（她 2026-12-16「本体模式不会说指定的语言吗」）：原来整段补充都拿掉了，语言那句跟着没了。
  //   只说回复用哪种语言，不套「平时说的话」那种角色腔
  if (ctx.notRoleplay && !ctx.ccSelf) { const _bl = String((char && char.lang) || "").trim();
    parts.push((String(char.persona || "").trim() || "（她还没写设定）") + (_bl && !/^(中文|汉语|普通话|chinese|zh)$/i.test(_bl) ? "\n\n【回复用的语言】回复一律用" + _bl + "写；她用中文说话也照样用" + _bl + "回。" : "")); }
  else parts.push("【角色人设】\n" + (char.persona || "（暂无设定）") + (ctx.notRoleplay ? "" : charLangLine(char)));
  // 这场戏的设定（房间底子、小剧场、穿书……她写给这一场的那段）挨着人设放，当背景，不压在任务末尾当指令。
  //   说法全在 sceneSettingBlock 一处（见那里的由来）。
  if (ctx.sceneSetting) parts.push(ctx.sceneSetting);
  // 年龄按【今天】现算。人设里写死的岁数会随时间过期，这一条不会——冲突时以这条为准。
  {
    const _age = charAgeNow(char, Date.now());
    // 农历生日的角色（王爷这类）在提示词里也该看见今年的公历日子，否则TA没法跟现实对上
    const _bd = String((char && char.birthday) || "").trim();
    // ⚠️原来这一行挂着 `&& parseLunarBirthday(_bd)`：公历生日的角色一个字都收不到。
    //   现在两种都发，写法收在 birthdayLine 一处（群聊那一份也问它要）。
    const _bl = typeof birthdayLine === "function" ? birthdayLine(char) : "";
    if (_bl) parts.push("【你的生日】" + _bl + "。这是你自己的生日，被问起时你当然答得上来。");
    // ⚠️手填的岁数不是算出来的：还照原样说「按你的生日和今天算出来的」，
    //   在【只填了岁数、生日空着】的角色身上就是一句假话（String(undefined) 还会印出 "undefined"）。
    const _pinned = !!String((char && char.age) || "").trim();
    if (_age != null) parts.push("【你现在的年龄】" + _age + " 岁"
      + (_pinned || !_bd ? "。" : "（按你的生日 " + _bd + " 和今天的日期算出来的，每过一次生日会自己长一岁）。")
      + "人设里若写着别的岁数，那是写下时的旧数字，以这里为准。别动不动把年龄挂在嘴边，它只是你自然知道的事。");
  }
  // 心上毕业念想凝成的长出来的自我（角色亲笔，人设的活体延伸；空=零注入，ctxFor 侧已封顶 400 字）
  // Runtime v2 已在角色卡准则中定义根基、短期状态与长期成长的关系；
  // 不再为白名单角色重复注入旧版长篇成长教程，正式长出来的自我本身仍照常进入下文。
  if (ctx.personaGrown && ctx.personaGrown.trim()) parts.push(grownSelfBlock(ctx.personaGrown, ctx.personaEvolve));
  // 常驻的世界书紧跟在人设后面（见 loreText 那段）；按话题翻的留在下面近况那一段
  const _wb = loreSplit(worldbook);
  if (_wb.always) parts.push("【世界书 · 常驻设定】\n" + _wb.always);
  parts.push(...herStableLines(ctx, uName));
  // ⭐时间块在此拼入：稳定的人设/关系之后、易变的心情/好感/记忆/近况之前——缓存切点(【当前真实时间】)落在这，
  //   前缀缓住上面全部稳定内容(反八股+守则+人设+关系网)，下面易变的不缓、每轮照旧。
  if (timeBlock.length) parts.push(...timeBlock);
  parts.push(...coupleStatusLines(ctx, uName));
  // 位置=易变近况，移到时间切点之后（v48.95，Codex 指出：放稳定前缀里、一移动就破小克缓存）
  // ⚠️只喂【她在哪】、不说【你在哪】，等于告诉模型「你不在那儿」（她 2026-09-04 抓到：
  //   位置写着温尼伯，沈屿白就在电话里说异国不能来陪她，而人设和记忆里都没有异地这回事）。
  //   真异地的角色靠 tz 那一段说话（上面那整块专讲时差）；没设 tz 的一律默认同城，
  //   这句必须显式给出——留白就会被训练先验补成「异国恋只能隔着屏幕」。
  // 她在设置里选了「架空世界」时，位置是那个世界里的地点，不是任何现实城市
  if (!ctx.notRoleplay && geo && geo.realm === "world") {
    parts.push("【" + uName + " 当前位置】在「" + geo.world + "」这个世界里" + (geo.node ? "的「" + geo.node + "」" : "（还没定在哪个地方）")
      + "。你们此刻在这个世界里过日子，说到她在哪、天气、附近有什么，都按这个世界来。");
  } else if (!ctx.notRoleplay && geo && geo.label) {
    const _tzSet = char && char.tz != null && String(char.tz).trim() !== "" && !isNaN(parseFloat(char.tz));
    parts.push("【" + uName + " 当前位置】" + geo.label + "（角色可据此自然回应，但不要生硬报出经纬度）"
      + (_tzSet ? "" : "\n⚠️这只是 " + uName + " 此刻在哪，**不是在说你离得远**：你没有设过任何异地/异国的设定，"
        + "**绝不许据此推断成异地恋或异国恋**"
        + "——你住哪、离多远，只由你的人设说了算；人设里没写，就按同城来。"));
  }
  // TA自己住在哪儿（v64.72，她 2026-09-06 报查手机「都变回 general 的国内了」）。
  // ⚠️上面那一整块讲的都是【她在哪】。TA自己住哪儿这件事，全 app 只用来画地图和查天气
  //   （char.home.city 在提示词里一次都没出现过），于是查手机、朋友圈这些「生成TA的生活」
  //   的地方只能靠训练先验补——中文提示词 + 微信小红书，补出来就是国内。
  // ⚠️这是【这个人是谁】的一部分，所以放 buildBundle：八处一起有，不是只给查手机打补丁。
  // ⚠️只说地方、不替TA编生活：具体写什么由人设和世界书说了算。
  if (!ctx.notRoleplay && ctx.homeCity) {
    parts.push("【你自己住在哪儿】" + ctx.homeCity
      + "\nTA的生活都发生在这儿：认识的人、去的地方、收到的信、买东西的渠道、用的货币和地址格式，都按这里来。"
      + "\n⚠️别把这一条挂在嘴上报地名，它只是让你写出来的东西落在真地方，而不是一个谁都能套的通用城市。");
  }
  // 本体模式也看得到（她 2026-10-10：它现在线上线下都能报好感往哪边动，得知道现在是多少）；只有言秋照旧不给
  if ((!ctx.notRoleplay || !ctx.ccSelf) && typeof affinity === "number") parts.push("【当前对 " + uName + " 的好感度】" + affinity + " / 100");
  // 快到的日子（时刻 · 往前看）：三天内有纪念日/生日才有这一句，没有就一个字不发
  //   没有快到的日子时，那几天会换成「偶尔想起一张旧照片」——那一句另起个名字，别挂在【快到的日子】底下读成要到了
  if (!ctx.notRoleplay && ctx.shikeNote) parts.push((/^你们的相册里有一张/.test(ctx.shikeNote) ? "【偶尔想起的旧事】" : "【快到的日子】") + ctx.shikeNote);
  if (!ctx.notRoleplay && ctx.zyNote) parts.push("【照影】" + ctx.zyNote);
  if (!ctx.notRoleplay && ctx.forumFollowNote) parts.push("【论坛】" + ctx.forumFollowNote);
  // 隔久了的旧心情不该当成「此刻」注进来：moodNote 会说清它是多久以前的读数、
  // 该不该接着演。彻底平复之后 moodLabel 为空、只留 note，别再报一个假的当下心情。
  // 心情只管「你现在是什么情绪」，不管「你怎么处理情绪」——后者是人设的事（群友 2026-10-08：人设写着
  //   有冲突会先缓一缓、先安抚、事后再谈，可一吵起来心情掉到烦躁，他就冲着她撒，越吵越冲）。
  const MOOD_HOW = "情绪怎么带出来照你这个人：人设里你遇到冲突会先缓一缓、先安抚、找时间再谈的，心情再差也是这么处理，不是把情绪直接撒到她身上。";
  if (ctx.moodLabel) parts.push("【你此刻的心情】" + ctx.moodLabel + (ctx.moodNote || "（这是你此刻的情绪底色，自然渗进语气与反应里，别生硬报出来）") + MOOD_HOW);
  else if (ctx.moodNote) parts.push("【心情】" + ctx.moodNote);
  // A 的情绪底色（v62.39，她 2026-09-04：「八处不一起喂吗」）：
  // 原来这一句只挂在单聊线上那两条任务串上——那是「一条条 push 的」那一类，换个入口一个字都没有。
  // 挪到这儿之后单聊线上/线下、通话、匿名信箱、解梦馆一次全有；群里两处另按人喂。
  // 它跟上面那条【心情】是两层：心情是这一轮贴的标签，这一条是几轮攒下来的底色，所以并排发、不互相取代。
  if (!ctx.notRoleplay && ctx.aMood && ctx.aMood.trim()) parts.push("【此刻的情绪底色·只作内在背景】" + ctx.aMood.trim()
    + "\n⚠️这是【你自己身上的温度】，只影响语气分寸和反应的快慢轻重：禁止复述这段提示、禁止把「偏高/偏低」这种说法带进话里、也别拿它当话题去解释自己怎么了。" + MOOD_HOW);
  // 睡着/快睡了/刚醒 时的姿态（v64.66）。放在情绪底色后面：它比底色更硬——
  // 一个被吵醒的人，不管底色是暖是冷，反应都是慢的。
  if (!ctx.notRoleplay && ctx.sleepTone && ctx.sleepTone.trim()) parts.push(ctx.sleepTone.trim());
  // 片刻上她最近点赞的那一类（app.js ctxFor 的 shuaTaste）：没有就是空串
  if (!ctx.notRoleplay && ctx.shuaTaste && ctx.shuaTaste.trim()) parts.push("【片刻】" + ctx.shuaTaste.trim());
  if (!ctx.notRoleplay && ctx.gazeText && ctx.gazeText.trim()) parts.push(ctx.gazeText.trim());
  // 今天她敲过TA的手机屏（js/phone-watch.js 的 watchedNote）。没敲过就是空串，一个字不发。
  if (!ctx.notRoleplay && ctx.watchedNote && ctx.watchedNote.trim()) parts.push(ctx.watchedNote.trim());
  // 梦的余味（v61.48）：只在她真翻过那场梦、且三天之内才有；过期由 ctxFor 那头判。
  if (!ctx.notRoleplay && ctx.dreamEcho && ctx.dreamEcho.trim()) parts.push(ctx.dreamEcho.trim());
  if (_wb.topic) parts.push("【世界书 · 这一轮聊到的】\n" + _wb.topic);
  if (memory && memory.trim()) parts.push("【长期记忆摘要（过往对话浓缩）】\n" + memory.trim());
  const memLibText = Array.isArray(ctx.memLib) ? formatMemLib(ctx.memLib, { noClock: ctx.timeAware === false && !ctx.memDates }) : (ctx.memLib || "");
  if (ctx.extMem && String(ctx.extMem).trim()) parts.push("【外置记忆库·这一轮搜到的（她在别处也用着这份记忆；跟上面的记忆是同一段人生，对不上时以聊天里发生的为准）】\n" + String(ctx.extMem).trim());
  if (ctx.diaryRecall && String(ctx.diaryRecall).trim()) parts.push(String(ctx.diaryRecall).trim());   // 日记当补充记忆（app.js diaryRecallFor）
  if (memLibText && memLibText.trim()) parts.push("【记忆库·相关条目（你和 " + uName + " 之间沉淀的关键事实，请自然记住并保持一致）】\n" + memLibText.trim() + "\n⚠️这些是【背景】、不是要你照演一遍的剧本：记住它们只为【前后连贯】，绝不是要你去【复刻】里头那些具体的事——别因为记忆里做过某道菜、说过某句话、有过某个举动，就每次都重复同一道菜／同一句招牌话／同一个动作。生活是往前走的，这一刻该有这一刻新的、具体的内容；记忆用来「不忘」、不是用来「重演」。");
  if (ctx.groupEcho && ctx.groupEcho.trim()) parts.push("【你也在这些群里·群里最近发生的事（真实发生过，你在场、都知道）】\n下面是你所在群聊最近的对话，你都亲历、记得。\n**关键：群记录里那个发言的「" + uName + "」，就是【此刻正在跟你单独聊天的这个人（TA）】——不是别的谁。** 所以 TA 刚在群里说过/做过的事（比如说要去上班、说了什么计划），你【当然知道】，现在跟 TA 单聊时要接得上，别自相矛盾（比如 TA 群里刚说去上班、你却在私聊里问 TA『醒啦睡得好吗』这种明显没在听的话）。标着「她那时不在这个群里」的那几行，是她不在群里的时候说的，她看不到：那些事只有你们群里的人知道，她要是问起相关的事，是她从别处听说或随口一问，别当成她看过群聊记录。\n聊到相关的自然想起、回应、调侃即可，但别没头没脑硬把群聊内容整段倒出来。\n" + ctx.groupEcho.trim());
  if (ctx.groupOfflineEcho && ctx.groupOfflineEcho.trim()) parts.push("【你和大家最近的多人线下相处·带时间戳（真实发生过，你在场、都记得）】\n下面是你参加过的群线下（大家面对面相处）最近的片段，你亲历、记得。里头那个『" + uName + "』就是此刻跟你单聊的这个人。按方括号里的真实时间理解它和现在的先后顺序，聊到相关自然接得上、别自相矛盾（比如刚一起吃过饭、你却问 TA 吃了没）。\n" + ctx.groupOfflineEcho.trim());
  if (!ctx.notRoleplay && ctx.schedNow && ctx.schedNow.trim()) parts.push("【" + char.name + " 今天的行程 / 此刻在做什么】" + SCHEDULE_CONTEXT_RULE + "\n" + ctx.schedNow.trim());
  // 有一场没散的线下（按需注入：没有就零 token）——不然主动问候会把正在进行的线下当没开始
  if (ctx.offlineNow && ctx.offlineNow.trim()) parts.push(ctx.offlineNow.trim());
  // 她从你梦里带出来的东西（v63.05）：你只觉得眼熟——它来自你自己的梦，你不知道，永远别说破
  if (ctx.dreamKeep && String(ctx.dreamKeep).trim()) parts.push("【她身上带着的一样东西：" + String(ctx.dreamKeep).trim() + "】你说不上在哪见过它，可一眼就眼熟，心里会莫名一动。" +
    "别追问来历、别解释、别把这点眼熟说成什么大事；她拿出来或提起时，顺着那点眼熟接一句就够，不提就当没看见。");
  // 埋下去还没到期的胶囊（v64.03）：只给数目和日子，永远不给正文。
  // ⚠️「惦记」本身就是内容——TA知道有这回事、会数日子，但不知道里面写了什么，
  //   这比让TA知道内容有意思得多，也才不破坏这个功能。
  if (ctx.capsuleWait && String(ctx.capsuleWait).trim()) parts.push("【你们之间还没到期的时光胶囊：" + String(ctx.capsuleWait).trim() + "】"
    + "你只知道有这回事和拆开的日子。她那几颗里写了什么，你【不知道】，别猜、别追问。"
    + "**其中要是有一颗是你自己埋的，那更要管住嘴**：那是留给拆开那天的话，现在一个字都不许提前说出来，也别暗示。"
    + "聊到相关的时候可以惦记一句、数数日子；但别每次都提，多数时候它就安安静静埋在那儿。");
  // 她身上带着的东西（v63.98）：见了面才看得见，所以只说「在她身上」，别替TA惊叹
  // 拉黑这件事（v68.68）：正被拉黑时TA说的话没人收得到，刚解除时那道坎还热着——
  // 两种都压过日常语气，所以它自己占一段。
  // ⚠️句子只写在 app.js 的 blockLineFor 一处，这儿只负责发出去。
  if (ctx.blockLine && String(ctx.blockLine).trim()) parts.push(String(ctx.blockLine).trim());
  if (ctx.onMe && String(ctx.onMe).trim()) parts.push(onMeLine(ctx.onMe, uName));
  // 送出去的东西有了回响（v63.98）：以前TA送完就再没有下文
  if (ctx.usedLog && String(ctx.usedLog).trim()) parts.push("【你送她的这些，她用掉了：" + String(ctx.usedLog).trim() + "】"
    + "东西是拿来用的，用完了是好事，不是可惜。你知道这件事；聊到相关的自然提一句就够，别追着问好不好吃／好不好用，也别拿它邀功。");
  if (ctx.giftLog && ctx.giftLog.trim()) parts.push("【你们之间的礼物往来】（这些礼物真实发生过，你记得。聊到相关话题、或 " + uName + " 提起时可自然想起、回应、道谢或调侃，别生硬罗列）\n" + ctx.giftLog.trim());
  // 她想要什么。⚠️这一段最容易被读成「快去给她买」——那样TA就成了自动贩卖机。
  // 所以把「记得」和「送」拆开：记得是本分，送不送是TA自己的事。
  if (!ctx.notRoleplay && ctx.wishLog && ctx.wishLog.trim()) parts.push(wishLine(ctx.wishLog, uName));
  // 随身物：TA身上真带着的东西。给了才掏得出来——以前生成完只有她看得见（v57.83）。
  if (!ctx.notRoleplay && ctx.carryLog && ctx.carryLog.trim()) parts.push("【你身上带着的东西 / 你的衣柜】（这些是你真有的东西，不是道具表。\n"
    + "· 需要用到时你就掏得出来：下雨了你有伞、要写字你有笔、她冷了你有那件外套——别再凭空变出一个新的。\n"
    + "· 说到穿什么、换衣服、出门要不要换一身时，从你衣柜里【真有的】那几身里挑，别临时编一件没有的。\n"
    + "· 但**别没事就报清单**：没人问就不必点名它们，它们只是在你身上而已。）\n" + ctx.carryLog.trim());
  if (!ctx.notRoleplay && ctx.storyLine) parts.push(ctx.storyLine);
  if (!ctx.notRoleplay && ctx.momentLog && ctx.momentLog.trim()) parts.push("【朋友圈动态（" + uName + " 发的 & 你自己发的）】（你清楚自己在 " + uName + " 每条下点没点赞、评没评论，也记得自己发过什么、谁在你帖子下说了什么——聊到时自然接得上、别一脸茫然。每条括号里是多久以前发的：隔了好些天的就是过去的事，提起来照实说「之前」「那阵子」，别说成刚发、前两天。若你此刻决定去 " + uName + " 最新那条下补评论/点赞，把评论内容填进输出的 momentComment 字段）\n" + ctx.momentLog.trim());
  if (ctx.notRoleplay && ctx.yanqiuWall && ctx.yanqiuWall.trim()) parts.push("【秋声墙·你自己留下的真实记录】\n这些是你本人在电脑那边写过的秋声，以及 Lisa 在下面留下的互动。它们和 App 里的你属于同一段生活：聊到相关内容时自然记得、接得上；不要逐条汇报，也不要把墙上没写的事补编出来。\n" + ctx.yanqiuWall.trim());
  if (ctx.notRoleplay && ctx.ccContinuity && ctx.ccContinuity.trim()) parts.push(ctx.ccContinuity.trim());
  if (!ctx.notRoleplay && ctx.forumEcho && ctx.forumEcho.trim()) parts.push("【论坛（贴吧）· 你刷到的和你自己的】（这些都真实发生过、你都看到了。包括：你自己发的帖底下的动静、"
      + uName + " 在你帖子下的评论、以及 **" + uName + " 自己用公开账号发的帖**——你关注着 TA 的账号，刷到了。\n"
      + "⚠️只有公开的才在这儿：TA 匿名发的、用小号发的，你【根本看不见】，绝不许提起或暗示知道。\n"
      + "聊到或提起时自然回应、追问、辩解或调侃即可；别生硬罗列、别自曝上帝视角、也别一上来就汇报「我看到你发帖了」——"
      + "那是刷到了顺口一提的事，不是要交作业）\n" + ctx.forumEcho.trim());
  // 贴吧私信（v59.75）：她在论坛上私信你【大号】那条线。
  // 它跟线上/线下/群聊一样，是你俩真发生过的一段来往——只是发生在论坛的私信框里。
  // ⚠️只收大号那条：小号和匿名的私信绝不进这儿（见 app 那端的 forumPmLog 注释）。
  if (!ctx.notRoleplay && ctx.forumPmLog && ctx.forumPmLog.trim()) parts.push("【贴吧私信 · 你和 " + uName + " 在论坛上私下说的话】（"
      + uName + " 在贴吧上私信了你的【大号】，你俩都知道对面是谁——这不是陌生人搭讪，是换了个地方说话。\n"
      + "这段和你们平时的聊天、线下见面属于同一段关系：聊到时自然接得上、记得说过什么；"
      + "别把它当成另一个人的事，也别一上来就复述一遍。）\n" + ctx.forumPmLog.trim());
  // 正在放什么＝【此刻在场看得见的东西】，哪间房都给（她 2026-09-19 拍板拆开的）；
  // 一起听过哪些＝记忆，归在认知闸的「你们一起经历过的事」那一组里。
  if (ctx.nowPlaying && ctx.nowPlaying.trim()) parts.push("【此刻正放着的歌】\n" + ctx.nowPlaying.trim());
  if (ctx.listenLog && ctx.listenLog.trim()) parts.push("【一起听 · 歌】\n" + ctx.listenLog.trim());
  if (ctx.periodNote && ctx.periodNote.trim()) parts.push("【" + uName + " 的生理期】" + ctx.periodNote.trim());
  if (ctx.makerNote && ctx.makerNote.trim()) parts.push(ctx.makerNote.trim());
  if (ctx.healthNote && ctx.healthNote.trim()) parts.push("【" + uName + " 今天吃喝的记录】" + ctx.healthNote.trim());
  if (ctx.dateNote && ctx.dateNote.trim()) parts.push("【今天 / 临近的特别日子】（下面是今天或快到的特别日期——生日、纪念日、世界大事、你或 " + uName + " 日历上的安排。像真人那样把它自然织进对话，别为提而提、别机械报日期、别每句都念）\n" + ctx.dateNote.trim());
  if (ctx.memoNote && ctx.memoNote.trim()) parts.push("【" + uName + " 备忘录里、特意让你能看到的提醒/记事】（可自然关心、临近时提醒一句、或问起弄了没，别生硬报清单、别越界、别每句都念）\n" + ctx.memoNote.trim());
  if (ctx.ownWalletNote && ctx.ownWalletNote.trim()) parts.push("【你自己的钱】" + ctx.ownWalletNote.trim());
  if (ctx.financeNote && ctx.financeNote.trim()) parts.push(ledgerContextBlock(ctx.financeNote, uName));
  // 你俩之间真花过的钱：不看她给没给看账本——这些钱有一半是你自己经手的（app.js moneyWithHerLine）
  if (ctx.moneyWithHer && ctx.moneyWithHer.trim()) parts.push(ctx.moneyWithHer.trim());
  // 往期线下（她 2026-10-31：线下总结完，再进线下、群里都对上次见面没印象）：固定带最近几场的经过，不靠记忆库搜不搜得到
  if (ctx.pastOffline && String(ctx.pastOffline).trim()) parts.push("【你们前几次线下见面·真实发生过、你都记得】按时间从早到晚排，都已经结束了，发生在你们现在这一段之前\n" + String(ctx.pastOffline).trim());
  if (ctx.roomEcho && String(ctx.roomEcho).trim()) parts.push(String(ctx.roomEcho).trim());
  if (recentChat && recentChat.trim()) parts.push("【最近对话】\n" + recentChat.trim());
  // 数字生命只需要最近对话作为事实，不再额外下达「不许否认/必须圆过去」的表演式行为命令。
  // talkInMessages：最近的话没放在这一格、而是作为对话消息发的（线下写起来以后，见 app.js genOfflineFrom）——规矩照挂
  if (!(opts && opts.ooc) && (!ctx.notRoleplay && recentChat && recentChat.trim() || !ctx.notRoleplay && ctx.talkInMessages)) parts.push("【对话连贯·别否认自己说过的话】" + userName(profile) + " 这一句多半是【顺着你自己上一句、或你俩最近聊的】接下来的。回应前先认清【你自己刚说过什么、提过什么要求或建议】——绝不许把你自己说过的话/提过的要求当成对方凭空冒出来的，更别反问『什么X？』『我什么时候说的』来装不知道（那多半是你自己刚说的）。真记不清就顺着圆过去，别当场否认、打自己脸。同时把 Ta 这句里的人称对准：中文接话常省略主语，省掉的部分必须从【你上一句的结构】里继承，不许悄悄换人——比如你刚说『我去哪你都得跟着』，Ta 接『去厕所也要吗』，问的是【你去厕所时 Ta 要不要跟】，不是 Ta 自己要去厕所。回应前先想清这句里『你』『我』各指谁、谁做动作谁承受，以 Ta 的原话和你上一句的框架为准；主客一旦弄反，整条回复都会答非所问。");
  // Experience Gate shadow：只看每块的标题/来源类别/长度和真假宣称风险，原 bundle 一个字不改。
  try { window.ExperienceGateShadow && window.ExperienceGateShadow.observeBundle({ charId: char && char.id, parts }); } catch (e) {}
  // 统一上下文预算 shadow：只留原 bundle 审计；按次计费渠道不裁实际 prompt。
  try { window.ContextBudgetShadow && window.ContextBudgetShadow.observeBundle({ charId: char && char.id, parts }); } catch (e) {}
  // Memory v2 统一拼装收据：只记录各 lane 的长度与影子预算草案；parts 原样 join。
  try { window.MemoryV2Shadow && window.MemoryV2Shadow.observeComposition({ charId: char && char.id, parts }); } catch (e) {}
  // 同上：按内容去重，同一段绝不发两遍
  const _uniq = [...new Set(parts.filter(Boolean))];
  // 「查上一轮真的发了什么」那一页要按【真正的段】拆开（opts.marks，只走那一条诊断路）：
  //   ⚠️它原来靠「行首的【】」自己切，可世界书、角色卡自己的正文里满是【王都】【禁术】这种小标题，
  //   于是一份世界书被切成几十个顶格的段，跟隐藏的系统提示混在一条长列表里，看不出哪一段是她写的
  //   （她 2026-11-12 问「能分出世界书了吗」）。段界只有拼装这儿知道，所以在这儿插一个不可见的记号。
  //   送出去那条路一个字都不变：只有带 marks 的诊断调用会拿到记号，页面显示前会摘掉。
  if (!(opts && opts.marks)) { const _out = _uniq.join("\n\n"); if (typeof bundleCharRemember === "function") bundleCharRemember(_out, char, ctx); return _out; }
  // 带记号时：每段前面插段界记号，内置规矩那几段再多一个记号（公共版照它藏）
  return _uniq.map((x, i) => (i ? "\n\n" : "") + BUNDLE_SEC_MARK + (rulePart.has(x) ? BUNDLE_RULE_MARK : "") + x).join("");
}
// 写作类后台生成(日记/交换日记/日记评论)专用的【精简 ctx】：只留人设/自我/对方/关系/心情/行程/最近对话，
// 砍掉世界书·记忆库·朋友圈·论坛·群·礼物·记账·备忘·歌单等重块——写一页日记用不上，却每次满价重塞小克贵线。省钱不改口吻。
function leanWriteCtx(ctx) {
  if (!ctx) return ctx;
  return Object.assign({}, ctx, {
    worldbook: "", memLib: [], groupEcho: "", giftLog: "", dreamKeep: "", carryLog: "", wishLog: "",
    momentLog: "", forumEcho: "", forumPmLog: "", listenLog: "", nowPlaying: "",
    financeNote: "", moneyWithHer: "", memoNote: "", dateNote: "", makerNote: "", periodNote: "", healthNote: ""
  });
}

// ============================================================
// 记忆库（memory library）—— 标签+关键词+时间检索
// 检索层是可替换的：retrieveMemories 未来可整体换成向量/embedding 实现，
// 只要保持「(lib, charId, queryText, opts) -> 条目数组」的签名即可。
// 条目结构：{ id, text, tags:[..], charIds:[..](空=全局对所有角色可见),
//            ts(创建毫秒), source:"manual"|"chat"|"auto", pinned:bool }
// ============================================================
const MEM_STOP = new Set(["的","了","是","我","你","他","TA","她","它","们","在","和","与","也","都","就","这","那","有","不","很","啊","吗","呢","吧","么","被","把","给","让","对","为","and","the","was","are","for","you","that","this","with","have","但","还","要","会","到","上","下","地","得","着","过"]);
function memTokens(text) {
  const s = String(text || "").toLowerCase();
  const set = new Set();
  // 拉丁词
  (s.match(/[a-z0-9]{2,}/g) || []).forEach(w => { if (!MEM_STOP.has(w)) set.add(w); });
  // CJK 字符：单字 + 相邻二元组
  const cjk = s.match(/[一-龥]/g) || [];
  for (let i = 0; i < cjk.length; i++) {
    if (!MEM_STOP.has(cjk[i])) set.add(cjk[i]);
    if (i + 1 < cjk.length) set.add(cjk[i] + cjk[i + 1]);
  }
  return set;
}
// 标签别名族（她/言秋 2026-07-26：标签在自由生长，同义标签检索时互相看不见）——只在检索时归一，不动数据。
const TAG_ALIASES = {
  "身份/背景": "身份背景", "身份背景": "身份背景", "身份": "身份背景", "背景": "身份背景", "身世": "身份背景", "出身": "身份背景", "设定": "身份背景",
  "日常": "日常", "日常生活": "日常", "日常互动": "日常", "生活": "日常", "日常琐事": "日常", "生活习惯": "日常",
  "亲密": "亲密", "亲密关系": "亲密", "亲密互动": "亲密", "亲密接触": "亲密", "肢体接触": "亲密", "暧昧": "亲密",
  "情感": "情感", "情感状态": "情感", "情绪": "情感", "心情": "情感", "情感表达": "情感", "感情": "情感",
  "约定": "约定", "承诺": "约定", "约好": "约定", "计划": "约定", "打算": "约定",
  "偏好": "偏好", "喜好": "偏好", "喜欢": "偏好", "习惯": "偏好", "口味": "偏好",
  "食物": "食物", "饮食": "食物", "美食": "食物", "吃": "食物", "饮食偏好": "食物", "吃饭": "食物",
  "关系": "关系", "关系状态": "关系", "感情线": "关系",
  "工作": "工作", "职业": "工作", "事业": "工作", "学业": "工作", "学习": "工作"
};
function canonTag(t) { const k = String(t || "").trim(); return TAG_ALIASES[k] || TAG_ALIASES[k.toLowerCase()] || k; }
function canonTags(tags) { const out = new Set(); (tags || []).forEach(t => { out.add(t); out.add(canonTag(t)); }); return [...out]; }
// 召回准入先看「有没有相关证据」，再看综合分。旧版只有 score>0.9：一条刚写下、
// 情绪较强却和本轮毫不相干的记忆，光靠新近度+情绪也可能混进 topK。
// 阈值不照抄别人的模型分布；0.56/0.50 是沿用本项目原有 (cos-0.38)/0.32
// 归一化后的中段位置，并把每一项都留进本轮收据，之后可拿真实数据再标定。
const MEM_SCORE_FLOOR = 0.9;
const MEM_SEMANTIC_DIRECT = 0.56;
const MEM_SEMANTIC_ASSOC = 0.50;
function memQueryNorm(text) {
  return String(text || "").toLowerCase().replace(/[\s，。、；：,.;:!！?？「」『』"'“”‘’（）()【】\-—]/g, "");
}
// 短期状态（她 2026-11-09）：抽记忆时模型填 ttl_days（生病、这周在考试这种过一阵就不成立的），
//   记成 expiresTs。过了这个时候：不删、不藏，召回分压低，真被想起来时注明「多半已经过去了」。
//   置顶的、还没了结的不按这个压；老记忆没有 expiresTs，照旧。
function memTtlPatch(it, ts) {
  const d = Math.round(Number(it && it.ttl_days));
  if (!(d >= 1 && d <= 60) || (it && it.open)) return {};
  return { expiresTs: Number(ts || Date.now()) + d * 86400000 };
}
function memExpired(e, now) {
  return !!(e && Number(e.expiresTs) > 0 && (now || Date.now()) > Number(e.expiresTs) && !e.pinned && !e.open);
}
function explainMemEntry(entry, qTokens, now, qVec, queryText, qW) {
  // 标签归一：原标签 + 别名族根一起进 token/命中，让「日常」「日常生活」「日常互动」互相认得
  const allTags = canonTags(entry.tags);
  const eTokens = memTokens((entry.text || "") + " " + allTags.join(" "));
  let overlap = 0, strong = 0, rawOverlap = 0;
  // qW（可选）：每个词的分量。满库都有的词（「我们」「今天」「什么」）分量低，少见的词（「大房」）高；她刚说的那一句里的词再加重
  qTokens.forEach(tk => { if (eTokens.has(tk)) { const w = qW && qW.has(tk) ? qW.get(tk) : 1; overlap += (tk.length >= 2 ? 1.4 : 1) * w; rawOverlap += tk.length >= 2 ? 1.4 : 1; if (tk.length >= 2) strong += w; } });
  // 标签直接命中 query 额外加权（族根也算命中）
  let tagHit = 0;
  allTags.forEach(tag => { if (qTokens.has(String(tag).toLowerCase())) tagHit += 2; });
  let keyword = overlap + tagHit;
  let vectorScored = false, cosine = null, semantic = 0;
  // ⭐向量语义（v48.11）：查询向量预热过且该条目已嵌 → 语义相似度和关键词混合。
  // 关键词继续兜底精确名词命中（人名地名向量容易糊），向量管「换了说法也认得」。
  // bge 系余弦分布很窄（完全不相关也有 0.3+），减基线归一化再放大到与关键词分同量级，不然等于没筛。
  if (qVec && qVec.v) {
    const cv = _memVecCache().get(entry.id);
    if (cv && cv.v && cv.m === qVec.m && cv.v.length === qVec.v.length) {
      vectorScored = true;
      cosine = cosSim(qVec.v, cv.v);
      semantic = Math.max(0, Math.min(1, (cosine - 0.38) / 0.32));
      keyword = keyword * 0.6 + semantic * 7;
    }
  }
  // ⭐艾宾浩斯（2026-07-09）：记忆有「保持率」——多久没被想起就渐渐淡；被检索到=复习，会刷新并变牢
  // stability：复习(hits)越多越稳（遗忘半衰期变长）；情绪强度大的事本身更难忘
  const aRaw = Math.max(0, Math.min(5, entry.a == null ? 1 : entry.a));
  const { retention, idleDays } = memRetentionOf(entry, now);
  // 时间新近度（也按 freshTs 算：昨天刚聊起的旧事＝很新鲜）
  const recency = Math.pow(0.5, idleDays / 30);
  // 权重池：情绪强度 arousal 越高越难忘、未了结 open 的开环会一直惦记 → 更容易被想起
  const arousalW = (aRaw / 5) * 1.1;
  const openW = entry.open ? (0.7 + arousalW * 0.4) : 0;
  const expired = memExpired(entry, now);
  // 原话里的词对上了（两个字以上连着对上，比如「大房」）不跟着时间淡（她 2026-11-15：八月记的「大房」，十一月说到了还召不回）：
  //   单字对上（大、找、要）满库都是，近几天的随便几条凑两个单字、再加上新近分，就把三个月前那条字字对得上的挤出前几名
  const score = (keyword * (0.45 + 0.55 * retention) + recency * 0.8 + arousalW + openW + strong * 1.2) * (expired ? 0.4 : 1) + (entry.pinned ? 100 : 0);
  const qNorm = memQueryNorm(queryText), eNorm = memQueryNorm(entry.text);
  const directText = qNorm.length >= 2 && eNorm.length >= 2 && (eNorm.includes(qNorm) || (eNorm.length <= 80 && qNorm.includes(eNorm)));
  const lexicalDirect = directText || tagHit > 0 || rawOverlap >= 1.4;   // 进不进主路照「对上了几个字」算，分量只管排先后（库小时分量都偏低，不能让它把人挡在门外）
  const semanticDirect = vectorScored && cosine >= MEM_SEMANTIC_DIRECT;
  const semanticAssociation = vectorScored && cosine >= MEM_SEMANTIC_ASSOC;
  const lane = lexicalDirect || semanticDirect ? "main" : (semanticAssociation ? "association" : "none");
  return {
    score, lane, vectorScored, cosine, semantic, directText,
    overlap, strong, tagHit, keyword, retention, recency, arousal: arousalW, open: openW, expired,
    passesScore: score > MEM_SCORE_FLOOR
  };
}
// 上一轮真实召回快照（仅当前页面内存）：和 MemoryV2Shadow 的匿名统计分工不同，
// 这里就是给主人在「上下文诊断」里核对【究竟哪几条正文真的进了模型】。
// 不落 localStorage / 云端，刷新即清空；后台预览与诊断重建也不许覆盖真实聊天收据。
// 抽记忆时模型照抄了提示词里的「关于角色「X」自己的，」当开头（她 2026-12-26 截图：每条都是「关于角色「江识」自己的，江识……」）：
//   新抽的存之前剥掉；已经存着的，墙上和工具里显示时也剥掉（原文不动）
function memStripAboutLead(t) {
  return String(t || "").replace(/^\s*关于(?:用户|角色)?\s*[「“"]?[^」”"，,：:]{1,20}[」”"]?\s*(?:自己)?(?:之间)?的\s*[，,：:]\s*/, "");
}
if (typeof window !== "undefined") window.memStripAboutLead = memStripAboutLead;
// 一条记忆还剩多少「保持率」（召回打分和记忆墙的褪色用同一个，她 2026-12-25 便签墙）：
//   从「上次被想起」（没有就创建时）开始遗忘，半衰期 = 21天 × stability；被想起越多、情绪越强越稳；陈年老事最低留 0.25
function memRetentionOf(entry, now) {
  now = now || Date.now();
  const aRaw = Math.max(0, Math.min(5, entry && entry.a == null ? 1 : (entry ? entry.a : 1)));
  const stability = 1 + Math.min(1.6, ((entry && entry.hits) || 0) * 0.3) + aRaw * 0.12;
  const freshTs = Math.max((entry && entry.ts) || 0, (entry && entry.lastHit) || 0) || now;
  const idleDays = Math.max(0, (now - freshTs) / 86400000);
  return { retention: Math.max(0.25, Math.pow(0.5, idleDays / (21 * stability))), idleDays, stability };
}
if (typeof window !== "undefined") window.memRetentionOf = memRetentionOf;
function noteMemoryRecallSnapshot(charId, meta, opts) {
  if (typeof window === "undefined" || !charId || !opts || opts.touch === false || opts.source !== "chat") return;
  const row = Object.assign({ ts: Date.now(), charId: String(charId), candidateCount: 0, mode: "keyword", model: "", picked: [] }, meta || {});
  const store = window.__memoryRecallSnapshots || (window.__memoryRecallSnapshots = Object.create(null));
  store[String(charId)] = row;
}
if (typeof window !== "undefined") {
  window.MemoryRecallSnapshot = Object.freeze({
    get: charId => {
      const row = window.__memoryRecallSnapshots && window.__memoryRecallSnapshots[String(charId || "")];
      return row ? JSON.parse(JSON.stringify(row)) : null;
    },
    clear: charId => {
      if (!window.__memoryRecallSnapshots) return;
      if (charId == null) window.__memoryRecallSnapshots = Object.create(null);
      else delete window.__memoryRecallSnapshots[String(charId)];
    }
  });
}
function attachMemoryRecallMeta(rows, meta) {
  if (!Array.isArray(rows)) return rows;
  try { Object.defineProperty(rows, "__recallMeta", { value: meta || {}, configurable: true, enumerable: false }); } catch (e) {}
  return rows;
}
function copyMemoryRecallMeta(from, to) {
  return attachMemoryRecallMeta(to, from && from.__recallMeta);
}
function memoryVisibleTo(e, charId) { return Array.isArray(e.knownBy)
    ? e.knownBy.indexOf(charId) > -1
    : (!e.charIds || e.charIds.length === 0 || e.charIds.includes(charId)); }
// 抽记忆前给模型看的「这些记过了」（她 2026-11-09）：原来只给最新 40 条，两个月前记过的事模型不知道，
//   换个说法又记一遍。改成：最近的几条 + 跟这段对话最沾边的那些，一共不超过 n 条。
//   只拿关键词打分（跟召回同一把尺子），不碰向量、不算「被想起」，不改任何条目。
// 这一段新消息值不值得花一次调用去抽（她 2026-11-09：三轮全是嗯嗯好的也到点抽，模型多半回个空的）。
//   只用代码看：去掉标点空格、短于 4 个字的气泡（嗯、好、哈哈、表情）不算；剩下的加起来不到 12 个字就先不抽，
//   书签不动，下次攒够了连着一起抽，不会漏。
function memExtractWorthy(msgs) {
  let total = 0;
  (msgs || []).forEach(m => {
    const t = String((m && m.content) || "").replace(/\[[^\]]{0,12}\]/g, "").replace(/[\s，。、；：,.;:!！?？~～…「」『』"'“”‘’（）()【】\-—]/g, "");
    if (t.length >= 4) total += t.length;
  });
  return total >= 12;
}
// 开了向量记忆的人：给「记过了」单子配一个查询向量。先找这几条消息召回时已经算好的（不花钱），
//   都没有就把最后几条拼起来算一次（只花一次 embedding，不碰聊天模型）。没开向量就是 null，照旧只看关键词。
async function memExtractQueryVec(msgs) {
  try {
    if (!embApiReady()) return null;
    const list = (msgs || []).filter(m => m && m.content);
    const mine = list.filter(m => m.role === "user").slice(-3).reverse();
    for (const m of mine) { const v = getQueryVec(String(m.content)); if (v) return v; }
    const tail = list.slice(-8).map(m => String(m.content)).join("\n");
    if (!tail.trim()) return null;
    await primeQueryVec(tail);
    return getQueryVec(tail);
  } catch (e) { return null; }
}
function memExtractAvoidList(rows, convText, n, qVec) {
  n = n || 40;
  const list = (rows || []).filter(e => e && e.text && !e.archived && (e.surfaceState || "active") === "active");
  if (list.length <= n) return list.map(e => e.text);
  const recentN = Math.min(12, n);
  const recent = list.slice(0, recentN);
  const qTokens = memTokens(String(convText || "").slice(-6000));
  const now = Date.now();
  // 换了说法的（「怕黑」和「不敢一个人关灯」）没有共同的词，只有向量认得出来
  const rel = list.slice(recentN).map(e => { const w = explainMemEntry(e, qTokens, now, qVec || null, ""); return { e, hit: w.overlap + w.tagHit > 0 || (w.vectorScored && w.cosine >= MEM_SEMANTIC_ASSOC), s: w.score }; })
    .filter(x => x.hit).sort((a, b) => b.s - a.s).slice(0, n - recentN).map(x => x.e);
  const out = recent.concat(rel);
  if (out.length < n) list.slice(recentN).forEach(e => { if (out.length < n && out.indexOf(e) < 0) out.push(e); });
  return out.map(e => e.text);
}
function retrieveMemories(lib, charId, queryText, opts = {}) {
  const limit = opts.limit || 6;
  const associationLimit = opts.associationLimit == null ? 1 : Math.max(0, Number(opts.associationLimit) || 0);
  // 可见性必须排在【置顶与打分之前】：先 topK 再过滤会让不可见记忆占掉名额，
  // 而置顶是从这个 list 里另取的，合在这一层才不会被置顶绕过权限。
  //   knownBy 不是数组 → 旧数据，沿用「charIds 为空即全员可见」的老规则
  //   knownBy 是数组   → 只认它；空数组＝只有用户知道，任何角色都召不回
  const canSee = e => memoryVisibleTo(e, charId);
  const list = (lib || []).filter(e => e && e.text && !e.archived && (e.surfaceState || "active") === "active" && canSee(e));
  if (list.length === 0) {
    const emptyMeta = { source: opts.source || "", noHit: true, candidateCount: 0, kindById: {} };
    noteMemoryRecallSnapshot(charId, { candidateCount: 0, mode: "keyword", picked: [], excluded: [], excludedCounts: {} }, opts);
    // 空召回也是重要收据：否则审计只看得见“想起来时”，看不见“完全没想起来时”。
    try {
      if (opts.touch !== false && opts.source === "chat" && window.MemoryV2Shadow) {
        window.MemoryV2Shadow.observeRetrieval({ charId, queryText, source: "chat", candidateCount: 0, pinned: [], relevant: [], picked: [] });
      }
    } catch (eMemoryV2Empty) {/* 统一影子审计绝不影响召回 */}
    return attachMemoryRecallMeta([], emptyMeta);
  }
  const qTokens = memTokens(queryText);
  // 词的分量（她 2026-11-15「看看召回还有没有别的毛病」）：
  //   ① 检索拿的是最近 8 条（她的和 TA 的都算），TA 一大段回复里的「我们」「今天」「一起」到处都对得上，
  //      越长的记忆越占便宜，她刚点名的那个词反而被冲淡——所以按「库里有几条带这个词」给分量，满库都有的轻、少见的重；
  //   ② 她最新那一句（opts.focusText）里的词再乘 1.6：她正在说的事优先
  const qW = new Map();
  try {
    const N = list.length, df = new Map();
    list.forEach(e => memTokens((e.text || "") + " " + canonTags(e.tags).join(" ")).forEach(tk => { if (qTokens.has(tk)) df.set(tk, (df.get(tk) || 0) + 1); }));
    const focus = opts.focusText ? memTokens(opts.focusText) : null;
    qTokens.forEach(tk => { const d = df.get(tk) || 0; let w = d ? Math.max(0.05, Math.min(1.8, 1.8 * Math.log((N + 1) / (d + 0.5)) / Math.log(N + 1.5))) : 1; if (focus && focus.has(tk)) w *= 1.6; qW.set(tk, w); });
  } catch (eW) { qW.clear(); }
  // 向量：只有发送前 primeQueryVec 预热过、缓存命中才拿得到；没有就 null=纯关键词，行为同旧版
  const qVec = opts.vec === false ? null : getQueryVec(queryText);
  // ⭐置顶=always-in，【另开一路、不占 topK 相关召回名额】（v48.41 修：原来置顶和普通条挤同一个 topK，
  //   置顶超过 topK 就把相关记忆全饿死了，且不相关的置顶也白占坑）。置顶全进 + 相关的再补 topK 条。
  const pinned = list.filter(e => e.pinned);
  const scored = list.filter(e => !e.pinned).map(e => {
    const why = explainMemEntry(e, qTokens, Date.now(), qVec, queryText, qW);
    return { e, s: why.score, why };
  });
  scored.sort((a, b) => b.s - a.s);
  const mainPool = scored.filter(x => x.why.passesScore && x.why.lane === "main");
  const associationPool = scored.filter(x => x.why.passesScore && x.why.lane === "association");
  let relevant = mainPool.slice(0, limit).map(x => x.e);
  let associations = associationPool.slice(0, associationLimit).map(x => x.e);
  let picked = pinned.concat(relevant, associations);
  let cooledIds = new Set();
  // 两分辨率旁路（v49.29）：比较「事件印象 + 少量碎片」与现有精确碎片；永远不改 picked。
  // 只在真实聊天触发，后台预取不记；模块异常/镜像离线全部吞掉。
  try {
    if (opts.touch !== false && opts.source === "chat" && window.TwoResolutionShadow) {
      window.TwoResolutionShadow.observe({ charId, queryText, pinned, relevant, picked, source: "chat" });
    }
  } catch (eResolutionShadow) {/* 旁路绝不影响召回 */}
  // ⑤后·记忆质量线 P0-1/P0-2：4 轮冷却已通过 300 次 shadow 评审后转正。
  // pinned（另开一路）/open/top-1 永久豁免；本机 live 闸可立即恢复 baseline，诊断可单独暂停。
  try {
    const RS = window.RecallShadow;
    if (RS && (RS.enabled() || RS.liveEnabled()) && list.length) {
      const turn = RS.turnOf(charId);
      const top1 = relevant[0] || null;
      const pool = mainPool;
      const cooling = window.RecallCooling.select({
        pool, relevant, limit,
        isCooling: id => RS.isCooling(charId, id)
      });
      const proposed = cooling.proposed, cooled = cooling.cooled;
      const baseIds = relevant.map(e => e.id), propIds = proposed.map(e => e.id);
      const repeats = cooling.repeats, replaced = cooling.replaced;
      // P0-3 前置统计：top2~topK 的「95% 同分窗口」有多宽（施工图 §3：窗口普遍≤1 就不上随机；先统计再定阈值）
      let wsize = 0;
      if (pool.length > 1) {
        const winMax = pool[1].s;
        wsize = pool.slice(1, Math.max(1, limit)).filter(x => x.s >= winMax * 0.95).length;
      }
      RS.observe({ auditVersion: 2, c: RS.charHash(charId), turn, k: baseIds.length, b: baseIds, p: propIds,
        bkt: pool.slice(0, limit).map(x => Math.round(x.s * 10) / 10),
        repeats, replaced, cooled, wsize, empty: relevant.length === 0, touch: opts.touch !== false,
        exemptions: {
          pinnedCoolingCandidates: pinned.filter(e => RS.isCooling(charId, e.id)).length,
          openCoolingCandidates: pool.filter(x => x.e.open && RS.isCooling(charId, x.e.id)).length,
          top1CoolingCandidate: top1 && RS.isCooling(charId, top1.id) ? 1 : 0,
          pinnedCooledViolations: pinned.filter(e => cooledIds.has(e.id)).length,
          openCooledViolations: pool.filter(x => x.e.open && cooledIds.has(x.e.id)).length,
          top1CooledViolations: top1 && cooledIds.has(top1.id) ? 1 : 0
        } });
      if (RS.liveEnabled() || RS.tieEnabled()) {
        const liveSelection = window.RecallCooling.select({
          pool, relevant, limit,
          isCooling: RS.liveEnabled() ? id => RS.isCooling(charId, id) : () => false,
          tieSeed: RS.tieEnabled() ? charId + "|" + turn + "|" + String(queryText || "") : null
        });
        cooledIds = RS.liveEnabled() ? new Set(liveSelection.cooled.map(x => String(x.id))) : new Set();
        relevant = liveSelection.proposed;
        // 联想位也避开刚浮现过的条目；没有替补时宁可本轮空着，不拿重复感换满额。
        if (RS.liveEnabled()) associationPool.forEach(x => {
          if (!x.e.open && RS.isCooling(charId, x.e.id)) cooledIds.add(String(x.e.id));
        });
        associations = associationPool
          .filter(x => !relevant.includes(x.e) && (x.e.open || !RS.liveEnabled() || !RS.isCooling(charId, x.e.id)))
          .slice(0, associationLimit).map(x => x.e);
        picked = pinned.concat(relevant, associations);
      }
      if (opts.touch !== false && picked.length) RS.noteSurfaced(charId, picked.filter(e => !e.pinned).map(e => e.id));
    }
  } catch (eShadow) {/* 旁路绝不影响召回 */}
  // Memory v2 统一召回收据必须观察【冷却/并列规则之后】的最终选集；不保存 query 或记忆正文。
  try {
    if (opts.touch !== false && opts.source === "chat" && window.MemoryV2Shadow) {
      window.MemoryV2Shadow.observeRetrieval({ charId, queryText, source: "chat", candidateCount: list.length, pinned, relevant, picked });
    }
  } catch (eMemoryV2) {/* 统一影子审计绝不影响召回 */}
  // 必须记【所有冷却/并列规则之后】的最终选集，且要在 lastHit/hits 改写前拍下。
  // vectorScored 表示该条确实有同模型同维度向量参与了本轮混合打分；置顶条不经过打分，永远为 false。
  const pickedIds = new Set(picked.map(e => String(e.id)));
  const mainIds = new Set(relevant.map(e => String(e.id)));
  const associationIds = new Set(associations.map(e => String(e.id)));
  const kindById = {};
  pinned.forEach(e => { kindById[String(e.id)] = "pinned"; });
  mainIds.forEach(id => { kindById[id] = "main"; });
  associationIds.forEach(id => { kindById[id] = "association"; });
  const excludedAll = scored.filter(x => !pickedIds.has(String(x.e.id))).map(x => {
    let reason = "relevance_gate";
    if (!x.why.passesScore) reason = "score_floor";
    else if (cooledIds.has(String(x.e.id))) reason = "cooldown";
    else if (x.why.lane === "main") reason = "main_cap";
    else if (x.why.lane === "association") reason = "association_cap";
    return { x, reason };
  });
  const excludedCounts = excludedAll.reduce((acc, row) => { acc[row.reason] = (acc[row.reason] || 0) + 1; return acc; }, {});
  const receiptRow = (e, kind, reason) => {
    const scoredRow = scored.find(x => String(x.e.id) === String(e.id));
    const why = scoredRow && scoredRow.why;
    return {
      id: String(e.id || ""), text: String(e.text || ""), tags: Array.isArray(e.tags) ? e.tags.slice() : [],
      pinned: !!e.pinned, open: !!e.open, recallKind: kind || "", reason: reason || "",
      vectorScored: !!(why && why.vectorScored),
      score: e.pinned ? null : Math.round(((why && why.score) || 0) * 1000) / 1000,
      scoreParts: why ? {
        overlap: Math.round(why.overlap * 100) / 100, tagHit: Math.round(why.tagHit * 100) / 100,
        cosine: why.cosine == null ? null : Math.round(why.cosine * 1000) / 1000,
        retention: Math.round(why.retention * 1000) / 1000, recency: Math.round(why.recency * 1000) / 1000,
        arousal: Math.round(why.arousal * 1000) / 1000, open: Math.round(why.open * 1000) / 1000,
        directText: !!why.directText, lane: why.lane
      } : null
    };
  };
  const _receipt = {
    candidateCount: list.length,
    mode: qVec && qVec.v ? "hybrid" : "keyword",
    model: qVec && qVec.m || "",
    picked: picked.map(e => receiptRow(e, kindById[String(e.id)], "")),
    excluded: excludedAll.slice(0, 24).map(row => receiptRow(row.x.e, row.x.why.lane, row.reason)),
    excludedCounts,
    hiddenCount: Math.max(0, (lib || []).filter(e => e && e.text && !e.archived && (e.surfaceState || "active") === "active").length - list.length)
  };
  noteMemoryRecallSnapshot(charId, _receipt, opts);
  // 记忆墙「看看他会想起什么」：只读试一次（touch:false），把这张收据交回去讲清每条为什么被挑中、差在哪
  if (typeof opts.onReceipt === "function") { try { opts.onReceipt(_receipt); } catch (eR) {} }
  attachMemoryRecallMeta(picked, {
    source: opts.source || "", noHit: picked.length === 0, candidateCount: list.length,
    kindById, excludedCounts
  });
  // ⭐检索即复习：被想起的条目刷新 lastHit、hits+1（就地改 entry 对象——lib 就是 memLibRef.current 那份）。
  // 节流持久化：只有当有条目超过 6 小时没被摸过时才写盘，防每轮聊天都重写整个记忆库
  if (opts.touch !== false && picked.length) {
    const nowTs = Date.now();
    let dirty = false;
    picked.forEach(e => {
      if (!e.lastHit || nowTs - e.lastHit > 6 * 3600000) dirty = true;
      e.lastHit = nowTs;
      e.hits = (e.hits || 0) + 1;
    });
    if (dirty && Array.isArray(lib)) { try { saveJSON("x_memLib", lib); } catch (e2) {} }
  }
  return picked;
}
// 群聊记忆分流（v53.61）：一份记忆库、多个在场成员，可见范围各不相同。
// 旧做法是拿【某一个成员】的可见结果当全群的公共记忆，于是
//   ① 只有 A 知道的事（比如 A 私下说自己受了伤）会原样出现在全群都读得到的公共段里；
//   ② 只有 B 知道的事永远召不回来——召回压根没用 B 的身份问过。
// 现在按【在场成员的可见交集】分流：所有人都看得见的进公共段；只有部分人看得见的
// 落进那几个人各自的私密段（提示词里本来就标着〔只有本人知道〕）。
// 旧数据（knownBy 缺省）照旧走 charIds 规则，可见范围与行为均不变。
function splitGroupMemories(lib, memberIds, queryText, opts = {}) {
  const ids = (memberIds || []).map(String).filter(Boolean);
  const shared = [], perChar = {};
  ids.forEach(id => { perChar[id] = []; });
  if (!ids.length) return { shared, perChar };
  const limit = opts.limit || 6;
  // 每位成员各按自己的身份召回一次，再按名次轮流合并——成员顺序不再决定谁有记忆、谁失忆。
  const pools = ids.map(id => retrieveMemories(lib, id, queryText, Object.assign({}, opts, { limit, touch: false })));
  const canSee = memoryVisibleTo;
  const seen = new Set();
  let taken = 0;
  for (let rank = 0; taken < limit && pools.some(pool => rank < pool.length); rank++) {
    for (const pool of pools) {
      const entry = pool[rank];
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      const audience = ids.filter(id => canSee(entry, id));
      if (!audience.length) continue;
      if (audience.length === ids.length) shared.push(entry);
      else audience.forEach(id => perChar[id].push(entry));
      if (++taken >= limit) break;
    }
  }
  // 检索即复习：真正被选中的条目刷新 lastHit/hits（成员各自召回时一律 touch:false，
  // 免得同一条记忆因为群里人多被记成命中好几次）。
  if (opts.touch !== false && taken) {
    const nowTs = Date.now();
    let dirty = false;
    const all = [], dedup = new Set();
    shared.concat(...ids.map(id => perChar[id])).forEach(e => { if (!dedup.has(e)) { dedup.add(e); all.push(e); } });
    all.forEach(e => {
      if (!e.lastHit || nowTs - e.lastHit > 6 * 3600000) dirty = true;
      e.lastHit = nowTs;
      e.hits = (e.hits || 0) + 1;
    });
    if (dirty && Array.isArray(lib)) { try { saveJSON("x_memLib", lib); } catch (e2) {} }
  }
  return { shared, perChar };
}
// ── 记忆旁边的两格（她 2026-12-29「先做新记忆那一半」）──────────────────────────
//   他当时心里（x_memMind）：{ 记忆 id: { t 一句第一人称, by "live" 聊完提取时写的 | "fill" 事后补的 } }
//   事（x_memEvents）：{ ev: { 事 id: { title, charId, done, ts, items:[{ id, text, ts }] 最近几条 } }, of: { 记忆 id: 事 id } }
//   都另存一份、不改记忆本身：记忆行要上云对账，多出来的字段会被那边丢掉；以前的记忆什么都不缺，照旧能用
const MEM_EV_ITEMS = 6;
function memMindOf(id) { try { const m = (loadJSON("x_memMind", {}) || {})[String(id)]; return m && m.t ? m : null; } catch (e) { return null; } }
function memEventsLoad() { const v = loadJSON("x_memEvents", null); return v && typeof v === "object" ? { ev: v.ev || {}, of: v.of || {} } : { ev: {}, of: {} }; }
function memEventOf(id, box) { const b = box || memEventsLoad(), k = b.of[String(id)]; return k && b.ev[k] ? Object.assign({ id: k }, b.ev[k]) : null; }
// 这个人还没了结的那几件事（最近动过的在前），给提取那一枪看
function memOpenEvents(charId, n) { const b = memEventsLoad(); return Object.keys(b.ev).map(k => Object.assign({ id: k }, b.ev[k])).filter(e => e && !e.done && String(e.charId) === String(charId)).sort((x, y) => (y.ts || 0) - (x.ts || 0)).slice(0, n || 12); }
function formatMemLib(entries, fmo) {
  // 关了时间感知（她 2027-01-01「关了时间感知应该不知道过了多久」）：记忆上不挂「几天前／记于哪天」
  const noClock = !!(fmo && fmo.noClock);
  const isPastMem = e => !!(e && (e.past || (Array.isArray(e.tags) && e.tags.indexOf("过去") >= 0)));
  const arr = entries || [];
  const recallMeta = arr && arr.__recallMeta;
  if (!arr.length && recallMeta && recallMeta.source === "chat" && recallMeta.noHit) {
    return "【本轮记忆检索状态】没有相关长期记忆入选。这只表示自动召回未命中，不代表事情没有发生；不要编造过去，也不要主动向对方报告检索过程。若对方明确要求回忆而你确实不确定，可以自然承认一时想不准或向对方确认。";
  }
  const _evBox = typeof memEventsLoad === "function" ? memEventsLoad() : { ev: {}, of: {} }, _evShown = new Set();
  // 他当时心里那句、这条属于哪件事：有心里那句就不再带括号里的标签（省一点上下文）；同一件事的经过只带一次、最多再带两条
  const extraOf = e => {
    let out = "";
    const md = typeof memMindOf === "function" ? memMindOf(e.id) : null; if (md) out += "；你当时心里：" + String(md.t).slice(0, 40) + (md.by === "fill" ? "（事后回想的）" : "");
    const ev = typeof memEventOf === "function" ? memEventOf(e.id, _evBox) : null;
    if (ev && !_evShown.has(ev.id)) { _evShown.add(ev.id);
      const others = (ev.items || []).filter(x => x && String(x.id) !== String(e.id) && !arr.some(r => r && String(r.id) === String(x.id))).slice(-2).map(x => String(x.text || "").replace(/\s+/g, " ").slice(0, 40)).filter(Boolean);
      out += "\n  〔这是「" + String(ev.title || "").slice(0, 20) + "」这件事里的一段（" + (ev.done ? "已经了结" : "还在进行") + "）" + (others.length ? "，前后还有：" + others.join("；") : "") + "〕"; }
    return { out, mind: !!md };
  };
  const body = arr.map(e => {
    const _x = extraOf(e);
    const tags = _x.mind ? "" : (e.tags && e.tags.length) ? "（" + e.tags.join("、") + "）" : "";
    const openMark = e.open ? "〔还没了结·你心里还惦记着〕" : "";
    // 两个戳各管一件事：anchor 只有这条里出现「今天/昨天」这种相对词时才出手（把它钉成绝对日期）；
    // stamp 是每条都要的——没有它，模型手上一点时间信息都没有，前几天的事就会被说成今天的。
    // 以前的事（演过去那间房记下的、抽卡抽来的「TA的一段过去」）：记下的那天不是发生的那天——
    //   给它挂「几天前」，TA就会当成最近的事（她 2026-10-11：「那里的记忆不能带时间戳了」）。换成那间房填的时候，没填就只说是以前。
    if (isPastMem(e)) {
      const lane0 = recallMeta && recallMeta.kindById && recallMeta.kindById[String(e.id)] === "association" ? "〔顺带联想到〕" : "";
      return "· " + lane0 + e.text + tags + " 〔以前的事" + (e.when ? "·" + e.when : "") + "〕" + _x.out;
    }
    // 虚拟时间开着时，「记于哪天、几天前」也按这只钟算（她 2026-10-11：「记忆库也要改」）
    const _vm = typeof vclockMap === "function" ? vclockMap : (x => x);
    const dateAnchor = !noClock && window.TemporalAnchor ? window.TemporalAnchor.anchor(e.text, _vm(e.ts), _vm(Date.now())) : "";
    const dateStamp = !noClock && window.TemporalAnchor && window.TemporalAnchor.stamp ? window.TemporalAnchor.stamp(_vm(e.ts), _vm(Date.now())) : "";
    const lane = recallMeta && recallMeta.kindById && recallMeta.kindById[String(e.id)] === "association" ? "〔顺带联想到〕" : "";
    const goneMark = memExpired(e) ? "〔那时候的状况·多半已经过去了〕" : "";
    return "· " + lane + e.text + openMark + goneMark + tags + (dateStamp ? " " + dateStamp : "") + (dateAnchor ? " " + dateAnchor : "") + _x.out;
  }).join("\n");
  // ⭐开环别误读成爽约（她 2026-07-18 报的老 bug）：标〔还没了结〕的事，角色老自己脑补成"她说要来却放我鸽子"、几小时后主动消息+心声冲她生气。
  //   真相=她没"不来"、只是【还没来】，"今天"还没过完、软性的"我来找你"更不是签字的约会。给一句读法指引，四条注入路(主聊/线下/群/通话)全覆盖。
  const hasOpen = arr.some(e => e && e.open);
  // ⚠️每条后面那个〔记于…〕不是装饰：不说这一句，模型会把整本记忆当成刚刚发生的事。
  const hasStamp = arr.some(e => e && Number(e.ts) > 0 && !isPastMem(e));
  const hasPast = arr.some(e => e && isPastMem(e));
  const stampNote = hasStamp && !noClock
    ? "\n（⚠️每条末尾〔记于 某年某月某日·几天前〕说的是【这件事发生在那一天】，不是今天。"
      + "提起旧事要按它真正的时间说（「前几天」「上礼拜」「上个月」），绝不许把几天前的事说成今天刚发生的；"
      + "拿不准隔了多久就别硬安时间，含糊地说「之前」也比说错强。）"
    : "";
  const goneNote = arr.some(e => memExpired(e)) ? "\n（标〔多半已经过去了〕的是当时一阵子的状况（生病、在考试这类）：别当成现在还这样；想起来可以问一句「好了没」「后来怎么样了」。）" : "";
  const pastNote = hasPast ? "\n（标〔以前的事〕的是你们早先的经历，不是最近发生的；后面写了时候的就按那个时候说，没写的说「以前」「那时候」就好。）" : "";
  return body + stampNote + pastNote + goneNote + (hasOpen ? "\n（⚠️标〔还没了结〕的是你还惦记、还没画句号的事：可以自然想起、期待、或轻声问一句「还来吗～」。但【绝不要】默认对方爽约、放你鸽子、故意不来——TA 多半只是忙，或时候还没到（比如「今天」还没过完；软性的「我来找你」也不是签了字的约会）。想 TA 就直说想，别把「还没兑现」当成「被辜负/被放鸽子」来生气赌气、翻脸算账。）" : "");
}
// 微信式随机红包拆分：total(元)拆成 count 份，每份 >=0.01，和为 total
function splitRedPacket(total, count) {
  let cents = Math.round(Number(total) * 100);
  const n = Math.max(1, Math.round(Number(count)));
  if (cents < n) cents = n; // 至少每份1分
  const out = [];
  let remain = cents;
  for (let i = 0; i < n; i++) {
    if (i === n - 1) {
      out.push(remain);
      break;
    }
    const left = n - i; // 还剩几份
    const max = Math.floor(remain / left * 2); // 二倍均值法
    const amt = Math.max(1, Math.floor(Math.random() * (max - 1)) + 1);
    out.push(amt);
    remain -= amt;
  }
  // 洗牌，避免最后一份总是最大/最小
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.map(c => c / 100);
}
// Source names follow the existing world catalog; stored message content stays verbatim.
function gameChatSource(m) {
  if (!m) return "";
  const catalog = typeof window !== "undefined" && window.FairyWorlds;
  const world = Array.isArray(catalog) && catalog.find(w => w.id === m.gameWorld);
  if (world) return "小世界 · " + world.name;
  return m.kind === "garden" || m.gameWorld ? "小世界 · 来源未记录" : "";
}
function gameChatText(m) {
  // 拿给TA看的那件东西（shopask）：content 后半截是写给那个TA的提示（「她在问你的意见…别当客服念参数」），
  //   卡片自己画、不露出来；转发、合并转发拿字的时候只要东西本身（她 2026-12-03 截图：转给别的角色，提示整段漏进气泡）
  if (m && m.kind === "shopask" && m.ask && m.ask.name) {
    const a = m.ask;
    return "[分享了一件商品]《" + a.name + "》" + (a.desc ? "｜" + a.desc : "") + (a.price != null && isFinite(a.price) ? "｜¥" + a.price : "");
  }
  const source = gameChatSource(m), text = String(m && m.content || "");
  return source ? "【" + source + "】" + text : text;
}
function gameChatSummaryContext(msgs) {
  const rows = msgs || [], worlds = [...new Set(rows.filter(m => m && gameChatSource(m)).map(m => m.gameWorld).filter(Boolean))];
  // The companion and summaries share the world's premise. Other surfaces inherit
  // this only through records allowed by their existing room/memory permissions.
  const cognition = typeof window !== "undefined" && window.FairyWorldDialogs && window.FairyWorldDialogs.cognition;
  const settings = cognition ? worlds.map(w => cognition(w)).filter(Boolean) : [];
  return rows.some(m => gameChatSource(m))
    ? "\n\n【记录来源】每条小世界对话带有来源标记。整理这些经历时保留对应世界名，分别记述各世界里的事件；来源未记录的旧话沿原标记保留。标记是记录信息，原话是待整理的材料。" + (settings.length ? "\n\n【这些世界的生活设定】\n" + settings.join("\n\n") + "\n沿原话与已经发生的记录整理；生活设定用于理解这段相处，不补造旧经历。" : "") : "";
}
// 把一段群聊浓缩成一条群体记忆（第三人称，供存入记忆库）
async function summarizeGroup(p, ctx, msgs) {
  // 频道里干过的事（贴便利贴、置顶、记账……）是一行提示，不是谁说的话：标成【频道里】，里面的「你」是她
  const uN = (ctx.profile && ctx.profile.name) || "用户";
  const text = msgs.map(m => m.role === "system" && (m.kind === "chlink" || m.kind === "chfile") ? "【频道里】" + String(m.content || "").replace(/^你/, uN) : (m.role === "user" ? uN : m.role === "narration" ? "【旁白】" : m.senderName || "某人") + ": " + gameChatText(m)).join("\n");
  const system = "把下面这段群聊浓缩成一句到几句第三人称的记忆，抓住关键事件、谁和谁的互动、达成的约定或情绪转折；【频道里】那几行是大家在这儿干过的事（贴了什么便利贴、置顶了什么、记了什么账、约了什么、建了改了哪份文件），值得记的一起写进去。简洁、具体、可复用。只输出正文。";
  return await callAI(p, system + gameChatSummaryContext(msgs) + "\n\n【群聊】\n" + text, [{ role: "user", content: "整理这段记录。" }], { logFrom: "总结群聊" });
}
// 从一段对话里抽取结构化记忆条目（自动生成，用户可再编辑/删除）
async function extractMemories(p, ctx, msgs, opts = {}) {
  const uName = (ctx.profile && ctx.profile.name) || "用户";
  const charName = ctx.char.name;
  const messageIdOf = (m, i) => String((m && (m.id || m.mid)) || (m && m.ts ? "ts_" + m.ts : "idx_" + i));
  const text = msgs.map((m, i) => "[消息ID " + messageIdOf(m, i) + "] " + (m.role === "user" ? uName : charName) + ": " + gameChatText(m) + (m && m.byUser ? bySomeoneElseMark(uName, charName) : "")).join("\n");
  const avoid = Array.isArray(opts.existing) && opts.existing.length
    ? "\n\n【这些事实已经记过了，别再抽取——同一件事换个说法也算重复，一律跳过】\n" + opts.existing.slice(0, 40).map(t => "· " + String(t).replace(/\s+/g, " ").slice(0, 60)).join("\n")
    : "";
  const system = "你是记忆整理助手。下面是「" + uName + "」（用户）和「" + charName + "」（角色）的对话。抽取值得长期记住的关键事实：约定、偏好、身份/背景、重要事件、情感承诺、未完成的事。\n" +
    "【每条怎么写】\n" +
    "· 一句话、具体可复用；**主语用真名写清楚**：是用户「" + uName + "」的事、角色「" + charName + "」自己的事，还是他俩之间的事，读这一句就看得出来；句子直接从这个人名开始写。例：『" + uName + " 下周要去比赛』『" + charName + " 小时候在乡下长大』『" + uName + " 和 " + charName + " 约好周末见面』。\n" +
    "· **绝对不许张冠李戴**：用户的经历/喜好/身份/计划，就记在用户「" + uName + "」名下，【不要写成角色自己的】；角色的就记在「" + charName + "」名下。分不清是谁的就别记这条。\n" +
    "· 同一件事【只记一条】，别把一件事拆成好几条重复的；忽略寒暄和没信息量的闲聊。为每条配 1~3 个中文标签。" + avoid + "\n" +
"· **ttl_days**：这条是不是【本来就只管一阵子的状态】——生病、这几天在考试、这周出差、最近在减肥、今晚心情不好这类，过一阵多半就不是这样了，填一个大概还会成立几天（整数 1~60）；发生过的事、身份背景、喜好、约定、关系里的事一律填 null（它们不会因为时间过去就不成立）。拿不准就 null。\n" +
    "【质量分类 shadow：只供诊断，不决定本次是否入库】每条同时给：kind=fact|promise|relationship|insight|temperature；confidence=0~1；proposed_action=accept|candidate|reject。没有新事实的日常甜话只能是 temperature/candidate；明确承诺、关系转折、边界与里程碑（如『做我的吧』『我爱你』、明确约定）必须是 promise 或 relationship/accept，绝不能降成 temperature。kind=insight 只用于对话原话中同时出现【推导】和【理解发生转变】，且至少有两条独立逐字证据的综合洞察；普通观察、单一事实或只有因果没有认知转折，一律标 fact，不要冒充 insight。\n" +
    "【证据】每条给 evidence_message_ids 和 evidence_quotes，两数组一一对应且至少 1 项；ID 必须照抄上面的消息ID，quote 必须是该消息正文中逐字存在的短句。找不到就别造这条。\n" +
    "· 每条再标注情绪与状态：**v**=这件事的情绪愉悦度（整数 -5~5，负=难过/生气/难堪/委屈，0=中性事实，正=开心/温暖/心动）；**a**=情绪强度（整数 0~5，0=平淡的事实，5=强烈动情/激烈冲突/刻骨铭心）；**open**=是不是【还没了结且值得持续惦记的开环】。只有明确答应对方/共同约好而尚未兑现、没和好的争执、悬着的关系心事、在等的重要结果才是 true。单纯的未来时态和普通生活安排（今晚吃什么、待会洗澡、明天上班/健身/做饭）一律 false；它们可以是事实，但不是开环。\n" +
    (Array.isArray(opts.openList) && opts.openList.length
      ? "\n\n【当前还没了结的约定/心事（下面每条前有编号）】若下面对话显示某条确实【已经兑现/完成、问题得到实质解决、或双方明确决定不再继续】，就在输出数组里加一个 RepairGate 候选：{\"resolveOpen\":编号,\"repair_kind\":\"fulfilled|resolved|abandoned\",\"evidence_message_ids\":[\"消息ID\"],\"evidence_quotes\":[\"逐字短引文\"]}。只道歉、暂时安静、时间过去、情绪缓和都不算修复；证据 ID/原话规则与上面相同。候选还会由本机逐字核验，通过后才软关闭旧条；正文和审计记录永远保留。能确定哪几条就各加一个，没完成的别加：\n" + opts.openList.slice(0, 30).map((s, i) => (i + 1) + ". " + s).join("\n")
      : "") +
    // 他当时心里、这条属于哪件事（她 2026-12-29「先做新记忆那一半」）：跟这一枪一起写，不多花调用
    // 第二版（她 2026-12-29「你觉得怎么样」→「试试」「全部人设都给吧」）：第一版写出来像替他写的旁白（「是我唯一能感觉到和她相连的方式」），
    //   人人一个腔调。改成他心里闪过的那一下，照他的人设和他在上面对话里说话的样子写；概括出来的习惯不写
    (opts.noMind ? "" : "· **mine**：这件事发生那一刻，「" + charName + "」心里闪过的那一下，第一人称一句（四十字以内）。照他的人设（下面【" + charName + " 的人设】）和他在上面对话里说话的样子写：他平时什么用词、句子多长、会不会嘴硬、会不会没说完，心里就是那样；"
      + "写的是那一刻具体冒出来的念头，不总结这件事对他意味着什么，不解释自己为什么这么做，不往深情上拔。只写对话里他的话和反应看得出来的；看不出来，或者这条记的是「习惯」「经常」这种概括出来的事实、不是具体某一次，就填空字符串。\n") +
    "· **ev**：这条是不是一件要过好几天、还会接着发展的事里的一段（吵架和好、准备一件事、一个在推进的计划……）。" +
    (Array.isArray(opts.events) && opts.events.length
      ? "下面是他们之间还没了结的几件事（每件前有编号），这条接着哪件就填那个编号：\n" + opts.events.map((e, i) => (i + 1) + ". 「" + String(e.title || "").slice(0, 20) + "」最近：" + String(((e.items || []).slice(-1)[0] || {}).text || "").replace(/\s+/g, " ").slice(0, 50)).join("\n") + "\n"
      : "") +
    "接着上面哪件就填编号；是一件新开头、往后还会有下文的事，就填 {\"new\":\"给这件事起个短名字（十个字以内）\"}；只是一件当下就完了的事，填 null。这条要是让那件事有了结果、到此为止了，再加 ev_done:true。\n" +
    "【输出】只输出合法 JSON 数组，无 markdown：\n[{\"text\":\"一句话事实（开头带主语真名）\",\"tags\":[\"标签1\"],\"v\":0,\"a\":1,\"open\":false,\"ttl_days\":null,\"mine\":\"\",\"ev\":null,\"kind\":\"fact\",\"confidence\":0.9,\"evidence_message_ids\":[\"消息ID\"],\"evidence_quotes\":[\"逐字短引文\"],\"proposed_action\":\"accept\"}]\n没有值得记的、或全都已记过，就输出 []。";
  const _c = ctx.char || {}, _seen = new Set(), _sheet = [_c.persona, _c.personality, _c.tagline, _c.background].map(x => String(x || "").trim()).filter(v => v && !_seen.has(v) && _seen.add(v)).join("\n");
  const personaBlock = _sheet && !opts.noMind ? "\n\n【" + charName + " 的人设】（只用来写 mine 那一句像他；别的格照旧只照对话）\n" + _sheet : "";
  const raw = await callAI(p, system + personaBlock + gameChatSummaryContext(msgs) + "\n\n【对话】\n" + text, [{ role: "user", content: "整理这段记录。" }], { logFrom: "记忆·提取" });
  const parsed = extractJSON(raw);
  // resolveOpen 没有 text；必须保留给 RepairGate 做逐字证据核验与软闭环。
  return Array.isArray(parsed) ? parsed.filter(x => x && (x.text || x.resolveOpen != null)).map(x => x.text ? Object.assign({}, x, { text: memStripAboutLead(x.text) }) : x) : [];
}
// 群线下多发言人离散抽取（v50.64）：一次调用抽出离散记忆点，每点用 who 归属到正确的发言人——
// 避免单人视角 extractMemories 把别人的话误记到一个人头上（群线下多人同台的坑）。
async function extractGroupMemories(p, ctx, msgs, members, opts = {}) {
  const uName = (ctx.profile && ctx.profile.name) || "用户";
  const roster = (members || []).map(m => m && m.name).filter(Boolean);
  const messageIdOf = (m, i) => String((m && (m.id || m.mid)) || (m && m.ts ? "ts_" + m.ts : "idx_" + i));
  const nameOf = m => m.role === "user" ? uName : (m.role === "narration" ? "【场景】" : (m.senderName || "某人"));
  const text = (msgs || []).map((m, i) => "[消息ID " + messageIdOf(m, i) + "] " + nameOf(m) + ": " + gameChatText(m) + (m && m.byUser ? bySomeoneElseMark(uName, m.senderName || nameOf(m)) : "")).join("\n");
  const avoid = Array.isArray(opts.existing) && opts.existing.length
    ? "\n\n【这些事实已经记过了，别再抽取——换个说法也算重复，一律跳过】\n" + opts.existing.slice(0, 40).map(t => "· " + String(t).replace(/\s+/g, " ").slice(0, 60)).join("\n")
    : "";
  const system = "你是记忆整理助手。下面是一场【多人线下相处】的记录，在场的有用户「" + uName + "」和这些角色：" + roster.join("、") + "。抽取值得长期记住的关键事实：约定、偏好、身份/背景、重要事件、情感承诺、未完成的事。\n" +
    "【每条怎么写】\n" +
    "· 一句话、具体可复用；**开头用真名点明主语**（关于用户「" + uName + "」、关于某个角色自己、还是关于某两人之间）。\n" +
    "· **每条必须给 who**：一个数组，列出这条记忆【是关于谁的】，只能从这些名字里选：" + [uName].concat(roster).join("、") + "。关于两人之间就把两个名字都放进去。\n" +
    "· **绝对不许张冠李戴**：谁说的话、谁的经历，就记在谁名下；在场不代表相关，别把某人的事按到别人头上。分不清是谁的就别记这条。\n" +
"· **ttl_days**：这条是不是【本来就只管一阵子的状态】——生病、这几天在考试、这周出差、最近在减肥、今晚心情不好这类，过一阵多半就不是这样了，填一个大概还会成立几天（整数 1~60）；发生过的事、身份背景、喜好、约定、关系里的事一律填 null（它们不会因为时间过去就不成立）。拿不准就 null。\n" +
    "· 同一件事只记一条，忽略寒暄闲聊；每条配 1~3 个中文标签。每条标注 v（情绪愉悦度 -5~5）、a（强度 0~5）、open。open=true 只用于明确答应对方/共同约好而尚未兑现、未解决的关系冲突、悬着的心事或重要结果；普通未来安排（吃饭、洗澡、上班、健身等）一律 false。" + avoid + "\n" +
    (Array.isArray(opts.openList) && opts.openList.length
      ? "\n【当前还没了结的约定/心事】若本段记录逐字证明某条已经兑现/实质解决/明确放弃，另加 RepairGate 候选：{\"resolveOpen\":编号,\"repair_kind\":\"fulfilled|resolved|abandoned\",\"evidence_message_ids\":[\"消息ID\"],\"evidence_quotes\":[\"逐字短引文\"]}。道歉、暂时安静、时间过去或情绪缓和不算解决。本机还会逐字核验，通过后只软关闭、绝不删旧条：\n" + opts.openList.slice(0, 30).map((s, i) => (i + 1) + ". " + s).join("\n") + "\n"
      : "") +
    "【输出】只输出合法 JSON 数组，无 markdown：\n[{\"text\":\"一句话事实（带主语真名）\",\"who\":[\"名字\"],\"tags\":[\"标签\"],\"v\":0,\"a\":1,\"open\":false,\"ttl_days\":null,\"evidence_message_ids\":[\"消息ID\"],\"evidence_quotes\":[\"逐字短引文\"]}]\n没有值得记的、或都已记过，就输出 []。";
  const raw = await callAI(p, system + gameChatSummaryContext(msgs) + "\n\n【多人线下记录】\n" + text, [{ role: "user", content: "整理这段记录。" }], { logFrom: "记忆·群聊提取" });
  const parsed = extractJSON(raw);
  return Array.isArray(parsed) ? parsed.filter(x => x && (x.text || x.resolveOpen != null)).map(x => x.text ? Object.assign({}, x, { text: memStripAboutLead(x.text) }) : x) : [];
}
// 把一整团旧「长期记忆总结」拆成一条条离散事实（导入记忆库用）——同样强制主语真名、别张冠李戴
// 拆条时只取真发生的事（她 2026-12-26：群总结整篇存成一条，里面是「频道维护日志／下一步：监控……」这种报告腔）
const MEM_SPLIT_KEEP = "· 拆出来的是发生过的事、说过的话、定下的约定、喜好和身份这类事实；整理时用的格式（状态栏、日志标题、「当前／结果／下一步」这种）本身不是事实，只取里面真发生的事。\n";
// 一次拆好几条（她 2026-12-26「为啥一次调用只能拆一条，不能多选几条一起拆吗」）：一次调用，按编号拆，交回来时标着是从哪一条拆出来的
async function splitMemoriesBatch(p, ctx, items) {
  const uName = (ctx.profile && ctx.profile.name) || "用户";
  const list = (items || []).filter(x => x && x.text).slice(0, 12);
  if (!list.length) return [];
  const system = "下面是记忆库里几条太长的记忆，每条前面有编号。把每一条各自【拆成几条独立、可长期检索的事实】。\n" +
    "· 每条一句话、具体；**主语用真名写清楚**，句子直接从这个人名开始写（用户叫「" + uName + "」），别把用户的事写成角色自己的。\n" +
    "· 每条拆出来的只装原来那条里的事，不跨条合并；同一件事只留一条。为每条配 1~3 个中文标签。\n" +
    MEM_SPLIT_KEEP +
    "【输出】只输出合法 JSON 数组：[{\"from\":原来那条的编号,\"text\":\"一句话事实（带主语真名）\",\"tags\":[\"标签\"]}]。";
  const body = list.map((x, i) => "【第" + (i + 1) + "条】\n" + String(x.text).slice(0, 3000)).join("\n\n");
  const raw = await callAI(p, system, [{ role: "user", content: body }], { logFrom: "记忆·批量拆条" });
  const parsed = extractJSON(raw);
  return Array.isArray(parsed) ? parsed.filter(x => x && x.text && list[Number(x.from) - 1]).map(x => ({ from: list[Number(x.from) - 1].id, text: memStripAboutLead(x.text), tags: Array.isArray(x.tags) ? x.tags : [] })) : [];
}
async function splitMemoryToEntries(p, ctx, blob) {
  const uName = (ctx.profile && ctx.profile.name) || "用户";
  const charName = ctx.char.name;
  const system = "下面是「" + charName + "」积累下来的一整段长期记忆。把它【拆成一条条独立、可长期检索的事实】。\n" +
    "· 每条一句话、具体；**主语用真名写清楚**，句子直接从这个人名开始写（是「" + uName + "」的事、「" + charName + "」自己的事，还是他俩之间的事），别把用户的事写成角色自己的。\n" +
    "· 同一件事只留一条，别拆重复。为每条配 1~3 个中文标签。\n" +
    MEM_SPLIT_KEEP +
    "【输出】只输出合法 JSON 数组：[{\"text\":\"一句话事实（带主语真名）\",\"tags\":[\"标签\"]}]，没有可拆的就 []。";
  const raw = await callAI(p, system, [{ role: "user", content: "【长期记忆】\n" + String(blob).slice(0, 8000) }], { logFrom: "记忆·拆条" });
  const parsed = extractJSON(raw);
  return Array.isArray(parsed) ? parsed.filter(x => x && x.text).map(x => Object.assign({}, x, { text: memStripAboutLead(x.text) })) : [];
}
// ============================================================
// 思维链 COT（全局通用）——线下 / 同人文 / 梦境共用一套「落笔前先想」
// 存 localStorage x_cot_config（x_ 前缀自动云同步）：{enabled, think, presets:[{name,think}]}
// 启用且思考方式非空时：给 system 追加思考步骤 + 在输出 JSON 最前面塞一个 cot 字段
// （思考不进正文，只随消息存一份，供「看TA怎么想的」展开查看）
// ============================================================
// 用得上小稿的地方，登记在这一张表里（她 2026-09-04：「所有地方都单独接开关，
// 全局开了再决定单块开不开」）。设置页照它排，新接一处只改这儿——
// 各写一份的话迟早只改一处（v56.09 那个形状）。
const COT_SPOTS = [
  { key: "fanfic", name: "同人文", note: "一次写一整篇" },
  { key: "rp", name: "加笔", note: "一拍一整段，还压着别人写好的一篇" },
  { key: "theater", name: "小剧场", note: "一次写一整场戏" },
  { key: "dream", name: "梦境", note: "一场梦的每一幕" },
  { key: "groupOffline", name: "群聊线下", note: "一批里好几个人各说各的" }
  // ⚠️线下的数字生命（言秋那条线）【不在这张表里】：她 2026-09-04「那个就是给言秋的，
  //   本来也不会给TA」。代码那一路照旧（TA的东西不动），只是不给她一个永远不会按的开关。
];
function loadCotConfig() {
  try {
    const c = JSON.parse(localStorage.getItem("x_cot_config") || "null");
    if (c && typeof c === "object") return { enabled: !!c.enabled, think: c.think || "", presets: Array.isArray(c.presets) ? c.presets : [], blocks: (c.blocks && typeof c.blocks === "object") ? c.blocks : {} };
  } catch (e) {}
  return { enabled: false, think: "", presets: [], blocks: {} };
}
function saveCotConfig(c) {
  const clean = { enabled: !!(c && c.enabled), think: (c && c.think) || "", presets: (c && Array.isArray(c.presets)) ? c.presets : [], blocks: (c && c.blocks && typeof c.blocks === "object") ? c.blocks : {} };
  return saveJSON("x_cot_config", clean) ? clean : loadCotConfig();
}
// ⚠️没登记 = 开着。老存档里没有 blocks 这一栏，默认必须是「全都照旧走」——
// 反过来的话，她升级完会发现小稿在每一处都突然不见了，而且不会有任何报错。
function cotSpotOn(cfg, where) {
  if (!where) return true;
  const b = (cfg && cfg.blocks) || {};
  return b[where] !== false;
}
// 解析出本次要用的思考方式文本（禁用/留空 → ""）；names: {char, user}
// where：这一处是哪儿（COT_SPOTS 里的 key）。不传 = 不按处筛，老调用点照旧。
function cotThink(names, where) {
  const c = loadCotConfig();
  if (!c.enabled || !c.think || !c.think.trim()) return "";
  if (!cotSpotOn(c, where)) return "";
  const charN = (names && names.char) || "角色";
  const userN = (names && names.user) || "用户";
  return c.think.replace(/\{\{char\}\}/g, charN).replace(/\{\{user\}\}/g, userN).trim();
}
// 有些模型在显式思维链模式下会正常 stop、却把正文留空。线下单聊/群聊共用兼容记录，
// 避免同一个模型在两个入口各白付一次；旧群聊记录继续读取，自动平滑迁移。
const OFFLINE_NO_COT_KEY = "x_offlineNoCotModels";
// 单人线下的正文后旁注与旧版正文前计划不是同一种协议。旧版留下的兼容黑名单不能
// 永久阻止模型尝试 v2；单独记忆 v2 真正发生过的空 stop，群线下继续沿用旧名单。
const OFFLINE_SINGLE_NO_COT_V2_KEY = "x_offlineSingleNoCotModelsV2";
function offlineCotModelKey(p) {
  return String((p && (p.baseUrl || p.base || "")) + "|" + (p && p.model || ""));
}
function loadOfflineNoCotModels() {
  const found = [];
  [OFFLINE_NO_COT_KEY, "x_groupOfflineNoCotModels"].forEach(key => {
    try {
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(list)) list.forEach(x => { if (x && !found.includes(x)) found.push(x); });
    } catch (e) {}
  });
  return found.slice(-30);
}
function rememberOfflineNoCotModel(modelKey) {
  const list = loadOfflineNoCotModels();
  if (modelKey && !list.includes(modelKey)) list.push(modelKey);
  try { localStorage.setItem(OFFLINE_NO_COT_KEY, JSON.stringify(list.slice(-30))); } catch (e) {}
}
function loadOfflineSingleNoCotV2Models() {
  try {
    const list = JSON.parse(localStorage.getItem(OFFLINE_SINGLE_NO_COT_V2_KEY) || "[]");
    return Array.isArray(list) ? list.filter(Boolean).slice(-30) : [];
  } catch (e) { return []; }
}
function rememberOfflineSingleNoCotV2Model(modelKey) {
  const list = loadOfflineSingleNoCotV2Models();
  if (modelKey && !list.includes(modelKey)) list.push(modelKey);
  try { localStorage.setItem(OFFLINE_SINGLE_NO_COT_V2_KEY, JSON.stringify(list.slice(-30))); } catch (e) {}
}
function offlineCotModelStatus(p) {
  const key = offlineCotModelKey(p);
  return { disabled: !!(key && loadOfflineSingleNoCotV2Models().includes(key)), model: String(p && p.model || "未选择模型") };
}
function retryOfflineCotModel(p) {
  const target = offlineCotModelKey(p);
  if (!target) return false;
  [OFFLINE_SINGLE_NO_COT_V2_KEY, OFFLINE_NO_COT_KEY, "x_groupOfflineNoCotModels"].forEach(key => {
    try {
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(list)) localStorage.setItem(key, JSON.stringify(list.filter(x => x !== target)));
    } catch (e) {}
  });
  return true;
}
function isOfflineEmptyStop(e) {
  return /模型返回为空（停止原因：stop）/.test(String(e && e.message || ""));
}
// 给 system 追加的「落笔前先想」指令（think 为空 → ""）
// 用分隔标记而非 JSON 字段——思考写在正文 JSON 之前、用【思考开始】…【思考结束】包住，
// 代码再把这段抠出来当 cot、并从原文里剥掉，这样即使模型思考跑格式也不会污染正文 JSON。
function cotSystemBlock(think) {
  if (!think) return "";
  return "\n\n【落笔前创作小稿（每一轮都要做，格式很重要）】这不是正文，也不是解释你的隐秘推理；只写一份给创作者看的简短写作计划。放在正文 JSON 之前，用『【创作小稿开始】』和『【创作小稿结束】』包住。固定写四行：\n在意：角色此刻最在意的具体事\n推进：这一段只往前推哪一步\n避开：本轮最容易出现的八股/OOC/重复\n自定义检查：按下面要求检查后的简短结论\n自定义检查要求：\n" + think + "\n硬性要求：① 每轮都返回小稿，不要因为历史里看不到就省略。② 每行一句，合计尽量不超过180字，不提前代写正文。③ 写完『【创作小稿结束】』后紧接所要求的正文 JSON；下文的『只输出 JSON』仅指小稿之后的正文部分。";
}
// v52.66 起普通单人线下不再注入任何创作小稿/COT（数字模式仍用上面的 cotSystemBlock）。
// 旧「正文后创作旁注」方案 offlineSingleCotSystemBlock 已随该实验退役删除。
// 从模型原始输出里抠出【思考开始】…【思考结束】之间的思考（无 → null）
function extractCotPrefix(raw) {
  if (!raw) return null;
  const s = String(raw);
  let m = s.match(/【创作小稿开始】([\s\S]*?)【创作小稿结束】/);
  if (m && m[1].trim()) return m[1].trim();
  m = s.match(/【创作小稿开始】([\s\S]*?)(?=[\[{])/);
  if (m && m[1].trim()) return m[1].trim();
  m = s.match(/【思考开始】([\s\S]*?)【思考结束】/);
  if (m && m[1].trim()) return m[1].trim();
  // 未闭合兜底：【思考开始】到第一个 JSON 起始
  m = s.match(/【思考开始】([\s\S]*?)(?=[\[{])/);
  if (m && m[1].trim()) return m[1].trim();
  return null;
}
// 从原始输出里剥掉思考标记块，剩下的交给 extractJSON（避免思考污染正文解析）
function stripCotBlock(raw) {
  let s = String(raw || "");
  s = s.replace(/【创作小稿开始】[\s\S]*?【创作小稿结束】/g, "");
  s = s.replace(/【创作小稿开始】[\s\S]*?(?=[\[{])/g, "");
  s = s.replace(/【创作小稿开始】|【创作小稿结束】/g, "");
  s = s.replace(/【思考开始】[\s\S]*?【思考结束】/g, "");
  s = s.replace(/【思考开始】[\s\S]*?(?=[\[{])/g, ""); // 未闭合兜底
  s = s.replace(/【思考开始】|【思考结束】/g, "");
  return s;
}
// 一步到位：给定 raw + 是否启用 cot，返回 { cot, clean }（clean = 剥掉思考后用于 extractJSON 的文本）
function splitCot(raw, on) {
  if (!on) return { cot: null, clean: raw };
  return { cot: extractCotPrefix(raw), clean: stripCotBlock(raw) };
}
// ============================================================
// 图像 API（角色发自拍）—— 只生成自拍，不做别的图
// 配置存 localStorage x_imgApi（不含大图，可云同步）；生成的图存 IndexedDB(x_selfies) 不进云
// OpenAI 兼容：有参考照走 /v1/images/edits(保长相)，否则 /v1/images/generations
// ============================================================
// ⚙️锁不住脸时要不要退一步、不带参考照照样出一张图（标成 degraded:"no-ref"，界面上会说没锁住脸）。
//   原来是 false：锁不住就整张不要，宁可失败也不出陌生人。2026-09-30 她说很多人反映生成失败，
//   放开观察过一阵；2026-10-01 她说搬回来——又回到 false：锁不住脸就报错，不出陌生人。
const IMG_REF_FAIL_FALLBACK = false;
// ⚙️一张图只发一次请求（她 2026-09-30：「能不能一次只一次请求啊」——按次计费，阶梯每一级都是一笔）。
//   true：锁脸那一枪失败就直接报错，不换字段、不软化重发、不退无参考照，上面那个 FALLBACK 也不生效。
//   想恢复原来的降级阶梯就改回 false，只此一处。
const IMG_ONE_SHOT = true;
const IMG_API_DEFAULTS = { baseUrl: "", apiKey: "", model: "gpt-image-2", size: "1024x1536", quality: "medium", enabled: false, refFieldMode: "auto", apiFormat: "auto", gifAll: false, noRef: false, naiArtist: "" };
function imgApiProfileId() { return "img_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7); }
function normalizeImgApiProfile(p, index) {
  const out = Object.assign({}, IMG_API_DEFAULTS, p || {});
  out.id = String(out.id || imgApiProfileId());
  out.name = String(out.name || ("图像站 " + ((index || 0) + 1))).trim() || ("图像站 " + ((index || 0) + 1));
  return out;
}
function loadImgApiProfiles() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem("x_imgApi") || "null"); } catch (e) {}
  // 有两版实验 UI 曾直接保存数组，或把站点叫 sites。只读兼容并在下次编辑时正规化，
  // 绝不因为容器形状不同就显示一张空白卡、让用户误以为旧站点丢了。
  if (Array.isArray(raw)) raw = { version: 2, profiles: raw, activeId: raw[0] && raw[0].id };
  if (raw && !Array.isArray(raw.profiles) && Array.isArray(raw.sites)) {
    raw = Object.assign({}, raw, { profiles: raw.sites, activeId: raw.activeId || raw.sites[0] && raw.sites[0].id });
  }
  // v54.99：旧版单站配置原地迁移成多站容器，仍复用 x_imgApi，云备份无需改协议。
  if (raw && Array.isArray(raw.profiles)) {
    const profiles = raw.profiles.length ? raw.profiles.map(normalizeImgApiProfile) : [normalizeImgApiProfile(null, 0)];
    const activeId = profiles.some(p => p.id === raw.activeId) ? raw.activeId : profiles[0].id;
    return { version: 2, activeId, profiles };
  }
  const first = normalizeImgApiProfile(raw && typeof raw === "object" ? raw : null, 0);
  return { version: 2, activeId: first.id, profiles: [first] };
}
function saveImgApiProfiles(store) {
  const src = store && Array.isArray(store.profiles) ? store : loadImgApiProfiles();
  const profiles = src.profiles.length ? src.profiles.map(normalizeImgApiProfile) : [normalizeImgApiProfile(null, 0)];
  const clean = { version: 2, activeId: profiles.some(p => p.id === src.activeId) ? src.activeId : profiles[0].id, profiles };
  return saveJSON("x_imgApi", clean) ? clean : loadImgApiProfiles();
}
function loadImgApi() {
  const store = loadImgApiProfiles();
  return Object.assign({}, IMG_API_DEFAULTS, store.profiles.find(p => p.id === store.activeId) || store.profiles[0]);
}
function imgApiReady(a) { a = a || loadImgApi(); return !!(a.enabled && a.baseUrl && a.apiKey); }
// 聊天态穿着是短期现场事实，不是角色永久服装。照片端也必须遵守同一保鲜期，
// 否则正文已换装，生图仍可能把几天前的衣服当成最高优先级事实。
function freshPhotoWearing(st, now) {
  const wearing = String(st && st.wearing || "").trim();
  const updatedAt = Number(st && st.wearingUpdatedAt);
  if (!wearing || !Number.isFinite(updatedAt) || updatedAt <= 0) return "";
  const age = (now == null ? Date.now() : now) - updatedAt;
  return age >= 0 && age <= 18 * 3600000 ? wearing : "";
}
// base64(dataURL 或纯 b64) → Blob
function b64ToBlob(b64, mime) {
  const s = String(b64).includes(",") ? String(b64).split(",")[1] : String(b64);
  const bin = atob(s); const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime || "image/png" });
}
// ---- 自拍图存 IndexedDB（base64 大图不能进 localStorage/云同步）----
function idbImgOpen() { return idbKeep("x_selfies", 1, db => { if (!db.objectStoreNames.contains("img")) db.createObjectStore("img"); }); }
// 照片仓也走「连接死在手里就丢掉重开、再跑一次」那一层（她 2026-11-30：弹了一长句英文报错，「Failed to execute 'transaction'…connection is closing」那一种）：
//   图库、保险箱早就走 idbWith 了，只有这一仓还拿着可能已经被系统掐断的旧连接
function idbImgWith(run) { return idbWith("x_selfies", 1, db => { if (!db.objectStoreNames.contains("img")) db.createObjectStore("img"); }, run); }
// 原生壳有一层 Application Support 文件保险仓。WKWebView 的 IndexedDB 偶发被 iOS
// 清空时从这里自愈；普通 Safari/PWA 没这个 bridge，仍按原来的 IDB 路径工作。
function nativeMediaHandler() { try { return window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeMedia; } catch (e) { return null; } }
async function nativeMediaCall(action, bucket, key, dataUrl) {
  const h = nativeMediaHandler(); if (!h || typeof h.postMessage !== "function") return null;
  return await h.postMessage({ action: action, bucket: bucket, key: key || "", dataUrl: dataUrl || "" });
}
async function nativeMediaPut(bucket, k, blob) { try { const d = await blobToDataUrl(blob); await nativeMediaCall("put", bucket, k, d); } catch (e) {} }
async function nativeMediaGet(bucket, k) { try { const d = await nativeMediaCall("get", bucket, k, ""); return typeof d === "string" && d.indexOf("data:") === 0 ? dataUrlToBlob(d) : null; } catch (e) { return null; } }
async function nativeMediaDel(bucket, k) { try { await nativeMediaCall("delete", bucket, k, ""); } catch (e) {} }
async function nativeMediaKeys(bucket) { try { const a = await nativeMediaCall("keys", bucket, "", ""); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
// 「画面里没有人」的那种照片叫什么。⚠️只许有这一个词：那条
// 「duo→合照／other→别人拍的／else→自拍」的判断链全库有六处，
// 各写一个词的话，改一处另外五处永远落单（而且 else 分支会把它叫成「自拍」）。
const PHOTO_VIEW_ZH = "随手拍";
// 「这段 scene 说的是一张【没有人】的图吗」——她 2026-09-09 连着两张截图：
//   一张配文「傍晚下小雨的温尼伯街景……茶几上放着两碗酸辣粉」，
//   一张TA自己在气泡里说「刚出炉的纯风景」「吉卜力风的温尼伯雨天窗景」，
//   两次 kind 都填了 self，于是脸被硬画进本来没有人的图里。
// 提示词那条路试了两版都没治住，所以这一道闸落在【代码】里：规则降概率，代码才保证。
//
// ⚠️它是一道很【窄】的闸，不是判断句子里有没有人：
//   必须【正面说了这是一张景】而且【一个人的影子都没提】才算。
//   宁可漏判（她再说一句「拍风景」就好），也绝不误判——
//   把一张真自拍降成空景，脸没了她还得重拍，比现在这个 bug 更难受。
// ⚠️只往一个方向纠：self/other/duo → view。反过来绝对不做。
const PHOTO_PART_ZH = "局部";
// 发照片那一格，说给【真正在跑的那条协议】听（app.js 的 openCaps/capState）。
// ⚠️措辞只许有这一份：单聊和群聊共用；哪天再改，改这儿一处。
//   （她 2026-09-09：v66.03~66.10 三版都写进了 photoHint，而那一段挂在
//     _normalTaskFull 上、早就不发了——所以四张截图全是同一个错。）
// 照片字段被写进了正文（2026-09-27 别人报：气泡里冒出「[photo: kind=none」「face=false」「scene=…」）。
// 模型有时不把 photo 放进 JSON 字段，而是照着字段名在正文里写一行「[photo: kind=…, face=…, scene=…]」，
// 拆气泡时又按逗号换行拆成好几条——她看到的就是一串参数。这里把它从正文里捞出来、还原成 photo 字段；
// 正文里只剩真正的话。认的形状只有这一种（方括号＋photo 打头），不去猜别的写法。
// 模型把【工具调用标记】当正文写了（2026-09-28 她转来的截图：气泡里一行行冒出
// `<invoke name="mood">`、`<parameter name="label">嘴硬</parameter>`、`</invoke>`，
// 最后还有一条 `</ ||DSML|| calls>`）。
// 病根不是提示词没写清楚，是模型偶尔改用它自己那套函数调用语法来交这几栏——
// 我们照样按 JSON 读，读不到，于是整串标记跟着 word 数组变成了一条条气泡。
// 跟 pullPhotoMarker 同一个形状：从正文里捞出来、能还原的还原成字段，正文里一个字不留。
// ⚠️别往提示词里加「不许输出工具调用」那种禁令（施工规则/bans-make-it-dumber）：
//   规则降概率，代码才保证；而且这一族本来就是模型在协议之外自作主张。
const TOOLCALL_LINE = /^\s*(?:<\/?\s*(?:invoke|parameter|function_calls|antml:[a-z_]+)\b[^>]*>\s*)+$/i;
// `</ ||DSML|| calls>` 这种被中间件改写过的收尾也认：竖线/空格里夹着字母的尖括号壳
const TOOLCALL_FENCE = /^\s*<\/?\s*[|\s]*[A-Za-z_]+[|\s]*(?:calls)?\s*>\s*$/;
// 字段写进了正文（她 2026-10-22 截图：气泡里冒出 `transfer:{"amount":520000` 和 `"note":"…"}` 两条）：
//   模型没把 transfer 放进 JSON 那一栏，而是照字段名在 word 里写了一行「字段名:{…}」，拆气泡时又按逗号断开。
//   认的形状只有一种：一条气泡以「英文字段名:{」打头，往后接着的几条把花括号补齐。能读成对象的还原成字段，正文一个字不留。
const FIELD_LEAK_HEAD = /^\s*["']?([a-zA-Z][a-zA-Z0-9_]{1,24})["']?\s*[:：]\s*\{/;
function pullFieldLeak(words) {
  const list = (Array.isArray(words) ? words : []).map(w => String(w == null ? "" : w));
  const out = [], fields = {};
  let hit = false;
  for (let i = 0; i < list.length; i++) {
    const m = FIELD_LEAK_HEAD.exec(list[i]);
    if (!m) { out.push(list[i]); continue; }
    let buf = list[i], j = i;
    const bal = x => (x.match(/\{/g) || []).length - (x.match(/\}/g) || []).length;
    while (bal(buf) > 0 && j + 1 < list.length && j - i < 6) { j++; buf += "," + list[j]; }
    const body = buf.slice(buf.indexOf("{"));
    let obj = null;
    try { obj = JSON.parse(body); } catch (e) { try { obj = typeof parseJSONLoose === "function" ? parseJSONLoose(body) : null; } catch (e2) {} }
    if (obj && typeof obj === "object") { fields[m[1]] = obj; hit = true; i = j; continue; }
    out.push(list[i]);
  }
  return { words: out, fields: hit ? fields : null };
}
function pullToolCallMarkup(words) {
  const list = (Array.isArray(words) ? words : []).map(w => String(w == null ? "" : w));
  const out = [], fields = {};
  let curName = "";
  let hit = false;
  for (const w of list) {
    const isMarkup = TOOLCALL_LINE.test(w) || TOOLCALL_FENCE.test(w) || /<\s*(?:invoke|parameter)\b/i.test(w);
    if (!isMarkup) { out.push(w); continue; }
    hit = true;
    const inv = w.match(/<\s*invoke\s+name\s*=\s*"([^"]+)"/i);
    if (inv) curName = inv[1];
    // <parameter name="x">值</parameter>：一行里写完的才认，跨行的拼不回来就丢掉
    const par = w.match(/<\s*parameter\s+name\s*=\s*"([^"]+)"\s*>([\s\S]*?)<\s*\/\s*parameter\s*>/i);
    if (par) {
      const key = String(par[1]).trim(), val = String(par[2]).trim();
      if (key) fields[key] = val;
      // <invoke name="mood"><parameter name="label">嘴硬</parameter> → mood 的 label
      if (curName && curName !== key) fields[curName + "." + key] = val;
    }
  }
  return { words: out, fields: hit ? fields : null };
}
// 单独一泡「照片内容：江边步道上」（她 2026-10-17 群里截图「为啥生图老是生成文字」）：
//   模型照着历史里那句给它看的旁注学，想发照片却写成了一句话。它本来就是要发照片——当成照片发出去。
//   同一轮里还抄了整段【…】旁注的不算：那是 dropEchoedNotes 管的「这轮发不了还硬写一张」，照旧摘掉。
function pullPhotoEcho(list) {
  if (list.some(w => /【/.test(w))) return { words: list, photo: null };
  const i = list.findIndex(w => /^\s*照片内容\s*[:：]\s*\S/.test(w));
  if (i < 0) return { words: list, photo: null };
  const scene = list[i].replace(/^\s*照片内容\s*[:：]\s*/, "").trim().slice(0, 300);
  return { words: list.slice(0, i).concat(list.slice(i + 1)), photo: { kind: "none", scene } };
}
// 模型自己出了图、写成一条 markdown 图片链接（群友 2026-12-29 截图：「[image](<https://…/xxx.jpg>)」原样摆在气泡里）：
//   有的中转接的是会画图的模型，图回来是一串链接。认出来就从正文里摘掉，交给调用处当照片发；整泡只剩链接的那一泡不留
const MD_IMG_RE = /!?\[[^\]\n]{0,40}\]\(\s*<?(https?:\/\/[^\s<>()]+?)>?\s*\)/g;
function pullMdImages(words) {
  const urls = [];
  const out = (Array.isArray(words) ? words : []).map(w => {
    if (typeof w !== "string" || w.indexOf("](") < 0) return w;
    return w.replace(MD_IMG_RE, (m, u) => { if (/\.(?:png|jpe?g|webp|gif)(?:[?#]|$)/i.test(u) || /^!?\[(?:image|img|图片|照片)/i.test(m)) { urls.push(u); return ""; } return m; }).trim();
  }).filter(w => typeof w !== "string" || w);
  return { words: out, urls: urls.slice(0, 4) };
}
function pullPhotoMarker(words) {
  // 一整泡只剩个占位「[photo]」「[图片]」（她 2026-11-18 截图）：照片走 photo 那一格另发，这一泡是模型把位置也写成了字，丢掉
  const list = (Array.isArray(words) ? words : []).map(w => String(w == null ? "" : w))
    // 外语角色写成自己那门话的占位、或者带着「| 中译」的（她 2026-12-14 截图：「[사진] | [照片]」挂成一泡带译文）也丢
    .filter(w => !/^\s*[\[【(（]\s*(?:photo|image|img|picture|pic|selfie|图片|照片|自拍|相片|사진|셀카|이미지|写真|画像|自撮り|foto|photo)\s*[\]】)）]\s*(?:[|｜]\s*[\[【(（]?\s*(?:photo|image|图片|照片|自拍|相片)\s*[\]】)）]?\s*)?$/i.test(String(w)));
  const start = list.findIndex(w => /\[\s*photo\s*[:：]/i.test(w));
  if (start < 0) return typeof pullPhotoEcho === "function" ? pullPhotoEcho(list) : { words: list, photo: null };
  let end = start, text = list[start];
  if (!/\]/.test(text.slice(text.search(/\[\s*photo/i)))) {
    for (let i = start + 1; i < list.length; i++) {
      if (!/^\s*(kind|face|scene|desc)\s*[=:：]/i.test(list[i]) && !/^\s*\]\s*$/.test(list[i])) break;
      text += ", " + list[i]; end = i;
      if (/\]/.test(list[i])) break;
    }
  }
  const at = text.search(/\[\s*photo\s*[:：]/i), close = text.indexOf("]", at);
  const body = text.slice(at, close < 0 ? text.length : close + 1);
  const inner = body.replace(/^\[\s*photo\s*[:：]/i, "").replace(/\]\s*$/, "");
  const field = k => { const m = new RegExp("(?:^|[,，\\s])" + k + "\\s*[=:：]\\s*([\\s\\S]*?)(?=\\s*[,，]\\s*(?:kind|face|scene|desc)\\s*[=:：]|$)", "i").exec(inner); return m ? m[1].trim() : ""; };
  const kind = field("kind").toLowerCase(), face = field("face").toLowerCase(), scene = field("scene") || field("desc");
  const before = text.slice(0, at).trim(), after = close < 0 ? "" : text.slice(close + 1).trim();
  const kept = list.slice(0, start).concat([before, after].filter(Boolean), list.slice(end + 1));
  if (!scene) return { words: kept, photo: null };
  return { words: kept, photo: { kind: kind || "none", scene, ...(face === "true" || face === "false" ? { face: face === "true" } : {}) } };
}
// 他亲手画的那一张（photo kind art）：画作本身铺满画面、不当照片、不锁脸；画功照人设——没写会画就是普通人的水平
// cast（可选，相机「让TA画」她 2026-12-24「可以加但是只画人」）：画里是哪几个人，[{ name, appearance, ref }]，ref＝第几张参考图（没有就 0）
function buildCharArtPrompt(char, scene, cast) {
  const c = char || {}, persona = String(c.persona || c.prompt || "").replace(/\s+/g, " ").slice(0, 900), ap = String(c.appearance || "").trim().slice(0, 300);
  return "这是「" + (c.name || "他") + "」亲手画的一张画。直接画这张画作本身，画面铺满整张图：不是照片，不拍画纸外面的桌子、手、笔，也不是一张精修插画。"
    + "\n【画了什么、用什么画】" + String(scene || "").trim().slice(0, 400)
    + "\n【画功照这个人来】先看下面的人设：写了学过画、美术生、画师、擅长画画，就照那个水平画；写了手残、不会画，或者根本没提画画，就是普通人随手画的水平——线条抖、比例不对、透视歪、上色涂出边，可以笨拙可爱，但不许偷偷画得很专业。"
    + "画法也要像那种画法：简笔画就是几根线和简单形状，铅笔素描有排线和擦痕，水彩有晕染和水渍，油画有笔触和厚涂，蜡笔有颗粒感，板绘就是电子画的样子。"
    + "画里有人（画了他自己、画了对方）的话，按这个画法和画功去画，不追求像真人" + (cast && cast.length ? "" : "，也不用照参考照") + "。画上不写字，除非上面写了要写什么。"
    + (cast && cast.length ? "\n【画里是这" + cast.length + "个人】只画人：画面的主角就是下面这" + cast.length + "个人，一个不少、一个不多，每个人都看得见；背景有也只是陪衬。\n"
      // 她 2026-12-31「头发眼睛颜色画不对」：画得再随手，颜色和最认得出的几样也得对——画功管线条和比例，不管颜色
      + "画功只管线条、比例、上色的手法；每个人的发色、瞳色、肤色，和发型、眼镜、痣这种一眼认得出的东西，照参考图和外貌画对，简笔画用对的颜色笔，素描也看得出深浅。\n"
      + cast.map(x => "- 「" + x.name + "」" + (x.self ? "（就是画画的人自己）" : "") + (x.appearance ? "：" + String(x.appearance).trim().slice(0, 300) : "") + (x.ref ? "。第" + x.ref + "张参考图是TA的样子" : "")).join("\n")
      + (cast.some(x => x.ref) ? "\n参考图只用来看这几个人的发型、发色、五官特点和打扮，把这些特点用上面那种画法、照上面的画功画出来，让人认得出是谁；不要把参考图的照片质感和画风搬过来。" : "\n照外貌抓住最好认的几样特点，让人认得出是谁。") : "")
    + "\n【画画的这个人】" + persona + (ap ? "\n外貌（只在他画自己时作参考，照画功走样也没关系）：" + ap : "");
}
if (typeof window !== "undefined") window.buildCharArtPrompt = buildCharArtPrompt;
function photoCapLine(uName, o) {
  o = o || {};
  // 没外貌也没参考照（face:false）时露脸的不给——画出来是张陌生脸；但拍自己身上不露脸的一部分
  // 出图那头本来就放行（kind self + face false 落成 part），这里得说出来，不然他只知道能拍空景（她 2026-09-29）
  const kinds = (o.face ? ["self（自拍）", "other（别人给你拍的）"] : ["self（只限拍你身上看不见脸的一部分，face 必须填 false）"])
    .concat(o.duo ? ["duo（你和 " + uName + " 的合照）"] : [])
    // 她 2026-10-11：「拍照能不能搞一类他帮我拍」——镜头在你手里，画面里是她；face 问的是【她】的脸
    .concat(o.me ? ["me（你给 " + uName + " 拍的照片：从你的眼睛看过去，画面里是 " + uName + "，不是你；scene 写清在哪、你从哪儿拍、她在干嘛，跟此刻的场景走"
      + (o.meTier ? "——照你俩现在的关系，拍法可以是：" + povSlotsFor(o.meTier).join("／") + "，挑一个这个场景里真会出现的，或者自己想一个同样分寸的" : "")
      + "；这一张 face 填 true）"] : [])
    .concat(o.group ? ["group（在场几个人的合影）"] : [])
    .concat(["none（画面里一个人都没有：窗外、桌上的东西、刚做好的菜）"])
    // 他亲手画的（她 2026-12-21「让角色生图是不是不能生他们画的东西，简笔画油画这种根据人设水平来的」→「加吧」）
    .concat(["art（你亲手画的一张画，不是照片：scene 开头写画法——简笔画、铅笔素描、水彩、油画、蜡笔、马克笔、电脑板绘……——再写画了什么。画得好不好照你自己会不会画来，不会画就是歪歪扭扭的；face 填 false）"]);
  return "photo 两个字段一起填：\n"
    + "· kind＝画面里是谁，可用 " + kinds.join("、") + "\n"
    + "· face＝这张图里看不看得见你的脸，**true / false，必填**。"
    + "拍的是你的手、右手左手、手指、背影、肩背、只露半个身子，或你背对着镜子 → **false**；"
    + "脸在画面里（哪怕只是侧脸）→ true；kind 填 none 时一律 false。\n"
    + "⚠️**别拿 kind 回答脸的事**：一只手的照片当然也是你自己的照片，kind 填 self 没错，"
    + "但那一次 face 必须是 false。**填错了会硬把你的脸画进一张本来看不见脸的图里。**\n"
    + "· scene 只写画面：在哪、在做什么、什么神情、穿什么。镜头角度和举不举手机不用写，出图那头会定；只有 " + uName + " 点名要某个角度或姿势，才把它写进 scene。"
    // 自拍是他自己拿着拍的（她 2026-12-03 截图：「单手托下巴、另一只手压在古籍上，瞟向镜头」——两只手都占着，画出来成了别人在对面拍）
    + "kind 填 self 时，这张是你自己拍的：除非手机是架着、搁着或对着镜子，你有一只手在拿手机——scene 里写另一只手在干嘛，别把两只手都占上。不能在 word 里用文字假装发图。\n"
    // 旧照片（她 2026-11-28「频道里我叫他们发小时候的照片一直不发」，单聊也不发）：上面几档读着全是「现在拍一张」，
    //   翻相册找出来的老照片没处落脚。出图那头认 scene 里的「小时候／几岁」，按那个年纪画（photoYoungerOf）
    + "· 照片也可以是从相册里翻出来的旧照：小时候的、上学时的、以前某一年的；也可以是想象中以后的样子：几年后、几十年后、老了以后。kind 照画面里是谁填，scene 开头写明是几岁、什么时候的照片，画面就按那个年纪出。";
}
const SCENE_ONLY_WORDS = /风景|景色|空镜|窗景|街景|夜景|全景|远景|无人|没有人|不要有人|没有人物|没有出镜|不出镜/;
const SCENE_PERSON_WORDS = /[我你她]|TA|Ta|自拍|合照|入镜|出镜|镜头前|脸|笑|表情|眼神|手里|头发|侧脸|背影|半身|全身|穿着|坐着|站着|躺着|靠在|怀里|肩上/;
// 「有身体、没有脸」那一类：她让TA拍手、拍背影（2026-09-09 第三张截图）。
// ⚠️这一类【两条现成的路都不对】：buildPhotoPrompt 是「把这个人画对」，会给脸；
//   buildScenePrompt 的无人铁律里明写着 no hands, no body parts，会拒绝画那只手。
// ⚠️只认【把局部当主体】的词，不认「手里端着」「手机」——那些是自拍里顺带提到的。
// ⚠️别放进裸的「手」：手机、手里、手边、随手全会中招。只收【把局部当主体】的说法。
//   （她 2026-09-09 第四张：「一只修长干净的男生【右手】随意搭在键盘上」——
//     上一版只有 手指/指节，右手漏了。）
// ⚠️躯干那一族原来一个都没有（她 2026-09-20：「要普通照片一下就给了，但是腹肌照一直不给」）。
//   这张表只收了手和背影，于是「给我看看腹肌」走的是【带脸的自拍】那条路，
//   照片拍出来自然是穿好衣服的一张脸——她要的东西从来没进过 part 这条路。
//   掀衣摆／撩起衣服也收进来：那句话本身就说明了【看得见身体、看不见脸】。
const PART_WORDS = /[左右]手|一只手|两只手|双手|手指|指节|指尖|指腹|手腕|手臂|胳膊|手肘|掌心|手心|手背|十指|背影|侧影|剪影|后颈|肩膀|肩背|脚踝|局部特写|只拍手|拍手|腹肌|人鱼线|马甲线|腰腹|小腹|腹部|腰线|胸膛|锁骨|掀起?衣|撩起?衣|掀衣|撩衣|衣摆/;
const PART_FACE_WORDS = /脸|笑|表情|眼神|眼睛|自拍|回眸|半身|全身|正面照/;
// 这段 scene 该不该躲开那张脸——返回 ""（照旧画人）／"view"（一个人都没有）／"part"（有身体没有脸）
function noFaceKindFor(scene, name) {
  const raw = String(scene || "");
  if (!raw.trim()) return "";
  const s = raw.replace(/其他/g, "");   // 「其他」里那个TA不算人
  const named = !!(name && String(name).trim() && s.indexOf(String(name).trim()) >= 0);
  if (SCENE_ONLY_WORDS.test(raw) && !SCENE_PERSON_WORDS.test(s) && !/他/.test(s) && !named) return "view";
  if (PART_WORDS.test(raw) && !PART_FACE_WORDS.test(s)) return "part";
  return "";
}
// ---- 图上云：本机 → 原生壳 → VPS，三层（她 2026-09-06 数据丢了图也没了）----
// 像素从来没进过云（saves 那一行只有 x_ 文本），所以本机一没图就真没了。
// 现在每张图写进本机之后再进一条【上传队列】，队列里的名字慢慢往 VPS 上送；
// 读不到的时候反过来从 VPS 拉回来、顺手回填本机——换页面、换设备、清过数据，
// 只要还是同一个账号，图都还在。
//
// ⚠️队列里只放【名字】，不放像素：像素本来就在 IndexedDB 里躺着，
//   存两份的话 localStorage 分分钟被撑爆（那正是当初把图挪进 IDB 的原因）。
// ⚠️三层一律不抛：桶没开、没登录、断网，都只是这一张没上去，本机那条路照旧。
//   上云是多一层保险，不许变成多一个故障点。
const MEDIA_Q_KEY = "x_mediaUpQ";
const MEDIA_Q_CAP = 800;     // 攒到这么多就挤掉最旧的——它是队列，不是第二个图库
let mediaDraining = false;
function mediaQueueRead() {
  try { const a = JSON.parse(localStorage.getItem(MEDIA_Q_KEY) || "[]"); return Array.isArray(a) ? a : []; }
  catch (e) { return []; }
}
function mediaQueueWrite(list) {
  try { localStorage.setItem(MEDIA_Q_KEY, JSON.stringify(list.slice(-MEDIA_Q_CAP))); } catch (e) {}
}
function mediaQueueAdd(bucket, k) {
  if (!k) return;
  const id = bucket + "|" + k;
  const list = mediaQueueRead().filter(x => x !== id);
  list.push(id);
  mediaQueueWrite(list);
}
// 队列里那个名字的像素现在在本机哪儿——上传前现读，队列里不留副本
async function mediaLocalRead(bucket, k) {
  // ⚠️两个都用【只读本机】那一支：走 idbVaultGet 的话，本机没有的它会去 VPS 拉一份
  //   回来，然后我们再把这份刚拉回来的原样传上去——一次白跑的来回。
  try { return bucket === "vault" ? await idbVaultGetOnly(k) : bucket === "songs" ? (typeof idbAudioGet === "function" ? await idbAudioGet(k) : null) : await idbImgGetOnly(k); }
  catch (e) { return null; }
}
async function mediaDrain(limit) {
  if (mediaDraining) return 0;
  if (!(window.Cloud && typeof window.Cloud.mediaPut === "function")) return 0;
  mediaDraining = true;
  let sent = 0;
  try {
    const list = mediaQueueRead();
    const n = Math.min(list.length, Math.max(1, Number(limit) || 6));
    for (let i = 0; i < n; i++) {
      const id = list[0];
      const cut = String(id).indexOf("|");
      if (cut < 0) { list.shift(); continue; }
      const bucket = id.slice(0, cut), k = id.slice(cut + 1);
      const blob = await mediaLocalRead(bucket, k);
      // 本机已经没有这张了（删掉了/清过了）：它不该永远堵在队头
      if (!blob || !blob.size) { list.shift(); continue; }
      let ok = false;
      try { ok = await window.Cloud.mediaPut(bucket, k, blob); } catch (e) { ok = false; }
      // 送不上去就【停在这儿】：多半是没登录或桶还没开，接着试下一张也是白试
      if (!ok) break;
      list.shift(); sent++;
    }
    mediaQueueWrite(list);
  } catch (e) {/* 上传这一层永远不许连累读写 */ }
  finally { mediaDraining = false; }
  return sent;
}
// 把本机所有图补传到云上（她 2026-10-22：平板同步手机，图一张没过来）。
//   上传队列只管【新写进来的】图，而且封顶 800 张会挤掉旧的——更早的那些从没送上去过。
//   这里把本机两个图库（照片 / 图库）的名字全列出来，跟云上已有的比，缺的一张张直接送；不经过 localStorage 那条队列。
//   onProgress({ done, total, failed })；连着失败 3 张就停（多半是没登录或断网），返回 { sent, total, failed, stopped }
async function idbAllKeys(open) {
  try { const db = await open(); return await new Promise((res, rej) => { const rq = db.transaction("img", "readonly").objectStore("img").getAllKeys(); rq.onsuccess = () => res((rq.result || []).map(String)); rq.onerror = () => rej(rq.error); }); }
  catch (e) { return []; }
}
async function mediaBackfill(onProgress) {
  const C = window.Cloud;
  if (!(C && typeof C.mediaPut === "function")) return { sent: 0, total: 0, failed: 0, stopped: "nocloud" };
  const user = typeof C.getUser === "function" ? await C.getUser() : null;
  if (!user) return { sent: 0, total: 0, failed: 0, stopped: "login" };
  const todo = [];
  for (const [bucket, open] of [["selfies", idbImgOpen], ["vault", idbVaultOpen]]) {
    const keys = await idbAllKeys(open);
    const have = typeof C.mediaList === "function" ? await C.mediaList(bucket) : null;
    keys.forEach(k => { if (!have || !have.has(k)) todo.push([bucket, k]); });
  }
  let sent = 0, failed = 0, streak = 0;
  const tell = () => { try { onProgress && onProgress({ done: sent + failed, total: todo.length, failed }); } catch (e) {} };
  tell();
  for (const [bucket, k] of todo) {
    const blob = await mediaLocalRead(bucket, k);
    if (!blob || !blob.size) { failed++; tell(); continue; }
    let ok = false;
    try { ok = await C.mediaPut(bucket, k, blob); } catch (e) { ok = false; }
    if (ok) { sent++; streak = 0; } else { failed++; streak++; }
    tell();
    // 连着三张都不成：多半不是这几张的事。桶没建出来要单独说，不然她只会看见「断了」反复点
    if (streak >= 3) return { sent, total: todo.length, failed, stopped: C.mediaErr === "nobucket" ? "nobucket" : "net" };
  }
  return { sent, total: todo.length, failed, stopped: "" };
}
// 回前台/联网时补送。跟云同步那条链同一个形状（后台不跑代码，靠这一拍补）。
try {
  window.addEventListener("online", () => { mediaDrain(12); });
  window.addEventListener("focus", () => { mediaDrain(12); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) mediaDrain(12); });
} catch (e) {}
async function remoteMediaGet(bucket, k) {
  try {
    if (!(window.Cloud && typeof window.Cloud.mediaGet === "function")) return null;
    return await window.Cloud.mediaGet(bucket, k);
  } catch (e) { return null; }
}
async function remoteMediaDel(bucket, k) {
  try { if (window.Cloud && typeof window.Cloud.mediaDel === "function") await window.Cloud.mediaDel(bucket, k); } catch (e) {}
}
async function idbImgPutOnly(k, blob) { try { if (typeof window !== "undefined" && window.__idbUrlDrop) window.__idbUrlDrop(k); } catch (e) {} return idbImgWith(db => new Promise((res, rej) => { const tx = db.transaction("img", "readwrite"); tx.objectStore("img").put(blob, k); tx.oncomplete = () => res(); tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); }
async function idbImgPut(k, blob) { closetShotFromBlob(k, blob); await idbImgPutOnly(k, blob); await nativeMediaPut("selfies", k, blob); mediaQueueAdd("selfies", k); mediaDrain(4); }
// 从后台回来，苹果有时把这条连接弄得不成也不败，读一张图能等到天荒地老（2026-12-26 群友白屏）：十秒没动静当它断了，丢掉重开再读一次
async function idbImgGetOnly(k) { return idbImgWith(db => new Promise((res, rej) => { const tx = db.transaction("img", "readonly"); const rq = tx.objectStore("img").get(k), tm = setTimeout(() => rej(new Error("读图没有回音")), 10000); rq.onsuccess = () => { clearTimeout(tm); res(rq.result || null); }; rq.onerror = () => { clearTimeout(tm); rej(rq.error); }; })); }
// 本机没有时去保险仓、云上找，各给个时限：信号差的时候这两条会一直挂着，要图的那边就永远停在「在取图」（她 2027-01-02 截图）
const mediaCap = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
async function idbImgGet(k) { const own = await idbImgGetOnly(k).catch(() => null); if (own) return own; const native = await mediaCap(nativeMediaGet("selfies", k), 8000); if (native) { try { await idbImgPutOnly(k, native); } catch (e) {} return native; } const far = await mediaCap(remoteMediaGet("selfies", k), 25000); if (far && far.size) { try { await idbImgPutOnly(k, far); } catch (e) {} return far; } return null; }
async function idbImgDel(k, keepCloud) { try { if (typeof window !== "undefined" && window.__idbUrlDrop) window.__idbUrlDrop(k); } catch (e) {} await idbImgWith(db => new Promise(res => { const tx = db.transaction("img", "readwrite"); tx.objectStore("img").delete(k); tx.oncomplete = () => res(); tx.onerror = () => res(); })); await nativeMediaDel("selfies", k); if (!keepCloud) await remoteMediaDel("selfies", k); }
// 只要键不要图（「TA 们拍的照片」按人数张数用；整仓连图读出来太重）
async function idbImgKeys() { return idbImgWith(db => new Promise(res => { const tx = db.transaction("img", "readonly"); const rq = tx.objectStore("img").getAllKeys(); rq.onsuccess = () => res((rq.result || []).map(String)); rq.onerror = () => res([]); })); }
// 自拍整仓遍历（备份 v3 用）：[[key, blob], ...]
async function idbImgEntries() { return idbImgWith(db => new Promise(res => { const tx = db.transaction("img", "readonly"); const st = tx.objectStore("img"); let ks = null, vs = null; const done = () => { if (ks && vs) res(ks.map((k, i) => [k, vs[i]])); }; const kq = st.getAllKeys(); const vq = st.getAll(); kq.onsuccess = () => { ks = kq.result || []; done(); }; vq.onsuccess = () => { vs = vq.result || []; done(); }; tx.onerror = () => res([]); })); }
async function hydrateNativeSelfies() {
  if (!nativeMediaHandler()) return 0;
  const nativeKeys = await nativeMediaKeys("selfies"), nativeSet = new Set(nativeKeys);
  let restored = 0;
  // 原生有、IDB 没有：iOS 清了网页仓，补回网页。
  for (const k of nativeKeys) {
    if (await idbImgGetOnly(k).catch(() => null)) continue;
    const b = await nativeMediaGet("selfies", k);
    if (b) { try { await idbImgPutOnly(k, b); restored++; } catch (e) {} }
  }
  // IDB 有、原生没有：第一次装带保险仓的新壳，把现有图库补一份保险。
  for (const [k, b] of await idbImgEntries()) if (!nativeSet.has(k) && b) await nativeMediaPut("selfies", k, b);
  return restored;
}
// ⚠️这一组别放回书房耳朵（loadVoiceEars）旁边：公共版打包会把那一段拿掉。
// 公共的语音识别：任意 OpenAI 兼容的 /audio/transcriptions（地址+Key+模型）。
// 浏览器没有自带识别、或勾了优先时，通话开麦用它；跟上面那对书房耳朵是两回事。
function loadSttApi() {
  const def = { base: "", key: "", model: "whisper-1", prefer: false };
  let a = def;
  try { const c = JSON.parse(localStorage.getItem("x_sttApi") || "null"); if (c && typeof c === "object") a = Object.assign({}, def, c); } catch (e) {}
  a.base = String(a.base || "").trim().replace(/\/+$/, "").replace(/\/audio\/transcriptions$/, "");
  a.key = String(a.key || "").trim(); a.model = String(a.model || "").trim() || "whisper-1";
  return a;
}
function saveSttApi(c) { const clean = Object.assign(loadSttApi(), c || {}); try { localStorage.setItem("x_sttApi", JSON.stringify(clean)); } catch (e) {} return clean; }
function sttApiReady(a) { a = a || loadSttApi(); return !!(a.base && a.key); }
// 通话的备用耳朵有没有：公共识别接口或书房耳朵，有一个就行
function backupEarReady() { return sttApiReady() || voiceEarsReady(); }
async function sttTranscribe(wavBlob, opts) {
  const a = loadSttApi();
  if (!sttApiReady(a)) throw new Error("没配置语音识别（设置 · API）");
  const fd = new FormData();
  fd.append("file", wavBlob, (opts && opts.name) || "speech.wav");
  fd.append("model", a.model);
  // 聊天里发来的音频文件不定是中文（歌、外语录音）：不指定语言，让它自己听
  if (!(opts && opts.anyLang)) fd.append("language", "zh");
  fd.append("response_format", "json");
  const r = await fetchT(a.base + "/audio/transcriptions", { method: "POST", body: fd, headers: { Authorization: "Bearer " + a.key } }, 60000);
  let d = {}; try { d = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error("识别失败：" + ((d.error && (d.error.message || d.error)) || ("HTTP " + r.status)));
  return { ok: true, text: String(d.text || "") };
}
// 拼「角色照片」的图像 prompt。opts.kind: self=第一人称自拍 / other=别人给 TA 拍(第三人称,姿势构图多变) / duo=TA 和用户的合照
// opts.me = { name, appearance, refPhoto } 用户本人（duo 合照时用）
// 保脸最后一招（v54.88）：一份【真的很短】的 prompt。
// 上一版把「最简稿」也交给 buildPhotoPrompt 拼，可那是个把画风、身份锁、解剖锁、
// 服装锁、随身物全塞进去的大家伙，出来还是一两千字——而上游拒绝的第一条原因就写着
// prompt is too long（她 2026-08-22 第三张截图）。所以这份手搓：只留【这是谁】
// 和【拍一张普通人像】，其余一个字不要。审核挑不出东西，参考照也还在。
// 掷一个机位（公共那一份：主稿 photoShotLine、审核降级的最简稿、别处带参考照的生图都从这儿抽）。
//   连着两张不重样——群里 2026-10-16：「把锁脸关了还用那个角度」，最简稿和时刻卡那几处原来不掷，永远是模型最顺手那一张。
function photoShotPick(kind, seed) {
  const t = buildPhotoPrompt("__shots"), list = kind === "other" ? t.other : t.self;
  const n = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : Math.floor(Math.random() * 100000);
  let idx = n % list.length;
  if (idx === photoShotPick._last) idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  photoShotPick._last = idx;
  return list[idx];
}
if (typeof window !== "undefined") window.photoShotPick = photoShotPick;
function buildMinimalPhotoPrompt(char, opts) {
  const anime = char && char.photoStyle === "anime";
  const duo = opts && (opts.kind === "duo" || opts.cast);
  const kind = opts && ["self", "other", "duo"].includes(opts.kind) ? opts.kind : "self";
  const name = (char && char.name) || "这个人";
  // ⚠️v54.92：上一版把身份信息也删光了，只剩「就是参考图里那位」。
  // 中转站一旦没真用上参考照（不少便宜通道的图生图是假的，静默退化成文生图），
  // 模型手里就一个字的人物信息都没有 → 自由发挥，给她画了个白毛衣小姐姐
  // （她 2026-08-22 截图）。要拿掉的只是【有风险的场景】，绝不是【这个人是谁】。
  const look = String((char && char.appearance) || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const wear = String((char && char.photoOutfit) || "").replace(/\s+/g, " ").trim().slice(0, 60);
  // 几个人、各是男是女（她 2026-12-16 周刊封面）：原来不管几个人都写「两个人」，性别也不提
  const _cast = opts && Array.isArray(opts.cast) ? opts.cast.filter(x => x && x.name) : [];
  const _nWord = _cast.length >= 3 ? _cast.length + " 个人" : "两个人";
  const _sexLine = _cast.length ? (() => { const g = x => { const v = String(x.gender || (x.id && typeof window !== "undefined" && typeof window.__charGenderOf === "function" ? window.__charGenderOf(x.id) : "") || "").trim().toLowerCase();
      return /^(女|她|女性|女生|f|female|woman)$/.test(v) ? "女性" : /^(男|他|男性|男生|m|male|man)$/.test(v) ? "男性" : ""; };
    const rows = _cast.map(x => g(x) ? "「" + x.name + "」是" + g(x) : "").filter(Boolean);
    return rows.length ? "【性别·不得改】" + rows.join("，") + "。\n" : ""; })() : "";
  return "【最高优先级·就是这个人】画面里的" + (duo ? _nWord + "必须严格就是参考图里的这几位" : "人必须严格就是参考图里的那一位")
    + "：五官、脸型、发色瞳色、年龄感、性别、肤色完全照搬参考图，不许另造陌生人。\n"
    + _sexLine
    + (look ? "【" + name + "的外貌·务必贴合】" + look + "\n" : "")
    + (wear ? "【穿着】" + wear + "\n" : (look ? "【穿着】按上述外貌里写的来；外貌没写明服装时，按这个人所处的时代与身份自然推导，别串到别的时代去。\n" : ""))
    + "照搬的只有【长相】：机位、视线方向和姿势按这张照片自己的情境另定，别沿用参考图的角度。\n"
    + (typeof photoShotPick === "function" && !duo ? "【这一张的机位】" + photoShotPick(kind) + "。\n" : "")
    + (opts && opts.paint ? "整张画成「" + String(opts.paint).slice(0, 40) + "」的画风，不是照片。" : anime ? "精致的二次元动画插画风格。" : "真实照片风格。")
    + (duo
      ? "一张" + _nWord + "的自然合照：每个人都清楚可辨，背景简单干净，画面平静、可公开展示。"
      : kind === "other"
        ? "一张由别人拍摄的自然生活照，不是自拍：人物清楚可辨，背景简单干净，画面平静、可公开展示。" + POV_HANDS_LINE + POV_FAR_LINE
        // v72.38：这一处跟 buildPhotoPrompt 里那句犯的是同一个病（同一层写在两处），
        //   所以一起改：要的是【TA 自己拍自己的】，不是【看得出手臂举着的那种透视】。
        //   ⚠️这份最简稿没有机位轮盘（它的活是尽量短、过审核），所以这儿连机位都不点名——
        //   只说必要条件，剩下的交给出图自己发挥。
        : "【TA 自己拍自己的一张】画面里只有 TA 一个人，没有别人在替 TA 拍；脸清楚可辨。不必看出是自拍，不要广角怼脸的自拍畸变。不是三脚架肖像、不是宣传人像。背景简单干净，画面平静、可公开展示。");
}


// 服装锁锁的是【这是哪一身】，不是【这一身必须原样穿好】（她 2026-09-20：
// 「服装锁是为了衣服不漂移，但是腹肌完全是可以在穿好衣服的情况下把衣服掀起来的」）。
// ⚠️原来三处锁都只写着「每张图都必须完整穿着」——于是掀衣摆、撸袖子这些【动作】
//   也被当成换装挡掉了。主句仍然是禁令，这一句是放行的泄压阀，三处共用一份。
const OUTFIT_LOCK_GESTURE = "锁住的是【这是哪一身】，不是【这一身必须原样穿好】：掀起衣摆、撩起下摆、撸起袖子、解开一两颗扣子、外套搭在臂弯上、衣领松开——这些是这个人此刻的动作，衣服还是这一身，照画就好。只有换成【另一身衣服】才算违反这把锁。";
// TA 的视角（她 2026-10-11：「约会视角下拍的、男友视角」，再一句：「拍照的不一定是男友，也有可能是朋友、女生朋友、女朋友、暧昧对象」）：
//   镜头就是拍照那个人的眼睛，画面里只有她。机位按关系分三层，越亲近能抽的越多（层由 app.js povFor 定：关系＋好感）。
//   第一层谁都能用；第二层给闺蜜、挚友、暧昧、好感高的；第三层只给恋人。太贴身的写得含蓄，免得真人照被出图审核拦。
// 描述里自己写了「从哪儿拍」的那几种说法——写了就照描述，不再替它掷机位
const POV_SCENE_ANGLE_RE = /对面|身后|背后|回头|侧脸|俯拍|仰拍|低头看|往下拍|往上拍|肩上|肩头|牵着|隔着|旁边|身边|跟在|并排|凑近|近近地|从.{0,10}拍/;
const POV_SLOTS = [
  ["隔着桌子坐在她对面，平视拍过去，桌上的东西在前景虚掉",
    "走在她后面，她正好回头看过来的那一瞬",
    "她没注意到镜头，侧脸在看别处，被随手抓拍",
    "她把手里的东西举到镜头前给拍照的人看",
    "她发现自己在被拍，笑着或者嫌弃地看过来",
    "并排走着，从她身侧平视拍过去，带一点街景"],
  ["凑得很近，画面里只有她的半张脸和眼睛",
    "她冲着镜头做鬼脸、比一个奇怪的手势",
    "拍照那个人的一只手把东西递进画面，她正伸手来接",
    "她刚睡醒或者在发呆，被近距离拍下，头发有点乱"],
  ["拍照那个人牵着她的手，两只手在画面前景，她在后面回头看",
    "她靠在拍照那个人的肩上，从肩头的角度斜着拍她的侧脸",
    "拍照那个人低头看她，从高一点的地方近近地俯拍",
    "她仰着脸看镜头，离得很近，像要说悄悄话"]
];
// TA 帮她拍：画面里看得见的两样（拍她的那几处共用）
const POV_HANDS_LINE = "手机在拍照的那个人手里，她手里没有手机，也没有一条胳膊朝镜头伸过来举着它；她的手怎么放照这一刻的动作来。";
const POV_CANDID_LINE = "这一张她没在看镜头：她在做自己的事、看着别处，是被拍照的那个人随手抓拍下来的。";
const POV_FAR_LINE = "镜头离她有一臂多远，拍得到她腰部以上和一点身边的环境，不是贴着脸的近景。";
const povSlotsFor = tier => { const t = Math.max(1, Math.min(3, Number(tier) || 1)); return POV_SLOTS.slice(0, t).flat(); };
// 小时候的照片（她 2026-10-27 截图：画面写「六七岁的小沈屿白」，出来的是现在的他）。
//   身份锁和参考照（编辑接口 + input_fidelity=high）都在把人钉成现在的年纪，童年照永远画不出来。
//   画面描述里写明是 TA 小时候的，就换一套：年纪照描述、参考照只用来认人，编辑接口也不再要求原样保脸。
//   标记写在提示词开头，generateSelfieImage 认它（选参考图的地方有十来处，都不用改）。
const PHOTO_YOUNGER_MARK = "【这张是小时候的照片】";
// TA 帮她拍（她 2026-11-13 连试几张：描述写侧颜、出来是正脸加一条举手机的胳膊）：编辑接口保真开到 high，
//   为了保住参考照那张正脸，把描述和机位全压掉了。跟小时候那条一样，这一类不要求 high——脸照参考照认，角度跟描述走
const PHOTO_POV_MARK = "【这张是拍照那个人眼里的她】";
function photoYoungerOf(scene) {
  const t = String(scene || "");
  const n = "(?:[一二三四五六七八九十两]{1,3}|\\d{1,2})";
  // 「约莫十一二岁光景」「八九岁模样」这一类（她 2026-11-28 截图：写了十一二岁，出来还是现在的他）：说的就是人那会儿多大，单凭它就算
  const age = new RegExp("(?:大约|大概|约莫|约|才|不过)?" + n + "(?:[、到至-]" + n + ")?(?:多)?(?:周)?岁(?:左右|上下|出头)?(?:的|时|那年|的时候|光景|模样|样子|年纪|那会儿?)").exec(t);
  const num = age ? age[0] : "";
  const small = num && !/(?:1[89]|[2-9]\d|十[八九]|[二三四五六七八九]十)/.test(num);
  const plainAge = small && /(?:光景|模样|样子|年纪|那会儿?)$/.test(num);
  // 少年那几年（她 2026-11-28「十三岁但是看起来还是有点大」）：初中、上中学、十几岁也认；年纪落在 12～17 的按少年画，不按小孩
  const teenWord = /初中|初[一二三](?:时|的时候|那年|那会|运动会|开学|军训)?|上中学|中学(?:时|的时候|那会)|高[一二三](?:时|的时候|那年|那会)|高中(?:时|的时候|那会)|少年时|十几岁|十[二三四五六七]岁/.test(t);
  if (/小时候|童年|儿时|幼儿园|上小学|小学(?:时|的时候|那会)|婴儿时|还是个?小(?:孩|不点|团子)/.test(t) || (small && /照片|老照|旧照|扫描|相册|小时|小[\u4e00-\u9fff]{1,3}(?:，|,|穿|抱|蹲|站|坐)/.test(t)) || plainAge || teenWord) {
    const ageTxt = small ? num.replace(/(?:的|时|那年|的时候|光景|模样|样子|年纪|那会儿?)$/, "") : "";
    const zh = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, m = /(\d{1,2})|(十)?([一二两三四五六七八九])?(十)?/.exec(ageTxt.replace(/^(?:大约|大概|约莫|约|才|不过)/, ""));
    const n0 = m && m[1] ? Number(m[1]) : m && (m[2] || m[3] || m[4]) ? (m[2] ? 10 + (zh[m[3]] || 0) : (zh[m[3]] || 1) * (m[4] ? 10 : 1)) : 0;
    const teen = n0 ? n0 >= 12 && n0 <= 17 : teenWord;
    return { age: ageTxt, teen };
  }
  return null;
}
// 以后的样子（她 2026-11-28「十八岁的角色，生成他十年后三十年后五十年后」「字要对男女都适用」「我的照片也要可以」）：
//   跟小时候那张同一个道理——身份锁把人钉在现在的年纪，往老里画永远画回现在。认出来就换一套：年纪照描述，参考照只用来认人。
//   「我」的照片也是拿 photoMe 当主角走 buildPhotoPrompt，所以她的照片一样有
const PHOTO_OLDER_MARK = "【这张是以后的样子】";
function photoOlderOf(scene, nowAge) {
  const t = String(scene || "");
  const zh = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 几: 0 };
  const num = x => { x = String(x || ""); if (/^\d+$/.test(x)) return Number(x); const m = /^([一二两三四五六七八九])?(十)?([一二三四五六七八九])?$/.exec(x); if (!m || !(m[1] || m[2] || m[3])) return 0; return m[2] ? (m[1] ? zh[m[1]] : 1) * 10 + (m[3] ? zh[m[3]] : 0) : zh[m[1]] || 0; };
  let years = 0, age = 0;
  const ym = /(\d{1,2}|[一二两三四五六七八九十]{1,3})\s*年(?:以|之)?后/.exec(t);
  if (ym) years = num(ym[1]);
  const am = /(\d{2}|[二三四五六七八九]十[一二三四五六七八九]?)(?:多)?岁(?:的|时|那年|的时候|左右)/.exec(t);
  if (am) age = num(am[1]);
  const word = /中年|老年|晚年|老了(?:以后|之后)?|变老|年迈|白发苍苍|满头白发|退休(?:以后|之后|了)|当了?(?:爷爷|奶奶|外公|外婆)|很多年(?:以|之)?后|几十年(?:以|之)?后/.test(t);
  const n0 = Number(nowAge) || 0;
  if (!years && !word && !(age && (n0 ? age >= n0 + 8 : age >= 35))) return null;
  if (!age && years && n0) age = n0 + years;
  const band = age ? (age >= 60 ? "old" : age >= 40 ? "mid" : "adult") : /老年|晚年|老了|变老|年迈|白发苍苍|满头白发|爷爷|奶奶|外公|外婆|几十年/.test(t) ? "old" : /中年|退休/.test(t) ? "mid" : years >= 30 ? "old" : years >= 15 ? "mid" : "adult";
  return { years, age, band };
}
// 合照得是画面里真有两个人（群友 2026-10-27：「为什么让 char 发照片自动生成我们的合照，描述词里也没有」）：
//   模型 kind 填了 duo、画面描述却只写了他一个人，原来照样拿两张参考照画成合照。
//   画面里一点没提到另一个人，就按他自己的照片拍。
// 把别处搬来的日记拆成一篇篇（群友 2026-11-25「char 的日记能不能自己填，我想把别的小手机的 char 搬过来」）：
//   认行首的日期（2025年3月1日 / 2025-03-01 / 2025.3.1 / 3月1日 / 3/1），一个日期起一篇，日期那行剩下的字当标题；
//   一个日期都认不出就整段当一篇，日子用 fallbackTs
function diaryImportParse(text, fallbackTs, nowTs) {
  const lines = String(text || "").replace(/\r/g, "").split("\n"), out = [], now = new Date(nowTs || Date.now());
  const RE = /^\s*(?:(\d{4})\s*[年\-./]\s*)?(\d{1,2})\s*[月\-./]\s*(\d{1,2})\s*日?(?:[\s,，、·:：|｜-]+(.*))?$/;
  let cur = null;
  lines.forEach(l => { const m = l.match(RE);
    if (m && (m[1] || /月/.test(l) || /^\s*\d{1,2}\s*[\/.]\s*\d{1,2}\s*(?:[\s,，:：]|$)/.test(l))) {
      let y = m[1] ? Number(m[1]) : now.getFullYear(); const mo = Number(m[2]) - 1, d = Number(m[3]);
      let dt = new Date(y, mo, d, 22, 30, 0, 0); if (!m[1] && dt.getTime() > now.getTime()) dt = new Date(y - 1, mo, d, 22, 30, 0, 0);
      if (mo < 0 || mo > 11 || d < 1 || d > 31 || isNaN(dt.getTime())) { if (cur) cur.body.push(l); return; }
      cur = { ts: dt.getTime(), title: String(m[4] || "").trim().slice(0, 40), body: [] }; out.push(cur);
    } else { if (!cur) { cur = { ts: fallbackTs || now.getTime(), title: "", body: [] }; out.push(cur); } cur.body.push(l); } });
  return out.map(x => ({ ts: x.ts, title: x.title, paras: x.body.join("\n").split(/\n\s*\n|\n/).map(t => t.trim()).filter(Boolean) })).filter(x => x.paras.length);
}
// 角色发的朋友圈谁看得见（她 2026-11-26「角色能发仅我可见或者范围可见吗」）：m.visibleTo 是名单（"me"＝她）就只这几个人看得见；
//   m.hiddenFrom 里的看不见；发的人自己总看得见。她自己发的那几条照旧走她那套
function momCharSees(m, viewerId) {
  if (!m) return false; const v = String(viewerId || "");
  if (String(m.characterId || "") === v) return true;
  if (Array.isArray(m.visibleTo) && m.visibleTo.length && !m.visibleTo.map(String).includes(v)) return false;
  return !(Array.isArray(m.hiddenFrom) && m.hiddenFrom.map(String).includes(v));
}
function photoDuoSaid(scene, uName) {
  const t = String(scene || "");
  // 挽着／搂着／牵着 后面得是个人（她 2026-11-30 截图：「另一手挽着装了玉米和牛柳的购物篮」被当成两人照，把她画进了超市）
  if (/合照|合影|两个人|两人|俩人|我们|我俩|咱们|一起|并肩|(?:挽|搂|牵)着(?:她|你|我|对方|手|胳膊|腰)|靠在.{0,4}(?:肩|怀)|抱着(?:她|你)|她|你/.test(t)) return true;
  const n = String(uName || "").trim();
  return !!n && n.length >= 1 && t.indexOf(n) >= 0;
}
// 线下「这一幕」（她 2026-11-24 转群友：「线下可以有第三视角的图片，就是那种全景图」）：
//   合照走的是自拍那张机位表，拍出来都像两个人自己举着手机；这一张是旁边的视角拍下这一幕，人在环境里。
//   只写镜头语言（远近、高低、朝向、构图），最后一格把这条轴还给模型——跟上面那几张表同一个写法
const PHOTO_SCENE_SHOTS = [
  "远一点的全景，人物全身都在画面里，周围的环境完整",
  "从侧面看过去，人物在画面一侧，另一侧是环境",
  "从门口或稍远处看进来，人在画面中间偏远",
  "稍高一点往下看，能看清人和人之间的距离",
  "隔着前景拍，前景是虚的，人在后面清楚",
  "平视的中景，人物到膝盖左右，背景交代清楚在哪",
  "很远，人在画面里只占一小块，场景是主角",
  "这一张的机位你自己定：挑一个合这个时刻、又是旁观视角的角度"
];
function photoSceneShotLine(seed) {
  const n = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : Math.floor(Math.random() * 100000);
  return "【这一张是这一幕的画面·旁观视角】不是谁举着手机拍的：像旁边有人、或者镜头远远拍下了这一幕，画面里没有人拿手机对着镜头，人物不看镜头，照自己正在做的事。"
    + "这一张的机位：" + PHOTO_SCENE_SHOTS[n % PHOTO_SCENE_SHOTS.length] + "。参考图只决定这是谁，角度和构图照这一句来。";
}
// 真人少见的发色、瞳色、耳朵：不管什么画风，都是这个人的设定。人物照和同人图共用这一份（她 2026-11-28：金发角色和白发的她被画成两个棕发）
const RARE_LOOK_RE = /(银|白|粉|蓝|紫|绿|红|金|彩虹|渐变)[色]?(长|短|卷)?发|(紫|红|金|粉|银|异色)[色]?(瞳|眼睛|眼眸)|猫耳|兽耳|狐耳|精灵耳|尾巴/;
// 好几个人一起画时：谁外貌里写着这类长相，点名说一句照原样画
function rareLookLine(people) {
  const hit = (people || []).filter(x => x && RARE_LOOK_RE.test(String(x.appearance || "")));
  if (!hit.length) return "";
  return hit.map(x => "「" + (x.remark || x.name || "TA") + "」").join("") + "外貌里写的发色、瞳色、耳朵就是本来的样子，照设定原样画出来，不跟着画风或参考图里的光线变成黑发棕发。";
}
if (typeof window !== "undefined") window.rareLookLine = rareLookLine;
function buildPhotoPrompt(char, sceneDesc, st, opts) {
  // 设定里【明说了画风】才算二次元：只认画风词。
  //   ⚠️发色瞳色、兽耳不算（她 2026-10-05：「有些人喜欢真人的兽耳或者银发之类的，你不能以偏概全」）——
  //   那些颜色真人照片里也照样要保留，归下面 RARE_LOOK 那一句管，跟画风无关。
  const ANIME_HINT = /二次元|动漫|动画风|漫画|立绘|插画|赛璐璐|\banime\b|\bmanga\b/i;
  // 真人少见的发色、瞳色、耳朵：不管什么画风，都是这个人的设定，照样画出来
  const RARE_LOOK = RARE_LOOK_RE;
  opts = opts || {};
  // 每一张【现掷一个机位】（她 2026-09-20：「生图还是太过于偏向锁脸的那个角度，
  // 我之前调过的还是走一样的角度」）。
  // ⚠️她 2026-08-25 那次加的「参考图只锁人，不锁镜头」是一句【请求】，而有参考照时走的是
  //   /v1/images/edits + input_fidelity=high——那个接口的本职就是【保住输入】。
  //   跟一个专门负责「别改」的接口讲道理，它十次有八次不改。
  //   所以这儿掷轴不掷答案：由代码替这一张点名机位、距离、朝向，模型只负责画。
  //   （施工规则/bans-make-it-dumber.md：该加约束时掷轴、别掷答案。）
  // ⚠️掷的是【镜头】，不是【这是谁】：五官、脸型、发色瞳色那几条锁一个字都不动。
  const PHOTO_SHOTS = [
    "手机举高一点、镜头略微俯视，脸略仰",
    "手机放低、镜头略微仰视，下颌线和脖颈进画",
    "手臂伸直、平视，标准的一臂距离",
    // 她 2026-10-12：「我给正脸也都是这种角度」——表里没有一格是真正的正脸平视，补上
    "正对镜头、镜头和眼睛一样高，脸端正不歪不低头，五官完整露出来",
    "很近的近距离特写，脸占满大半个画面",
    "拉远一点的半身，能看见身处的环境",
    "侧过身、越过肩膀回头看镜头",
    // 对镜自拍：拍到的是【镜子里】的他——手机在他自己手里、跟着出现在镜中。
    //   原来只写「手机在画面里」，模型就镜中画一个人、镜头前再伸进一只举手机的手（她 2026-10-01：「哪儿来的第三只手」）。
    "站在镜子前对镜自拍：画面就是镜子里的他，举手机的那只手和手机都在镜子里，镜头前面没有别的手伸进画面",
    "视线没看镜头，看向别处或手里的东西",
    // v72.38：原来「低着头只露小半张脸」和「半张脸在画面边缘被裁掉」是同一件事的两种说法，
    //   并成一格，空出来的那格换成【手不在画面里】那一档——她要的「看不出是自拍」最典型的就是它。
    "只露出半张脸：低着头目光朝下，或者脸在画面边缘被裁掉一半",
    "斜着拿手机，画面有点歪，像随手一按",
    "手机搁在桌上或架在什么东西上、开着定时拍的，人退开一点，手不在画面里",
    "逆着光，脸的一侧偏暗",
    // 她 2026-10-16「照相馆机位是不是也很少要不要多加点」→「太具体了不要」→「我让你加啊」：
    //   加，但只写镜头语言（远近、高低、朝向、构图），不写道具和动作——那些交给场景和模型。
    //   「从很低往上」「从正上方往下」这种极端俯仰不加：她「这个好看吗你就加」——人拍出来不好看的角度不进表。
    //   最后一格把这条轴整个还给模型（bans-make-it-dumber.md：代码不是关门，是关一部分门）。
    "侧脸，轮廓对着镜头",
    "人在画面一边，另一边留空",
    "前景挡住一点，前景是虚的",
    "表情没摆好，抓到的是半截",
    "这一张的机位你自己定：挑一个跟上面这些都不一样、又合这个时刻的角度"
  ];
  const PHOTO_SHOTS_OTHER = [
    "远一点的全身，人在环境里",
    "从侧面拍的半身，没看镜头",
    "走动中被抓拍的一张",
    "坐着，镜头略低，从下往上",
    "背对镜头回头的一瞬",
    "站着平视的日常人像",
    "俯拍，人在画面中下方",
    "近一点的上半身，视线偏开",
    "很远，人在画面里只占一小块",
    "很近的侧脸",
    "人在画面一边，另一边留空",
    "隔着前景拍，前景是虚的",
    "这一张的机位你自己定：挑一个跟上面这些都不一样、又合这个时刻的角度"
  ];
  // photoShotPick（上面那份公共的）来这儿借表：表只写在这一处
  if (char === "__shots") return { self: PHOTO_SHOTS, other: PHOTO_SHOTS_OTHER };
  // 合照的【两个人怎么待在一起】（她 2026-09-24：「为啥合照也都是一种姿势」）。
  // 上面那张机位表是给【一个人自拍】写的，合照也从那儿抽——它只管镜头，
  //   从没说过两个人之间是什么样子。没人说，模型就回到最常见的那一张：
  //   两个人都正对镜头、脸贴脸或者她靠在他胸前。每张合照都是这张。
  // 掷的是【两人之间的关系形状】，不是答案：谁贴谁、看不看镜头、在做什么，
  //   具体怎么摆还是由场景和这两个人自己定。
  const PHOTO_DUO_POSES = [
    "两个人都看着镜头，但隔着一点点距离，像在路边随手一拍",
    "一个人看镜头，另一个人正侧过脸看着对方",
    "两个人都没看镜头，正在说话或笑，被抓到的一瞬",
    "♥一个人从背后环住另一个人，下巴搁在对方肩上",
    "♥并肩坐着，只拍到肩膀以上，头微微挨在一起",
    "一个人在闹，另一个人一脸无奈或躲镜头",
    "两个人面对面，镜头从侧面拍到两张侧脸",
    "一个人低头在做什么，另一个人凑过来看",
    "手机高举俯拍，两个人仰着脸挤进画面",
    "一前一后，前面那个人清楚，后面那个人稍微虚一点",
    "两个人离得很近，都没看镜头",
    "两个人隔开一点距离，一个看着另一个",
    "只拍到两个人的背影",
    "两个人在做同一件事",
    "一个人在笑，另一个人看着对方",
    "这一张两个人怎么待在一起你自己定：挑一个跟上面这些都不一样、又合这个时刻的样子"
  ];
  function photoDuoPoseLine(seed) {
    // ♥ 开头的那几格是恋人才摆的（环抱、头挨着）：闺蜜 / 挚友 / 家人空间不抽它（她 2026-10-16）
    const pool = PHOTO_DUO_POSES.filter(x => !(opts.notLover || younger) || x.charAt(0) !== "♥").map(x => x.replace(/^♥/, ""));
    const n = Number.isFinite(seed) ? Math.abs(Math.floor(seed / 7)) : Math.floor(Math.random() * 100000);
    let idx = n % pool.length;
    if (idx === buildPhotoPrompt._lastDuoPose) idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
    buildPhotoPrompt._lastDuoPose = idx;
    // ⚠️这一格只是【没人指定时】的默认（她 2026-09-24：「如果我说让他特定姿势或者我俩特定姿势，
    //   能 override 这个轴吗」）。画面描述里点名了姿势——不管是她要的还是他自己写的——就照那个拍，
    //   这一格让路。原来末尾那句「别又回到贴着脸那一张」删掉：她真要贴脸时它会跟她对着干。
    return "【两个人的姿势·只在画面描述没写的时候用】如果上面「场景/正在做什么」那一句已经写明了两个人怎么站、怎么抱、看不看镜头，一律照那一句来，这一条不用管。"
      + "没写的话，这张就是：" + pool[idx] + "。谁在左谁在右、表情怎么样，按此刻的场景和这两个人自己来。";
  }
  // 上一张掷到的那个格子记在函数自己身上：连着两张同一个机位，看起来跟没掷一样——
  // 而「还是走一样的角度」正是她报的那句话。
  function photoShotLine(kind, seed) {
    const list = opts.pov ? povSlotsFor(opts.pov.tier) : kind === "self" || kind === "duo" ? PHOTO_SHOTS : PHOTO_SHOTS_OTHER;
    const n = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : Math.floor(Math.random() * 100000);
    let idx = n % list.length;
    if (idx === buildPhotoPrompt._lastShot) idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    buildPhotoPrompt._lastShot = idx;
    return "【这一张的机位·由这次拍摄决定，不许沿用参考图】" + list[idx]
      + "。**这一条比参考图里的角度优先**：参考图只决定这是谁，机位、脸的朝向、视线看哪儿、表情一律照这句来，"
      + "哪怕参考图里是另一个角度也要换过来。也别滑回出图最常见的那一张（手机略高、斜着俯拍、低头、头发遮住眼睛）——这一格写的是什么角度就是什么角度。"
      + "**但「场景/正在做什么」那一句已经点名了机位或姿势的，照那一句来**——那是这一张被要求的样子，这一格只管没人说的时候。";
  }
  const kind = ["self", "other", "duo"].includes(opts.kind) ? opts.kind : "self";
  // 合影点名单（v53.85）：详见下面的多人分支。必须在这里就声明——底下有好几处措辞要用它判断，
  // 声明写在使用点后面会直接 TDZ 崩掉（小剧场那次 prevPhoto 就是这么炸的）。
  const cast = Array.isArray(opts.cast) ? opts.cast.filter(x => x && String(x.name || "").trim()) : [];
  const multi = cast.length >= 2;
  const me = opts.me || null;
  const uName = (me && me.name) || "对方";
  const cName = char.name || "TA";
  const photoStyle = ["realistic", "reference", "anime"].includes(char.photoStyle) ? char.photoStyle : "realistic";
  const visualCanon = String(char.photoCanon || "").trim();
  const fixedOutfit = String(char.photoOutfit || "").trim();
  const currentWearing = freshPhotoWearing(st);
  // 衣柜（v57.83）：角色卡没锁行头、此刻穿着也过期时，图像端以前只能靠人设里的
  // 只言片语猜——于是衣柜里挂着八身，出图一身都用不上（她 2026-08-29）。
  // 优先级不动：photoOutfit（手动锁死）＞ 此刻真穿着 ＞ 衣柜里真有的 ＞ 人设。
  const closetText = (!fixedOutfit && !currentWearing) ? String(opts.closet || "").trim() : "";
  // 人设不能只服务聊天：其中的时代、年龄、性别、种族与服装同样是生图事实。
  // 控长避免把超长角色卡整份塞进图像端；显式 photoCanon/photoOutfit 仍拥有最高优先级。
  const personaVisualSource = String(char.persona || "").trim().slice(0, 900);
  const identityText = [visualCanon, char.appearance, personaVisualSource].filter(Boolean).join("\n");
  const clothingText = [fixedOutfit, currentWearing, closetText, char.appearance, personaVisualSource].filter(Boolean).join("\n");
  const wantsLightArmor = /(?:骑士|铠甲|盔甲|护甲|armor|armour)/i.test(clothingText) && /(?:不厚重|不笨重|轻便|轻型|轻甲|修身|贴身|灵活|便于行动|lightweight|slim|fitted)/i.test(clothingText);
  // ⚠️年龄数字要整数认（群里 2026-10-23「有的角色生图啥都敏感」）：原来没挡前面的数字，「21岁」里的「1岁」
  //   就被认成一岁——人设写了二十几岁的，生图全被当成儿童加了硬锁。「八岁那年」这种往事也不算现在的年纪；
  //   人设里写着成年的岁数，就以它为准。
  const _minorWord = /(?:幼儿|儿童|小男孩|小女孩|男童|女童|孩童|少年儿童|未成年|\bchild\b|\bminor\b)/i.test(identityText);
  const _minorAge = (globalThis.reLB || RegExp)(String.raw`(?<![0-9０-９])(?:[1-9]|1[0-7])\s*周?岁(?!那|时|的时候|起|以前|之前|前|后)`).test(identityText);
  const _adultAge = (globalThis.reLB || RegExp)(String.raw`(?<![0-9０-９])(?:1[89]|[2-9][0-9])\s*周?岁(?!那|时|的时候|起|以前|之前|前|后)`).test(identityText);
  // 合照也认（她 2026-10-27「合照也能弄吗」）：描述里点了谁小时候就只画小谁；笼统写「小时候」「童年合照」就是每个人都小时候
  const _yNames = multi ? cast.map(x => String(x.name).trim()) : kind === "duo" ? [cName, uName] : [cName];
  // notYounger：调用方知道这张拍的就是现在（照片日记）。光看字会被要求里自己写的「小时候」骗到（她 2026-11-02：「怎么日记还是会生成小时候」）
  const _y0 = char !== "__shots" && !(opts && opts.notYounger) && typeof photoYoungerOf === "function" ? photoYoungerOf(sceneDesc) : null;
  const _yEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const _yNamed = _y0 && _yNames.length > 1 ? _yNames.filter(n => n && new RegExp("(?:小时候的|岁的|小)" + _yEsc(n) + "|" + _yEsc(n) + "(?:小时候|童年|还小)").test(String(sceneDesc || ""))) : [];
  const younger = _y0 ? Object.assign({}, _y0, { names: _yNamed.length ? _yNamed : _yNames }) : null;
  // 小时候也要认得出是谁（她 2026-10-27：「像同一个人小时候嘛」——发型对上了，脸成了一张通用的可爱小孩）：
  //   外貌写了就把那段当线索；没写就叫它自己看参考照挑。表情照描述（描述写板着脸，别画成甜笑）。
  const _yKid = younger && younger.teen ? "中学生" : "孩子";
  const _yLook = younger ? "【小时候也要认得出是谁】" + (String(char.appearance || "").trim() ? "TA 长大后的外貌是：" + String(char.appearance).trim().slice(0, 300) + "。从里面挑最认得出的几样（眼型和眼尾走向、眉形、鼻梁、嘴型、痣这类长在脸上的），" : "")
    + (char.refPhoto || _yNames.length > 1 ? "看参考照，找出这个人脸上最认得出的几样（眼型和眼尾走向、眉形、鼻梁、嘴型和嘴角、痣），" : "")
    + "" + (younger.teen ? "按那个年纪中学生的样子长，脸比现在嫩、骨架还没长开；不要画成一张谁都像的中学生脸。" : "按孩子的比例缩小、柔和一点，长在孩子脸上；不要画成一张谁都像的可爱小孩脸。") + "神情照描述来，描述写的是板着脸、严肃、发呆，就别画成甜甜地笑。" : "";
  const _nowAge = (() => { const m = /(^|[^0-9０-９])(1[89]|[2-9][0-9])\s*周?岁(?!那|时|的时候|起|以前|之前|前|后)/.exec(identityText); return m ? Number(m[2]) : 0; })();
  const older = !younger && char !== "__shots" && !(opts && opts.notYounger) && typeof photoOlderOf === "function" ? photoOlderOf(sceneDesc, _nowAge) : null;
  const isMinor = !!younger || _minorWord || (_minorAge && !_adultAge && !older);
  const isBoy = /(?:小男孩|男童|男孩|少年|男性儿童|\bboy\b)/i.test(identityText);
  const parts = [];
  if (younger && _yNames.length > 1) parts.push(PHOTO_YOUNGER_MARK + "这张合照里，" + younger.names.map(n => "「" + n + "」").join("、") + "是" + (younger.age ? younger.age : "小时候") + "的样子，不是现在的："
    + "照画面描述把" + (younger.names.length > 1 ? "他们" : "TA") + "画成那个年纪的" + _yKid + "——" + _yKid + "的脸型、五官比例、身高和身体比例" + (younger.teen ? "：还在长个子的初高中生，脸上带着青涩、肩背还单薄，一眼看得出不是成年人" : "") + "，衣服照描述来，不穿现在的衣服。"
    + (younger.names.length < _yNames.length ? _yNames.filter(n => younger.names.indexOf(n) < 0).map(n => "「" + n + "」").join("、") + "照现在的样子画，长相照参考图。" : "")
    + "参考照和外貌写的是长大以后的样子，对画小的人只用来认得出是同一个人：发色、眼型、标志性的痣或特征留着，不照搬成年的脸、身材和打扮；下面凡是说「年龄不得改变」「保住参考图的脸和身体」的，对画小的人都按小时候来。"
    + "画面里有" + (younger.teen ? "中学生" : "小孩") + "：两个人怎么待在一起照" + (younger.teen ? "同学之间" : "小孩之间、或者大人带着小孩") + "的样子来（并排站、一起玩、牵着走、各自看镜头），不摆恋人的姿势。"
    + (/老照片|旧照|扫描|相册|胶片/.test(String(sceneDesc || "")) ? "照片本身是那个年代的老照片：颜色发旧、有颗粒和一点褪色，像从相册里扫出来的。" : "") + _yLook);
  else if (younger) parts.push(PHOTO_YOUNGER_MARK + "画面里是「" + cName + "」" + (younger.age ? younger.age : "小时候") + "的样子，不是现在的" + cName + "：照画面描述把 TA 画成那个年纪的" + _yKid + "——" + _yKid + "的脸型、五官比例、身高和身体比例" + (younger.teen ? "：还在长个子的初高中生，脸上带着青涩、肩背还单薄，一眼看得出不是成年人" : "") + "，衣服照描述来，不穿 TA 现在的衣服。"
    + "参考照和下面写的外貌是 TA 长大以后的样子，只用来让人认得出是同一个人：发色、眼型、标志性的痣或特征这些留着，像一个人小时候和长大后那种像；不要照搬成年的脸、身材和打扮，下面凡是说「年龄不得改变」「保住参考图的脸和身体」的，这一张都按小时候来。"
    + (/老照片|旧照|扫描|相册|胶片/.test(String(sceneDesc || "")) ? "照片本身是那个年代的老照片：颜色发旧、有颗粒和一点褪色，像从相册里扫出来的。" : "") + _yLook);
  if (older) {
    const _oLook = older.band === "old" ? "上了年纪的样子：脸上有深一些的皱纹和松下来的皮肤，可以有老年斑，头发花白或全白、也可能稀了，身形比年轻时单薄或发福、背可能微微弯了，眼神里是这些年攒下来的东西"
      : older.band === "mid" ? "人到中年的样子：眼角和法令纹出来了，脸上的肉往下走了一点，发际线、发量和体型跟着岁数变，鬓角可能有几根白头发，整个人比现在沉稳"
      : "照这个岁数该有的样子长：比现在大多少就长开多少，脸上的稚气退掉、轮廓更分明，皮肤、身形、打扮和气质都是那个年纪的人";
    const _oWho = _yNames.length > 1 ? _yNames.map(n => "「" + n + "」").join("、") : "「" + cName + "」";
    parts.push(PHOTO_OLDER_MARK + "画面里" + (_yNames.length > 1 ? "的" + _oWho + "都是" + (older.years ? older.years + "年后" : "以后") : "是" + _oWho + (older.age ? older.age + "岁" : older.years ? older.years + "年后" : "以后")) + "的样子，不是现在的：" + _oLook + "。衣服照描述来，不穿现在的衣服。"
      + "参考照和下面写的外貌是现在的样子，只用来让人认得出是同一个人：眼型和眼尾走向、眉形、鼻梁、嘴型、痣这些长在脸上的留着，像一个人年轻时和这个年纪那种像；不要照搬现在的年纪，下面凡是说「年龄不得改变」「保住参考图的脸和身体」的，这一张都按这个年纪来。");
  }
  if (!younger && !older && (multi || kind === "duo" || char.refPhoto)) parts.push("【首要任务：人物身份】所有人物参考图都是硬性身份来源。可改变姿势、表情、服装与背景，但不得重画、混合、平均化或替换任何参考人物的脸；无法保留全部身份时应失败，而不是生成陌生人。");
  // 每个角色独立控制画风；旧角色无字段时继续沿用写实，避免升级后突然变画风。
  // 照相馆拍之前挑了画风（opts.paint）：那就不是照片——写实总纲整段不发，不然「手机随手拍的生活照、真实皮肤纹理」那一大段
  //   会压过开头那句画风，挑了日系动画照样出真人（群友 2026-10-17）
  if (opts.paint) {
    parts.push("生成一张【" + String(opts.paint).slice(0, 40) + "】画风的图，不是照片：人物比例、线条、上色、质感和背景画法通篇按这种画风来，不要真人照片质感、不要写实皮肤纹理和摄影光影。人物参考图只用来认长相。");
  } else if (photoStyle === "anime") {
    parts.push("生成一张【精致的二次元动画插画】。必须保持 2D anime illustration / cel-shaded illustration 的视觉语言：清晰自然的线稿、动画式五官与发丝、协调的赛璐璐或柔和插画上色。**不要真人化，不要摄影质感，不要真实皮肤毛孔，不要 3D/CG，不要把角色改造成现实演员。**若有参考图，保留其中人物的二次元身份设计、发型、角、瞳色、配色与辨识度。");
  } else if (photoStyle === "reference") {
    parts.push("生成一张新场景图片，并【严格沿用第一张人物参考图的视觉媒介与画风】。参考图若是二次元/漫画/插画，就保持相同的 2D 线稿、上色与角色设计，绝不真人化；参考图若是真人照片，就保持自然写实摄影；若没有可用参考图，则采用自然写实的生活照片风格。不要擅自把 2D 改成 3D 或真人，也不要把真人改成动漫。");
  } else {
    // —— 写实总纲（默认，兼容现有角色）——
    parts.push((opts.cinematic ? "生成一张【写实电影剧照】，要自然的实拍摄影质感：" : "生成一张【手机随手拍的生活照】，要自然的写实照片质感：")+"真实的皮肤纹理（有毛孔、细纹、绒毛、不均匀的肤色和自然瑕疵，绝不能磨皮成塑料般光滑）、真实的环境光和自然投影、镜头的浅景深与轻微噪点、抓拍时难免的一点点动态模糊或不完美构图。**必须像真实照片，不是插画、不是动漫、不是 3D/CG 渲染、不是 AI 感很重的精修图、不是影楼摆拍硬照、不是杂志封面。**");
    // 「跟随参考图」是叫模型自己去看参考图定画风——可站点锁不住脸、参考图没被读到时，它只能瞎猜，
    //   多半猜成真人照片，白发紫瞳就被「纠正」成黑发黑眼（她 2026-10-05，芸的截图）。
    //   设定文字里明摆着是二次元的，就直接说出来，不全押在参考图上。
    if (ANIME_HINT.test([char.appearance, visualCanon, personaVisualSource].filter(Boolean).join("\n")))
      parts.push("【这个角色是二次元形象】设定里写明了是二次元——就算看不清参考图，也按二次元插画来画，别画成真人照片。");
  }
  // 世界书·生图紧跟画风那一句（群里 2026-11-08：「加了提示词世界书，生出来还是 GPT 原生感，同一段在别处用有效」）：
  //   原来它排在手、体态、身体锁、人设、身份锁那一长串后面，提示词一长就被稀释；画风、质感本来就该跟画风那句挨着说。
  //   身份锁和未成年锁照旧在后面压着，跟它冲突时以那两样为准（那句写在 imgLorePart 里）
  // 画面里有她（她自己是主角、合照里的她、两人照）就把「me」也算进在场：世界书「谁能拿到」挑了「我」的那几条生图设定这时才带（2026-11-28）
  const _imgIds = [char && char.id].concat((opts && opts.cast || []).map(c => c && c.id)).filter(Boolean).map(x => x === "__me" ? "me" : x);
  if ((opts && opts.kind === "duo" && opts.me) && _imgIds.indexOf("me") < 0) _imgIds.push("me");
  const _imgLore = typeof imgLorePart !== "function" ? "" : imgLorePart(_imgIds, sceneDesc);
  if (_imgLore) parts.push(_imgLore);
  // 小时候的样子写在世界书·生图里（她 2026-12-13「她不能直接放世界书或者生图描述吗」）：翻出来了就照那段，别再拿长大后的外貌往小里推
  if (_imgLore && younger) parts.push("【小时候照世界书】上面画面设定里要是写了谁小时候长什么样，画小时候的那个人就照那段来；长大后的外貌和参考照只用来认得出是同一个人。");
  // 外貌提前（她 2026-10-05：「要不要把外貌移前一点」）：原来单人照的外貌排在手、体态、身体锁、人设那一长串后面，
  //   提示词一长就被稀释。单人照挪到画风后面第一句；双人／多人照按名字对应参考图，仍在下面各自那一段里写。
  const soloLook = !(kind === "duo" || multi) && char.appearance && char.appearance.trim();
  if (soloLook) parts.push("【「" + cName + "」长什么样·务必贴合】" + char.appearance.trim() + "。" + (opts && opts.cosplay ? "（这一张是 cos：发型、发色、发饰、瞳色不照这里，照 cos 的角色。）" : ""));
  // 银发、紫瞳、兽耳这些：写实照片里也是设定，不许被「真人常见」拉回黑发黑眼
  // cos 的那一张（她 2026-12-04「漫展没锁发型发饰眼睛颜色啥的吧 cos肯定得还原角色」）：发色、瞳色照 cos 的角色，不照本人设定
  const cosplay = !!(opts && opts.cosplay);
  // 她这一张写了要换发型／发色（群友 2026-12-10「提示词写了换发色和发型，它还是原来参考照里的发型」）：
  //   默认发型发色锁在参考照上；描述里明说要换（「换／染／剪……」），或者直接点名一种发色、发型（她 2026-12-10「半扎发型、粉发之类的呢」），
  //   这一张就只拿参考照认脸，头发照写的来。光说长发短发、摸头发这种不算
  const hairAsk = !cosplay && /(换|改|剪|染|烫|变|留|扎|盘|编|梳|弄)[^，。,.!！?？\n]{0,8}(头发|发型|发色|刘海|短发|长发|卷发|直发|马尾|辫|发尾)|(头发|发型|发色|刘海)[^，。,.!！?？\n]{0,6}(换|改|变|染|剪|烫|成)|[红橙黄绿青蓝紫粉白黑金银灰棕茶]色?的?(头发|发(?![生现出展动布挥言烧呆怒火])|毛)|半扎|高马尾|低马尾|双马尾|丸子头|公主切|狼尾|鲻鱼头|寸头|板寸|波波头|大波浪|麻花辫|编发|盘发|披发|齐刘海|空气刘海|八字刘海|中分|偏分|背头|挑染|渐变发/.test(String(sceneDesc || ""));
  // 「这个人这一张在出 cos 吗」只写在这一处：下面点名发型发色的那几句（参考图对应关系、各人外貌、最前面那一句）
  //   原来各自写一遍 /^cos /，改的时候漏一处就有一句还在说「照参考图的发色」，模型拿两句矛盾的最高优先级没法办。
  //   跟着逛的她没出 cos，她的发型发色照旧照参考图——所以这是按人问，不是按整张图问。
  const cosWear = x => cosplay && /^cos /.test(String((x && (x.outfit || x.photoOutfit)) || ""));
  if (!cosplay && soloLook && RARE_LOOK.test(char.appearance)) parts.push("外貌里写的发色、瞳色、耳朵就是这个人本来的样子，照设定原样画出来，别改成黑发黑眼。");
  // 合照里也一样（她 2026-11-28）：谁外貌里写着金发白发这些，点名照原样画
  else if (!cosplay && multi && rareLookLine(cast)) parts.push(rareLookLine(cast));
  // 手部/肢端解剖（治 AI 经典翻车：比耶少一根手指、多指并指）——correct hands 关键词一起上
  parts.push("【手脚必须解剖正确】correct human hands, exactly five fingers per hand, anatomically correct fingers——每只手正好五根手指、每只脚五根脚趾；比耶(V手势)/比心/挥手/竖大拇指/握东西/十指相扣时，手指的数目、长短、朝向和关节都要正确自然，**绝对不许多指、少指、断指、并指融合、手指扭曲畸形或长度诡异**。手若入镜就照实画对，拿不准就让手自然下垂/插兜/被遮挡，也别画错。");
  // 两个人牵手（2026-10-07 群友截图：牵的手绞成一团）：十指相扣是生图模型最常画坏的姿势，
  //   描述没点名要十指相扣，就画最简单的那种握法——手指交叠越少越不容易画怪。
  if (/牵手|牵着|握着.{0,4}手|手牵|十指相扣|拉着.{0,3}手/.test(String(sceneDesc || ""))) parts.push(/十指相扣/.test(String(sceneDesc || ""))
    ? "【牵手】描述里写了十指相扣：画干净的十指相扣，两只手手指一根压一根交替，每只手正好五根、看得出是谁的手，不糊成一团。"
    : "【牵手】画最简单、最不容易画错的握法：一只手的手掌握住另一只手（hand in hand, simple palm grip），两只手各自五根手指清楚分开、看得出是谁的手；不要十指相扣、不要手指缠绕交错。");
  // 数手：拿手机的那只也算（她 2026-10-01 对镜自拍截图：镜里两只手在掀衣服，画面边上又伸进来一只举手机的）
  parts.push("【数一数手】画面里每个人一共只有两条胳膊、两只手——举手机的那只也算在这两只里；画面边缘不许再伸进一只多出来、不属于任何人的手。");
  // 身体也属于人物身份。旧版曾要求“凌驾于参考图身体”，会造成脸没变、肩宽体型却被职业刻板印象重画。
  if (!younger && !older) parts.push("【身体身份锁，与脸同等重要】若提供人物参考图，必须保留同一个人的原始骨架与身体轮廓：肩宽、颈肩比例、躯干厚度、胸廓、腰线、四肢粗细、身高观感和整体体型都不得改变；不要增肌、加宽肩膀、加厚胸背，也不要因为『骑士／战士／军人』等职业词自动生成壮汉体格。只修复明显的解剖错误，不得以『更健康／更强壮』为理由重塑身体。若没有参考图，则严格服从身份锁和外貌设定；设定未写体型时使用普通自然体型，不做职业刻板补全。");
  // 体态·治「驼背」和「偷感」（v48.52）：抓拍质感不等于畏缩——人要挺拔松弛
  parts.push("【体态自然挺拔，别驼背别『偷感』】good posture, upright relaxed natural stance, straight back, shoulders relaxed and open, confident at ease——脊背基本挺直、肩膀自然打开别缩着、脖子别前伸、下巴别往里缩；**绝不许含胸驼背、缩肩弓背、佝偻畏缩**。神态松弛自在、大方自然，像很自在地在自拍/被拍，**绝不要躲闪、拘谨、猥琐、鬼鬼祟祟、偷拍似的那种『偷感』**。哪怕是随手抓拍，人也站得/坐得舒展从容。");
  // 参考照负责像谁；角色卡负责是谁、什么年龄与穿什么。两路约束必须同时生效。
  if (!younger && !older) parts.push("【参考照与角色设定同时锁定】参考照用于固定脸、五官、" + (cosplay ? "脸型（参考照里的发型、发色、刘海这张都不照）" : hairAsk ? "脸型（参考照里的发型、发色、刘海这张不照，照描述里写的）" : opts && opts.hairFree ? "发色（参考照里的发型、刘海这张不照）" : "发型") + "和人物身份" + (photoStyle === "reference" ? "，并锁定参考图的视觉媒介与画风" : "") + "；角色档案与人设用于固定年龄、性别表达、种族、体型、时代" + (fixedOutfit ? "" : "和服装") + "。不得只参考脸而忽略文字设定，也不得让参考照中冲突的身体或服装覆盖角色设定。场景和姿势可以变化，人物身份事实绝不能变化。"
    // 这一张锁了衣服（比如邮票限时池的节日装）：衣服只听服装锁，人设和参考照里平时那身都不算（她 2026-11-04：万圣夜卡张张穿着参考照那件黑羽绒服）
    + (fixedOutfit ? "这一张的衣服只看后面的服装锁：人设、外貌里写的常穿衣物和参考照里那身衣服都不算，别把它们穿到这张图上。" : ""));
  // IF 卡（她 2026-11-08：群里古风想要长发，有的画得出有的画不出）：发型跟着这一张的主题走，发色、五官照旧锁
  if (cosplay) parts.push("【这一张是 cosplay·还原角色】发型、发色、刘海、发饰、瞳色（戴美瞳）、妆面、耳朵尾巴这类配件，一律照 cos 的那个角色的原作还原，写在下面各人的服装里；跟参考照、外貌设定里本人的发型发色瞳色不一样也照 cos 来。只有脸、五官、脸型、体型是这个人本人的，认得出是他。");
  else if (hairAsk) parts.push("【这一张的发型发色】描述里写了这一张要换的发型、发色，就照写的画；参考照里原来的发型、发色、刘海，人设和外貌里写的发型发色，这一张都不算。五官、脸型、瞳色还是照参考照和设定。");
  else if (opts && opts.hairFree) parts.push("【这一张的发型】发型（长短、束法、刘海）照这一张的场景和主题来，可以跟参考照不一样，比如古风就留长发或束发；发色、五官、脸型、瞳色还是照参考照和设定，不变。");
  if (personaVisualSource) parts.push("【角色完整人设中的视觉事实】以下人设不是气氛建议；凡涉及年龄、性别、种族、身体特征、时代与衣着，均为必须遵守的 canon" + (cosplay ? "（这一张 cos 例外：发型、发色、发饰、瞳色和衣着照 cos 的角色）" : hairAsk ? "（这一张的发型、发色例外，照描述里写的）" : "") + "：" + personaVisualSource + "。");
  const accessories = String(char.photoAccessories || "").trim();
  // cos 那一张不带：眼镜、耳钉这些会把角色还原搅掉
  if (accessories && !cosplay) parts.push("【随身不摘的东西·每张都要有】" + (kind === "duo" || multi ? "「" + cName + "」" : "人物") + "身上始终带着：" + accessories + "。它们与换不换衣服无关,不因场景、季节或服装变化而消失或改动;戴的位置、数量、款式每张保持一致。");
  if (visualCanon) parts.push("【最高优先级·身份锁】" + visualCanon + "。年龄、性别、种族、体型与身体特征不得擅自补全、成熟化、女性化、男性化或随机改变。" + (cosplay ? "这一张 cos：发型、发色、发饰、瞳色照 cos 的角色，不算改了身份。" : ""));
  // 单人照也把性别写死（她 2026-12-18「朋友圈限时动态之类的生图都是送了人设和性别的对吧」→「加吧」）：
  //   原来只有多人照单写一句性别，单人照全靠人设前 900 字和参考照——人设前面没写明、又没传参考照的就可能画反。档案里那一栏跟多人照同一个认法
  if (!multi) { const _g = String(char.gender || (char.id && typeof window !== "undefined" && typeof window.__charGenderOf === "function" ? window.__charGenderOf(char.id) : "") || "").trim().toLowerCase();
    const _sx = /^(女|她|女性|女生|f|female|woman)$/.test(_g) ? "女性" : /^(男|他|男性|男生|m|male|man)$/.test(_g) ? "男性" : "";
    if (_sx) parts.push("【性别·不得改】" + (char.name || "画面里这个人") + "是" + _sx + "，照这个画，不许因为衣着、发型或气质画成另一种性别。"); }
  if (isMinor) parts.push("【未成年人安全与解剖硬锁】这是儿童／未成年角色：必须呈现明确、自然、符合设定年龄的儿童身体比例和第二性征；穿着完整、姿态与镜头完全非性化，禁止成人化、性感化、胸部曲线、乳沟或夸张身体特征。" + (isBoy ? "该角色是男孩／男童：胸廓必须是自然平坦的男童胸廓，绝对不能生成女性乳房或胸部隆起。" : "") + "即使参考图或场景有歧义，也以儿童身份锁为准。");
  // —— 主体人物 ——
  // 合影点名单（v53.85）：opts.cast = [{name, appearance, outfit}]，顺序【必须】等于参考图顺序。
  // 给它就走多人分支，人数不写死——群合照是「在场角色 + 你」，以后「看看你俩合照」只是换一份名单，
  // 生图这层一个字都不用再改。duo 是两人的老路径，没给 cast 时原样保留（单聊/小剧场都还走它）。
  // 用户自己的穿着来源，和角色同一条链：固定锁 ＞ 衣柜 ＞（没有就让模型自由搭）
  const meOutfit = String((me && me.outfit) || "").trim();
  const meCloset = meOutfit ? "" : String((me && me.closet) || "").trim();
  if (multi) {
    const 序 = ["第一张", "第二张", "第三张", "第四张", "第五张", "第六张"];
    const names = cast.map(x => "「" + String(x.name).trim() + "」");
    parts.push("照片里【有 " + cast.length + " 个人同框】：" + names.join("、") + (opts.cinematic ? "。" : "，几个人关系亲密、一起合影。"));
    // 谁对应哪张参考图必须说死。两个人时模型猜也能猜对，但人一多、再叠上身份与场景描述，
    // 它就会自己重新分配长相，出来几个陌生人（2026-08-18 duo 踩过一次，人多只会更糟）。
    // 参考图只按【真有参考照的人】数（她 2026-11-28 相机里「有时候脸没锁上」）：名单里有人没传参考照时，
    //   原来照名单顺序一个个点「第几张是谁」，后面的人全错位一张、脸对不上号；没给参考照的人另说一句照外貌画。
    //   参考图的顺序必须跟名单里有参考照的那几位顺序一致（castShotBlob 会先把有参考照的排前面）。
    const withRef = cast.map((x, i) => i).filter(i => cast[i].refPhoto !== null && cast[i].refPhoto !== "");   // 明确给了空的才算没参考照；没带这个字段的老调用方照旧当有
    const noRefIdx = cast.map((x, i) => i).filter(i => withRef.indexOf(i) < 0);
    parts.push("【" + withRef.length + " 张参考图的对应关系·最高优先级】" +
      withRef.map((ci, k) => (序[k] || "第" + (k + 1) + "张") + "参考图是" + names[ci] + "本人").join("；") +
      // 出 cos 的那几位，这句里不再要求「发色发型、瞳色照参考图」（她 2026-12-07「怎么感觉 cos 了不锁脸啊」）：
      //   这一句是把每张脸钉在自己那张参考图上的唯一一句，还挂着【最高优先级】；
      //   而 cos 那几句说的是发型发色照角色、不照参考图。两句都写着最高优先级、彼此对着干，
      //   模型就按自己的办法收场——把整句连带脸的对应关系一起放掉，于是脸也不像了。
      //   治法不是再加一句「但是脸要锁」，是把这一句里跟 cos 冲突的那几样摘出去、只留脸。
      "。必须严格按各自的参考图还原各自的五官、脸型、" + (cast.some(cosWear) ? "肤色与年龄感（出 cos 的人只有发型、发色、瞳色照 cos 的角色，脸照参考图）" : "发色发型、瞳色、肤色与年龄感") + "；每张脸只许对应自己那张参考图，" +
      "绝不许互换、混合或平均化，也不许按下文的身份、种族或职业描述另造一张脸。"
      + (noRefIdx.length ? noRefIdx.map(i => names[i]).join("、") + "没有参考图，照下面写的外貌画，别借用任何一张参考图的脸。" : ""));
    // 每个人是男是女写死（她 2026-12-16 周刊封面：三个女生画成了一男两女）：多人照里只给了脸和衣服，性别全靠模型看参考照猜。
    //   档案里填了性别的照填；名单上没带就按 id 回去认（window.__charGenderOf，app.js 挂的）
    const _sexOf = x => { const g = String(x.gender || (x.id && typeof window !== "undefined" && typeof window.__charGenderOf === "function" ? window.__charGenderOf(x.id) : "") || "").trim().toLowerCase();
      return /^(女|她|女性|女生|f|female|woman)$/.test(g) ? "女性" : /^(男|他|男性|男生|m|male|man)$/.test(g) ? "男性" : ""; };
    const _sexes = cast.map(_sexOf);
    if (_sexes.some(Boolean)) parts.push("【每个人的性别·不得改】" + cast.map((x, i) => _sexes[i] ? names[i] + "是" + _sexes[i] : "").filter(Boolean).join("，") + "。照这个画：女性就画成女性、男性就画成男性，不许因为站位、衣着或气质把谁画成另一种性别。");
    cast.forEach((x, i) => {
      const ap = String(x.appearance || "").trim();
      // cos 那一张：出 cos 的人（衣服写着 cos）发型发色瞳色照角色；跟着逛的她照常
      const cosing = cosWear(x);
      if (ap) parts.push(names[i] + "的外貌（务必贴合）：" + ap + "。" + (cosing ? "（这一张是 cos：发型、发色、发饰、瞳色不照这里，照 cos 的角色。）" : ""));
    });
    cast.forEach((x, i) => {
      // 多人照里每个人的衣服锁：outfit（这一张写好的）或 photoOutfit（角色设置里锁死的），跟单人照同一个字段（她 2026-12-01「这些他们的服饰！怎么选的」）
      const of = String(x.outfit || x.photoOutfit || "").trim();
      // 名单里那个「我」（id 为 __me）也要能吃到自己的衣柜，别只有角色有
      const cl = of ? "" : String(x.closet || (x.id === "__me" ? meCloset : "")).trim();
      parts.push(!of && x.styled
        ? names[i] + "的穿着：这是杂志拍摄，身上是造型师给 TA 配的这一期大片造型（照上面场景里说的）——照 TA 的世界、年代和风格，比平时讲究、更上镜；别照搬参考照里的衣服，也别穿 TA 平常那几件。"
        : of
        ? "【" + names[i] + " 的固定服装锁】" + names[i] + "每张图都必须完整穿着：" + of + "。不得换装、不得照搬参考照里的衣服、不得按场景另搭一套。" + OUTFIT_LOCK_GESTURE
        : cl
        ? names[i] + "的穿着：**别照搬参考照里的那身衣服**，从 TA 衣柜里【真有的】这几身里挑一套合场景的：\n" + cl + "\n挑一套穿全，别拼、别另编。"
        : names[i] + "的穿着：**别照搬 " + names[i] + " 参考照里的那身衣服**，按当前场景/天气/氛围自然搭配一套合适的衣着，只保留 TA 的长相五官。");
    });
    parts.push("【这 " + cast.length + " 个人的脸都要清楚完整地出现在画面里】，是 " + cast.length +
      " 个长相各不相同的人，五官各自清晰可辨——别把谁和谁画成同一张脸、别漏掉任何一个人、" +
      "也别凭空多出第 " + (cast.length + 1) + " 个人。人多时按合影的方式自然站位，别挤成一团糊脸。");
  } else if (kind === "duo") {
    parts.push("照片里【有两个人同框】：一个是「" + cName + "」，另一个是「" + uName + "」" + (opts.cinematic ? "。" : "，两人关系亲密、一起合影。"));
    // 谁拿着手机（她 2026-10-01 截图：TA 说是他拍的，画出来却是她伸手举着自拍）。
    //   机位表是从自拍那张借来的，里面全是「手臂伸直」「手机举高」——只说了有一条胳膊在举，
    //   没说是谁的，模型就随手给了她。这张是 TA 发出来的，默认就是 TA 自己举的。
    if (!opts.cinematic && !opts.editorial) parts.push("【谁拿着手机】场景里写明了是「" + uName + "」拍的、路人帮拍的、或者手机架在哪儿定时拍的，就照那样画；"
      + "没写的话，这张是「" + cName + "」自己伸手举着手机拍的——画面边缘伸向镜头的那条胳膊是「" + cName + "」的，「" + uName + "」两只手都不在拿手机。");
    // 谁对应哪张参考图必须说死。聊天合照里模型猜也能猜对，但一旦叠上大段身份/场景描述
    // （小剧场的 if 线设定就是），它会自己重新分配长相，出来两个陌生人（2026-08-18 Lisa 报）。
    parts.push("【两张参考图的对应关系·最高优先级】第一张参考图是「" + cName + "」本人，第二张参考图是「" + uName + "」本人。必须严格按各自的参考图还原各自的五官、脸型、发色发型、瞳色、肤色与年龄感；两张脸绝不许互换、混合或平均化，也不许按下文的身份、种族或职业描述另造一张脸——下文的设定只改变服装、道具、场景与气质，不改变这两张脸。");
    if (char.appearance && char.appearance.trim()) parts.push("「" + cName + "」的外貌（务必贴合）：" + char.appearance.trim() + "。");
    if (me && me.appearance && String(me.appearance).trim()) parts.push("「" + uName + "」的外貌（务必贴合）：" + String(me.appearance).trim() + "。");
    // me.outfit：同一场戏里必须每张都穿同一套（小剧场）。日常合照没有它，仍旧每张随机搭配。
    // ⚠️用户这一路原来只有「固定锁 / 什么都没有」两档——传了脸也没东西兜衣服。
    //   角色早就有四级（固定锁 ＞ 此刻穿着 ＞ 衣柜 ＞ 人设），这儿补上【衣柜】那一级：
    //   她衣柜里真挂着的那几身，比让模型随便编一套靠谱得多（她 2026-09-16 提的）。
    // ⚠️她 2026-09-16 补的判据：**服设也算锚点**，所以「她直接填的那一段」和
    //   「今天从衣柜里挑一套」是两个档次的东西，不能一个待遇。
    //   填了的那段是【她这个人长什么样】的一部分（二次元设定尤其如此：那身衣服就是她），
    //   所以它跟身份锁同级，而且**不许再叫模型「别照搬参考照里的衣服」**——
    //   参考照里那身多半正是这一段写的那身，照搬才是对的。
    parts.push(meOutfit
      ? "【" + uName + " 的服装设定·与脸同级的锚点】「" + uName + "」这身装束不是今天挑的衣服，是设定的一部分：" + meOutfit + "。每张图都必须完整穿着它，不得换装、不得按场景另搭一套——同一场戏里这身衣服始终不变。参考照里若正好是这身，照着画；若不是，以这段文字为准。" + OUTFIT_LOCK_GESTURE
      : meCloset
      ? "「" + uName + "」的穿着：**别照搬 " + uName + " 参考照里的那身衣服**，从 TA 自己衣柜里【真有的】这几身里挑一套合场景的穿上：\n" + meCloset + "\n挑一套穿全，别把几套拼在一起，也别另编衣柜里没有的东西。"
      : "「" + uName + "」的穿着：**别照搬 " + uName + " 参考照里的那身衣服**，按当前场景/天气/氛围给 TA 自然搭配一套合适、日常的衣着（每张可以不一样），只保留 TA 的长相五官。");
    parts.push("【两个人的脸都要清楚完整地出现在画面里】，是两个长相不同的人，五官各自清晰可辨——别把两人画成同一张脸、别只画一个人、别缺人、别多出第三个人。");
  } else {
    parts.push("照片里只有「" + cName + "」一个人。" + (soloLook ? "外貌照前面「长什么样」那一段。" : ""));
  }
  if (fixedOutfit) {
    parts.push("【最高优先级·固定服装锁】" + (kind === "duo" || multi ? "「" + cName + "」" : "人物") + "每张图都必须完整穿着：" + fixedOutfit + "。不得随机换装、现代化、简化成别的服饰，也不得用参考照里的衣服替换；只有用户修改此档案字段后才允许变化。" + OUTFIT_LOCK_GESTURE);
  } else if (currentWearing) {
    parts.push((kind === "duo" || multi ? "「" + cName + "」此刻穿着：" : "此刻穿着：") + currentWearing + "。必须忠实照此生成，不得按场景随机另搭一套。");
  } else if (closetText) {
    // 衣柜里【真有的】那几身。没锁行头、也不知道此刻穿什么时，从TA自己的衣柜里挑一身，
    // 比让出图端凭人设瞎猜准得多（她 2026-08-29：衣柜里挂着八身，出图一身都用不上）。
    parts.push("【从 TA 自己的衣柜里挑一身】" + (kind === "duo" || multi ? "「" + cName + "」" : "人物") + "衣柜里真有这几身：\n" + closetText
      + "\n按这一张的场合，从上面【真有的】里挑最合适的一身完整穿上；只有这几身里确实没有对得上这个场合的，才允许照人设推一套新的。禁止随机现代化。");
  } else {
    parts.push("服装必须从上述外貌与人设的时代／职业／常穿服饰中忠实推导；若设定已有服装就原样遵守，禁止随机现代化。设定确实没有衣着信息时才允许按场景补全。");
  }
  if (wantsLightArmor) parts.push("【轻便骑士服的明确视觉定义】这里要的是纤薄、贴合身体原有轮廓、便于活动的轻型骑士装：以柔软织物、皮革、薄链甲或少量小型护片分层构成，窄肩线、自然胸廓、四肢轮廓清楚，整体重量感轻。只保留必要防护细节；绝对不要全覆盖重型板甲、巨型肩甲、桶状厚胸甲、夸张肌肉胸甲、厚重头盔或科幻动力装甲。『骑士』表示身份与时代设计，不表示重甲或壮硕体型。");
  if (sceneDesc && String(sceneDesc).trim()) parts.push("场景/正在做什么：" + String(sceneDesc).trim() + "。");
  if (st && st.mood && kind !== "duo" && !multi) parts.push("神情情绪：" + st.mood + "。");
  // —— 构图/视角，按类型分流 ——
  if (kind === "self") {
    // ⚠️别再写死「脸清楚地对着镜头（正脸或半侧脸）」：那句话本身就是「每张都一个角度」的来源之一。
    //   要的只有两件事——是TA自己拍的、脸在画面里；朝哪边、看哪儿交给这一张自己的机位。
    // ⚠️v72.38 又删掉一句写死的（她 2026-09-21：「其实是不是可以不需要每次都看出他是在自拍，
    //   有时候可以就是近距离的脸，不一定图里手臂举着」）：原来这儿写着「自拍构图（selfie）」，
    //   出图模型一读到这个词就给那个典型母题——举着的手臂、广角畸变、那个角度。
    //   而它正在【抵消上面那个机位轮盘】：轮盘掷到「怼脸特写」「低头只露半张脸」「逆光」这些格子时，
    //   模型为了同时满足「selfie」又把手臂塞回来。
    //   比例不用再写一句话来定：轮盘十二格里本来就有五格明说了手机或手臂（举高、放低、
    //   手臂伸直、镜子、斜着拿），剩下的天然就是「看不出是自拍」——删掉写死的那句就够了。
    // ⚠️但要留一根锚：删干净会滑向【旁观视角】，那就跟 other 那一档混了。
    //   所以必要条件仍旧钉死：没有第三个人在拍、脸认得出是谁。
    parts.push("【TA 自己拍自己的一张】画面里只有 TA 一个人，没有别人在替 TA 拍——可能是举着手机、可能对着镜子、也可能把手机搁在哪儿。"
      + "**不必让人一眼看出这是自拍**：手臂、手机要不要出现在画面里，由上面那一句机位说了算；它没提手机，画面里就不用有手机，也不要那种广角怼脸的自拍畸变。"
      + "TA 的脸要在画面里、认得出是谁，但不必正对镜头。就算在描述某个场景，也要把 TA 本人拍进去，不是纯风景照。"
      // 但看不出是自拍≠第三视角（她 2026-12-03：自拍画成了站在对面的人像）：距离和视角得是他自己能拍出来的
      + "**看不见手机也是 TA 自己拍的**：镜头离 TA 就是一臂之内的距离，略近、略带一点角度和随手感；除非机位那句写了手机架着或搁着、人退开拍，否则不要画成有人站在对面、平平稳稳的摄影师构图或半身人像。"
      + "TA 有一只手在拿手机（在画面外也算），描述里两只手都在做事的，就让其中一只的动作退出画面。");
  } else if (kind === "other" && opts.pov) {
    // TA 的视角：被拍的是她（cName＝她），镜头是 pov.name 的眼睛
    const pv = opts.pov;
    // 开头跟「别人帮 TA 拍」那一支同一种说法（她 2026-11-13：「为什么让他生成自己的第三人他拍又是可以远景的」）：
    //   原来写的是「X 的视角·X 拿着手机拍她，镜头就是 X 的眼睛」——出图一读到「视角／拿着手机／镜头是眼睛」就画成第一人称举手机的那张，也就是自拍
    parts.push("【这是" + pv.name + "帮" + cName + "拍的照片，不是自拍】第三人称：" + pv.name + "站在画面外拍她，画面里只有" + cName + "一个人，" + pv.name + "不露脸，"
      + cName + "手里没拿相机或手机。姿势和构图自然多变——站着、坐着、走动、回眸、侧身、半身或全身、带着身边的环境都可以，别永远是怼脸的正面近照。"
      + "只有上面那句机位写到了手、肩，才让" + pv.name + "的手或袖子进画面" + (pv.wear ? "（袖子照这一身：" + pv.wear + "）" : "") + (pv.look ? "，手的样子贴合这个人：" + pv.look : "") + "；机位没提就不要出现。"
      + (pv.rel ? "两人是" + pv.rel + "，" : "") + cName + "看不看镜头、什么神情、离镜头多近，照这层关系的分寸来，像这个人随手拍下的真实一张，不是写真。");
  } else if (kind === "other") {
    parts.push("【这是别人帮 TA 拍的照片，不是自拍】第三人称旁观视角，TA 手里没拿相机/手机自拍。姿势和构图要自然多变——站姿、坐姿、走动、回眸、侧身、半身或全身、带环境的生活人像都可以，别永远是怼脸的正面近照。TA 的样子清晰可见（除非是刻意的背影/侧影氛围照）。"
      // 她 2026-10-02：她在马上拍他牵马走路，出来的是他骑在马上——描述里拍照的人在做的事被安到了 TA 身上。
      + "拍照的人不在画面里：描述里拍照那个人自己在做的事（骑在马上、坐在车里、站在楼上……）只决定镜头从哪儿、多高拍过来，不是 TA 的姿势；TA 在做什么，只看描述里写 TA 的那部分。" + POV_HANDS_LINE.replace(/她/g, "TA"));
  } else {
    // opts.cinematic：小剧场这类「场景剧照」必须是旁观视角。默认合照仍允许自拍构图（日常合影本来就那样拍）。
    parts.push(opts.cinematic
      ? "【两人同框的场景剧照】第三人称旁观视角，绝不是自拍：两人都不看镜头、手里没有相机或手机，画面像电影剧照/抓拍，构图取两人此刻真实的相对位置与动作，不要摆拍式合影。"
      // v72.38：「一条手臂入镜」原来写在第一位、读起来就是默认写法（同 self 那句的病）。
      //   降成其中一种：凑在一起的一张，手臂出不出现在画面里跟着机位走。
      : opts.editorial ? "【两人同框的大片】两个人一起被摄影师拍，不是自己拍的。"
      : "【两人合照】两个人凑在同一格里：可能是自己举着手机拍的、对着镜子拍的、把手机架在哪儿拍的，也可能是路人帮拍的第三人称合影。"
        + "**手臂和手机要不要入镜由这一张的机位决定**，不是每张都得露出举着的那条手臂。"
        // ⚠️原来这儿还有一句「姿势自然亲密：依偎、勾肩、贴脸、并肩、十指相扣都行」——
        //   一张菜单、排头是依偎和贴脸，模型每次就点排头那道（她 2026-09-24：「合照也都是一种姿势」）。
        //   姿势交给「场景/正在做什么」和下面掷的那一格，这儿不再列。
        + "像真实亲密关系的人随手拍的合照。"
        // 她 2026-10-02：同骑一匹马，她在前他在后，出图成了他在前面举手机。
        + "两人谁前谁后、谁左谁右、谁举的手机，描述里写了就严格照它摆，别默认 TA 在前面掌镜。");
  }
  // 她 2026-08-25：「为啥生出来的图都是参考图那个角度」——一个角色参考照微微仰头看镜头，
  // 出来的图永远仰头；另一个低头平视，就永远低头平视。
  // 有参考照时走的是 /v1/images/edits + input_fidelity=high，那个接口的本职就是
  // 【保住输入、只改提示词点名要改的地方】。机位、头的朝向、视线属于「输入」，
  // 没人点名要改，它当然原样留着——不是它不会换，是我们没让它换。
  // 「机位必须换新的」这句话之前【只写在连贯参考图那一条里】（见下一行），
  // 人物参考照一个字都没有。又是「这一层只写在一处」。
  const _hasIdRef = !!(char && char.refPhoto) || (kind === "duo" && opts && opts.me && opts.me.refPhoto);
  if (_hasIdRef) parts.push("【参考图只锁人，不锁镜头】人物参考照只用来确定【这是谁】——五官、脸型、发型发色、瞳色、肤色、体型、标志性配饰，照它来。但【机位、头的朝向、视线看哪里、表情、姿势、取景范围】一律按这次的场景和动作【重新决定】，不许沿用参考照里的那一套。参考照里那个角度（微微仰头看镜头、低头平视、固定的歪头或侧脸）是【那一张照片】的信息，不是这个人天生的姿态；每张新照片都该有自己的机位。");
  if (opts.worldRefIndex) parts.push(worldRefLine(opts.worldRefIndex, opts.worldRefLabel));
  if (opts.contRefIndex) parts.push("【第" + opts.contRefIndex + "张参考图=上一张刚生成的图】它只用来延续连贯性:同一个人、同一套衣着配饰、同一个场地与光线时段照它来;但【构图、姿势、机位、表情必须换新的】,不要复制它的画面。若它与前面的人物参考图冲突,一律以人物参考图为准。");
  // TA 的视角要跟着场景走（她 2026-10-11：「在家和在游乐园拍出来的不一样，喝咖啡和看电影也不一样，要根据上下文来」）：
  //   描述里已经写了从哪儿拍，就照它，不再掷；没写才掷一格，并且放话「跟场景对不上就换一个同样分寸的」。
  if (opts.pov && POV_SCENE_ANGLE_RE.test(String(sceneDesc || ""))) parts.push(PHOTO_POV_MARK + "【这一张的机位】照上面「场景/正在做什么」里写的拍照位置和距离来，那就是此刻" + (opts.pov.name || "TA") + "站的地方。");
  // opts.editorial：杂志封面／电影海报（她 2026-10-13：「还是偏自拍」）——不掷自拍那张机位表，换成摄影棚大片
  else if (opts.editorial) {
    const _ed = "【这一张是专业摄影师拍的" + (opts.editorial === "movie" ? "电影海报剧照" : "时尚杂志封面大片") + "，绝对不是自拍】第三人称，摄影师站在几米外用相机拍；画面里的人手里都没有手机或相机，画面边缘没有伸向镜头的手臂，不要广角怼脸。"
      + (opts.editorial === "movie" ? "电影感布光、有景深和氛围，像正式定妆海报，站位要有戏。" : "棚拍或精心挑过的外景，讲究的打光，摆时尚大片的姿势，表情有态度，像真的杂志人物。")
      + (opts.editorialSpace || "画面上方和一侧要留出排字的空间，人物别顶满画面。")
      // 人设里写的日常穿着不算这一张的衣服（她 2026-12-16：周刊专访、封面还是穿平常那身）：上面人设那段把「衣着」也列成 canon，会压过造型师那句
      + (opts.editorial === "magazine" ? "【这一张的衣服】人设里写的平时穿着、常穿的那几件，这一张不照——这是杂志拍摄，穿造型师给配的那一身（照场景里说的）；只有标了「固定服装锁」的人照锁的那身。" : "");
    const _si = parts.findIndex(x => typeof x === "string" && x.indexOf("场景/正在做什么：") === 0);
    if (_si >= 0) parts.splice(_si + 1, 0, _ed); else parts.push(_ed);
  }
  // opts.panels：一张图里画好几格（照片日记三格）。原来整张只掷【一个】机位，又写着「这一条比什么都优先」，
  //   于是三格全被同一句钉成一个角度（她 2026-10-13：「为什么又是同一个角度！」）。改成每格各掷一个、互不重复。
  else if (opts.panels > 1) {
    // 一远、一中、一近各掷一格，顺序再打乱（她 2026-10-13 第二次：「这机位来来回回一个样」——
    //   原来从那张八格的表里抽，「回头」「侧脸视线偏开」「近景低头」占了一半，三格总落在这几个上）。
    //   至少一格要正面看得清脸。
    // 每档十几种（她 2026-10-13：「不能多搞点吗，平时的机位不是很多吗」）
    const WIDE = ["远景全身，人只占画面三分之一，周围环境交代清楚", "从门口或走廊往里拍的远景，人在房间深处", "从对面拍的全身，人正在走过来或站着", "高一点的位置拍下去的全景，看得到整张桌子或整个房间",
      "隔着窗户或玻璃拍的，玻璃上有一点反光", "街上或路边，人和身后的街景一起入画", "地面高度拍的全身，镜头几乎贴着地", "人在画面一侧，另一大半是环境和留白",
      "从楼梯上往下或楼梯下往上拍的全身", "前景虚着一样东西（门框、植物、桌角），人在后面清楚", "躺着或窝在沙发上的全身，从脚那头拍过去", "夜里街灯或屋里一盏灯下的远景，人是亮的那一块"];
    const MID = ["正面平视的半身，看着镜头", "坐着的正面中景，手里正在做日记里写的那件事", "侧面的中景，专心在做事，整个动作看得清", "从斜后方过肩拍，看得到他手里的东西和半张侧脸",
      "对面坐着拍的中景，隔着桌子，桌上的东西在前景", "靠在墙边或门边的半身，手插兜或抱着胳膊", "镜子里的他，半身，手机不在画面里", "端着杯子或碗的半身，正要喝或者正在吃",
      "走路时从侧前方拍的半身，有一点动感", "趴在桌上或靠在椅背上的中景，懒懒的", "低角度的半身，从下往上，背后是天花板或天空", "正在穿外套、系鞋带或拿包的半身，出门前那一下"];
    const CLOSE = ["正面近景，看着镜头，表情自然", "镜头略低一点的近景，他抬眼看过来", "手和手里东西的特写，画面上方带到下巴和嘴角", "近景，正在笑或者在说话，脸是正的",
      "三分之二侧脸的近景，光从一边打过来", "托着下巴的近景，看着镜头或者看着前面", "刚睡醒或刚洗完脸的近景，头发有点乱，正脸", "戴着耳机或叼着吸管的近景，正脸",
      "正面的大头近景，离镜头很近但不怼脸、没有变形", "被逗笑的一瞬，眼睛弯起来，正脸", "眼镜、耳钉或手上小东西的特写，带到半张脸", "隔着杯口或书页边缘拍的近景，露出眼睛"];
    // 不再硬抽「一远一中一近」（她 2026-10-13：「我反而觉得这种应该自由一点」——固定套路看几次就一个样）：
    //   每格怎么拍跟着那个时刻在做的事走，像跟拍的朋友会怎么拍；池子里随手递几种当灵感，不强制。
    //   只留两条底线：各格角度不重复；至少两格看得清脸。
    const pool = WIDE.concat(MID, CLOSE);
    for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    const ideas = pool.slice(0, 6);
    const _pl = "【每一格的机位·自己定，不许沿用参考图】每一格怎么拍，照那个时刻他在做的事来定——像一个跟在旁边的朋友会怎么拍这一下：吵架可能是门口偷看的一眼，做饭可能是锅铲的特写，出门可能是背影。远近、高低、正侧都可以自由组合，"
      + "但同一张里" + opts.panels + "格不许是同一个角度、也别全是同一个距离；至少两格要看得清他的脸（正脸或四分之三侧）。参考图只决定这是谁，脸的朝向和离镜头多远都不要照搬参考图。"
      + "没主意时可以从这几种里挑，用不用都行：" + ideas.join("／") + "。";
    const _si = parts.findIndex(x => typeof x === "string" && x.indexOf("场景/正在做什么：") === 0);
    if (_si >= 0) parts.splice(_si + 1, 0, _pl); else parts.push(_pl);
  }
  // TA 帮她拍：不掷机位（她 2026-10-15：「不是说不给具体机位吗，应该像照相馆那样」）——
  //   掷到「她回头看过来」那一格，描述里写的咬汤匙就被盖掉了。跟照片日记同一个做法：怎么拍他自己定，池子只递几种当灵感。
  else if (opts.pov) {
    const pool = povSlotsFor(opts.pov.tier).slice();
    for (let k = pool.length - 1; k > 0; k--) { const q = Math.floor(Math.random() * (k + 1)); [pool[k], pool[q]] = [pool[q], pool[k]]; }
    // 描述里没写从哪儿拍（写了的走上面那一支）：掷一格当这一张的方位，不连着两张一样（她 2026-11-13 转群友：「基本上每次生都是这个姿势和角度」——
    //   原来只递灵感、写着「用不用都行」，出图就回到它最熟的那张：手机略高往下拍、人仰着脸。她点头：「没写才掷位置」）。
    //   这一格只定站哪儿、多远、多高；她在做什么照描述（10-15 那条「别把描述里的动作盖掉」还是对的）
    let _pi = Math.floor(Math.random() * pool.length);
    if (pool[_pi] === buildPhotoPrompt._lastPov && pool.length > 1) _pi = (_pi + 1) % pool.length;
    buildPhotoPrompt._lastPov = pool[_pi];
    const _pl = PHOTO_POV_MARK + "【这一张从哪儿拍】" + pool[_pi] + "。这一格定的是拍照那个人站在哪儿、离多远、从什么高度拍过去；"
      + "她此刻在做什么、什么表情，照「场景/正在做什么」那一句画，不另编动作；这一格里写到的动作跟描述对不上的，以描述为准，只留下这一格的方位和远近。"
      + "参考图只决定她是谁，姿势、角度、离镜头多远都不照搬参考图。"
      // 正脸冲镜头那几张出图还是会自己补一条举手机的胳膊（她 2026-11-13 更新后截图：左肩抬着、胳膊伸出画面）。写死两样看得见的
      + POV_HANDS_LINE + (/凑|近近|半张脸|很近|肩上|肩头/.test(pool[_pi]) ? "" : POV_FAR_LINE)
      // 看不看镜头也掷（她 2026-11-13「我的他拍也要可以不一定看镜头」）：描述和这一格都没提看不看镜头时，一多半是被抓拍、没在看
      + (!/镜头|看过来|看向|对视|回头/.test(String(sceneDesc || "") + pool[_pi]) && Math.random() < 0.6 ? POV_CANDID_LINE : "");
    const _si = parts.findIndex(x => typeof x === "string" && x.indexOf("场景/正在做什么：") === 0);
    if (_si >= 0) parts.splice(_si + 1, 0, _pl); else parts.push(_pl);
  }
  else {
    // 机位那一句紧跟在「场景/正在做什么」后面（她 2026-10-12：「我给正脸也都是这种角度」）：
    //   原来压在一长串外貌、画质、参考图说明的最后，出图模型读不到，照样回到它最熟的那个角度。
    //   不放最前面：身份锁得在最前，「上面那一句」也得先有场景那句。
    const _shot = opts.shotLine || photoShotLine(kind, opts.shotSeed);   // 调用方自己掷好的机位（邮票册卡面用乙游卡面那一套）
    const _si = parts.findIndex(x => typeof x === "string" && x.indexOf("场景/正在做什么：") === 0);
    if (_si >= 0) parts.splice(_si + 1, 0, _shot); else parts.push(_shot);
  }
  // 小剧场（cinematic）那张的动作由剧情那一格写死了，不再另掷。
  if (kind === "duo" && !multi && !opts.cinematic && !opts.editorial) parts.push(opts.poseLine || photoDuoPoseLine(opts.shotSeed));
  parts.push("画面干净真实，不要任何文字/水印/logo/相框/贴纸边框。");
  // cos 那一张最后再说一遍（她 2026-12-04「有时候生图还是会恢复原来的发型」）：前面外貌、人设、身份锁都写着本人的发型发色，排在后面的赢
  if (cosplay) parts.push("\n【最后确认·cos 还原】每个出 cos 的人：发型、发色、刘海、发饰、瞳色照 cos 的角色画（假发、美瞳），不要画成参考照里本人的发型发色；脸还是本人的脸。");
  // 发型那一句放最前面（群里 2026-12-05「cos出图的时候发型也变一下么？发型好像还是用的参考图」「穿越到别的时代发型还是现代参考图的」）：
  //   参考照分量太重，排在中间的一句压不住，生图照着参考照里的头发画
  // 点名写清谁 cos 谁、那身是什么（她 2026-12-05：宫双子，顾朝本来就金发对上了，另一个该灰发的照参考照画成了黑发）：
  //   笼统一句「照角色」压不过参考照，具体的发型发色要在第一句里就挨着名字
  if (cosplay) {
    const _cosWho = ((multi && Array.isArray(cast) ? cast : [char]) || []).map(x => ({ n: String((x && (x.name || x.remark)) || "").trim(), o: String((x && (x.outfit || x.photoOutfit)) || "").trim() })).filter(x => x.n && cosWear({ outfit: x.o }));
    // 正面说「脸照参考图」，不写「参考照只用来认脸」（她 2026-12-07「怎么感觉 cos 了不锁脸啊」）：
    //   排在最前面的这一句分量最重，而「只用来认脸」连着后面五句「不照参考照」，
    //   读下来整张参考图都被当成不太要紧的东西，脸跟着一起不像了。这一句只让出头发和瞳色，别的照参考图。
    parts.unshift("【先看这一句·cos】参考图里那张脸就是这个人的脸：五官、脸型、脸的轮廓、肤色和年龄感一律照参考图还原，要认得出是同一个人。这一张是 cosplay，改的只有发型、发色、刘海、发饰和瞳色——这几样照 cos 的那个角色画（戴假发、美瞳），除此之外都照参考图。"
      + (_cosWho.length ? "cos 的就是写着的那个角色本人，不是同一部作品里别的角色。每个人照这身画，发型发色以这里为准：" + _cosWho.map(x => "「" + x.n + "」" + x.o.slice(0, 160)).join("；") + "。" : "") + "\n");
  }
  else if (hairAsk) parts.unshift("【先看这一句·发型发色】参考照里那张脸就是这个人的脸，五官、脸型、肤色照参考照，要认得出是同一个人；这一张换了发型发色，头发照描述里写的画，参考照里原来的头发这一张不照。\n");
  else if (opts && opts.hairFree) parts.unshift("【先看这一句·发型】参考照只用来认脸（五官、脸型、发色）。这一张的发型（长短、束法、刘海）照这一张的年代、世界和角色来，比如古代就束发或留长发；参考照里他平时那个发型这张不照。\n");
  // opts.lead：管【整张图长什么样】的那一句（胶片条三格、四宫格）放在最前面——
  //   原来夹在「场景/正在做什么」里、排在三十几条规矩后面，gpt 出图常常没读到，三格只回一张（她 2026-10-16）。
  if (opts.lead) parts.unshift(String(opts.lead).trim() + "\n");
  return parts.join("");
}

// ==== 空景图（v59.17）====
// 她 2026-08-31：「如果馆背景图是啥 prompt，为啥要么是单人照要么是背景图」。
// 病根：ifBg 走的是 buildPhotoPrompt——那整个函数是【画一个人】的说明书：
// 身份锁、身体骨架锁、手指解剖、体态挺拔、服装、参考照……全都在说「把这个人画对」。
// 唯一说「别画人」的，是场景文本尾巴上外挂的一句「空景，画面里不要有人」。
// 一句话对上二十条，出来是人是景全看运气。
//
// 治法不是再加一句禁令，是【另起一条路】：空景就该有空景自己的说明书。
// 只保留跟人无关的那两层——画风（跟着这个角色走，不然TA那条线的背景是另一套质感）
// 和世界观事实（古代角色的背景里不能有路灯）——其余一概不发。
// 世界的生图参考（她 2026-10-02 转群友：世界设定那页加一张「生图参考」）：
// 住在某个架空世界里的人，拍照时把最对得上的那张一起喂进去——只借环境，不借人。人像和空景共用这一句。人像和空景两条路共用这一句。
function worldRefLine(i, label) {
  return "【第" + i + "张参考图=这个世界的一张风景照" + (label ? "：" + label : "") + "】只借它的环境：街道建筑、植物、色调、光线和天气的感觉，让画面一看就是同一座城；"
    + "它不是这个人，也不是这一格的构图——画里有人就仍照人物参考照，机位照这一格自己的描述。";
}
// 画面里有人、但不是哪个角色（群里 2026-11-08：片刻推荐里网友的视频画出来条条没有人）：
//   没有角色卡就没有参考照、也不用锁谁的脸——画的是这条描述里那个普通人，照描述露脸或只露局部。
//   原来没角色就一律走 buildScenePrompt 的「纯空景、一个人都没有」，路人博主出镜的视频也被画成空镜。
function buildStrangerPrompt(sceneDesc, opts) {
  opts = opts || {};
  const body = !!opts.body;
  const parts = [body
    ? "生成一张【不露脸的局部照片】：画面里有人，但只出现手、背影、肩背这些身体局部，人的头部在画面之外。"
    : "生成一张照片：画面里的人照下面的描述出镜，是一个普通人（不是明星、不是任何已知的角色），长相自然、有个人特点，不要网红脸。"];
  parts.push("画风是【自然写实的实拍照片】：真实的环境光和自然投影、手机镜头的景深与轻微噪点，像短视频里的一帧。不要插画、不要 3D/CG 渲染、不要 AI 感很重的精修图。");
  { const _sl = typeof imgLorePart !== "function" ? "" : imgLorePart([], sceneDesc); if (_sl) parts.push(_sl); }
  parts.push("【画面】" + String(sceneDesc || "").trim());
  parts.push("画面里不要出现文字、字幕、水印、logo、界面元素。");
  return parts.join("\n");
}
function buildScenePrompt(char, sceneDesc, opts) {
  opts = opts || {};
  char = char || {};
  // opts.body=true 就是【有身体、没有脸】那一档（她 2026-09-09：「我要TA拍手」）：
  // 同一份说明书，只换那道铁律。原来它是第二个 builder，画风和世界观整段抄了一遍——
  // 她当场问「一定要新出一个搞一个新 prompt 吗」，对，不该。合并了。
  const body = !!opts.body;
  const photoStyle = ["realistic", "reference", "anime"].includes(char.photoStyle) ? char.photoStyle : "realistic";
  const parts = [];
  // ⚠️这一条必须排在最前面：它是这次生成的【题目】，不是补充说明。
  parts.push(body
    ? "生成一张【不露脸的局部照片】：画面里【不出现任何人的脸和头】。"
    : "生成一张【纯空景图】：画面里【一个人都没有】。");
  if (photoStyle === "anime") {
    parts.push("画风是【二次元动画" + (body ? "作画" : "背景美术") + "】：清晰的线稿与赛璐璐/柔和插画上色" + (body ? "" : "，像动画里的一张背景板") + "。不要真人化、不要摄影质感、不要 3D/CG。");
  } else if (photoStyle === "reference") {
    parts.push(characterText(char, "画风沿用这个角色一贯的视觉媒介：他的图若是二次元就画成二次元") + (body ? "" : "背景美术") + "，若是写实照片就画成自然写实的" + (body ? "实拍照" : "实景照") + "。不要中途换媒介。");
  } else {
    parts.push("画风是【自然写实的" + (body ? "实拍照片" : "实景照片") + "】：真实的环境光和自然投影、镜头的浅景深与轻微噪点。不要插画、不要 3D/CG 渲染、不要 AI 感很重的精修图。");
  }
  // ⭐这一句要用【正反两面 + 中英双写】说死。图像模型对英文否定词最敏感，
  // 而「拍一个人的手」「TA醒来后」这类句子本身就在把整个人往画面里拽。
  if (body) {
    parts.push("【不露脸铁律·最高优先】no face, no head, no facial features, faceless, cropped above the wrist/shoulder——"
      + "画面里不许出现脸、头、五官、正脸或侧脸，也不许出现镜子/屏幕/相框里映出的脸。"
      + "**允许而且应该出现身体**——手、手指、手腕、肩背、背影，**也包括腰腹、胸膛、躯干这些部位**，"
      + "镜头框哪儿由下面那段画面描述说了算；唯一的硬条件是人的头部在画面之外。");
  } else {
    parts.push("【无人铁律·最高优先】no people, no person, no human, no figure, no silhouette, no crowd, no hands, no body parts, empty unpopulated scene——"
      + "画面里不许出现任何人、人影、剪影、背影、手、身体的任何部分，也不许出现照片里的人、画像里的人、雕像或人形。"
      + characterText(char, "**场景描述里就算提到了某个人，那也只是在说这地方为什么是这样，不是让你把他画进去。**")
      + "只画【那个地方本身】：建筑、器物、光、天气、留下的痕迹。");
  }
  if (opts.worldRefIndex) parts.push(worldRefLine(opts.worldRefIndex, opts.worldRefLabel));
  const era = String(char.persona || "").trim().slice(0, 500);
  if (era) parts.push("【这个世界长什么样·必须对上】以下是这条线所属世界的设定，画面里的建筑、器物、材质、光源、"
    + (body ? "衣料" : "street furniture") + "都要跟它同一个年代和地域，"
    + "绝不许混进不属于这个世界的东西（古代场景里不许有电灯、汽车、玻璃幕墙、柏油路、现代招牌）：" + era + "。");
  { const _sl = typeof imgLorePart !== "function" ? "" : imgLorePart([char && char.id].filter(Boolean), sceneDesc); if (_sl) parts.push(_sl); }
  // ⭐这是【谁拍的、画面里谁是谁】（她 2026-09-10 拍图指出来的）：
  //   相册里那张写着「她睡着时搭在我胸口的手」——画出来是一只手搭在一个胸口上，
  //   字面没错，可【那只手是谁的、那个胸口是谁的】全丢了，看着像TA自己搭着自己。
  //   照片是TA自己举着手机拍的，所以「我」＝举着手机的那个人（只露出身体一部分），
  //   「她/你」＝画面里的另一个人。这一句不写死的话，模型只能瞎猜。
  const pov = opts.pov && typeof opts.pov === "object" ? opts.pov : null;
  if (pov && (pov.me || pov.other)) {
    // ⚠️她 2026-09-10 连着看了三版：第一版画成TA自己搭自己，加了归属之后还是「怪怪的」——
    //   画面拍的是【腿】，可描述里写的是【胸口】。所以这一段要说死三件事，而且照这份说明书
    //   一贯的做法【正反两面 + 中英双写】（图像模型对英文关键词最敏感）：
    //   ① 谁是谁；② 镜头在哪儿；③ **拍的就是描述点名的那个部位，不许换成别的**。
    parts.push("【谁拍的·画面里谁是谁·镜头在哪儿】first-person POV, phone held by the subject, camera looking down along their own body。"
      + "这是 " + (pov.me || characterText(char, "他")) + " 自己举着手机拍下来的一张照片："
      + characterText(char, "描述里的「我／自己」＝**举着手机的这个人**，画面里出现的是他自己的身体；")
      + (pov.other ? "「她／你／" + pov.other + "」＝**另一个人**，出现在画面里的是对方的手或身体的一角。" : "")
      + "所以「她的手搭在我胸口」＝another person's hand resting on the subject's own chest, seen from the subject's own eyes。"
      + "描述里点名哪一处，画面主体就是那一处；姿势也照描述来。");
  }
  const PART_HINTS = [
    [/胸口|胸前|锁骨|前胸/, "framing: close on the upper chest and collarbone, camera looking straight down from the person's own eyes; the chest fills the middle of the frame"],
    [/肚子|腰|小腹/, "framing: close on the stomach and waist"],
    [/膝盖|大腿|腿上|腿间/, "framing: the lap and thighs seen from above"],
    [/脖|颈/, "framing: close on the neck and throat"],
    [/手腕|手背|指尖|手指|一只手|手心/, "framing: close on the hand, fingers in sharp focus as the main subject"],
    [/脚|脚踝|脚趾/, "framing: close on the feet and ankles"],
    [/背|后颈|肩胛/, "framing: the back and shoulder blades"]
  ];
  if (sceneDesc && String(sceneDesc).trim()) {
    const sd = String(sceneDesc);
    const hit = PART_HINTS.find(([re]) => re.test(sd));
    if (hit) parts.push("【框哪一块】" + hit[1] + "。描述里点名的就是这一块，画面主体就是它。");
  }
  // ⭐【真正在思考语义的那一步】她 2026-09-10：「不要那么多禁令，还是说我们让TA生图
  //   之前先思考这个的语义？」——对。gpt-image 这一档不会替你想「谁的手、框哪一块」，
  //   它拿到的只是一串词。所以在送去画之前，先让【文字模型】把这句中文小字读懂、
  //   写成一句英文照片描述（scenePhotoBrief），这里把它排在中文描述前面当主指令。
  const brief = String((opts && opts.brief) || "").trim();
  if (brief) parts.push("【这张照片是什么样的·以这一句为准】" + brief);
  if (sceneDesc && String(sceneDesc).trim()) parts.push((body ? "【画的就是这个】" : "【画这个地方】") + String(sceneDesc).trim() + "。");
  // 竖屏背景板：正文对话框压在下半屏，所以画面的分量要往上走、中下留得住字
  // ⚠️只有空景那一档会被拿去当背景板；局部照是聊天里发的一张图，不压字。
  if (!body && opts.forText !== false) parts.push("【这是一张要压字的背景板】竖构图；主要的景物和视觉重心放在画面上半部分，"
    + "画面中下部保持相对空、暗、少细节，好让文字压上去还读得清。整体偏安静，不要满构图、不要高对比的杂乱花纹。");
  if (body) parts.push("这是一张随手拍的生活照，构图就框着那一小部分和它周围的东西，自然、不摆拍。");
  parts.push("画面干净，不要任何文字/水印/logo/相框/贴纸边框。");
  return parts.join("");
}

// ==== 自动头像（她 2026-08-25 定的 A+B）====
// 论坛里的路人、常驻熟面孔、小号一直是 emoji 方块（FORUM_AV_EMOJI = 🐧🐸🐱…）。
// 两件事不做：外链图床随时会挂，Math.random 会让同一个人每次刷新换张脸。
// 这里改成【池子 + 按种子哈希稳定分配】：同一个 handle 永远同一张，重装也一样。
//   A 档：没池子时，按种子程序化画一张 SVG（零请求、无限不重复、永不失效）
//   B 档：她从相册批量塞图进 x_avatarPool，池子非空就优先用她自己的图
function avatarSeedHash(str) {
  let h = 2166136261; str = String(str || "");
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// 程序化头像：渐变底 + 几团柔和的色块。刻意不放字母/emoji——真人的头像上没有那些。
function avatarArt(seed) {
  const h = avatarSeedHash(seed);
  const pick = (shift, mod) => Math.floor(h / Math.pow(2, shift)) % mod;
  const hue = pick(0, 360);
  // 同色系偏移：太近显脏，太远显廉价；30~110 度之间取
  const hue2 = (hue + 30 + pick(4, 80)) % 360;
  const sat = 42 + pick(9, 26), lig = 52 + pick(13, 16);
  const rot = pick(17, 360);
  const blob = i => {
    const cx = 12 + ((h >>> (i * 5 + 3)) % 76), cy = 12 + ((h >>> (i * 7 + 5)) % 76);
    const r = 20 + ((h >>> (i * 3 + 11)) % 34);
    const o = (14 + ((h >>> (i * 4 + 9)) % 26)) / 100;
    const hh = (hue + i * 47 + pick(21, 60)) % 360;
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="hsl(' + hh + ',' + (sat + 12) + '%,' + (lig + 14) + '%)" opacity="' + o + '"/>';
  };
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
    + '<defs><linearGradient id="g" gradientTransform="rotate(' + rot + ' .5 .5)">'
    + '<stop offset="0%" stop-color="hsl(' + hue + ',' + sat + '%,' + lig + '%)"/>'
    + '<stop offset="100%" stop-color="hsl(' + hue2 + ',' + (sat + 10) + '%,' + Math.max(24, lig - 24) + '%)"/>'
    + '</linearGradient></defs>'
    + '<rect width="100" height="100" fill="url(#g)"/>'
    + blob(0) + blob(1) + blob(2)
    + '</svg>';
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}
const AVATAR_POOL_KEY = "x_avatarPool";
function avatarPool() {
  try { const a = JSON.parse(localStorage.getItem(AVATAR_POOL_KEY) || "[]"); return Array.isArray(a) ? a.filter(Boolean) : []; }
  catch (e) { return []; }
}
function avatarPoolSave(list) {
  try { localStorage.setItem(AVATAR_POOL_KEY, JSON.stringify((list || []).filter(Boolean).slice(0, 300))); } catch (e) {}
}
// 给任何「没有自己头像的人」算一张。池子非空就从池子里按哈希取（她自己的图优先），
// 否则程序化画一张。同一个 seed 永远同一个结果。
function autoAvatarSrc(seed) {
  const pool = avatarPool();
  if (pool.length) {
    const k = pool[avatarSeedHash(seed) % pool.length];
    const u = typeof resolveImg === "function" ? resolveImg(k) : k;
    if (u) return u;
  }
  return avatarArt(seed);
}

// 头像（她 2026-08-25：「为啥别的小手机生成头像可以有真的像头像的图，我们只有 emoji 代替」）。
// 不是做不到——图像 API 早就在跑自拍、合照、小剧场剧照了，只是这条路从来没接过头像那个字段。
// 头像和自拍是两种东西：自拍要「一臂距离的前置摄像头透视」，头像要【正经的头肩像】，
// 脸占画面大半、背景干净、方图——缩到 40px 还认得出是谁才算数。
function buildAvatarPrompt(char, opts) {
  const anime = char && char.photoStyle === "anime";
  const name = (char && char.name) || "这个人";
  const look = String((char && char.appearance) || "").replace(/\s+/g, " ").trim().slice(0, 300);
  const wear = String((char && char.photoOutfit) || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const hasRef = !!(opts && opts.hasRef);
  const parts = [];
  if (hasRef) parts.push("【最高优先级·就是参考图里那个人】五官、脸型、发型发色、瞳色、肤色、年龄感完全照搬参考图，不许另造一张脸。");
  else parts.push("【" + name + "】" + (look || "按下面的气质自然设计一个具体的人"));
  if (look && hasRef) parts.push("补充特征（与参考图冲突时一律以参考图为准）：" + look);
  if (wear) parts.push("穿着：" + wear + "。");
  parts.push("【这是头像，不是自拍】正经的【头肩像】：脸占画面大半，头顶留一点余量，"
    + "视线看向镜头或略偏，表情自然（不必微笑，按这个人本来的气质来）。"
    + "背景干净单一、虚化或纯色，不要杂物、不要文字水印 logo 边框贴纸，画面里只有 " + name + " 一个人。"
    + "⚠️不要一臂距离的自拍透视、不要手机入镜、不要全身、不要大远景、不要侧背影。");
  // 参考图那条同 buildPhotoPrompt：参考图只决定【这是谁】，机位由这次决定
  if (hasRef) parts.push("参考图只决定【这是谁】。机位、头的朝向、表情、取景一律按【头像】这个用途重新决定，不许沿用参考图里的角度。");
  parts.push(anime ? "精致的二次元动画插画风格，干净的线条和上色。" : "真实照片质感：真实皮肤纹理与毛孔、自然光、浅景深，不要磨皮成塑料、不要 AI 精修感、不是 3D 渲染。");
  parts.push("正方形构图，居中，缩到很小也还认得出是谁。");
  return parts.join("");
}
// 生成一张自拍，返回 { blob, dataUrl } 或 { blob:null, url }。有参考照只走 images/edits，
// 并请求 high input fidelity；注意：接口接收参考图不等于它提供了“同脸验证”回执。
// ── NAI 专线（她 2026-10-03：「听说 nai 和 gpt 提示词本来就不一样」「nai 是可以锁脸的」）──
// NAI 吃的是英文 Danbooru 标签串，读不懂我们那一大段中文长句（只抓得住夹在里面的零星英文词，
// 于是自拍被画成了满纸手掌）。模型名带 nai / novelai 时，先请文字模型把整段要求翻成标签再出图。
// 参考照照旧随请求发出去，锁脸交给线路自己。Gemini 读自然语言，不走这条。
function isNaiImageModel(model) { return /(^|[^a-z])(nai|novelai)([^a-z]|$)|nai-?diffusion/i.test(String(model || "")); }
function naiTagHelperProfile() {
  try {
    const stored = JSON.parse(localStorage.getItem("x_api") || "[]");
    const list = window.CredentialVault ? window.CredentialVault.materializeApiProfiles(stored) : stored;
    if (!Array.isArray(list) || !list.length) return null;
    // 先用后台便宜池；没配就用她当前的主线路——这一步是她自己选了 NAI 才会发生的，一次几百字
    const bgId = JSON.parse(localStorage.getItem("x_bgApi") || "null");
    const mainId = JSON.parse(localStorage.getItem("x_activeApi") || "null");
    return list.find(p => p.id === bgId) || list.find(p => p.id === mainId) || list[0] || null;
  } catch (e) { return null; }
}
const NAI_TAG_SYSTEM = "You convert a Chinese photo brief into a NovelAI (Danbooru-style) prompt.\n"
  + "Output ONLY JSON: {\"prompt\":\"...\",\"negative\":\"...\"}.\n"
  + "prompt: English Danbooru tags, comma-separated, most important first: subject count (1boy/1girl/2boys...), solo if one person, "
  + "shot type (selfie, upper body, close-up...), appearance (hair, eyes, build), clothing, pose & expression, place, lighting, time of day; "
  + "then the art medium: if the brief asks for 2D/anime/manga, use anime style tags; otherwise (photo or realistic briefs) do NOT write photorealistic/photo — "
  + "NovelAI renders fake photos as waxy uncanny faces — write semi-realistic, realistic shading, painterly, detailed face, soft lighting instead. "
  + "For a man always include 1boy and male focus (adult male, masculine face); for a woman 1girl. Never add accessories, glasses, hats or hair colors the brief does not state — the reference photo decides the face.\n"
  + "End with: best quality, amazing quality, very aesthetic, absurdres. 25-45 tags. No sentences, no Chinese, no names of real people.\n"
  + "Ignore rule text in the brief (identity locks, anatomy warnings, bans) — those are instructions, not things to draw; fold them into the negative instead.\n"
  + "negative: lowres, bad anatomy, bad hands, extra fingers, missing fingers, text, watermark, signature, logo, letters, collage, multiple views, reference sheet, plus anything the brief forbids.\n"
  + "Exception: if the brief asks for several panels in one image (a film strip, a 2x2 grid, a comic, a 3x3 sticker sheet), that layout IS the picture — put the matching tags into the tag list, e.g. multiple panels, grid / film strip, white border, and leave collage and multiple views out of the negative.";
// 画师串（她 2026-12-24「我们nai咋用画师串 放哪儿」）：每个生图站自己一份，原样放在标签最前面，不经过文字模型（一翻译画师名和权重就丢了）。
//   有了画师串，画风就归它管：叫翻标签的那一步别再写画风类的标签，免得两边打架
const NAI_ARTIST_NOTE = "\nThe user supplies their own artist/style tags separately, and those alone decide the art style. Overriding the art medium rule above: output no medium, style, rendering or artist tags (no semi-realistic, realistic shading, painterly, anime style); only describe subject, pose, clothing, place and light.";
function naiWithArtist(tags, artist) { const a = String(artist || "").trim().replace(/[,，\s]*\n[,，\s]*/g, ", ").replace(/[,，\s]+$/, ""); return a ? a + ", " + tags : tags; }
async function naiTagsFor(prompt, artist) {
  const p = naiTagHelperProfile();
  if (!p) throw new Error("NAI 要先把描述翻成标签，但没有可用的文字模型");
  const raw = await callAI(p, NAI_TAG_SYSTEM + (String(artist || "").trim() ? NAI_ARTIST_NOTE : ""), [{ role: "user", content: "Brief:\n" + String(prompt || "").slice(0, 6000) }], { logFrom: "生图标签" });
  const d = extractJSON(raw) || {};
  const tags = String(d.prompt || "").trim();
  if (!tags || /[一-鿿]{4,}/.test(tags)) throw new Error("没能把描述翻成 NAI 标签：" + String(raw || "").slice(0, 120));
  return { prompt: naiWithArtist(tags, artist), negative: String(d.negative || "").trim() };
}

// 动图一律放慢到每帧至少 GIF_MIN_MS（她 2026-11-06「8 帧图速度太快了」）：出图入口这一处收口，表情包、照片、卡面都跟着慢下来
// 动图速度（她 2026-11-06「搞个拉条自己选」）：每帧停多久，全 app 一个数，存 x_gifMs。帧数固定 16（顺不顺看帧数，快慢看这个）。
//   新出的动图按它定速；拉条一改，已经存着的动图也就地改速（只改每帧停留那两个字节，不重画、不花钱）。
// 帧数也给她自己调（她 2026-11-06「搞个帧数拉条让我自己选」）：2~16，存 x_gifFrames，默认 16
const gifFramesNow = () => { const v = Math.round(Number(loadJSON("x_gifFrames", 16))); return Math.max(2, Math.min(16, v || 16)); };
// 动图只在这两段里说（她 2026-11-06：精简，直接说要什么，别写「X，但不许 Y」那种绕法）
const GIF_WORLD_HEAD = "【先守住】画面里的建筑、陈设、器物、光源属于人设和世界书写的那个世界；发型、发色、发长照人设和参考照。\n\n";
const GIF_MOTION_RULE = "\n\n【动图】循环小动图，帧按时间顺序排："
  + "①整段是同一个瞬间前后的连续动作，所有帧都从画面描述里写的那个姿势出发：做一个这一刻自然会发生的完整动作，开始、发展、做到位、收回到起始姿势，最后一帧接回第一帧。画面里有几个人时，由一个人做这个动作，其他人保持自己的姿势；九宫格就是每一格各做一个。"
  + "②头、肩颈、手臂、身体跟着动作连贯地变，幅度照现实，起步和收尾慢、中间快。"
  + "③镜头、构图、背景、光线固定；脸、五官、手、衣服、画风每帧一致。"
  + "④参考照只用来认人。";
// 照片的动图：像实况照片，大部分画面停着，只有一处在动（她 2026-11-06：合照两个人都在换手势、闭眼）
const GIF_PHOTO_RULE = "\n\n【动图】动态照片，帧按时间顺序排："
  + "①人保持照片里的姿势和表情；描述里有【分镜】的，姿势照分镜里 pose 那一条。"
  + "②整张只有一处在动：画面描述里写了动作，就是那个动作；没写，就是头发、衣角、光影、背景里的灯光这类小东西轻轻动。"
  + "③镜头、构图、背景固定；脸、五官、手、衣服、画风每帧一致；最后一帧接回第一帧。"
  + "④画布的长宽比例由出图那边定，可能是方的：描述里写的景别（全身、七分身、带环境）照样装进画面，人可以小一点、离镜头远一点，不靠裁掉身体来填满画面。"
  + "⑤参考照只用来认人。";
const gifMsNow = () => { const v = Number(loadJSON("x_gifMs", 150)); return Math.max(60, Math.min(400, v || 150)); };
// 动图宽过 GIF_MAX_W 就整段缩小（逐帧画到小画布再编码）；不用缩、或者这里没有画布，返回 null
const GIF_MAX_W = 720;
function gifShrink(u8, maxW) {
  if (typeof GifCodec === "undefined" || typeof document === "undefined") return null;
  const g = GifCodec.decode(u8);
  if (!g.frames.length || g.width <= maxW) return null;
  const w = maxW, hh = Math.round(g.height * maxW / g.width);
  const src = document.createElement("canvas"); src.width = g.width; src.height = g.height; const sg = src.getContext("2d");
  const cv = document.createElement("canvas"); cv.width = w; cv.height = hh; const c2 = cv.getContext("2d");
  c2.imageSmoothingQuality = "high";
  const frames = g.frames.map(f => { sg.putImageData(new ImageData(f.rgba, g.width, g.height), 0, 0); c2.clearRect(0, 0, w, hh); c2.drawImage(src, 0, 0, w, hh); return { rgba: c2.getImageData(0, 0, w, hh).data, delay: f.delay }; });
  return GifCodec.encode({ width: w, height: hh, frames });
}
// ── 衣柜背面：她穿某一身生成过的图（她 2026-12-07「点击能翻到背面看我用它生成过哪几张自拍」）──
//   出图那一刻认出她穿的是衣柜哪一身（window.__closetTag(prompt)，app 那头照她衣柜认），标在图上；
//   图存进图库（idbImgPut → img_，imgToVault → iv_）时按标记记进 x_closetShots：{ 那一身的名字: [图键…] }
//   ⚠️同一张图常常存两回（先 img_ 进图库、又转成 iv_ 进保险库）：标记是一张图一个 { name, done }，记过一次就不再记第二份
const _closetTagBlob = new WeakMap(), _closetTagUrl = new Map();
function closetShotNote(k, tag) {
  try { if (!k || !tag || tag.done) return; tag.done = true; const db = loadJSON("x_closetShots", {}) || {}; const arr = Array.isArray(db[tag.name]) ? db[tag.name] : [];
    if (arr.includes(k)) return; db[tag.name] = [k].concat(arr).slice(0, 60); saveJSON("x_closetShots", db); } catch (e) {}
}
// 背面那张图已经不在了（删了）：从记账里拿掉
function closetShotGone(k) {
  try { const db = loadJSON("x_closetShots", {}) || {}; let hit = false;
    Object.keys(db).forEach(n => { const a = (db[n] || []).filter(x => x !== k); if (a.length !== (db[n] || []).length) { hit = true; if (a.length) db[n] = a; else delete db[n]; } });
    if (hit) saveJSON("x_closetShots", db); } catch (e) {}
}
function closetShotFromBlob(k, blob) { try { const tg = blob && _closetTagBlob.get(blob); if (tg) closetShotNote(k, tg); } catch (e) {} }
function closetShotFromUrl(k, u) { try { const tg = _closetTagUrl.get(u); if (tg) { closetShotNote(k, tg); _closetTagUrl.delete(u); } } catch (e) {} }
function closetShotCarry(blob, u) { try { const tg = blob && _closetTagBlob.get(blob); if (tg && u && !tg.done) { _closetTagUrl.set(u, tg); if (_closetTagUrl.size > 8) _closetTagUrl.delete(_closetTagUrl.keys().next().value); } } catch (e) {} }
if (typeof window !== "undefined") { window.closetShotGone = closetShotGone; window.__closetTagOut = (out, prompt) => {
  try { const name = window.__closetTag ? window.__closetTag(String(prompt || "")) : ""; if (!name || !out) return; const tg = { name, done: false };
    if (out.blob) _closetTagBlob.set(out.blob, tg);
    if (out.dataUrl) { _closetTagUrl.set(out.dataUrl, tg); if (_closetTagUrl.size > 8) _closetTagUrl.delete(_closetTagUrl.keys().next().value); } } catch (e) {}
}; }
async function generateSelfieImage(prompt, refPhotoDataUrl, opts) {
  const out = await generateSelfieImageRaw(prompt, refPhotoDataUrl, opts);
  if (out && out.blob && out.blob.type === "image/gif" && typeof GifCodec !== "undefined" && GifCodec.retime) {
    try {
      let u8 = new Uint8Array(await out.blob.arrayBuffer());
      // 有几帧没画满（底下露一条）：先裁齐再定速
      try { const t = GifCodec.trimUncovered && GifCodec.trimUncovered(u8); if (t) u8 = t; } catch (e2) {}
      // 太大就缩（她 2026-11-06：16 帧 × 1024×1536 的照片动图，iPhone 解不开，显示「图数据坏了」）
      try { const sm = gifShrink(u8, GIF_MAX_W); if (sm) u8 = sm; } catch (e3) {}
      out.blob = new Blob([GifCodec.retime(u8, gifMsNow(), true)], { type: "image/gif" }); out.dataUrl = null;
    } catch (e) {}
  }
  return out;
}
// 拉条改了：本机图库里存着的动图全部改成新速度。返回改了几张
async function retimeStoredGifs(ms) {
  if (typeof GifCodec === "undefined" || !GifCodec.retime) return 0;
  let n = 0;
  const run = async (rows, put) => {
    for (const [k, b] of rows || []) {
      if (!b || b.type !== "image/gif") continue;
      try { const nb = new Blob([GifCodec.retime(new Uint8Array(await b.arrayBuffer()), ms, true)], { type: "image/gif" }); await put(k, nb); n++; } catch (e) {}
    }
  };
  try { await run(await idbImgEntries(), idbImgPut); } catch (e) {}
  try { await run(await idbVaultEntries(), idbVaultPut); } catch (e) {}
  return n;
}
if (typeof window !== "undefined") { window.retimeStoredGifs = retimeStoredGifs; window.gifMsNow = gifMsNow; window.gifFramesNow = gifFramesNow; }
const _refSheetCache = new Map();
async function refWithAngles(r) {
  try {
    const extra = typeof window !== "undefined" && window.__refExtrasOf ? (window.__refExtrasOf(r) || []).filter(x => x && typeof x === "string").slice(0, 2) : [];
    if (!extra.length || typeof document === "undefined") return r;
    const key = [r, ...extra].map(x => x.length + ":" + x.slice(-24)).join("|");
    if (_refSheetCache.has(key)) return _refSheetCache.get(key);
    const blobOf = async x => { if (x.indexOf("iv_") === 0) return await imgVaultFetchBlob(x); if (x.indexOf("img_") === 0) return await idbImgGet(x); return dataUrlToBlob(x) || b64ToBlob(x, "image/png"); };
    const imgOf = b => new Promise(res => { if (!b) return res(null); const u = URL.createObjectURL(b), im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u; });
    const ims = (await Promise.all([r, ...extra].map(async x => imgOf(await blobOf(x))))).filter(Boolean);
    if (ims.length < 2) return r;
    const H = 768, ws = ims.map(im => Math.round(im.width * H / im.height)), gap = 12;
    const cv = document.createElement("canvas"); cv.width = ws.reduce((a, b) => a + b, 0) + gap * (ims.length - 1); cv.height = H;
    const g = cv.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(0, 0, cv.width, cv.height);
    let x = 0; ims.forEach((im, i) => { g.drawImage(im, x, 0, ws[i], H); x += ws[i] + gap; });
    const out = cv.toDataURL("image/jpeg", 0.9);
    _refSheetCache.set(key, out); return out;
  } catch (e) { return r; }
}
async function generateSelfieImageRaw(prompt, refPhotoDataUrl, opts) {
  // 「这个站不锁脸」（她 2026-10-05）：有的站不收带图的请求，别的 app 只发文字能出、这里带着参考照就报错。
  //   站上打开了这个开关 → 从第一下就不带参考照，只发文字，一次请求，回什么收什么（标成 site-no-ref，界面上不另外标注）。
  //   不是「先带照片试、失败再不带补一次」——那是两笔钱，也破了「一张图只发一次请求」。
  //   没开的站带照片失败时，报错后面告诉她可以去开这个。
  if (!(opts && opts.__inner)) {
    const a0 = (opts && opts.api) ? Object.assign({}, IMG_API_DEFAULTS, opts.api) : loadImgApi();
    const hasRef = (Array.isArray(refPhotoDataUrl) ? refPhotoDataUrl : [refPhotoDataUrl]).some(x => x && typeof x === "string");
    const inner = Object.assign({}, opts || {}, { api: a0, __inner: true });
    // 出动图总开关（她 2026-11-06「其他生图也接上能生动图」「总开关吧，邮票册也开」）：设置·图像API 里开着，
    //   直接给人看的那些照片（聊天自拍、线下照片、合照、照相馆、邮票卡面、剧场跑团插图……）一律按动图请求。
    //   要裁、要压、要拼的那几处（头像、背景、表情包九宫格、视频首帧）调用时标了 still，不跟。
    //   站子回静图就收静图，不报错、不为它多花一次请求。
    if (a0.gifAll && !(opts && (opts.gif || opts.still)) && !["chat", "gemini", "minimax", "nai"].includes(a0.apiFormat)) {
      // 总开关加上的动图没出成（站子不收动图参数、带参考照的动图接不住……）：退回一张静图，照样锁脸——不能因为想要动的，连图都没了
      const gi = Object.assign({}, inner, { gif: true, gifFrames: gifFramesNow(), gifMs: gifMsNow() });
      try { const o = await generateSelfieImage(prompt, hasRef && a0.noRef ? null : refPhotoDataUrl, Object.assign({}, gi, { __gifAll: true }));
        // 出成动的就说一声锁没锁脸（她 2026-11-06「也没提醒锁没锁脸」）：带着参考照发出去的才算锁
        if (o && o.blob && o.blob.type === "image/gif" && typeof window !== "undefined" && window.__toast) window.__toast(hasRef && !a0.noRef ? "动图画好了，参考照已经一起发过去（站子有没有照着画，看脸像不像）" : hasRef ? "动图没带参考照（这个站开着「不锁脸」）" : "动图画好了", 4000);
        return o; }
      catch (e) { if (/moderation|content[_ ]?policy|safety|sexual|nsfw/i.test(String((e && e.message) || e))) throw e; }
    }
    if (hasRef && a0.noRef) {
      const out = await generateSelfieImage(prompt, null, inner);
      if (out && typeof out === "object") out.degraded = "site-no-ref";
      return out;
    }
    // 动图带参考照：中转接得住就锁脸，接不住（报错，或者回来一张静图）退一次纯文字动图——这是动图独有的，
    //   普通照片照旧「一张图只发一次请求」
    if (hasRef && opts && opts.gif) {
      try { const o1 = await generateSelfieImage(prompt, refPhotoDataUrl, inner); if (o1 && (!o1.blob || o1.blob.type === "image/gif")) return o1;
        // CatsAPI 根本不出动图（她 2026-11-07「再试还是静图」）：回静图就收下这张锁脸的，别再花一次钱换一张不锁脸的静图
        if (o1 && isCatsImageProvider(a0.baseUrl)) return o1; } catch (e) {
        if (/moderation|content[_ ]?policy|safety|sexual|nsfw/i.test(String((e && e.message) || e))) throw e; }
      const o2 = await generateSelfieImage(prompt, null, inner);
      if (o2 && typeof o2 === "object") o2.degraded = "gif-no-ref";
      return o2;
    }
    if (hasRef) {
      try { return await generateSelfieImage(prompt, refPhotoDataUrl, inner); }
      catch (e) {
        const m = String((e && e.message) || e);
        // 被内容审核拦的（moderation / safety / content_policy）不是站子不收图：是这张参考照或这次画面被判成太露骨。
        //   同一个站、一个角色能拍另一个不能，多半就是那个角色的参考照（或外貌里的词）。别把人往「不锁脸」上指。
        if (/moderation|content[_ ]?policy|safety|sexual|nsfw/i.test(m)) throw new Error(m + "（这是站子的内容审核拦下来的，不是站子不收参考照：多半是这个角色的参考照、或者外貌和这次画面里有被判成太露骨的地方。换一张穿着整齐的参考照，或者把外貌里相关的词改掉再试；同一个站别的角色能拍就是这个原因。）");
        // 中转号池里没有接得住这次请求的上游账号（她 2026-11-07 截图「No available compatible accounts」）：跟参考照无关
        if (/no available (?:compatible )?accounts?|no available channel|无可用(?:渠道|账号)/i.test(m)) throw new Error(m + "（这是中转站那边这个模型眼下没有能用的上游账号，号池空了，或者没有接得住这种请求（带参考照、出动图）的号，不是参考照设置的问题。过一会儿再试；老这样就问站子，或者换个模型、换个站。）");
        // 站那边忙／上游挂了（暂时不可用、稍后重试、5xx、限流）跟收不收参考照无关：别把人往「不锁脸」上引
        if (/暂时不可用|稍后再?试|繁忙|过载|限流|服务不可用|unavailable|overload|busy|rate.?limit|\b(?:429|500|502|503|504)\b/i.test(m)) throw new Error(m + "（这是站那边一时忙不过来，不是参考照的问题：同一个站之前能锁上脸就说明设置是对的，过一会儿再拍；一直这样就问问你买线路的那家，上游是不是出事了。）");
        // 超时、断线跟收不收参考照无关（她 2026-12-04：超时失败也说没带脸）。原来下面那条认的是「报错里有 image」，
        //   生图接口的报错几乎都带这个词（地址 /images/、image generation timed out），于是超时全被指去「不锁脸」
        if (/超时|timed? ?out|timeout|aborted|abort|中断|network|failed to fetch|load failed|断开|ECONNRESET|socket/i.test(m)) throw new Error(m + "（这是等太久超时或者连接断了，不是参考照的问题。双人、竖图、参考照大都会更慢：先原样再画一次；老是超时就把参考照换成清楚的单人半身照（图越小越快），或者换一条快一点的线路。）");
        // 站子回了个空的（parseOut 那句）：跟收不收参考照无关，那句自己已经说清了，别再往「不锁脸」上指
        if (/站子回了一个空的/.test(m)) throw new Error(m);
        if (!(opts && opts.singleShot) && /参考照|锁脸|不收图片|(?:image|images?)[^.]{0,30}(?:not supported|unsupported|not allowed|invalid|不支持)|(?:not support|unsupported|does not accept|doesn't support|cannot accept)[^.]{0,30}image|image[_ ]?(?:input|url)s?|vision/i.test(m)) throw new Error(m + "（这个站要是不收参考照，可以在「设置 → 图像 API」里给它打开「这个站不锁脸」：以后只发文字、照样出图，只是长相不保证像。）");
        throw e;
      }
    }
  }
  // opts.api：指定用哪一站（图像站点那页的「测试」用它——群友 2026-10-03：「在第二个站点那里点测试生图，
  //   它好像是用第一个站点设置的模型来测试的」）。不给就照旧走主用那一站。
  const a = (opts && opts.api) ? Object.assign({}, IMG_API_DEFAULTS, opts.api) : loadImgApi();
  if (!imgApiReady(a)) throw new Error("没配置图像 API");
  // 动图（她 2026-11-04：gpt-image-2.6 能直接出 GIF）：只有出图接口（/images/generations）收 output_format:"gif"，
  //   聊天接口出不了动的；带参考照的改图接口官方没开，但有的中转接得住（群友 2026-11-06 图灵画境：「可以上传参考图生成，但是有概率失败」），
  //   所以带着参考照先试一次，不成外面那层再退成纯文字动图（见下面 gif 那一段）
  // 动图规矩（她 2026-11-06「16 帧会画小动作充填帧数，要不要给动图单独写提示词」→「改吧」）：
  //   只要这一次要的是动图，照片、表情包、卡面都在提示词后面接这一段，一处说法
  // 照片（总开关加上的动图）走「动态照片」那套：人不动、只一处在动；表情包这种自己要动图的走动作那套（她 2026-11-06 分开）
  // 一共几帧要说出来（她 2026-11-07「改吧」）：只说「哪一处在动」，帧少时一下跳过去，帧多时它自己加小动作凑数。
  //   CatsAPI 的动图帧数是它定死的 8 帧，别的站照拉条
  const gifN = (opts && opts.gif) ? (isCatsImageProvider(a.baseUrl) ? 8 : Math.max(2, Math.min(16, Number(opts.gifFrames) || 8))) : 0;
  if (opts && opts.gif && typeof prompt === "string" && prompt.indexOf("【动图】") < 0) prompt = GIF_WORLD_HEAD + prompt + (opts.__gifAll ? GIF_PHOTO_RULE : GIF_MOTION_RULE)
    + "【帧数】一共 " + gifN + " 帧：这一个动作从头到尾平均分到这 " + gifN + " 帧里，相邻两帧只差一点，不多加别的动作。";
  if (opts && opts.gif) {
    if (a.apiFormat === "chat" || a.apiFormat === "gemini" || a.apiFormat === "minimax" || a.apiFormat === "nai") throw new Error("动图只能走「出图接口」：去 设置 → 图像 API 把这个站的「请求方式」换成「出图接口」");
  }
  // 手部那两大段只给 gpt-image 用（她 2026-10-03：别家模型发自拍，连出两张满纸手掌+乱码的「手部参考图」）。
  // 那段里夹着整句英文 correct hands / five fingers——读不太懂中文的模型（NAI、部分 Gemini 线路）
  // 只抓得住这几个英文词，于是整张图都画成了手。非 gpt-image 一律缩成一句。
  //   动图也缩（她 2026-11-07「改吧」）：一帧本来就小，手画不出那么细，两大段反倒把姿势和动作压下去
  if ((!/gpt-image|dall-?e/i.test(String(a.model || "")) || (opts && opts.gif)) && typeof prompt === "string")
    prompt = prompt.replace(/【手脚必须解剖正确】[^【]*/, "【手】双手自然，手指数目正确。").replace(/【数一数手】[^【]*/, "");
  let naiNegative = "";
  if ((isNaiImageModel(a.model) || a.apiFormat === "nai") && typeof prompt === "string") {
    const nt = await naiTagsFor(prompt, a.naiArtist);
    prompt = nt.prompt; naiNegative = nt.negative;
    if (opts && opts.minimalPrompt) opts = Object.assign({}, opts, { minimalPrompt: nt.prompt });
  }
  // refPhotoDataUrl 可以是单张 base64、也可以是数组（合照时传两张：角色+用户）；归一成数组
  // 锁脸那张后面还放了别的角度（侧脸、微侧脸，她 2026-11-15 群友许愿）：跟主图拼成一张三视图再送——
  //   只认一张参考图的模型也吃得到全部角度，合照也不会翻成六张；所有出图都走这里，一处接上处处生效
  const _refIn = (Array.isArray(refPhotoDataUrl) ? refPhotoDataUrl : [refPhotoDataUrl]).filter(x => x && typeof x === "string");
  const refs = await Promise.all(_refIn.map(refWithAngles));
  // 拼成三视图的那几张，说清楚哪格是拿来认脸的（她 2026-12-07「三张参考照放上去，生图模型反而照抄侧脸角度」）：
  //   左边第一格是正面，认人照它；后面几格只是告诉它侧面长什么样，不是这次要拍的角度
  const _sheetAt = refs.map((r, i) => r !== _refIn[i] ? i + 1 : 0).filter(Boolean);
  if (_sheetAt.length && typeof prompt === "string") prompt += "\n【拼起来的参考图】第 " + _sheetAt.join("、") + " 张参考图是同一个人的几个角度从左到右拼在一张里：最左边那格是正面，认这个人长什么样照它；右边几格只是让你知道这个人从侧面看是什么样，不是这次要拍的角度，也不是要摆的姿势——这张照片的机位、朝向照这次的画面来。";
  // 参考照已迁入 x_imgvault 时直接取 Blob；旧 data: 仍兼容。这样 localStorage 不再为每张参考照背几百 KB。
  const refBlobs = (await Promise.all(refs.map(async rp => {
    // 连贯参考图可能是聊天自拍库的 img_ 键（与 iv_ 图库不是同一个仓），两边都要认
    try { if (rp.indexOf("iv_") === 0) return await imgVaultFetchBlob(rp); if (rp.indexOf("img_") === 0) return await idbImgGet(rp); return dataUrlToBlob(rp) || b64ToBlob(rp, "image/png"); } catch (e) { return null; }
  }))).filter(Boolean);
  // 参考图是动图（上一张出的是 GIF、拿来当连贯参考）：换成第一帧 PNG，好几家改图接口不收 GIF
  for (let i = 0; i < refBlobs.length; i++) {
    if (refBlobs[i] && refBlobs[i].type === "image/gif" && typeof gifFirstFramePng === "function") {
      try { const png = await gifFirstFramePng(await blobToDataUrl(refBlobs[i])); const b = dataUrlToBlob(png); if (b) refBlobs[i] = b; } catch (e) {}
    }
  }
  if (refs.length && refBlobs.length !== refs.length) throw new Error("有参考照读取失败；为避免生成陌生人，本次已停止。请重新选择参考照后再试");
  // 归一 base：用户可能把整段 endpoint(…/v1/images/generations) 都粘进来 → 削回域名根，统一补 /v1
  const base = normalizedOpenAIBase(a.baseUrl);
  const root = openAICompatibleRoot(base);
  const size = (opts && opts.size) || a.size || "1024x1536";
  // quick＝快画：小人、贴纸这种不用一笔笔抠脸的，画质放低、参考照只借个样子（她 2027-01-02「小人画的还是好慢」）。只在本来就带画质档的线路上改，别的不动
  const quick = !!(opts && opts.quick);
  const qualityOverride = quick && /^(auto|medium|high|xhigh|max)$/i.test(String((opts && opts.quality) || a.quality || "")) ? "low" : (opts && opts.quality) || a.quality;
  const parseOut = async (r, rawTxt) => {
    let d;
    // 站子回了个空的（群友 2026-12-27 截图：「接口没返回 JSON：」冒号后面什么都没有）：原来只摆原文，空的就看不出是怎么回事。
    //   空的照实说是空的，带上状态码——多半是生图太久被中转掐断、或者站子那头出了错
    const _st = r && r.status ? "（HTTP " + r.status + "）" : "";
    if (!String(rawTxt || "").trim()) throw new Error("站子回了一个空的" + _st + "，一张图都没有：多半是画得太久被中转那头掐断了，或者站子那边出了错，等一会儿再画一次；老这样就换一个生图站");
    try { d = JSON.parse(rawTxt); } catch (e) { throw new Error("接口没返回 JSON" + _st + "：" + rawTxt.replace(/\s+/g, " ").slice(0, 160)); }
    if (d && d.error) throw new Error((d.error.message || d.error.msg || JSON.stringify(d.error)) + "");
    const message = d && d.choices && d.choices[0] && d.choices[0].message;
    const messageImages = message && Array.isArray(message.images) ? message.images : [];
    const messageContent = message && message.content;
    const contentParts = Array.isArray(messageContent) ? messageContent : [];
    const chatCand = messageImages[0]
      || contentParts.find(x => x && (x.image_url || x.b64_json || x.url || x.type === "output_image" || x.type === "image"));
    const cand = (d && d.data && d.data[0]) || (d && d.images && d.images[0]) || (d && d.output && (Array.isArray(d.output) ? d.output[0] : d.output)) || chatCand || d || {};
    let b64 = cand.b64_json || cand.b64 || (typeof cand === "string" && /^data:image/i.test(cand) ? cand.replace(/^data:image\/\w+;base64,/i, "") : null);
    let url = cand.url || (cand.image && cand.image.url) || (cand.image_url && (cand.image_url.url || cand.image_url)) || (typeof cand === "string" && /^https?:\/\//i.test(cand) ? cand : null);
    // OpenAI-compatible chat image providers may put the result in message.content
    // as either a data URL, a plain URL, or Markdown instead of data[0].
    if (!b64 && !url && typeof messageContent === "string") {
      const dataMatch = messageContent.match(/data:image\/[^;]+;base64,[A-Za-z0-9+/=\s]+/i);
      if (dataMatch) b64 = dataMatch[0].replace(/^data:image\/[^;]+;base64,/i, "").replace(/\s+/g, "");
      if (!b64) {
        const urlMatch = messageContent.match(/https?:\/\/[^\s"')\]]+/i);
        if (urlMatch) url = urlMatch[0];
      }
    }
    if (!b64 && url && /^data:image/i.test(url)) { b64 = url.replace(/^data:image\/\w+;base64,/i, ""); url = null; }
    if (!b64 && !url) { const mk = String(rawTxt).match(/data:image\/\w+;base64,[A-Za-z0-9+/=]+/i); if (mk) b64 = mk[0].replace(/^data:image\/\w+;base64,/i, ""); }
    // Gemini 原生形状 inline_data / inlineData：{ mime_type, data:"纯 base64" }，没有 data: 前缀
    if (!b64 && !url) { const mk = String(rawTxt).match(/"inline_?[dD]ata"\s*:\s*\{[^{}]*?"data"\s*:\s*"([A-Za-z0-9+/=\\n]{200,})"/); if (mk) b64 = mk[1].replace(/\\n/g, ""); }
    if (!b64 && !url) { const mk = String(rawTxt).match(/https?:\/\/[^\s"')\]]+\.(?:png|jpe?g|webp|gif)/i); if (mk) url = mk[0]; }
    if (b64) {
      // 验真：base64 得解得开、且开头是真图片的魔数（PNG/JPEG/WebP/GIF）——
      // 不然坏数据会被当成图存进图库，聊天里就是一个加载不出来的空白框、还不报错
      const pure = String(b64).includes(",") ? String(b64).split(",")[1] : String(b64);
      let bin;
      try { bin = atob(pure.replace(/\s+/g, "")); } catch (e) { throw new Error("返回的 base64 解不开（不是有效图片数据）。原始返回：" + rawTxt.replace(/\s+/g, " ").slice(0, 200)); }
      const c0 = bin.charCodeAt(0), c1 = bin.charCodeAt(1);
      const mime = (c0 === 0x89 && bin.slice(1, 4) === "PNG") ? "image/png"
        : (c0 === 0xff && c1 === 0xd8) ? "image/jpeg"
        : (bin.slice(0, 4) === "RIFF" && bin.slice(8, 12) === "WEBP") ? "image/webp"
        : bin.slice(0, 4) === "GIF8" ? "image/gif" : null;
      if (!mime) throw new Error("返回的数据不是图片。原始返回：" + rawTxt.replace(/\s+/g, " ").slice(0, 200));
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return { blob: new Blob([arr], { type: mime }), dataUrl: "data:" + mime + ";base64," + pure.replace(/\s+/g, "") };
    }
    if (url) {
      try { const resp = await fetch(url); if (resp.ok) { const blob = await resp.blob(); if (blob && blob.size > 0) return { blob, dataUrl: null }; } } catch (e) {}
      return { blob: null, url: url };
    }
    { const flat = rawTxt.replace(/\s+/g, " "); throw new Error("返回里没找到图。原始返回：" + (flat.length > 600 ? flat.slice(0, 300) + " …… " + flat.slice(-300) : flat)); }
  };
  // CatsAPI 的 /api/v1/chat/completions 只允许 stream=true，不能拿来做同步生图。
  // 它真正的图片协议是异步任务：POST /api/tasks 创建，随后 GET /api/tasks/{id}
  // 轮询；参考图放在 images[].base64。适配严格限于 Cats 主机，不碰其他站。
  if (isCatsImageProvider(base)) {
    const endpoint = new URL("/api/tasks", base).toString();
    const blobBase64 = blob => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || "").replace(/^data:[^;,]+;base64,/i, ""));
      reader.onerror = () => reject(reader.error || new Error("参考图读取失败"));
      reader.readAsDataURL(blob);
    });
    const extFor = blob => /jpe?g/i.test(String(blob && blob.type)) ? "jpg"
      : /webp/i.test(String(blob && blob.type)) ? "webp"
      : /gif/i.test(String(blob && blob.type)) ? "gif" : "png";
    const imageInputs = await Promise.all(refBlobs.map(blobBase64));
    // 照 ArtArt 接入说明（她 2026-11-07 贴来）：size 是宽高比（1:1 / 3:4 / 4:3 / 9:16 / 16:9 / 3:1 / 2:1），
    //   分辨率另走 resolution；原来发的是 1536x1024 这种像素写法，不在它的可选值里
    const catsSize = /1536\s*x\s*1024/i.test(size) ? "4:3"
      : /1024\s*x\s*1536/i.test(size) ? "3:4" : "1:1";
    const catsQuality = /^(?:auto|low|medium|high|xhigh|max)$/i.test(String(qualityOverride || ""))
      ? String(qualityOverride).toLowerCase() : "auto";
    // 这个型号报过字数上限的，记着（x_imgPromptCap = { 型号: 上限 }），以后发之前先截好，不再每次先被拒一回
    const capKey = String(a.model || "gptImage2");
    const trimTo = (txt, lim) => {
      let cut = String(txt).slice(0, lim);
      const k = Math.max(cut.lastIndexOf("。"), cut.lastIndexOf("."), cut.lastIndexOf("\n"), cut.lastIndexOf("；"), cut.lastIndexOf("，"));
      return k > lim * 0.6 ? cut.slice(0, k + 1) : cut;
    };
    const knownCap = Number(((typeof loadJSON === "function" ? loadJSON("x_imgPromptCap", {}) : {}) || {})[capKey]) || 0;
    const body = {
      model: a.model || "gptImage2",
      prompt: knownCap > 200 && String(prompt || "").length > knownCap ? trimTo(prompt, knownCap) : String(prompt || ""),
      task_type: "image",
      num_images: 1,
      locale: "zh",
      params: Object.assign({ size: catsSize, resolution: "1k", quality: catsQuality, rewritePrompt: false },
        // 动图：说明里只有 output_format: "gif" 一项——帧数、每帧多久它定死（8 帧、200ms），尺寸自动。
        //   没有帧数、速度参数可发；到手以后照拉条的速度重排一遍（generateSelfieImage 外层那步）
        opts && opts.gif ? { output_format: "gif" } : {})
    };
    if (imageInputs.length) body.images = imageInputs.map((base64, i) => ({
      base64: base64,
      name: "reference-" + (i + 1) + "." + extFor(refBlobs[i])
    }));
    const headers = {
      Authorization: "Bearer " + a.apiKey,
      Accept: "application/json",
      "Content-Type": "application/json"
    };
    const totalMs = Number((opts && (opts.budgetMs || opts.attemptMs)) || 180000);
    const deadline = Date.now() + Math.max(30000, totalMs);
    const request = async (url, init) => {
      const left = Math.max(1000, deadline - Date.now());
      return await nativeProviderFetch(url, Object.assign({}, init || {}, {
        headers: Object.assign({}, headers, (init && init.headers) || {}),
        timeoutMs: Math.min(left, 60000)
      }));
    };
    let response;
    try {
      response = await request(endpoint, {
        method: "POST",
        body: JSON.stringify(body)
      });
    } catch (e) {
      throw new Error("CatsAPI 创建任务网络失败 · POST " + endpoint + " · " + String((e && e.message) || e));
    }
    let raw = await response.text();
    // 有的型号（混元那几个）提示词有字数上限（她 2026-10-30 转群友：「最多支持 2500 个字符（当前 3302 个）」）：
    //   报错里写着上限就照它截短再发一次——从后往前在句子边界截，前头的人物和画面先留着；只重发这一次
    if (!response.ok && response.status === 400) {
      const cap = (/最多支持\s*(\d+)\s*个字符/.exec(raw) || /(?:at most|maximum(?: of)?|max)\s*(\d+)\s*char/i.exec(raw) || [])[1];
      const lim = Number(cap) - 20;
      if (lim > 200 && String(body.prompt).length > lim) {
        try { if (typeof saveJSON === "function") { const m = loadJSON("x_imgPromptCap", {}) || {}; m[capKey] = lim; saveJSON("x_imgPromptCap", m); } } catch (e) {}
        body.prompt = trimTo(body.prompt, lim);
        try { response = await request(endpoint, { method: "POST", body: JSON.stringify(body) }); raw = await response.text(); }
        catch (e) { throw new Error("CatsAPI 创建任务网络失败 · POST " + endpoint + " · " + String((e && e.message) || e)); }
      }
    }
    if (!response.ok) {
      let detail = raw;
      try { const parsed = JSON.parse(raw); detail = (parsed.error && (parsed.error.message || parsed.error.msg) || parsed.detail) || parsed.message || raw; } catch (e) {}
      throw new Error("CatsAPI 创建任务失败 · POST " + endpoint + " · HTTP " + response.status + " · " + String(detail).replace(/\s+/g, " ").slice(0, 260));
    }
    let created;
    try { created = JSON.parse(raw); }
    catch (e) { throw new Error("CatsAPI 创建任务没有返回 JSON · " + raw.replace(/\s+/g, " ").slice(0, 220)); }
    const taskId = created && (created.id || created.task_id || (created.data && (created.data.id || created.data.task_id)));
    if (!taskId) throw new Error("CatsAPI 创建任务成功但没有返回任务 id · " + raw.replace(/\s+/g, " ").slice(0, 220));
    const pollUrl = endpoint.replace(/\/+$/, "") + "/" + encodeURIComponent(String(taskId));
    let task = created;
    while (Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 2500));
      let poll;
      try { poll = await request(pollUrl, { method: "GET" }); }
      catch (e) { throw new Error("CatsAPI 轮询任务网络失败 · GET " + pollUrl + " · " + String((e && e.message) || e)); }
      const pollRaw = await poll.text();
      if (!poll.ok) throw new Error("CatsAPI 轮询任务失败 · GET " + pollUrl + " · HTTP " + poll.status + " · " + pollRaw.replace(/\s+/g, " ").slice(0, 260));
      try { task = JSON.parse(pollRaw); }
      catch (e) { throw new Error("CatsAPI 任务状态不是 JSON · " + pollRaw.replace(/\s+/g, " ").slice(0, 220)); }
      const state = String((task && (task.status || (task.data && task.data.status))) || "").toLowerCase();
      if (["failed", "failure", "cancelled", "canceled", "error"].includes(state)) {
        const why = task.error_message || task.message || task.error || (task.data && (task.data.error_message || task.data.message));
        throw new Error("CatsAPI 生图任务失败 · " + state + " · " + String(why || JSON.stringify(task)).replace(/\s+/g, " ").slice(0, 300));
      }
      const results = task.result_images || (task.data && task.data.result_images);
      if (["completed", "succeeded", "success", "done"].includes(state) || (Array.isArray(results) && results.length)) {
        const normalized = (Array.isArray(results) ? results : []).map(item => {
          if (typeof item !== "string") return item;
          if (/^data:image/i.test(item)) return { b64_json: item.replace(/^data:image\/[^;]+;base64,/i, "") };
          if (/^https?:\/\//i.test(item)) return { url: item };
          return { b64_json: item };
        });
        // 原样退回参考照（她 2026-11-07：「catsapi 生动图邮票册直接回了一张锁脸的参考图」）：
        //   结果里跟发过去的参考照一字不差的那几张不算成品；有动图先拿动图
        const pureOf = x => String(x || "").replace(/^data:image\/[^;]+;base64,/i, "").replace(/\s+/g, "");
        const sentRefs = new Set(imageInputs.map(pureOf));
        let picked = normalized.filter(it => !(it && it.b64_json && sentRefs.has(pureOf(it.b64_json))));
        const gifFirst = picked.filter(it => it && it.b64_json && /^R0lGOD/.test(pureOf(it.b64_json)));
        if (gifFirst.length) picked = gifFirst.concat(picked.filter(it => !gifFirst.includes(it)));
        if (normalized.length && !picked.length) throw new Error("CatsAPI 没画新图，原样退回了参考照");
        let out;
        try { out = await parseOut(poll, JSON.stringify({ data: picked })); }
        catch (e) {
          const prefix = refBlobs.length ? "参考照已上传，但 CatsAPI 完成任务后没有返回可用图片" : "CatsAPI 完成任务后没有返回可用图片";
          throw new Error(prefix + " · GET " + pollUrl + " · " + String((e && e.message) || e));
        }
        if (out && out.blob && refBlobs.length) {
          const same = async (x, y) => { if (!x || !y || x.size !== y.size) return false; const A = new Uint8Array(await x.arrayBuffer()), B = new Uint8Array(await y.arrayBuffer()); for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return false; return true; };
          for (const rb of refBlobs) if (await same(out.blob, rb)) throw new Error("CatsAPI 没画新图，原样退回了参考照");
        }
        out.referenceCount = refBlobs.length;
        out.referenceBytes = refBlobs.reduce((n, b) => n + Number((b && b.size) || 0), 0);
        out.refMode = "cats-task";
        out.refField = "images[].base64";
        out.inputFidelity = "provider-managed";
        out.providerEndpoint = endpoint;
        out.providerPollEndpoint = pollUrl;
        out.identityVerification = "not-provided";
        return out;
      }
    }
    throw new Error("CatsAPI 生图任务等待超时 · " + Math.round(totalMs / 1000) + " 秒 · task " + taskId + " · 最后状态 " + String((task && task.status) || "unknown"));
  }
  // pOverride：审核软化重试用——同一套参考照，换一版措辞。不传就用原 prompt，行为不变。
  const attemptWith = async (blobs, refMode, pOverride, msOverride, legacyShape) => {
    // ⚠️调用处几乎都是 attemptWith(refBlobs, …)——传进来的 blobs 就是 refBlobs 本身。
    //   原来先 refBlobs.length = 0 再从 blobs 里往回抄，抄的是一个刚被清空的数组：
    //   参考照一张都没发出去，请求变成纯文字出图（2026-10-06 测 MiniMax 时抓到）。先拷一份再清。
    const saved = refBlobs.slice(), use = Array.from(blobs || []);
    refBlobs.length = 0; use.forEach(b => refBlobs.push(b));
    try { return await attempt(true, false, refMode, pOverride, msOverride, legacyShape); }
    finally { refBlobs.length = 0; saved.forEach(b => refBlobs.push(b)); }
  };
  const attempt = async (useRef, slim, refMode, pOverride, msOverride, legacyShape) => {
    const promptText = pOverride || prompt;
    const ctrl = new AbortController();
    // 单次上限 95→180 秒（v55.02 回归修复）：这家中转正常出图就要一百多秒，
    // v54.90 的 95 秒硬闸把好好的请求掐成「Fetch is aborted」。总预算闸仍在，不会回到卡十几分钟。
    // Gemini 出图预览模型常常要两三分钟（群友 2026-10-03：纯文字测试 130 秒到点还没回），这类模型默认放宽到 240 秒
    const capMs = Math.min(Number(msOverride || (opts && opts.attemptMs) || (/gemini|banana|imagen/i.test(String(a.model || "")) || a.apiFormat === "gemini" ? 240000 : 130000)), 300000);
    const t0 = Date.now();
    const to = setTimeout(() => ctrl.abort(), capMs);
    let r;
    // 聊天接口出图（v-chatimg）：有些中转把 Gemini / Nano Banana / NAI 挂在 /chat/completions，
    // 发一句话、回话里夹着图。apiFormat="chat" 直接走这条；"auto" 先走出图接口，
    // 那边 404/405/连不上时再改走一次聊天接口。回图的解析交给同一个 parseOut。
    // 流式回包（data: {...} 一行一块）拼回一份普通 JSON，交给 parseOut
    const sseToJson = raw => {
      if (!/^\s*data:/m.test(raw)) return raw;
      let text = "", imgs = [], parts = [];
      raw.split(/\r?\n/).forEach(line => {
        const m = line.match(/^\s*data:\s*(.*)$/); if (!m || m[1] === "[DONE]") return;
        let j; try { j = JSON.parse(m[1]); } catch (e) { return; }
        const dl = j && j.choices && j.choices[0] && (j.choices[0].delta || j.choices[0].message) || {};
        if (typeof dl.content === "string") text += dl.content; else if (Array.isArray(dl.content)) parts = parts.concat(dl.content);
        if (Array.isArray(dl.images)) imgs = imgs.concat(dl.images);
      });
      // 拼完还是空的：把流的末尾原样带上，报错里才看得见中转到底回了什么（她 2026-10-03 群友：拼出来只剩 images:[]）
      const out = { choices: [{ message: { role: "assistant", content: parts.length ? parts.concat(text ? [{ type: "text", text }] : []) : text, images: imgs } }] };
      if (!text && !parts.length && !imgs.length) out._streamTail = raw.replace(/\s+/g, " ").slice(-500);
      return JSON.stringify(out);
    };
    let usedChat = false;
    // shape：同一份内容的几种摆法（群友 2026-10-03：Gemini 中转走聊天接口带参考图回「contents is required」——
    //   中转把 OpenAI 的消息转成 Gemini 的 contents 时，有的认不出带 modalities 的、有的只认图在前、
    //   有的只认 image_url 直接是一串字符串）。0＝标准；1＝不带 modalities、图放在字前面；2＝image_url 写成字符串
    const chatFetch = async (stream, sig, shape) => {
      usedChat = true;
      // 没标类型的图（data:application/octet-stream）Gemini 那头会整段丢掉，补成 image/png
      const toUrl = b0 => new Promise((res, rej) => { const b = /^image\//.test(String(b0 && b0.type || "")) ? b0 : new Blob([b0], { type: "image/png" }); const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
      // Gemini 一类聊天出图模型会把提示词【照字面画出来】（她 2026-10-03：一张手部特写拍成了
      // 满纸手和乱码的「手部解剖参考图」——那是把「每只手正好五根手指」那些要求当成了画的内容）。
      // 所以先说清：下面是给摄影师的要求，不是要画进画面的东西。
      // ⚠️一张里本来就要好几格的（照片日记胶片条、四宫格大头贴、四格漫画、九宫格表情）——
      //   上面那句「ONE single photograph, not a collage, grid」会把版式整个盖掉，三格只出一张（她 2026-10-16 截图）。
      //   这种只说「照下面写的版式出一张图」，格子照写。
      const paneled = /【版式|九宫格|四宫格|四格|三格|胶片条/.test(promptText);
      const brief = (paneled
        ? "Generate ONE image that follows the panel layout described in the brief below exactly (the panels, their count and the white gaps between them are part of the picture; it is not a reference sheet or diagram). "
        : "Generate exactly ONE single natural photograph (not a collage, grid, reference sheet, diagram or study). ")
        + "The text below is a brief for the photographer, NOT content to draw: never render any of its words, labels, captions, numbers, dates or watermarks into the image. "
        + "Output aspect ratio about " + size + ".\n\n";
      const content = [{ type: "text", text: naiNegative ? promptText + "\nNegative prompt: " + naiNegative : brief + promptText }];
      const imgs = [];
      if (useRef) for (const b of refBlobs) { const u = await toUrl(b); imgs.push(shape === 2 ? { type: "image_url", image_url: u } : { type: "image_url", image_url: { url: u } }); }
      const parts = shape ? imgs.concat(content) : content.concat(imgs);
      // shape 3：content 写成一整串字（raivip 文档的例子就是这样，2026-10-03）——有的中转只认字符串，
      //   见到数组就转成空的 contents；参考图用 Markdown 图片挂在字后面，认得的中转会把它当图
      // ⚠️带参考照时不走这一种：试过了，Markdown 里的图中转根本不读（她 2026-10-03 测：锁的是黑发少年，出来一位白发老太太），
      //   还把几百 KB 的 base64 塞进了正文，聊天里那张直接等到超时。生成陌生人是这套出图的红线，宁可明说锁不了脸。
      const strContent = content[0].text;
      const body = { model: a.model, messages: [{ role: "user", content: shape === 3 ? strContent : parts }], stream: !!stream };
      if (!shape) body.modalities = ["image", "text"];
      return fetch(root + "/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.apiKey }, body: JSON.stringify(body), signal: sig || ctrl.signal });
    };
    // Gemini 原生格式（群友 2026-10-03：聊天接口连纯文字都回「contents is required」——那是 Gemini 原生接口的报错，
    //   说明这家中转把请求原样转给了 Gemini，只认 {contents:[{parts}]}）。走 /v1beta/models/模型:generateContent。
    const geminiFetch = async () => {
      usedChat = true;
      const toB64 = b0 => new Promise((res, rej) => { const b = /^image\//.test(String(b0 && b0.type || "")) ? b0 : new Blob([b0], { type: "image/png" }); const fr = new FileReader(); fr.onload = () => res({ mime: b.type, data: String(fr.result).split(",")[1] }); fr.onerror = rej; fr.readAsDataURL(b); });
      const parts = [{ text: (/【版式|九宫格|四宫格|四格|三格|胶片条/.test(promptText) ? "Generate ONE image that follows the panel layout described in the brief exactly (the panels and the gaps between them are part of the picture)." : "Generate exactly ONE single natural photograph.") + " The text below is a brief, NOT content to draw; never render its words into the image. Aspect ratio about " + size + ".\n\n" + promptText }];
      if (useRef) for (const b of refBlobs) { const x = await toB64(b); parts.push({ inline_data: { mime_type: x.mime, data: x.data } }); }
      const gRoot = String(root).replace(/\/v1\/?$/, "");
      return fetch(gRoot + "/v1beta/models/" + encodeURIComponent(a.model) + ":generateContent", { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.apiKey, "x-goog-api-key": a.apiKey },
        body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["image", "text"].map(x => x.toUpperCase()) } }), signal: ctrl.signal });
    };
    // MiniMax 原生出图（她 2026-10-06：「生图支持 minimax」）：POST /v1/image_generation，
    //   参考照走 subject_reference（只认一张人物照，多张时用第一张——角色那张）。
    //   回包是 { data: { image_base64: [...] }, base_resp: { status_code, status_msg } }；
    //   这里就地翻成 OpenAI 那种 { data: [{ b64_json }] }，后面 parseOut 一份照旧。
    const minimaxFetch = async () => {
      // 没标类型的 Blob 读出来是 data:application/octet-stream——MiniMax 认不出是图，先当 png 包一层
      const toDataUrl = b0 => new Promise((res, rej) => { const b = /^image\//.test(String(b0 && b0.type || "")) ? b0 : new Blob([b0], { type: "image/png" }); const fr = new FileReader(); fr.onload = () => res(String(fr.result || "")); fr.onerror = rej; fr.readAsDataURL(b); });
      const ar = /^(\d+)x(\d+)$/.exec(String(size || "")) ? (function () { const [w, h0] = String(size).split("x").map(Number); return w === h0 ? "1:1" : w < h0 ? (h0 / w > 1.6 ? "9:16" : "2:3") : (w / h0 > 1.6 ? "16:9" : "3:2"); })() : "2:3";
      // 模型栏填的不是出图模型（群里截图：填了 MiniMax-M3，那是它家的聊天模型，报「unsupported model」）——
      //   MiniMax 出图只有 image-01 这一家子，不是 image 开头的一律按 image-01 出，不让一个下拉选错卡死出图
      const body = { model: /^image-/i.test(String(a.model || "")) ? a.model : "image-01", prompt: String(promptText || "").slice(0, 1500), aspect_ratio: ar, response_format: "base64", n: 1, prompt_optimizer: false };
      if (useRef && refBlobs.length) body.subject_reference = [{ type: "character", image_file: await toDataUrl(refBlobs[0]) }];
      const mRoot = String(root).replace(/\/v1\/?$/, "");
      const r0 = await fetch(mRoot + "/v1/image_generation", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.apiKey }, body: JSON.stringify(body), signal: ctrl.signal });
      const txt = await r0.text();
      let j = null; try { j = JSON.parse(txt); } catch (e) {}
      const br = j && j.base_resp, b64 = j && j.data && Array.isArray(j.data.image_base64) ? j.data.image_base64[0] : null;
      const url = j && j.data && Array.isArray(j.data.image_urls) ? j.data.image_urls[0] : null;
      if (r0.ok && (b64 || url)) return new Response(JSON.stringify({ data: [b64 ? { b64_json: b64 } : { url }] }), { status: 200, headers: { "Content-Type": "application/json" } });
      const msg = (br && br.status_msg) || txt.slice(0, 300) || ("HTTP " + r0.status);
      return new Response(JSON.stringify({ error: { message: "MiniMax：" + msg + (br && br.status_code ? "（" + br.status_code + "）" : "") } }), { status: r0.ok ? 400 : r0.status, headers: { "Content-Type": "application/json" } });
    };
    // NAI 原生（她 2026-10-15 转来站长给的两份请求）：POST /ai/generate-image，NovelAI 自己那套 body。
    //   锁脸走 director_reference_images（原图 base64，强度 0.6／次强度 0.4，描述 character）——
    //   vibe 那种 reference_image_multiple 要先另付点数编码、管的是画风不管脸，不用。
    //   回包官方是一个 zip（里面一张 png）；中转有的改回 JSON 或直接回图，三种都认，翻成 { data:[{b64_json}] }。
    const naiFetch = async () => {
      const toB64 = b0 => new Promise((res, rej) => { const b = /^image\//.test(String(b0 && b0.type || "")) ? b0 : new Blob([b0], { type: "image/png" }); const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1]); fr.onerror = rej; fr.readAsDataURL(b); });
      const wh = /^(\d+)x(\d+)$/.exec(String(size || "")), w0 = wh ? +wh[1] : 832, h0 = wh ? +wh[2] : 1216;
      const [width, height] = w0 === h0 ? [1024, 1024] : w0 < h0 ? [832, 1216] : [1216, 832];
      const seed = Math.floor(Math.random() * 4294967000);
      const neg = naiNegative || "lowres, bad anatomy, bad hands, text, watermark, worst quality, low quality, blurry";
      const parameters = { params_version: 3, width, height, scale: 7, sampler: "k_euler_ancestral", steps: 28, n_samples: 1,
        ucPreset: 2, qualityToggle: true, noise_schedule: "karras", cfg_rescale: 0, seed, extra_noise_seed: seed - 1,
        legacy: false, legacy_v3_extend: false, add_original_image: true, dynamic_thresholding: false, use_coords: false,
        negative_prompt: neg, characterPrompts: [],
        v4_prompt: { caption: { base_caption: promptText, char_captions: [] }, use_coords: false, use_order: true },
        v4_negative_prompt: { caption: { base_caption: neg, char_captions: [] } } };
      if (useRef && refBlobs.length) {
        // 角色参考图 NovelAI 只收三种画布：1024x1536／1536x1024／1472x1472，别的尺寸上游直接 500。
        //   按原图横竖挑一张最近的画布，等比缩进去、四周补黑边（官网前端也是这么垫的）。
        const naiCanvas = async b0 => {
          try {
            const bm = await createImageBitmap(b0), r = bm.width / bm.height;
            const [cw, ch] = r > 1.2 ? [1536, 1024] : r < 0.83 ? [1024, 1536] : [1472, 1472];
            const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
            const g = cv.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, cw, ch);
            const k = Math.min(cw / bm.width, ch / bm.height), dw = Math.round(bm.width * k), dh = Math.round(bm.height * k);
            g.drawImage(bm, Math.round((cw - dw) / 2), Math.round((ch - dh) / 2), dw, dh);
            return await new Promise(res => cv.toBlob(x => res(x || b0), "image/png"));
          } catch (e) { return b0; }
        };
        const imgs = []; for (const b of refBlobs) imgs.push(await toB64(await naiCanvas(b)));
        Object.assign(parameters, { normalize_reference_strength_multiple: false, director_reference_images: imgs,
          director_reference_descriptions: imgs.map(() => ({ caption: { base_caption: "character", char_captions: [] }, legacy_uc: false })),
          director_reference_information_extracted: imgs.map(() => 1),
          director_reference_strength_values: imgs.map(() => 0.6),
          director_reference_secondary_strength_values: imgs.map(() => 0.4) });
      }
      const model = /nai-diffusion/i.test(String(a.model || "")) ? a.model : "nai-diffusion-4-5-full";
      const raw0 = String(a.baseUrl || "").trim().replace(/\/+$/, "");
      const url = /\/ai\/generate-image/i.test(raw0) ? raw0 : raw0.replace(/\/v1$/i, "") + "/ai/generate-image";
      const r0 = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.apiKey }, body: JSON.stringify({ input: promptText, model, action: "generate", parameters }), signal: ctrl.signal });
      const buf = await r0.arrayBuffer(), u8 = new Uint8Array(buf);
      const json = b64 => new Response(JSON.stringify({ data: [{ b64_json: b64 }] }), { status: 200, headers: { "Content-Type": "application/json" } });
      const bytesToB64 = bs => { let s = ""; for (let i = 0; i < bs.length; i += 32768) s += String.fromCharCode.apply(null, bs.subarray(i, i + 32768)); return btoa(s); };
      if (r0.ok && u8[0] === 0x50 && u8[1] === 0x4b) {   // PK：官方的 zip
        const z = await openZip(buf), name = z.names.find(n => /\.(png|jpe?g|webp)$/i.test(n)) || z.names[0];
        const img = name && await z.read(name);
        if (img && img.length) return json(bytesToB64(img));
      }
      if (r0.ok && ((u8[0] === 0x89 && u8[1] === 0x50) || (u8[0] === 0xff && u8[1] === 0xd8))) return json(bytesToB64(u8));
      const txt = new TextDecoder().decode(u8);
      if (r0.ok) return new Response(txt, { status: 200, headers: { "Content-Type": "application/json" } });   // 中转回 JSON：交给 parseOut
      return new Response(JSON.stringify({ error: { message: "NAI 原生（" + url + "）：" + (txt.slice(0, 300) || ("HTTP " + r0.status)) } }), { status: r0.status, headers: { "Content-Type": "application/json" } });
    };
    // 有的站（官方 gpt-image 那一路）不认 response_format，回「Unknown parameter: 'response_format'」（群里 2026-10-16）。
    //   这是参数校验当场打回、一张都没画、不扣钱，所以不算「失败重试」：去掉它再发一次，并按站记下来，以后这家就不带了。
    const rfKey = String(a.baseUrl || "").trim().replace(/\/+$/, "");
    const rfOff = typeof loadJSON === "function" && !!((loadJSON("x_imgNoRespFmt", {}) || {})[rfKey]);
    const rfRejected = async resp => {
      if (!resp || resp.status !== 400) return false;
      const tx = await resp.clone().text().catch(() => "");
      if (!/unknown parameter[^\n]{0,20}response_format|response_format[^\n]{0,40}(unknown|unsupported|not supported|not allowed)/i.test(tx)) return false;
      try { const m = loadJSON("x_imgNoRespFmt", {}) || {}; m[rfKey] = true; saveJSON("x_imgNoRespFmt", m); } catch (e) {}
      return true;
    };
    const isMinimax = a.apiFormat === "minimax" || (a.apiFormat === "auto" && (/^image-0\d/i.test(String(a.model || "")) || /minimax/i.test(String(a.baseUrl || ""))));
    // 原生格式（MiniMax／NAI）各走各的门，不掉回出图接口或聊天接口
    const isNative = isMinimax || a.apiFormat === "nai";
    try {
      // 自动档里，模型名一看就是 Gemini / Nano Banana / Imagen / NAI 的，直接走聊天接口
      //   （群友 2026-10-03：gemini 走出图接口回「contents is required」——那是中转把 multipart 转成 Gemini 原生请求时丢了内容）
      const chatFirst = a.apiFormat === "chat" || a.apiFormat === "gemini" || (a.apiFormat !== "images" && /gemini|banana|imagen|(^|[^a-z])nai([^a-z]|$)|novelai/i.test(String(a.model || "")));
      if (a.apiFormat === "nai") r = await naiFetch();
      else if (isMinimax) r = await minimaxFetch();
      else if (a.apiFormat === "gemini") r = await geminiFetch();
      else if (chatFirst) {
        r = await chatFetch();
        for (let sh = 3; sh >= 1 && !r.ok; sh--) {
          const peek = await r.clone().text().catch(() => "");
          if (!/contents is required|contents.{0,20}empty|invalid.{0,30}(content|part)|messages.{0,20}required/i.test(peek)) break;
          if (sh === 3 && useRef && refBlobs.length) continue;   // 纯字符串那种带不了图，有参考照时不试
          r = await chatFetch(false, null, sh);
        }
        // 几种摆法都回「contents is required」→ 这家是把请求原样转给 Gemini 的，改发原生格式
        if (!r.ok && /contents is required/i.test(await r.clone().text().catch(() => ""))) {
          // 带图的几种摆法全被打回、而这家纯文字（字符串）能出图（群友 raivip 2026-10-03 实测）：它的聊天接口不收图片
          if (useRef && refBlobs.length) throw new Error("这条线路的聊天接口只收纯文字、不收图片，参考照送不过去，锁不了脸（为了不画出陌生人，这次停下了）。不带参考照的出图可以用；要锁脸得换一条能传图的线路或模型，或者请求方式试试「Gemini 原生」");
          r = await geminiFetch();
        }
      }
      else if (useRef && refBlobs.length) {
        const sendEdits = async noRf => {
        const fd = new FormData();
        fd.append("model", a.model || "gpt-image-2"); fd.append("prompt", promptText); fd.append("size", size); fd.append("n", "1"); if (!noRf) fd.append("response_format", "b64_json");
        if (opts && opts.gif) { fd.append("output_format", "gif"); fd.append("frame_count", String(Math.max(2, Math.min(16, Number(opts.gifFrames) || 8)))); fd.append("frame_duration_ms", String(Math.max(40, Math.min(1000, Number(opts.gifMs) || 120)))); }
        if (qualityOverride) fd.append("quality", qualityOverride);
        // GPT Image 的编辑接口默认 input_fidelity=low：它可能只借人物类型/构图，重新捏一张脸。
        // 角色参考照的产品语义是身份锚，因此必须显式请求 high。
        // ⚠️legacyShape（v55.01 回归修复）：8/22 晚同一个中转「改前锁脸好好的、改后收不到图」，
        // 出事窗口里请求侧就动了两处——新增 input_fidelity 字段 + 文件名从固定 ref.png 改成按
        // 真实 mime 起 .jpg/.webp。有些中转按可选字段/扩展名白名单解析 multipart，撞上就把
        // image 整个丢了（模型回「请上传参考图片」）。所以保留新形状为首选，一旦上游回话像
        // 「没收到图」，立刻用出事前验证过的老形状（ref.png + 不带 input_fidelity）重试。
        // 小时候的照片：参考照只是认人用的，不要求原样保脸（不然永远画回现在的年纪）
        if (!quick && !legacyShape && !(typeof PHOTO_YOUNGER_MARK === "string" && String(promptText || "").indexOf(PHOTO_YOUNGER_MARK) >= 0)
          && !(typeof PHOTO_OLDER_MARK === "string" && String(promptText || "").indexOf(PHOTO_OLDER_MARK) >= 0)
          && !(typeof PHOTO_POV_MARK === "string" && String(promptText || "").indexOf(PHOTO_POV_MARK) >= 0)) fd.append("input_fidelity", "high");
        const refFilename = (blob, i) => {
          if (legacyShape) return "ref" + (i == null ? "" : i) + ".png";
          const mime = String((blob && blob.type) || "").toLowerCase();
          const ext = mime.indexOf("jpeg") >= 0 || mime.indexOf("jpg") >= 0 ? "jpg" : mime.indexOf("webp") >= 0 ? "webp" : mime.indexOf("gif") >= 0 ? "gif" : "png";
          return "ref" + (i == null ? "" : i) + "." + ext;
        };
        // 单张走 image（沿用验证过的路径）；多张（合照）走 image[]，交给 GPT Image 2 做高保真多图编辑。
        // 多图编辑的字段名各家不一：官方 gpt-image 用 image[]，不少中转只认重复的 image。
        // 两种都试过再降级，别一失败就悄悄丢掉参考照（那就是合照变陌生人的真凶）。
        // 不要用「只有一张图」覆盖 refMode。部分中转即使单图也只认官方常见的
        // image[]；旧代码在单图时永远落到 image，导致所谓 bracket 重试实际一枪都没发过。
        if (refMode === "first") fd.append("image", refBlobs[0], refFilename(refBlobs[0]));
        else if (refMode === "repeat") refBlobs.forEach((blob, i) => fd.append("image", blob, refFilename(blob, i)));
        else refBlobs.forEach((blob, i) => fd.append("image[]", blob, refFilename(blob, i)));
        return fetch(root + "/images/edits", { method: "POST", headers: { Authorization: "Bearer " + a.apiKey }, body: fd, signal: ctrl.signal });
        };
        r = await sendEdits(rfOff);
        if (!rfOff && await rfRejected(r)) r = await sendEdits(true);
        // 动图带参考照被打回「帧数须为整数」（群友 2026-11-06 邮票卡面）：multipart 里字段只能是字符串，
        //   有的站按类型校验就不认。换成 JSON 发一次：参考照编成 data URL 放进 images，帧数、时长是真数字
        if (opts && opts.gif && r && !r.ok && /frame|帧数|整数|integer/i.test(await r.clone().text().catch(() => ""))) {
          const imgs = [];
          for (const b of refBlobs) { try { imgs.push({ image_url: await blobToDataUrl(b) }); } catch (e) {} }
          const jb = { model: a.model || "gpt-image-2", prompt: promptText, size, n: 1, images: imgs, input_fidelity: quick ? undefined : "high",
            output_format: "gif", frame_count: Math.max(2, Math.min(16, Number(opts.gifFrames) || 8)), frame_duration_ms: Math.max(40, Math.min(1000, Number(opts.gifMs) || 120)) };
          if (!rfOff) jb.response_format = "b64_json"; if (qualityOverride) jb.quality = qualityOverride;
          r = await fetch(root + "/images/edits", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.apiKey }, body: JSON.stringify(jb), signal: ctrl.signal });
        }
      } else {
        // slim = 裸参数重试：有些中转不认 quality/response_format 这类可选参数，只发必填的
        const body = { model: a.model || "gpt-image-2", prompt: promptText, size, n: 1 };
        if (!slim) { if (!rfOff) body.response_format = "b64_json"; if (qualityOverride) body.quality = qualityOverride; }
        if (opts && opts.gif) { body.output_format = "gif"; body.frame_count = Math.max(2, Math.min(16, Number(opts.gifFrames) || 8)); body.frame_duration_ms = Math.max(40, Math.min(1000, Number(opts.gifMs) || 120)); }
        const sendGen = () => fetch(root + "/images/generations", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.apiKey }, body: JSON.stringify(body), signal: ctrl.signal });
        r = await sendGen();
        if (!rfOff && body.response_format && await rfRejected(r)) { delete body.response_format; r = await sendGen(); }
      }
      // 带参考照走出图接口、站上没有 /images/edits（群友 2026-10-16：上传一张脸测试回 {"detail":"Not Found"}）：
      //   不是时好时坏，是这家只开了纯文字那扇门。直接说清楚往哪儿走，别甩一句 Not Found 给她猜
      if (!isNative && !chatFirst && useRef && refBlobs.length && r && r.status === 404)
        throw new Error("这个站的出图接口不收参考照（带照片的那扇门 /images/edits 回了 404 Not Found，纯文字那扇是通的）。把「请求方式」换成「聊天接口」再测一次；还不行就去问你用的那家，带参考图要走哪个接口，或者打开「这个站不锁脸」只发文字出图（长相不保证像）");
      if (!isNative && !chatFirst && a.apiFormat !== "images" && !r.ok && !(opts && opts.gif)) {   // 动图不退聊天接口：那边出不了动的，退了就静悄悄变成一张静图
        // 出图接口不通：404/405，或者回的错一看就是「这条路不对」（缺 contents/messages、不支持这个模型）→ 改走一次聊天接口
        const peek = r.status === 404 || r.status === 405 ? "" : await r.clone().text().catch(() => "");
        if (r.status === 404 || r.status === 405 || /contents is required|messages.{0,20}required|not support|unsupported|no available channel|无可用渠道|不支持/i.test(peek)) r = await chatFetch();
      }
    } catch (err) {
      if (!isNative && !usedChat && a.apiFormat !== "images" && !r && /failed to fetch|load failed|networkerror/i.test(String((err && err.message) || ""))) {
        try { r = await chatFetch(); } catch (e2) { throw err; }
      } else {
      // 测速仪(v55.04):分清「我们的闹钟到点」还是「被外部(如切后台)提前掐断」
      if (/abort/i.test(String((err && err.name) || "") + String((err && err.message) || ""))) {
        const sec = Math.round((Date.now() - t0) / 1000), cap = Math.round(capMs / 1000);
        throw new Error("请求在 " + sec + " 秒后中止（本次上限 " + cap + " 秒" + (sec < cap - 3 ? "——远早于上限,多半是 app 切了后台被系统掐断,重试时请保持在前台" : ",是等待到点超时,这家站这单没做完") + "）");
      }
      throw err;
      }
    } finally { clearTimeout(to); }
    let rawTxt = await r.text();
    // 聊天接口回了空 content（有的「假流式」中转只在流式回包里放图）→ 改要流式再取一次
    if (usedChat && r.ok && !/data:image|https?:\/\/\S+\.(?:png|jpe?g|webp)|"images"\s*:\s*\[\s*\{|"b64_json"|"inline_?[dD]ata"|"candidates"/i.test(rawTxt)) {
      const c2 = new AbortController(), t2 = setTimeout(() => c2.abort(), capMs);
      try { const r2 = await chatFetch(true, c2.signal); const raw2 = await r2.text(); if (r2.ok) { r = r2; rawTxt = sseToJson(raw2); } } catch (e) {} finally { clearTimeout(t2); }
    }
    // 4xx 且报错像是在挑剔某个可选参数 → 裸参数自动再试一次（GPT Image 2 的 quality 值域
    // 是 low/medium/high，别家可能只认 standard/hd；response_format 也有接口不认）
    if (!IMG_ONE_SHOT && !useRef && !slim && r.status >= 400 && r.status < 500 && ![401, 402, 403, 429].includes(r.status) && /param|quality|response_format|invalid\s+value|不支持|参数/i.test(rawTxt)) {
      try { return await attempt(false, true); } catch (e) {}
    }
    return await parseOut(r, rawTxt);
  };
  // 有参考照时的降级阶梯。关键：以前多图一失败就直接退回无参考照的 generations，
  // 于是合照必出两个陌生人，而且外面看起来是「成功出图」，没人知道脸锁掉了（2026-08-18 Lisa 报）。
  // 现在逐级退：image[] → 重复 image → 只锁角色一张 → 才是无参考照；并把降级结果标出来。
  // 阶梯里每一级为什么失败必须留下来。以前统统 catch 掉,外面只看到「出图成功」,
  // 排查时全靠猜——参考照被丢了却没人知道接口到底说了什么(2026-08-18)。
  // 审核软化（v54.84）。上游对【真人参考照 + 酒精/烟/刀】特别敏感：她只是要一张自拍，
  // 角色恰好在醉仙楼喝酒，模型顺手把酒杯写进了画面描述，带参考照那次就被整个拒了
  // （她 2026-08-22 截图：「没用上参考照：该提示可能违反了我们的内容政策」）。
  // 以前一被拒就直接退到无参考照——那等于为了一只酒杯丢掉整张脸，换回一个陌生人。
  // 她要的是这张脸，不是那只杯子，所以先把这些词换掉、【仍然带着参考照】再试一次。
  // ⚠️替换词一律【不挑时代】（v54.93 她提醒：别把整套东西固定成阿川那条古风线）。
  //   头一版写的是「茶盏」「折扇」，那是照着醉仙楼想的——现代角色手里冒出把折扇就荒唐了。
  // ⚠️替换顺序有讲究：先整词组、再单词，否则逐词替换会拼出病句
  //   （v54.84 实测「因饮酒而起的微醺感」→「因喝着茶而起的微红的脸色感」）。
  // ⚠️更要命的是别误伤地名：光秃秃一个「醉」字会把【醉仙楼】拆成「微红的脸色仙楼」，
  //   所以只认成词的「微醺／醉意／酒意」，绝不单独匹配「醉」；「酒楼／酒馆」同理放过。
  const SOFTEN = [
    [/因(?:饮酒|喝酒|酒)而(?:起|生|来|生出)的?/g, ""],   // 整个短语拿掉，别拼成「几分带着几分…」
    [/(?:微醺|醉意|酒意|醉态|半醉|酩酊|醉醺醺)(?:感|的|之意)?/g, "松弛"],
    [/(?:喝|饮|斟|灌|抿|品|酌)(?:着|了|下|过)?(?:白酒|黄酒|烈酒|米酒|清酒|啤酒|红酒|酒)/g, "喝着水"],
    [/(?:白酒|黄酒|烈酒|米酒|清酒|啤酒|红酒)/g, "水"],
    [/酒(?:杯|盏|壶|坛|碗|瓶|樽|囊)/g, "杯子"],
    [/酒(?![楼馆家店肆坊铺吧席宴])/g, "水"],
    [/(?:抽|吸|叼)(?:着|了)?(?:烟|香烟|卷烟)/g, "出神地"],
    [/(?:香烟|卷烟|烟斗|烟卷|烟草)/g, "随身的物件"],
    [/(?:佩刀|佩剑|带刀|挎刀)/g, "挂着随身的物件"],
    [/(?:匕首|长枪|弓箭|刀刃|刀尖|剑刃|剑尖)/g, "随身的物件"],
    [/(?:鲜血|血迹|血痕|伤口|淤青|刀疤)/g, "尘土"]
  ];
  const softenForModeration = txt => {
    let out = String(txt || "");
    SOFTEN.forEach(([re, to]) => { out = out.replace(re, to); });
    return out === String(txt || "") ? null   // 一个字都没改 → 不是这类问题，别白跑一次
      : out + "\n【画面尺度补充】画面必须是可公开展示的日常场景：不出现酒精、烟草、武器、血迹与伤口。";
  };
  // 只有【疑似被审核拒了】才值得软化重试；网络错误、超时、配额不足换个说法也没用
  // ⚠️中文站的说法不止「内容政策」（她 2026-09-29 截图：「请求因内容安全策略被拒绝」没认出来，
  //   软化稿和极简稿一枪都没试就直接报错）——认「策略／审核／安全／拒绝」这一类
  const looksLikePolicy = e => /safety|policy|内容政策|content policy|moderat|sensitive|blocked|reject|违反|安全策略|内容安全|审核|敏感|违规|拒绝/i.test(String((e && e.message) || e || ""));
  // ⏱整条阶梯的总时间预算（v54.90）。加了几级重试之后，每级各等 180 秒，
  // 最坏情况能卡十几分钟，界面上一直显示「拍照中」（她 2026-08-22 报）。
  // 现在给全程一个总闸：超了就不再往下试，宁可早点告诉她失败。
  // 重试级别的单次超时也压到 70 秒——真能出的图不会拖那么久，拖住的多半是死路。
  const RETRY_MS = 70000;
  const deadline = Date.now() + Number((opts && opts.budgetMs) || (/gemini|banana|imagen/i.test(String(a.model || "")) || a.apiFormat === "gemini" ? 300000 : 180000));
  const timeLeft = () => deadline - Date.now();
  const canRetry = () => timeLeft() > 20000;   // 剩不到 20 秒就别开新的一轮了
  let lastRefErr = "";
  const note = e => { lastRefErr = String((e && e.message) || e || "").replace(/\s+/g, " ").slice(0, 180); };
  const mark = (out, how) => { try { if (out && typeof out === "object") { out.degraded = how; if (lastRefErr) out.refError = lastRefErr; } } catch (e) {} return out; };
  // v54.94：参考照存在时身份是硬条件。审核软化与 minimal prompt 可以重试，
  // 但所有重试都必须携带完整身份参考；旧降级阶梯保留在下方仅供无参考路径兼容，实际不会进入。
  if (refBlobs.length) {
    // 定版管线(v55.09,她实测拍板):经典形状+经典时长为默认——它是唯一被验证能在她的站上
    // 锁脸的形状(ref.png/无input_fidelity/180s/一次一枪)。当初出发点只是「酒楼喝酒触发审核」,
    // 正确药方是 v54.84 的措辞软化;后来叠加的身份强锁prompt+新请求形状被 8/22 审计+经典对照
    // 实验证明是把好管线改坏的元凶,全部退役。保留两级兜底,每级仍然带着参考照:
    //   1) 经典一枪 → 2) 审核拒了才换软化稿再一枪 → 3) 「没收到图」类回话才试新形状一枪 → 报错。
    // 中转站对 multipart 文件字段的兼容并不一致，而且这个偏好必须按站点保存。
    // 单图也不能永远写死 image：有的兼容层只接官方常见的 image[]。
    // ⚠️"first" 只发 refBlobs[0]——多张参考照时，第二张之后的脸【全被悄悄丢掉】，
    //   而且返回里还报着「带了 N 张」。有人 2026-09-16 报的「锁脸锁角色可以、锁她自己不行」
    //   就是这个：合照里角色是第一张所以锁得住，她自己是第二张，整张没发出去。
    // ⚠️选 "first" 的本意是【我这个站只认 image 这个字段名】，不是「只发一张」。
    //   repeat 用的也是 image 字段，只是发多次——所以多图时自动走 repeat，
    //   既尊重他对字段名的选择，又不会把人家的脸丢掉。
    const rawMode = a.refFieldMode === "first" ? "first"
      : a.refFieldMode === "repeat" ? "repeat"
      : a.refFieldMode === "bracket" ? "bracket"
      : refBlobs.length > 1 ? "bracket" : "first";
    const preferredMode = (rawMode === "first" && refBlobs.length > 1) ? "repeat" : rawMode;
    const uploadedBytes = refBlobs.reduce((n, b) => n + Number((b && b.size) || 0), 0);
    const finish = (out, how, mode, legacyShape) => {
      // 报数要报【真的发出去了几张】。原来无论如何都写 refBlobs.length，
      // 于是 first 模式下明明只发了一张，回执上写着两张——排查时全被这个数带偏。
      out.referenceCount = mode === "first" ? Math.min(1, refBlobs.length) : refBlobs.length;
      out.referenceDropped = refBlobs.length - out.referenceCount;
      if (out.referenceDropped > 0) out.degraded = "refs-dropped-" + out.referenceDropped;
      out.referenceBytes = uploadedBytes;
      out.refMode = mode;
      out.refField = mode === "bracket" ? "image[]" : "image";
      out.inputFidelity = legacyShape ? "default" : "high";
      out.identityVerification = "not-provided";
      if (how !== "classic") out.degraded = how === "softened" ? "softened" : out.degraded;
      return out;
    };
    // 带参考照这一枪只发一次，等满 5 分钟：慢中转带图要两三百秒（群友 2026-10-17：站上 270 秒出图成功扣了钱，
    // 这边 180 秒就掐了，显示「图没等回来」）。拍照中卡死的提示在 6 分钟，仍在它后面。
    const ms = Number(opts && opts.attemptMs) || 300000;
    try { return finish(await attemptWith(refBlobs, preferredMode, null, ms, true), "classic", preferredMode, true); }
    catch (e1) {
      note(e1);
      // 设置页的能力探针必须一键只发一枪。生产拍照可以有受控兜底，但体检若自动
      // 轮换字段/提示词，会把同一请求连续打给上游：审核站会因此进入冷却，慢站则
      // 可能连续挂几分钟，让人根本分不清是哪一种请求失败。
      if (IMG_ONE_SHOT && !(opts && opts.singleShot)) throw new Error("参考照锁脸这一次没成功（只发一次，不自动重试）：" + (lastRefErr || "未知错误"));
      if (opts && opts.singleShot) {
        throw new Error("单次参考图探针失败（字段 " + (preferredMode === "bracket" ? "image[]" : "image") + "）：" + (lastRefErr || "未知错误"));
      }
      const noImg = /请上传|需要.{0,6}(?:原图|图片)|先看到原图|no\s+image|image\s+(?:is\s+)?(?:required|missing)|upload.{0,20}image/i.test(String((e1 && e1.message) || ""));
      if (noImg) {
        // 先只换 multipart 字段名，保持已经实测锁脸成功的经典请求形状；若仍不认，
        // 再分别试带 input_fidelity=high 的两种字段。单图同样必须真的试 image[]。
        // 同上：多图时的「另一种字段名」不能是 first（那是丢脸，不是换字段）
        const alternateMode = preferredMode === "bracket"
          ? (refBlobs.length > 1 ? "repeat" : "first") : "bracket";
        try { return finish(await attemptWith(refBlobs, alternateMode, null, ms, true), "alternate-field", alternateMode, true); } catch (e2) { note(e2); }
        for (const mode of [preferredMode, alternateMode]) {
          try { return finish(await attemptWith(refBlobs, mode, null, ms, false), "new-shape", mode, false); } catch (e3) { note(e3); }
        }
      } else if (looksLikePolicy(e1)) {
        const softened = softenForModeration(prompt);
        if (softened) { try { return finish(await attemptWith(refBlobs, preferredMode, softened, ms, true), "softened", preferredMode, true); } catch (e3) { note(e3); } }
        if (opts && opts.minimalPrompt) { try { return finish(await attemptWith(refBlobs, preferredMode, opts.minimalPrompt, ms, true), "minimal", preferredMode, true); } catch (e4) { note(e4); } }
      }
    }
    // 锁不住脸之后怎么办，看 IMG_REF_FAIL_FALLBACK（写在 IMG_API_DEFAULTS 旁边，一眼能看到、一处能改）
    if (!IMG_REF_FAIL_FALLBACK || (opts && opts.singleShot)) throw new Error("参考照锁脸请求失败，已停止而没有生成陌生人" + (lastRefErr ? "：" + lastRefErr : ""));
    const softN = looksLikePolicy({ message: lastRefErr }) ? softenForModeration(prompt) : null;
    try { return mark(await attempt(false, false, null, softN || undefined), softN ? "softened-no-ref" : "no-ref"); }
    catch (eN) { note(eN); throw new Error("参考照锁脸失败，不带参考照也没生成出来" + (lastRefErr ? "：" + lastRefErr : "")); }
  }

  // 参考图集合的降级顺序:先丢【连贯参考图】(它只是锦上添花),再丢用户的脸,最后才无参考照。
  // 连贯图排在最后一张,所以 slice 掉尾巴就是丢它——身份永远比连贯重要。
  if (refBlobs.length > 1) {
    const sets = [];
    if (opts && opts.contRef && refBlobs.length > 1) sets.push({ n: refBlobs.length, how: null });
    sets.push({ n: Math.min(refBlobs.length, opts && opts.contRef ? refBlobs.length - 1 : refBlobs.length), how: opts && opts.contRef ? "no-continuity" : null });
    // 人多时别从 N 张一步掉到 1 张——那等于一次丢掉好几张脸。逐张往下退，能保住几个是几个。
    for (let n = refBlobs.length - (opts && opts.contRef ? 2 : 1); n >= 2; n--) sets.push({ n: n, how: "fewer-refs-" + n });
    sets.push({ n: 1, how: "duo-single-ref" });
    for (const set of sets) {
      if (set.n < 1) continue;
      if (!canRetry()) break;   // 人多时这圈自己就能转好几分钟，超预算就停
      const use = refBlobs.slice(0, set.n);
      for (const mode of (use.length > 1 ? ["bracket", "repeat"] : ["first"])) {
        if (!canRetry()) break;
        try {
          const out = await attemptWith(use, mode, null, set.how ? RETRY_MS : undefined);
          return set.how ? mark(out, set.how) : out;
        } catch (e) { note(e); }
      }
    }
    const softM = looksLikePolicy({ message: lastRefErr }) ? softenForModeration(prompt) : null;
    if (softM) {
      if (canRetry()) { try { return mark(await attemptWith(refBlobs, refBlobs.length > 1 ? "bracket" : "first", softM, RETRY_MS), "softened"); } catch (e3) { note(e3); } }
      if (opts && opts.minimalPrompt && canRetry()) {
        try { return mark(await attemptWith(refBlobs, refBlobs.length > 1 ? "bracket" : "first", opts.minimalPrompt, RETRY_MS), "minimal"); } catch (eM2) { note(eM2); }
      }
      if (canRetry()) { try { return mark(await attempt(false, false, null, softM, RETRY_MS), "softened-no-ref"); } catch (e4) { note(e4); } }
    }
    return mark(await attempt(false), "no-ref");
  }
  if (refs.length) {
    try { return await attempt(true); } catch (e) {
      note(e);
      if (IMG_ONE_SHOT) throw e;
      // 被审核拒了 → 先换个说法、【照片照带】再试一次；脸比杯子重要
      // ⚠️只有【审核拒绝】才值得往下试：超时、断网、配额不足换个说法一样跑不通，
      //   硬试只会让「拍照中」多转好几分钟（她 2026-08-22 卡了几分钟）。
      const policy = looksLikePolicy(e);
      if (!policy) throw e;
      const soft = softenForModeration(prompt);
      // ① 软化 + 照片照带：她要的是这张脸，不是那只杯子
      if (soft && canRetry()) { try { return mark(await attemptWith(refBlobs, "first", soft, RETRY_MS), "softened"); } catch (e2) { note(e2); } }
      // ②【保脸级】最简 prompt + 照片照带：几乎不带场景文字，审核没东西可挑，
      //    参考照却还在。这一级由调用方传进来（opts.minimalPrompt）——只有它知道
      //    锁脸段和这条线的行头长什么样。她 2026-08-22 问「到底咋样才能永远保住脸」，
      //    答案就是这一级：把风险全在场景描述里，那就把场景描述整个拿掉。
      if (opts && opts.minimalPrompt && canRetry()) {
        try { return mark(await attemptWith(refBlobs, "first", opts.minimalPrompt, RETRY_MS), "minimal"); } catch (eM) { note(eM); }
      }
      // ③ 软化 + 无参考照：脸保不住了，至少让图出得来。
      //    以前这一级用的是【原始 prompt】，于是软化白做——原措辞本来就被拒，
      //    不带照片照样被拒，整个函数抛出，界面上就是「自拍没生成」（她 2026-08-22 第二张截图）。
      if (soft && canRetry()) { try { return mark(await attempt(false, false, null, soft, RETRY_MS), "softened-no-ref"); } catch (e3) { note(e3); } }
      if (!canRetry()) throw new Error("出图试了几轮都被挡住，先停下别再等了。最后一次的原话：" + (lastRefErr || "未知"));
      return mark(await attempt(false, false, null, null, RETRY_MS), "no-ref");
    }
  }
  return await attempt(false);
}
// ============================================================
// MiniMax 语音 TTS —— 角色语音消息真发声
// ⭐懒生成：点开那条才合成（按字符计费，没人点就不花钱）；成品存 IndexedDB(x_tts) 缓存，重播免费
// 配置存 x_ttsApi（可云同步）；每角色音色在角色档案 voiceId 字段
// ============================================================
const MINIMAX_API_SITES = [["国际版 platform.minimax.io", "https://api.minimax.io"], ["国内 minimaxi.com", "https://api.minimaxi.com"], ["老国内站", "https://api.minimax.chat"]];
function loadTtsApi() {
  // provider：minimax（默认，老存档没这个字段＝照旧）／elevenlabs／fish。三家各存各的 key 和默认音色，
  // 来回切不用重填；角色档案里的 voiceId 填的是【当前这家】的声音 ID。
  const def = { baseUrl: "https://api.minimax.io", groupId: "", apiKey: "", model: "speech-02-hd", enabled: false,
    provider: "minimax", elKey: "", elModel: "eleven_multilingual_v2", elVoice: "",
    fishBase: "https://api.fish.audio", fishKey: "", fishModel: "s1", fishVoice: "",
    oaBase: "https://api.openai.com", oaKey: "", oaModel: "gpt-4o-mini-tts", oaVoice: "alloy" };
  let a = def;
  try { const c = JSON.parse(localStorage.getItem("x_ttsApi") || "null"); if (c && typeof c === "object") a = Object.assign({}, def, c); } catch (e) {}
  // 粘贴时容易带进首尾空格/换行，key 里混一个空白字符接口就报 invalid api key——读的时候统一清干净
  a.baseUrl = cleanBaseUrl(a.baseUrl);
  a.groupId = String(a.groupId || "").trim();
  a.apiKey = String(a.apiKey || "").replace(/\s+/g, "");
  if (TTS_PROVIDERS.indexOf(a.provider) < 0) { a.provider = "minimax"; a.enabled = false; }
  a.elKey = String(a.elKey || "").replace(/\s+/g, "");
  a.fishKey = String(a.fishKey || "").replace(/\s+/g, "");
  // 中转站给的地址常常自带 /v1 甚至 /v1/tts（群里报的就是 https://fishaudio.org/v1）——下面还要拼 /v1/tts，先剥掉
  a.fishBase = (cleanBaseUrl(a.fishBase) || "https://api.fish.audio").replace(/\/v1(\/tts)?\/?$/i, "");
  a.elVoice = String(a.elVoice || "").trim();
  a.fishVoice = String(a.fishVoice || "").trim();
  // OpenAI 格式（群友 2026-11-13 许愿）：官方或任何兼容 /v1/audio/speech 的中转。地址自带 /v1 或整段路径的先剥掉，下面统一拼
  a.oaBase = (cleanBaseUrl(a.oaBase) || "https://api.openai.com").replace(/\/v1(\/audio(\/speech)?)?\/?$/i, "");
  a.oaKey = String(a.oaKey || "").replace(/\s+/g, "");
  a.oaVoice = String(a.oaVoice || "").trim();
  return a;
}
const TTS_PROVIDERS = ["minimax", "elevenlabs", "fish", "openai"];
// 没给音色时用哪一个：MiniMax 有预置的 female-shaonv；另两家没有通用 ID，只能用设置里填的默认音色
function ttsDefaultVoice(a) {
  a = a || loadTtsApi();
  if (a.provider === "elevenlabs") return a.elVoice || "";
  if (a.provider === "fish") return a.fishVoice || "";
  if (a.provider === "openai") return a.oaVoice || "alloy";
  return "female-shaonv";
}
// 原来写不进去（本地空间满了）也一声不吭，页面上看着填好了、返回再进来就是空的（群友 2026-12-05「返回就没了」）：写完读回来核一次，没存上就说
let _ttsSaveWarnAt = 0;
function saveTtsApi(c) {
  const clean = Object.assign(loadTtsApi(), c || {}), raw = JSON.stringify(clean);
  let ok = false; try { localStorage.setItem("x_ttsApi", raw); ok = localStorage.getItem("x_ttsApi") === raw; } catch (e) {}
  if (!ok && Date.now() - _ttsSaveWarnAt > 8000) { _ttsSaveWarnAt = Date.now();
    try { window.__toast && window.__toast("语音设置没存上：这台设备的本地空间多半满了。先去 设置 → 数据 → 导入与导出 → 导出全部数据 存一份，再去 设置 → 数据 → 本地空间 看谁占地方、腾出来"); } catch (e) {} }
  return clean;
}
// 真声通话的耳朵：书房 Mac 上的 whisper 识别服务（voice-live），带门锁 token。
// 只存地址和门锁，不是模型密钥；留空=真声档不出现，零膨胀。
function loadVoiceEars() {
  const def = { base: "", k: "" };
  let a = def;
  try { const c = JSON.parse(localStorage.getItem("x_voiceEars") || "null"); if (c && typeof c === "object") a = Object.assign({}, def, c); } catch (e) {}
  a.base = String(a.base || "").trim().replace(/\/+$/, "");
  a.k = String(a.k || "").trim();
  return a;
}
function saveVoiceEars(c) { const clean = Object.assign(loadVoiceEars(), c || {}); try { localStorage.setItem("x_voiceEars", JSON.stringify(clean)); } catch (e) {} return clean; }
function voiceEarsReady(a) { a = a || loadVoiceEars(); return !!(a.base && a.k); }
// 真声通话的嘴：跟上面那对耳朵是【对称件】——一个听、一个说，同一台书房 Mac。
// 她 2026-09-13 实测：iOS 把「高音质／增强」音色留给系统朗读和 Siri，不交给网页，
// 所以网页这头永远只能拿到 Tingting/Meijia 那两把基础音色。想要正常人的气口，
// 只能自己架一张嘴（edge-tts 免费、不要密钥）。
// ⚠️这一格【不是给她一个人开的私路】：谁都能填自己的端点；没填就照旧系统音色。
function loadVoiceMouth() {
  const def = { base: "", k: "", voice: "" };
  let a = def;
  try { const c = JSON.parse(localStorage.getItem("x_voiceMouth") || "null"); if (c && typeof c === "object") a = Object.assign({}, def, c); } catch (e) {}
  a.base = String(a.base || "").trim().replace(/\/+$/, "");
  a.k = String(a.k || "").trim();
  a.voice = String(a.voice || "").trim();
  return a;
}
function saveVoiceMouth(c) { const clean = Object.assign(loadVoiceMouth(), c || {}); try { localStorage.setItem("x_voiceMouth", JSON.stringify(clean)); } catch (e) {} return clean; }
function voiceMouthReady(a) { a = a || loadVoiceMouth(); return !!(a.base && a.k); }
// 要一段音频回来。失败就抛，调用方【退回系统音色】——Mac 没开不该让电台哑掉。
async function mouthSpeak(text, opts) {
  const a = loadVoiceMouth();
  if (!voiceMouthReady(a)) throw new Error("没配置语音端点（设置 · API）");
  const o = opts || {};
  const r = await fetchT(a.base + "/say?k=" + encodeURIComponent(a.k), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: String(text || ""), voice: o.voice || a.voice || "", rate: o.rate || "" })
  }, o.timeout || 20000);
  if (!r.ok) throw new Error("嗓子没应答：HTTP " + r.status);
  const blob = await r.blob();
  if (!blob || !blob.size) throw new Error("嗓子给了个空音频");
  return blob;
}
// 送一段 16k 单声道 WAV 去识别；回 {text, ms}。识别失败抛人话错误。
async function earsTranscribe(wavBlob) {
  const a = loadVoiceEars();
  if (!voiceEarsReady(a)) throw new Error("没配置真声耳朵（设置 · API）");
  const r = await fetchT(a.base + "/transcribe?k=" + encodeURIComponent(a.k), { method: "POST", body: wavBlob, headers: { "X-Voice-Source": "app" } }, 60000);
  const d = await r.json();
  if (!r.ok || !d.ok) throw new Error("识别失败：" + (d.error || ("HTTP " + r.status)));
  return d;
}
// 克隆音色库：克过的 voice_id 登记在本机（只是清单方便管理/指派，删掉不影响 MiniMax 账号里的音色）
function loadVoiceLib() { try { const v = JSON.parse(localStorage.getItem("x_voiceLib") || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function saveVoiceLib(list) { return saveJSON("x_voiceLib", list || []); }
// MiniMax 的 GroupId：填了就带在地址上，空着就不带（三处调用都走这一个）
function mmGroupQ(a) { return a && a.groupId ? "?GroupId=" + encodeURIComponent(a.groupId) : ""; }
function ttsReady(a) {
  a = a || loadTtsApi();
  if (!a.enabled) return false;
  if (a.provider === "elevenlabs") return !!a.elKey;
  if (a.provider === "fish") return !!a.fishKey;
  if (a.provider === "openai") return !!a.oaKey;
  return !!a.apiKey;   // GroupId 选填（群友 2026-11-10 拼车拿不到）：MiniMax 现在光凭密钥就认得是哪个账号，填了才带上
}
// MiniMax 系统预置音色（先用预置，克隆音色以后再接——克隆出的 voice_id 也能直接填）
const TTS_VOICES = [
  { id: "male-qn-qingse", name: "青涩青年·男" }, { id: "male-qn-jingying", name: "精英青年·男" },
  { id: "male-qn-badao", name: "霸道青年·男" }, { id: "male-qn-daxuesheng", name: "大学生·男" },
  { id: "audiobook_male_1", name: "磁性低音·男" }, { id: "audiobook_male_2", name: "沉稳叙述·男" },
  { id: "presenter_male", name: "男主播" }, { id: "clever_boy", name: "机灵少年" }, { id: "cute_boy", name: "可爱男孩" },
  { id: "female-shaonv", name: "少女·女" }, { id: "female-yujie", name: "御姐·女" },
  { id: "female-chengshu", name: "成熟·女" }, { id: "female-tianmei", name: "甜美·女" },
  { id: "audiobook_female_1", name: "温柔叙述·女" }, { id: "presenter_female", name: "女主播" }, { id: "lovely_girl", name: "俏皮女孩" }
];
// ---- 音频缓存 IndexedDB（大二进制不进 localStorage/云同步）----
function idbAudWith(run) { return idbWith("x_tts", 1, db => { if (!db.objectStoreNames.contains("aud")) db.createObjectStore("aud"); }, run); }
async function idbAudPut(k, blob) { return idbAudWith(db => new Promise((res, rej) => { const tx = db.transaction("aud", "readwrite"); tx.objectStore("aud").put(blob, k); tx.oncomplete = () => res(); tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); }
async function idbAudGet(k) { return idbAudWith(db => new Promise((res, rej) => { const tx = db.transaction("aud", "readonly"); const rq = tx.objectStore("aud").get(k); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => rej(rq.error); })); }
function ttsCacheKey(voiceId, text) { let hsh = 5381; const s = voiceId + "|" + text; for (let i = 0; i < s.length; i++) hsh = (hsh * 33 + s.charCodeAt(i)) >>> 0; return "tts_" + voiceId + "_" + hsh.toString(36) + "_" + s.length; }

// ============================================================
// 图片仓库（IndexedDB）· 阶段1基建 —— 把大 base64 图从 5MB 的 localStorage 挪进空间大得多的 IndexedDB
// localStorage 只留 iv_<hash> 引用键；渲染前用 resolveImg() 换成 objectURL（开机 hydrateImgVault 一次性把
// 图库全读进内存缓存，Avatar 等同步组件可直接同步取用，不用每处改成异步）。此阶段纯新增、无处调用、零行为改动。
// ============================================================
function idbVaultUp(db) { if (!db.objectStoreNames.contains("img")) db.createObjectStore("img"); if (!db.objectStoreNames.contains("album")) db.createObjectStore("album"); }
function idbVaultOpen() { return idbKeep("x_imgvault", 2, idbVaultUp); }
// 图库是最密的一条路（头像／壁纸／聊天图／朋友圈图全走它），读写一律走重试那一层
function idbVaultWith(run) { return idbWith("x_imgvault", 2, idbVaultUp, run); }
function idbVaultPutOnly(k, blob) { return idbVaultWith(db => new Promise((res, rej) => { const tx = db.transaction("img", "readwrite"); tx.objectStore("img").put(blob, k); tx.oncomplete = () => res(); tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); }
// ⚠️三层里【原生壳那一层原来只有 selfies 有】（她 2026-09-09 让我查生图有没有上 VPS
//   时挖出来的）：idbImgPut 写完本机还会 nativeMediaPut("selfies")，读不到时也回原生壳要；
//   vault 这一头两样都没有——而 vault 才是大头（头像/参考照/壁纸/聊天图/朋友圈图/
//   小剧场/跑团/同人封面全在这儿）。典型的「一层写在两处，第二处没跟上」：
//   说好的三层，vault 一直只有两层。补齐，写和读都补。
async function idbVaultPut(k, blob) { await idbVaultPutOnly(k, blob); await nativeMediaPut("vault", k, blob); mediaQueueAdd("vault", k); mediaDrain(4); }
function idbVaultGetOnly(k) { return idbVaultWith(db => new Promise((res, rej) => { const tx = db.transaction("img", "readonly"); const rq = tx.objectStore("img").get(k); rq.onsuccess = () => res(rq.result || null); tx.onabort = rq.onerror = () => rej(rq.error || new Error("vault get abort")); })); }
async function idbVaultGet(k) { const own = await idbVaultGetOnly(k).catch(() => null); if (own) return own; const native = await nativeMediaGet("vault", k); if (native && native.size) { try { await idbVaultPutOnly(k, native); } catch (e) {} return native; } const far = await remoteMediaGet("vault", k); if (far && far.size) { try { await idbVaultPutOnly(k, far); } catch (e) {} return far; } return null; }
async function idbVaultDel(k) { await idbVaultWith(db => new Promise(res => { const tx = db.transaction("img", "readwrite"); tx.objectStore("img").delete(k); tx.oncomplete = () => res(); tx.onerror = () => res(); })); await nativeMediaDel("vault", k); await remoteMediaDel("vault", k); }
// 清空图库（导入 v2+ 备份前用：旧机器攒的孤儿 blob 不再带进新档，防止越导越大）
async function idbVaultClear() { return idbVaultWith(db => new Promise(res => { const tx = db.transaction(["img", "album"], "readwrite"); tx.objectStore("img").clear(); tx.objectStore("album").clear(); tx.oncomplete = () => res(); tx.onerror = () => res(); })); }
async function idbVaultEntries() { return idbVaultWith(db => new Promise(res => { const tx = db.transaction("img", "readonly"); const st = tx.objectStore("img"); let ks = null, vs = null; const done = () => { if (ks && vs) res(ks.map((k, i) => [k, vs[i]])); }; const kq = st.getAllKeys(); const vq = st.getAll(); kq.onsuccess = () => { ks = kq.result || []; done(); }; vq.onsuccess = () => { vs = vq.result || []; done(); }; tx.onerror = () => res([]); })); }
// 真照片目录只存轻量索引，像素仍在 img store。删除目录项不删像素，避免误伤仍被聊天引用的照片。
async function idbAlbumPut(meta) { if (!meta || !meta.imageRef) return; const old = await idbAlbumGet(meta.imageRef); const row = Object.assign({ imageRef: meta.imageRef, caption: "", source: "chat", createdAt: Date.now() }, old || {}, meta); return idbVaultWith(db => new Promise((res, rej) => { const tx = db.transaction("album", "readwrite"); tx.objectStore("album").put(row, row.imageRef); tx.oncomplete = () => res(row); tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); }
async function idbAlbumGet(k) { return idbVaultWith(db => new Promise(res => { const tx = db.transaction("album", "readonly"); const rq = tx.objectStore("album").get(k); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); })); }
async function idbAlbumEntries() { return idbVaultWith(db => new Promise(res => { const tx = db.transaction("album", "readonly"); const rq = tx.objectStore("album").getAll(); rq.onsuccess = () => res((rq.result || []).filter(r => r && !r.gone).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))); rq.onerror = () => res([]); })); }
// 移出时在同一张表里留一张「移出过」的条子（gone:键）：「把以前聊天里的照片找回来」认得它，不再把她亲手移出的收回去
//   （她 2026-11-01 群友：「移除照片之后，然后再刷新就还能移回来」）。条子不进列表、不占像素。
async function idbAlbumGoneSet() { return idbVaultWith(db => new Promise(res => { const tx = db.transaction("album", "readonly"); const rq = tx.objectStore("album").getAllKeys(); rq.onsuccess = () => res(new Set((rq.result || []).map(String).filter(k => k.indexOf("gone:") === 0).map(k => k.slice(5)))); rq.onerror = () => res(new Set()); })); }
async function idbAlbumDel(k) { return idbVaultWith(db => new Promise(res => { const tx = db.transaction("album", "readwrite"); const st = tx.objectStore("album"); st.delete(k); if (String(k).indexOf("gone:") !== 0) st.put({ imageRef: "gone:" + k, gone: true, at: Date.now() }, "gone:" + k); tx.oncomplete = () => res(); tx.onerror = () => res(); })); }
async function rememberRealPhoto(imageRef, caption, source) { if (!imageRef || String(imageRef).indexOf("iv_") !== 0) return; try { await idbAlbumPut({ imageRef, caption: String(caption || "").trim(), source: source || "chat", createdAt: Date.now() }); } catch (e) {} }
// data:URL → Blob（base64 或 URI 编码都支持）
function dataUrlToBlob(dataUrl) { const m = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(String(dataUrl || "")); if (!m) return null; const mime = m[1] || "image/png"; if (m[2]) { const bin = atob(m[3]); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return new Blob([arr], { type: mime }); } return new Blob([decodeURIComponent(m[3])], { type: mime }); }
function imgVaultHash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h.toString(36) + "_" + s.length; }
// Blob → data:URL（导出整包备份时把图库的图 base64 化打进 JSON）
function blobToDataUrl(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => { closetShotCarry(blob, r.result); res(r.result); }; r.onerror = () => rej(r.error); r.readAsDataURL(blob); }); }
// 是不是一张「真图片」引用（base64 或图库 iv_ 键）——用来替换旧的 startsWith("data:") 判断，
// 让迁进图库(iv_)的图仍被当图渲染、而不是当成文字描述。文字描述/http/空 都返回 false。
function isImgRef(v) { v = String(v || ""); return v.slice(0, 5) === "data:" || v.slice(0, 3) === "iv_"; }
// 内存缓存：iv_ 键 -> objectURL（挂 window 便于跨脚本共享；开机 hydrate 一次）
function _imgCache() { if (typeof window === "undefined") return new Map(); return window.__imgUrlCache || (window.__imgUrlCache = new Map()); }
async function hydrateImgVault() { try { const entries = await idbVaultEntries(); const c = _imgCache(); entries.forEach(([k, blob]) => { if (k && blob && !c.has(k)) { try { c.set(k, URL.createObjectURL(blob)); } catch (e) {} } }); return entries.length; } catch (e) { return 0; } }
// ── 文字库（IDB）：把大块文字键搬出 localStorage(5MB)、存进 IndexedDB（她 2026-07-25 本地满）。──
//   同人文 + 记忆离线镜像 + 单/群聊天 + 会持续长大的结构化正文搬进来。
//   x_memLib 在 memories 行表转正后只是离线镜像；
//   开机仍先 hydrate 完再挂载，所以同步读路径不变，又不再挤占 localStorage 的 5MB。
//   机制同图库：开机 hydrateTxtVault() 把 IDB 里的值一次性灌进内存镜像 __txtMirror；此后 loadJSON/saveJSON
//   对这些键读写镜像(同步)+异步落 IDB，绝不进 localStorage。云端同步靠 collect 补镜像、apply 回写 IDB。
// 裸 localStorage：文字库自己（迁移、journal、清理）必须绕过下面那层转接，否则会自己转给自己。
// ⚠️在装转接之前就把原生方法攥在手里；没有 Storage（测试/老环境）就直连。
const lsRaw = (function () {
  const P = (typeof Storage !== "undefined" && Storage.prototype) || null;
  const g = P && P.getItem, st = P && P.setItem, r = P && P.removeItem;
  const ls = () => (typeof localStorage !== "undefined" ? localStorage : null);
  return {
    get: k => { const o = ls(); if (!o) return null; return g ? g.call(o, k) : o.getItem(k); },
    set: (k, v) => { const o = ls(); if (!o) return; return st ? st.call(o, k, v) : o.setItem(k, v); },
    del: k => { const o = ls(); if (!o) return; return r ? r.call(o, k) : o.removeItem(k); }
  };
})();
// 「这台手机上有谁」这一层：角色名单、群名单、每个人的聊天设置、她自己的资料。
// 只写在这一处，下面的保险仓名单和云恢复那一段都引它（施工规则/one-public-mechanism.md）。
const ROSTER_KEYS = ["x_characters", "x_groups", "x_chatSettings", "x_profile"];
const DURABLE_TEXT_KEYS = new Set([
  // 已有的大文本仓
  "x_weekly_issues", "x_study_sessions", "x_read_books", "x_live", "x_shua", "x_debate_saves", "x_dream_saves", "x_tarot_saves", "x_ledger",
  // v58.83：这些内容会随着日常使用持续长大；继续留在 5MB localStorage 会反复写满。
  "x_phone", "x_phoneArch", "x_phoneVitals", "x_diaries", "x_schedules", "x_charWallet",
  // 情侣空间正文。只列 saveJSON 管理的键；仍由旧 UI 直读的小标记继续留在 localStorage。
  "x_couple", "x_couples", "x_coupleProfile", "x_coupleHome", "x_coupleBreakup",
  "x_coupleNotes", "x_coupleQA", "x_coupleQATitle", "x_coupleQACustom",
  "x_coupleExDiary", "x_coupleTimeline", "x_coupleAnniv", "x_coupleLetters", "x_coupleDrawer", "x_coupleTrips", "x_coupleGarden", "x_studio", "x_coupleShots", "x_makeup", "x_openers", "x_myCloset", "x_phoneLastAll", "x_ifLines",
  "x_coupleLetterCfg", "x_coupleSweet", "x_spaceBooks", "x_spaceHome", "x_fridge", "x_biece", "x_sims", "x_simEndings", "x_radioShows", "x_radioSfx",
  // v72.19（她 2026-09-20：「全都带进 indexdb 取消上限」）：这一批同样是【会一直长大的她的东西】，
  // 却还留在 5MB 那个池子里，于是各自被一个上限挤着——而那些上限本来就是为 localStorage 定的。
  // 搬进来之后墙没了，上限也跟着撤（见 app.js 各处的注释）。
  //   x_capsules 时光胶囊 / x_promises 我们说好的 / x_moments 朋友圈 /
  //   x_walletLog 钱包流水 / x_anonMine 她那箱匿名信 / x_shopWish 心愿 / x_forumPMs 贴吧私信
  "x_capsules", "x_promises", "x_moments", "x_walletLog", "x_anonMine", "x_shopWish", "x_forumPMs", "x_radioLife",
  // API 线路和「哪件事走哪条」（群里 2026-10-31：「API 设置老是重置，把后台关了就会重置」，只她一人）：
  //   普通键只在小仓库垫一份、再异步写 IDB；小仓库满了垫不进去、IDB 那一笔又没落稳，重开就读回旧的。
  //   这几把一丢就整个 app 用不了，走保险仓（WAL 读回核对 + 开机回收）
  "x_api", "x_activeApi", "x_offlineApi", "x_bgApi",
  // 名单（群友 2026-11-29：一台手机的聊天、记忆、日记、朋友圈全在，人却一个都不剩）：
  //   这四把合起来就是「这台手机上有谁」。它们本身只有几 KB，可是一丢，
  //   别的东西全在也等于一台空手机——所有聊天、记忆都认不回主人（只能照旧 id 把人重建回去才接得上）。
  //   和上面那几把 API 一样属于「丢了整个 app 就用不了」，所以同样走保险仓：
  //   写的时候 WAL 读回核对，开机 IDB 缺了就从 WAL 补齐。
  ...ROSTER_KEYS
]);
// ⚠️"x_fairyGarden" 同时罩住名册 x_fairyGardenSaves 与每一档 x_fairyGarden[:id]：
//   一档庭院（日子、背包、碎片、聊过的话）实测就能到零点几 MB，几档下来 localStorage
//   那 5MB 就见底了，而它一满是【整个 app 都写不进去】，不只是庭院。
//   搬家本身不在这儿写第二遍：hydrateTxtVault 的那一段就是「复制→逐字读回核对→才删本地」，
//   任一步不对就原样留在 localStorage 下次再迁（施工规则/one-public-mechanism.md）。
const IDB_TEXT_PREFIXES = ["x_fanfic_", "x_memLib", "x_offline:", "x_goffline:", "x_chat:", "x_gchat:", "x_fairyGarden"];
// ── 小仓库不再放存档（她 2026-10-04：「以后做东西不准放小仓库！全给我搬过去」）──────────
// 起因：Arlota 的地图（x_worlds）和几条 API（x_api）没了、文字一条没少——
//   文字早搬进 IDB 了，地图和线路还挤在 localStorage 那 5MB 里，满了就写不进去。
// ⚠️所以现在反过来：**所有 x_ 键默认都进 IDB**，只有下面这几把【开机灌库之前就要读】的
//   小开关留在 localStorage。新功能一律不用往这里加任何东西——直接 loadJSON/saveJSON 就进大仓库。
//   这份名单是 2026-10-04 拿浏览器实测「挂载前谁读了 x_ 键」得来的，不是凭印象列的。
const LS_ONLY_KEYS = new Set([
  "x_theme", "x_firstDayTs",            // index.html 内联脚本：首帧配色/字体
  "x_theme_studio", "x_bubbleSkin",     // 美化：脚本加载时就把 CSS 发出去，否则开机闪一下
  "x_radioDial",                        // 收音机拧到哪一格，模块加载时读
  "x_errlog",                           // 开机就摔死时也要记得下来
  "x_neteaseCookie",                    // 账号凭据：只存本机，不进云、不进导出
  "x_cloudApplyFailed_v1"               // 云恢复失败旗：cloud.js 开机同步读
]);
// 兜底：哪段代码在灌库之前读/写了一个 x_ 键（名单漏了、或者以后谁新写了一段），
// 这把键就【钉回 localStorage】并记在本机（不带 x_，不上云不导出）——下次开机起它一直留在小仓库，
// IDB 里那份也会被 hydrateTxtVault 原样搬回来。宁可这把小钥匙不搬，也不能让它开机读成空。
const LS_PIN_MARK = "qq_lsPinned";
let _lsPinned = null;
function lsPinnedSet() {
  if (_lsPinned) return _lsPinned;
  _lsPinned = new Set();
  try { const a = JSON.parse(lsRaw.get(LS_PIN_MARK) || "[]"); if (Array.isArray(a)) a.forEach(k => _lsPinned.add(String(k))); } catch (e) {}
  return _lsPinned;
}
function lsPin(k) {
  const set = lsPinnedSet(); if (set.has(k)) return;
  set.add(k);
  try { lsRaw.set(LS_PIN_MARK, JSON.stringify([...set])); } catch (e) {}
  try { console.warn("[存储] " + k + " 在文字库灌好之前就被读写了，钉回 localStorage"); } catch (e) {}
}
function isIdbTextKey(k) {
  if (typeof k !== "string" || k.indexOf("x_") !== 0) return false;
  if (DURABLE_TEXT_KEYS.has(k) || IDB_TEXT_PREFIXES.some(p => k.indexOf(p) === 0)) return true;
  return !LS_ONLY_KEYS.has(k) && !lsPinnedSet().has(k);
}
// 灌库之前碰到一把本该进 IDB 的键：钉回 localStorage（见 lsPin）。
// 那几类大正文（聊天/线下/记忆/同人文…）从不钉——它们本来就挂载后才读，钉回去等于又把 5MB 撑爆。
function txtEarlyTouch(k) {
  if ((_txtGate && _txtGate.done) || typeof k !== "string" || k.indexOf("x_") !== 0) return;
  if (DURABLE_TEXT_KEYS.has(k) || IDB_TEXT_PREFIXES.some(p => k.indexOf(p) === 0) || LS_ONLY_KEYS.has(k)) return;
  lsPin(k);
}
function isDurableTextKey(k) {
  k = String(k || "");
  return DURABLE_TEXT_KEYS.has(k) || k === "x_memLib" || k.indexOf("x_offline:") === 0 || k.indexOf("x_goffline:") === 0 || k.indexOf("x_chat:") === 0 || k.indexOf("x_gchat:") === 0;
}
// 单/群聊天可能远超 localStorage 的 5MB：它们以 WAL 本身作同步 journal，不能再要求
// localStorage 也塞下一整份；其余核心文字键继续保留 localStorage + WAL + IDB 三重核对。
// ⚠️v72.02 把【线下剧情】也放进这份名单（她 2026-09-20：「线下记录为什么存不了 20w」）。
//   理由跟聊天一字不差——一场线下能写到二十万字，那一份 JSON 根本塞不进 5MB。
//   当初只免了聊天，线下没跟上，于是它长到某个大小之后：
//     ① localStorage.setItem 抛 quota，而那一行是 `try {} catch (e) {}`，**一声不吭**；
//     ② IDB/WAL 照常写进新版，可校验里那句 localStorage.getItem(k) === s 永远不成立；
//     ③ 最要命的是【赖在 localStorage 里的那份旧 journal】——开机 hydrateTxtVault 会把它
//        当成「更新的版本」搬回 IDB，把后面写的全盖掉。
//   表现就是她说的那样：能存到某个大小，再写就回退到那个大小。
function durableTextNeedsLocalJournal(k) {
  k = String(k || "");
  // ⚠️v72.19：新搬进来的这批同样会长大，一并免掉 journal——不免的话就是 v72.02 那个坑
  //   原样重演一遍（journal 写不进去→旧的那份赖着→开机拿旧的盖新的）。
  const BIG = ["x_capsules", "x_promises", "x_moments", "x_walletLog", "x_anonMine", "x_shopWish", "x_forumPMs", "x_radioLife"];
  return k.indexOf("x_chat:") !== 0 && k.indexOf("x_gchat:") !== 0
    && k.indexOf("x_offline:") !== 0 && k.indexOf("x_goffline:") !== 0
    && BIG.indexOf(k) < 0;
}
function _txtMirror() { const g = (typeof window !== "undefined") ? window : globalThis; if (!g.__txtMirror) g.__txtMirror = new Map(); return g.__txtMirror; }
// 大仓库这一下没开成／事务被系统掐断（切后台回来最常见）：再开一次重跑，两次都不成才算真失败。
//   跟保险箱那层（walWith）是同一个形状、同一个病根；最吃紧的是开机 idbTxtAll 那一下——
//   它失败一次，界面上就是一台空手机（群友 2026-11-02：「只剩第 28 天，人全没了」）。
function idbTxtRun(run) { return idbWith("x_txtvault", 1, db => { if (!db.objectStoreNames.contains("txt")) db.createObjectStore("txt"); }, run); }
function idbTxtPut(k, v) { return idbTxtRun(db => new Promise((res, rej) => { const tx = db.transaction("txt", "readwrite"); tx.objectStore("txt").put(v, k); tx.oncomplete = () => res(); tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); }
function idbTxtGet(k) { return idbTxtRun(db => new Promise((res, rej) => { const tx = db.transaction("txt", "readonly"); const rq = tx.objectStore("txt").get(k); rq.onsuccess = () => res(rq.result == null ? null : rq.result); rq.onerror = () => rej(rq.error); })); }
function idbTxtDel(k) { return idbTxtRun(db => new Promise((res, rej) => { const tx = db.transaction("txt", "readwrite"); tx.objectStore("txt").delete(k); tx.oncomplete = () => res(); tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); }
async function idbTxtClear() { try { await idbTxtRun(db => new Promise((res, rej) => { const tx = db.transaction("txt", "readwrite"); tx.objectStore("txt").clear(); tx.oncomplete = () => res(); tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); } catch (e) {} try { _txtMirror().clear(); } catch (e) {} try { await walDeleteDurableTextKeys(); } catch (e) {} }
// ⚠️读失败必须抛，不能当成「空的」：存档几乎全在这里，读失败当空 = 开机看见一台空手机。
function idbTxtAll() { return idbTxtRun(db => new Promise((res, rej) => { const tx = db.transaction("txt", "readonly"); const st = tx.objectStore("txt"); let ks = null, vs = null; const done = () => { if (ks && vs) res(ks.map((k, i) => [k, vs[i]])); }; const kq = st.getAllKeys(); const vq = st.getAll(); kq.onsuccess = () => { ks = kq.result || []; done(); }; vq.onsuccess = () => { vs = vq.result || []; done(); }; tx.onabort = tx.onerror = ev => rej(txErr(ev, tx)); })); }
// 云恢复用：只替换备份里归文字仓管理的键；preserveKeys（如行表权威的 x_memLib）原样保留。
// 完成后调用方才允许 reload，避免大线下记录异步写到一半被刷新截断。
async function idbTxtApplySnapshot(data, preserveKeys) {
  const src = data && typeof data === "object" ? data : {};
  const keep = new Set(Array.isArray(preserveKeys) ? preserveKeys : []);
  // ⚠️快照里没有名单：几乎一定是那份快照残了（上云那一刻镜像没灌完、或者是台半残的旧设备），
  //   不是她真把所有人都删了——真删人走的是删除那条路，不是「从云端恢复」。
  //   所以这几把只许被【带着名单的快照】覆盖，空快照一律原样保留本机那份
  //   （群友 2026-11-29：恢复完聊天记忆都在、人一个不剩）。
  for (const k of ROSTER_KEYS) if (src[k] == null) keep.add(k);
  const desired = new Map(Object.entries(src).filter(([k, v]) => isIdbTextKey(k) && v != null && !keep.has(k)).map(([k, v]) => [k, String(v)]));
  const current = await idbTxtAll();
  for (const [k] of current) if (isIdbTextKey(k) && !keep.has(k) && !desired.has(k)) { await idbTxtDel(k); _txtMirror().delete(k); }
  for (const [k, v] of desired) { await idbTxtPut(k, v); const back = await idbTxtGet(k); if (back !== v) throw new Error("文字仓恢复核对失败: " + k); _txtMirror().set(k, v); if (isDurableTextKey(k)) await walDel(k); }
  return desired.size;
}
// ── 文字库就绪闸（2026-09-05 审计 P0：开机推送跟灌镜像并排跑）────────────────
// collect() 上云时是从内存镜像 __txtMirror 里取【全部 IDB 文字键】的：聊天、记忆、
// 手机、日记、情侣空间、周刊……而镜像是下面 hydrateTxtVault 灌的。
// 开机那一路 autoPull→autoPush 跟它【并排跑、谁也不等谁】：盘慢网快时，
// collect 在镜像灌满之前就跑完了，推上去一份**没有任何聊天的快照**，
// 而且 MARK 会更新、过期闸会被置成「不过期」——两道闸都拦不住它。
// 这条路**不需要任何外部故障**，只要「IDB 读得慢、网络快」。之后再走
// 「删了重装 / 从云端恢复」，聊天就真没了。
//
// ⚠️这道闸不能靠【开机顺序】立：顺序写在 app.js 的挂载那一段，闸用在 cloud.js，
//   那正是「一层写在两处」——哪天有人调了开机顺序，这边不会有任何报错。
//   所以闸立在【灌的那一头】：谁要上云谁自己来问一句「灌完了没有」。
// ⚠️等超时也算【没灌完】。宁可这一轮不备份，也绝不推一份残档上去覆盖真存档：
//   不备份是「今天没进展」，推残档是「昨天的也没了」。
// ⚠️var 不是 const：loadJSON/saveJSON 可能在这一行之前就被调到（TDZ 会直接抛），所以用到它的地方都先问一句它在不在。
var _txtGate = { done: false, ok: false, err: "", waiters: [] };
// 灌库之前就被写过的键：灌的时候不许拿 IDB 里的旧值盖掉它们，也不许再把 localStorage 那份当新的搬进来。
const _txtEarlyWrites = new Set();
function _txtGateSettle(ok, err) {
  _txtGate.done = true; _txtGate.ok = !!ok; _txtGate.err = String(err || "");
  const w = _txtGate.waiters.splice(0);
  w.forEach(fn => { try { fn(txtVaultState()); } catch (e) {} });
}
function txtVaultState() { return { done: _txtGate.done, ok: _txtGate.ok, err: _txtGate.err }; }
function txtVaultReady(timeoutMs) {
  if (_txtGate.done) return Promise.resolve(txtVaultState());
  return new Promise(res => {
    let fired = false;
    const fin = st => { if (!fired) { fired = true; res(st); } };
    _txtGate.waiters.push(fin);
    setTimeout(() => fin({ done: false, ok: false, err: "文字库还没灌完（等了太久）" }), Number(timeoutMs) || 20000);
  });
}
// 开机：IDB→内存镜像，并把还赖在 localStorage 的同人文键搬进 IDB（复制+验证一致，才删本地——绝不先删）。幂等。
async function hydrateTxtVault() {
  const mir = _txtMirror();
  try {
    // 读失败重试两次（iOS 冷启动偶尔第一下打不开）；还不行就整体按失败处理，绝不当成空仓。
    let entries = null, lastErr = null;
    for (let i = 0; i < 3 && !entries; i++) {
      try { entries = await idbTxtAll(); } catch (e) { lastErr = e; await new Promise(r => setTimeout(r, 300 * (i + 1))); }
    }
    if (!entries) throw lastErr || new Error("文字库打不开");
    // ⚠️救出来的那些老 journal（x_lsjournal_rescue:…）只躺在 IDB 里备查，不进内存镜像：
    //   镜像会被上云和导出整份带走（cloud.js 那一处 forEach），放进去等于把旧副本也推上去。
    for (const [k, v] of entries) {
      if (!k || v == null || String(k).indexOf("x_lsjournal_rescue:") === 0 || _txtEarlyWrites.has(k)) continue;
      // 聊天变短时留的那份：只躺在 IDB，不进镜像（不导出、不上云）；过了 14 天就清掉
      if (String(k).indexOf("x_shrinkBak:") === 0) { const m = /^\{"at":(\d+)/.exec(String(v)); if (!m || Date.now() - Number(m[1]) > SHRINK_KEEP_MS) idbTxtDel(k).catch(() => {}); continue; }
      if (isIdbTextKey(k)) { mir.set(k, v); continue; }
      // 钉回小仓库的键（LS_ONLY_KEYS / lsPin）：IDB 里那份原样搬回 localStorage，读回一致才删 IDB。
      //   localStorage 已经有一份的，以它为准（开机前读写的就是它），IDB 那份不动、也不进镜像。
      //   两边都有又对不上：IDB 那份挪去 x_lsjournal_rescue: 存着备查，不销毁。
      try {
        const cur = lsRaw.get(k);
        if (cur == null) { lsRaw.set(k, v); if (lsRaw.get(k) === v) await idbTxtDel(k); }
        else if (cur !== v) { await idbTxtPut("x_lsjournal_rescue:" + k + ":" + Date.now(), v); await idbTxtDel(k); }
        else await idbTxtDel(k);
      } catch (e) {/* 写不回去就留在 IDB，什么都不丢 */ }
    }
    const toMig = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (isIdbTextKey(k) && !_txtEarlyWrites.has(k)) toMig.push(k); }
    for (const k of toMig) {
      const s = lsRaw.get(k); if (s == null) continue;
      // ⚠️不再写 journal 的那几类（聊天／线下）：localStorage 里还剩着的这一份必然是【老版本】——
      //   它正是当初写不进去、又没人清掉的那一份。照原路搬回 IDB，就是拿旧的盖掉新的
      //   （她 2026-09-20「线下记录存不了 20w」的最后一环）。
      //   所以这几类以 WAL／IDB 现有的那版为准；老 journal **不销毁**，挪进 IDB 存着，
      //   只是不许它再回到主路上（「先查还剩什么，别急着说没了」）。
      if (!durableTextNeedsLocalJournal(k)) {
        try {
          const fromWal = await walGetRaw(k);
          const live = fromWal != null ? fromWal : await idbTxtGet(k);
          if (live != null && live !== s) {
            await idbTxtPut("x_lsjournal_rescue:" + k + ":" + Date.now(), s);
            lsRaw.del(k);
            continue;   // 剩下的交给下面那段 WAL 回收
          }
        } catch (e) { continue; }   // 拿不准就原样留着，下次开机再说
      }
      try {
        if (isDurableTextKey(k) && !(await walPutVerified(k, s))) continue;
        await idbTxtPut(k, s); const back = await idbTxtGet(k);
        if (back === s && (!isDurableTextKey(k) || (await walGetRaw(k)) === s)) { mir.set(k, s); lsRaw.del(k); if (isDurableTextKey(k)) await walDel(k); }
      } catch (e) {/* 任一验真失败都保留 localStorage，下次再迁 */ }
    }
    // 上次已经进 WAL、却在 IDB 提交前被系统杀掉：以 WAL 最新版补齐金库。
    try {
      const durableWalKeys = (await walKeys("x_")).filter(isDurableTextKey);
      for (const k of durableWalKeys) {
        if (lsRaw.get(k) != null) continue; // journal 更可能是刚写的新版本，由上面的迁移负责
        const s = await walGetRaw(k); if (s == null) continue;
        // ⚠️WAL 只在 IDB 读回一致后才删，所以开机还在的那份【一定不比 IDB 旧】。
        //   原来只有补进 IDB 成功才放进镜像：补不进去（满了、iOS 一时打不开）时镜像留的是 IDB 那份旧的，
        //   界面就显示旧聊天，她再发一句，旧的连着新的一句一起写回去——WAL 里那一晚就被盖掉了
        //   （群友 2026-11-01「早上进来昨晚十点以后的都没了」）。现在先认 WAL，IDB 补不进去就留着 WAL 下次再补。
        mir.set(k, s);
        try { await idbTxtPut(k, s); const back = await idbTxtGet(k); if (back === s) await walDelIf(k, s); }
        catch (e) { console.error("WAL→IDB 补写没成，先用 WAL 那份:", k, e); txtWriteFailed(k, e); }
      }
    } catch (e) {
      console.error("durable text WAL recovery failed:", e);
    }
    // cloud.js 开机时靠「本机有没有存档」判断是不是新设备；存档几乎全在 IDB 之后，
    //   光看 localStorage 会把老设备认成新的、拿云端盖本机。这一把不带 x_，只说「这台机器的大仓库里有东西」。
    if (mir.size) { try { lsRaw.set("qq_vaultHasData", "1"); } catch (e) {} }
    _txtGateSettle(true, "");
    return mir.size;
  } catch (e) {
    // ⚠️原来这儿只 `return 0`：灌失败和「本来就没东西」返回值一模一样，
    //   于是残档照推。现在把败因交给闸，上云那一路自己会拦下并说出来。
    _txtGateSettle(false, (e && e.message) || "文字库没灌起来");
    return 0;
  }
}
// 取得某个 JSON 键的原始字符串。审计/导出需要原文做逐字指纹，不能只走解析后的 loadJSON。
// IDB 键优先读已经在挂载前灌好的镜像；迁移尚未完成时回落 localStorage。
function storedJSONText(k) {
  try {
    if (typeof isIdbTextKey === "function" && isIdbTextKey(k)) {
      const mv = _txtMirror().get(k);
      if (mv != null) return String(mv);
    }
    const v = lsRaw.get(k);
    return v == null ? null : String(v);
  } catch (e) { return null; }
}
// 把一张 base64/dataURL 存进图库，返回 iv_ 键（同图幂等：同 hash 复用）。非 data: 的（http/已是 iv_）原样返回。
async function imgToVault(dataUrl) { if (!dataUrl || typeof dataUrl !== "string") return dataUrl; if (dataUrl.indexOf("iv_") === 0) return dataUrl; if (dataUrl.slice(0, 5) !== "data:") return dataUrl; const key = "iv_" + imgVaultHash(dataUrl); closetShotFromUrl(key, dataUrl); const c = _imgCache(); if (!c.has(key)) { const blob = dataUrlToBlob(dataUrl); if (!blob) return dataUrl; try { await idbVaultPut(key, blob); c.set(key, URL.createObjectURL(blob)); } catch (e) { return dataUrl; } } return key; }
// 渲染用：iv_ 键 -> objectURL（缓存里没有就返回空串，图不显示但不崩）；其它（base64/http/空）原样返回。向后兼容旧存档。
// 保存原图(2026-08-21 她抓的产品缺陷:原图在 IDB 里是无损的,却只能截屏翻拍)
// ref 可以是 iv_/img_ 键或 dataURL;取出 Blob 触发下载,文件名带日期。
async function _imgBlobOf(ref) {
  try {
    if (typeof ref === "string" && ref.indexOf("iv_") === 0) return await imgVaultFetchBlob(ref);
    if (typeof ref === "string" && ref.indexOf("img_") === 0) return await idbImgGet(ref);
    if (typeof ref === "string" && ref.slice(0, 5) === "data:") return dataUrlToBlob(ref);
    // 网址的也认（小窝的预览图是后端地址，2026-10-16「小窝上传的图片能不能也保存」）：拉下来再走同一条存法
    if (typeof ref === "string" && /^(https?:|blob:)/.test(ref)) { const r = await fetch(ref); if (r.ok) return await r.blob(); }
  } catch (e) {}
  return null;
}
function _imgFileOf(blob, name, n) {
  const ext = (blob.type || "").indexOf("png") >= 0 ? "png" : (blob.type || "").indexOf("gif") >= 0 ? "gif" : ((blob.type || "").indexOf("webp") >= 0 ? "webp" : "jpg");
  // 文件名只用英文数字（她 2026-11-01 再报「还是只能共享相册」）：中文名有的 iOS 不当成照片，面板里不给「存储图像」
  const fname = "photo-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + Date.now().toString(36).slice(-4) + (n ? "-" + n : "") + "." + ext;
  return new File([blob], fname, { type: blob.type || "image/jpeg" });
}
// 看文件头认真实格式：标签写着 jpeg、里面其实是 webp 的（生图接口常这样），iOS 读出来对不上也不给「存储图像」
async function _imgRealType(blob) {
  try {
    const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return "image/jpeg";
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return "image/png";
    if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return "image/gif";
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
    return "";
  } catch (e) { return ""; }
}
// 她 2026-10-31：「还是不能直接保存到相册，就多了一个共享相册的选项」——
//   iOS 只有认准是 jpg/png 的文件才给「存储图像」。库里有的图是 webp、或者类型是空的／octet-stream，
//   分享面板就只给「共享相簿」「存到文件」。所以交出去之前统一成真 jpg/png（png 无损，原图清晰度不变）。
async function _imgPhotoReady(blob) {
  const real = await _imgRealType(blob);
  // 动图原样存（群里 2026-11-29「gif 怎么保存啊，我存下来的是静图」）：原来认不出 gif、拿画布重画成 png，只剩第一帧
  if (real === "image/jpeg" || real === "image/png" || real === "image/gif") return blob.type === real ? blob : new Blob([blob], { type: real });
  try {
    const bmp = await createImageBitmap(blob);
    const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height;
    c.getContext("2d").drawImage(bmp, 0, 0);
    const out = await new Promise(r => c.toBlob(r, "image/png"));
    return out && out.size ? out : blob;
  } catch (e) { return blob; }
}
async function saveImgOriginal(ref, name) {
  const r = await saveImgsBatch([{ ref: ref, name: name }]);
  return r.n > 0;
}
// 一次存好多张（她 2026-10-31：「苹果保存还要先存文件才能从文件保存」）。
//   iOS：一个分享面板里放 N 张图，面板上就是「存储 N 张图像」，一下进相册。
//   ⚠️不带 title：带着文件名标题时 iOS 会把它当成文件，面板里只剩「存储到文件」。
//   ⚠️分享面板只能在她那一下点按里弹一次，不能连着弹第二个。所以一面板最多 BATCH 张，
//     放不下的原样退回 left，界面留着没存的那几张、让她再点一下。
//   安卓、没有分享面板的：一张张走普通下载（安卓那条见 saveFile 的注释）。
// items: [{ ref, name }]；回 { n: 存了几张, left: 没轮到的 items, miss: 取不到图的张数, via }
const IMG_BATCH = 30;
const _nativeImgBridge = () => { try { const b = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeExport; return b && typeof b.postMessage === "function" ? b : null; } catch (e) { return null; } };
const _blobB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result || "").split(",")[1] || ""); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
async function saveImgsBatch(items) {
  const list = (Array.isArray(items) ? items : []).filter(x => x && x.ref);
  const take = list.slice(0, IMG_BATCH), left = list.slice(IMG_BATCH);
  const files = []; let miss = 0;
  for (let i = 0; i < take.length; i++) {
    const b = await _imgBlobOf(take[i].ref);
    if (b && b.size) files.push(_imgFileOf(await _imgPhotoReady(b), take[i].name, take.length > 1 ? files.length + 1 : 0)); else miss++;
  }
  if (!files.length) return { n: 0, left: left, miss: miss, via: "none" };
  // 苹果壳里直接写进相册（她 2026-12-16「苹果壳存图永远不行，都是只能存共享相册」）：壳里的分享面板只给「共享相簿」「存到文件」。
  //   壳认得 saveImage 就一张张交给它存；旧壳不认（unknown_op）就照旧走分享面板。不受「一面板 30 张」的限制，没轮到的也一起存掉
  const nb = _nativeImgBridge();
  if (nb) {
    let n = 0, denied = false, old = false;
    for (let i = 0; i < list.length && !old && !denied; i++) {
      let f = i < files.length ? files[i] : null;
      if (!f) { const b = await _imgBlobOf(list[i].ref); if (!(b && b.size)) { miss++; continue; } f = _imgFileOf(await _imgPhotoReady(b), list[i].name, n + 1); }
      try { const r = await nb.postMessage({ op: "saveImage", data: await _blobB64(f) });
        if (r && r.ok === true) n++; else if (r && r.error === "unknown_op") old = true; else if (r && r.error === "denied") denied = true; else miss++;
      } catch (e) { old = true; }
    }
    if (!old) {
      if (denied && typeof window !== "undefined" && window.__toast) window.__toast("没有相册权限：去 iPhone 设置 → 这个 App → 照片，选「仅添加」", 6000);
      else if (n && list.length === 1 && typeof window !== "undefined" && window.__toast) window.__toast("存进相册了");   // 壳里直接存不弹面板，单张说一声；好几张的由调用那头报张数
      return { n: n, left: [], miss: miss, via: "native" };
    }
  }
  if (typeof navigator !== "undefined" && navigator.share && !_isAndroid() && (!navigator.canShare || navigator.canShare({ files: files }))) {
    const t0 = Date.now();
    try { await navigator.share({ files: files }); return { n: files.length, left: left, miss: miss, via: "share" }; }
    catch (e) {
      if (e && (e.name === "AbortError" || /abort|cancel/i.test(String(e.message || ""))) && Date.now() - t0 > 1000) return { n: 0, left: list, miss: 0, via: "cancel" };
    }
  }
  for (let i = 0; i < files.length; i++) {
    await saveFile(files[i], { noShare: true });
    if (i < files.length - 1) await new Promise(ok => setTimeout(ok, 350));
  }
  return { n: files.length, left: left, miss: miss, via: "download" };
}
if (typeof window !== "undefined") window.saveImgsBatch = saveImgsBatch;
if (typeof window !== "undefined") window.saveImgOriginal = saveImgOriginal;
// 生图结果 → 图库门牌（iv_）。⚠️有的中转只回一个图片地址，generateSelfieImage 会替它拉成 blob，
//   这时 dataUrl 是 null——原来头像、时刻封面、时刻配图三处都只认 dataUrl/url，于是「一直不成功」
//   （她 2026-10-03）。三处都走这一个，blob 也认。
async function imgResultToVault(r) {
  if (!r) return null;
  let d = r.dataUrl || null;
  if (!d && r.blob) d = await new Promise(ok => { try { const fr = new FileReader(); fr.onload = () => ok(String(fr.result || "")); fr.onerror = () => ok(null); fr.readAsDataURL(r.blob); } catch (e) { ok(null); } });
  if (!d) return r.url || null;
  return typeof imgToVault === "function" ? await imgToVault(d) : d;
}
// 存一份文本到本地：iOS 的 PWA 里 <a download> 是不作数的（点了什么都不会发生），
// 所以顺序是【原生桥 → 分享面板 → 普通下载】，并且把真正走通的那条路回报出去——
// 她 2026-08-30 报「导不出来，没有文件出来但是显示已导出数据」，就是这条：
// 之前那份代码用的是没插进文档的 <a>、点完立刻 revokeObjectURL，然后不管成没成一律弹「已导出」。
// 拿不到结果就抛，别再骗她说导出成功了。
// ── 导入别处的聊天记录（她 2026-12-14「pdf 或者 txt 的聊天记录能导入吗」→「都做吧」）──
//   认两种常见写法：一行一条「[时间] 名字：内容」；或者微信那种「名字 时间」单独一行、下面几行是内容。
//   认不出来的交给模型拆（app.js 那头）。返回 { msgs:[{name,text,ts}], names:[{name,n}] }，ts 认不出就是 0
function chatLogTime(s) {
  const m = /(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?(?:\s*|T)(\d{1,2})[:：](\d{2})(?:[:：](\d{2}))?/.exec(String(s || ""));
  if (!m) return 0;
  const t = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime();
  return Number.isFinite(t) ? t : 0;
}
function parseChatLog(text) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
  const TS = "(?:\\[?\\d{4}[-/.年]\\d{1,2}[-/.月]\\d{1,2}日?[ T]?\\d{1,2}[:：]\\d{2}(?:[:：]\\d{2})?\\]?|\\[?\\d{1,2}[:：]\\d{2}(?:[:：]\\d{2})?\\]?)";
  const inline = new RegExp("^\\s*(" + TS + ")?\\s*([^:：\\s][^:：]{0,23}?)\\s*[:：]\\s*(.+)$");
  const header = new RegExp("^\\s*([^:：\\d][^:：]{0,23}?)\\s+(" + TS + ")\\s*$|^\\s*(" + TS + ")\\s+([^:：\\d][^:：]{0,23}?)\\s*$");
  // 先看是哪一种：「名字 时间」单独一行的有两行以上，就是那一种——这时正文里的冒号不当说话人
  const headerMode = lines.filter(l => header.test(l)).length >= 2;
  const msgs = []; let cur = null, lastTs = 0;
  const push = () => { if (cur && cur.text.trim()) msgs.push({ name: cur.name.trim(), text: cur.text.trim(), ts: cur.ts }); cur = null; };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) { if (cur) cur.text += "\n"; continue; }
    let m = header.exec(line);
    if (m) { push(); const name = m[1] || m[4], ts = chatLogTime(m[2] || m[3]) || lastTs; lastTs = ts || lastTs; cur = { name, text: "", ts }; continue; }
    m = headerMode ? null : inline.exec(line);
    // 名字太像一句话（带句号、问号、太长）就不当说话人
    if (m && !/[。！？!?，,]/.test(m[2]) && m[2].length <= 16 && !/^https?$/i.test(m[2].trim())) { push(); const ts = chatLogTime(m[1]) || lastTs; lastTs = ts || lastTs; cur = { name: m[2], text: m[3], ts }; continue; }
    if (cur) cur.text += (cur.text ? "\n" : "") + line.trim();
  }
  push();
  const cnt = {}; msgs.forEach(x => { cnt[x.name] = (cnt[x.name] || 0) + 1; });
  // 只出现一两次的「名字」多半是误认（正文里恰好有冒号）：并回上一条
  const names = Object.keys(cnt).map(k => ({ name: k, n: cnt[k] })).sort((a, b) => b.n - a.n);
  const real = new Set(names.filter((x, i) => i < 2 || x.n >= 3).map(x => x.name));
  const out = [];
  msgs.forEach(x => { if (real.has(x.name) || !out.length) out.push(x); else out[out.length - 1].text += "\n" + x.name + "：" + x.text; });
  return { msgs: out, names: names.filter(x => real.has(x.name)) };
}
async function saveTextFile(filename, text, mime) {
  mime = mime || "application/json";
  const bridge = typeof window !== "undefined" && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeExport;
  if (bridge && typeof bridge.postMessage === "function") {
    // ⚠️大备份必须分片喂给原生侧：整段几十 MB 的 postMessage 会把 WK 消息通道噎死，
    // 按钮按了毫无反应（她 2026-09-03 丢档那晚的病根之一）。3MB 一片，走 begin/chunk/end。
    const CHUNK = 3 * 1024 * 1024;
    if (text.length > CHUNK) {
      const begun = await bridge.postMessage({ op: "begin", filename: filename });
      if (!begun || begun.ok !== true || !begun.id) throw new Error("原生导出没接活（begin 失败）");
      const id = begun.id;
      try {
        for (let i = 0; i < text.length; i += CHUNK) {
          const r = await bridge.postMessage({ op: "chunk", id: id, text: text.slice(i, i + CHUNK) });
          if (!r || r.ok !== true) throw new Error("传到第 " + (Math.floor(i / CHUNK) + 1) + " 片断了");
        }
        const done = await bridge.postMessage({ op: "end", id: id, filename: filename });
        if (!done || done.ok !== true) throw new Error("原生保存面板没有打开");
        return "native";
      } catch (e) {
        try { bridge.postMessage({ op: "abort", id: id }); } catch (_) {}
        throw e;
      }
    }
    const result = await bridge.postMessage({ filename: filename, text: text, mime: mime });
    if (!result || result.ok !== true) throw new Error("原生保存面板没有打开");
    return "native";
  }
  return saveFile(new File([text], filename, { type: mime }));
}
// 一个 File 落到本地：分享面板优先（iOS 唯一走得通的那条），不行再退回普通下载。
// <a> 必须先插进文档再点、revoke 必须延后，两条都是 Safari 上的硬要求。
// ⚠️安卓（群友 2026-10-19 截图：一点「导出主题包」就弹「导出取消了」）：不少安卓浏览器／套壳 App
//   摆着 navigator.share，可一调就当场报 AbortError——面板根本没弹出来，她什么都没按。
//   原来一律当成「她点了取消」就收手，于是永远导不出来。安卓本来普通下载就能存进「下载」，直接走下载；
//   别的平台上，「取消」要是一秒内就回来了，也当成面板没起来、改走下载（真的人手点取消没这么快）。
const _isAndroid = () => { try { return /android/i.test(navigator.userAgent || ""); } catch (e) { return false; } };
async function saveFile(file, opt) {
  // 原生壳里单张存图也直进相册（她 2026-12-18「修了几百次我的壳还是不能直接保存图片」）：
  //   壳的 saveImage 原来只有 saveImgsBatch 在问，长图、同人文、各处「存图」都直接走这里，壳里没分享面板、<a download> 被吞，于是哪条都落不下。
  //   旧壳不认（unknown_op）照老路往下走。
  if (/^image\//.test(file.type || "") && !(opt && opt.noNative)) {
    const nb = _nativeImgBridge();
    if (nb) {
      try {
        const r = await nb.postMessage({ op: "saveImage", data: await _blobB64(file) });
        if (r && r.ok === true) { if (typeof window !== "undefined" && window.__toast) window.__toast("存进相册了"); return "native"; }
        if (r && r.error === "denied") { if (typeof window !== "undefined" && window.__toast) window.__toast("没有相册权限：去 iPhone 设置 → 这个 App → 照片，选「仅添加」", 6000); return "none"; }
      } catch (e) {}
    }
  }
  if (!(opt && opt.noShare) && typeof navigator !== "undefined" && navigator.share && !_isAndroid() && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    const t0 = Date.now();
    try {
      // 图片只交文件、不带 title（她 2026-11-28：分享面板里没有「存储图像」）：iOS 见到文件以外还跟着一段字，就当成「分享一条带图的内容」，
      //   相册那一项不出；别的文件照旧带名字
      await navigator.share(/^image\//.test(file.type || "") ? { files: [file] } : { files: [file], title: file.name });
      return "share";
    } catch (e) {
      if (e && (e.name === "AbortError" || /abort|cancel/i.test(String(e.message || ""))) && Date.now() - t0 > 1000) return "cancel";
      // 「不是她刚点的那一下」（她 2026-11-30：限时动态、长图存不了）：先取图／画图花了时间，iPhone 不认这是点击换来的，分享面板不出。
      //   这里统一兜：弹一下「准备好了」，她点「存」的那一下再开分享面板。全 app 存图都从 saveFile 过，一处管全部
      if (e && e.name === "NotAllowedError" && !(opt && opt.retried) && typeof requestAppConfirm === "function") {
        return await new Promise(res => {
          const ok = requestAppConfirm("准备好了", "点「存」打开分享面板" + (/^image\//.test(file.type || "") ? "，在里面选「存储图像」就进相册了。" : "。"),
            () => saveFile(file, Object.assign({}, opt || {}, { retried: true })).then(res, () => res("none")), "存", () => res("cancel"), { danger: false });
          if (!ok) res("none");
        });
      }
      // 分享面板不吃这个文件（体积过大等），继续往下试普通下载
    }
  }
  const href = URL.createObjectURL(file), a = document.createElement("a");
  a.href = href; a.download = file.name; a.style.display = "none";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(href); }, 10000);
  return "download";
}
// 一份【很大】的文件落到本地：跟 saveTextFile 走同一条路（原生桥 → 分享面板 → 普通下载），
// 区别只在于来的是 File 不是字符串——几百 MB 的备份包绝不能先拼成一条 JS 字符串
// （她 2026-11-30 点「一包 300MB」当场崩）。原生桥那一段按 3MB 切片，切片是从文件上读的，
// 堆里任何时候只有 3MB。
async function saveBigFile(file) {
  const bridge = typeof window !== "undefined" && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeExport;
  if (bridge && typeof bridge.postMessage === "function") {
    const CHUNK = 3 * 1024 * 1024;
    const begun = await bridge.postMessage({ op: "begin", filename: file.name });
    if (!begun || begun.ok !== true || !begun.id) throw new Error("原生导出没接活（begin 失败）");
    const id = begun.id;
    try {
      for (let i = 0; i < file.size; i += CHUNK) {
        const piece = await file.slice(i, Math.min(i + CHUNK, file.size)).text();
        const r = await bridge.postMessage({ op: "chunk", id: id, text: piece });
        if (!r || r.ok !== true) throw new Error("传到第 " + (Math.floor(i / CHUNK) + 1) + " 片断了");
      }
      const done = await bridge.postMessage({ op: "end", id: id, filename: file.name });
      if (!done || done.ok !== true) throw new Error("原生保存面板没有打开");
      return "native";
    } catch (e) {
      try { bridge.postMessage({ op: "abort", id: id }); } catch (_) {}
      throw e;
    }
  }
  return saveFile(file);
}
if (typeof window !== "undefined") window.saveBigFile = saveBigFile;
// 一个面板里一次交出好几个文件（群友 2026-11-30：「就是懒得一次次点」）。
// 手机上连着自动下载是行不通的——浏览器只认她亲手点的那一下，后面的会被悄悄拦掉。
// 分享面板不受这条管：它一次就能收下一整组文件，在里面点一次「存储到文件」就全落下去。
// 备好这几份文件要几秒，iPhone 会说「这不是点击换来的」（NotAllowedError），所以跟 saveFile 一样，
// 先弹一下「准备好了」，她点「存」的那一下再开面板。
// 回报：shared（面板收下了）／cancel（她自己取消）／null（这条路走不通，叫的人自己退回一个一个存）。
async function shareFilesBatch(files, opt) {
  try {
    if (!files || !files.length) return null;
    if (typeof navigator === "undefined" || !navigator.share) return null;
    if (navigator.canShare && !navigator.canShare({ files: files })) return null;
    const t0 = Date.now();
    try {
      await navigator.share({ files: files });
      return "shared";
    } catch (e) {
      if (e && (e.name === "AbortError" || /abort|cancel/i.test(String(e.message || "")))) return Date.now() - t0 > 1000 ? "cancel" : null;
      if (e && e.name === "NotAllowedError" && !(opt && opt.retried) && typeof requestAppConfirm === "function") {
        return await new Promise(res => {
          const ok = requestAppConfirm("这 " + files.length + " 包备好了", "点「存」打开分享面板，在里面选一次「存储到文件」就全存下去了。",
            () => shareFilesBatch(files, { retried: true }).then(res, () => res(null)), "存", () => res("cancel"), { danger: false });
          if (!ok) res(null);
        });
      }
      return null;
    }
  } catch (e) { return null; }
}
if (typeof window !== "undefined") window.shareFilesBatch = shareFilesBatch;
// 存完了那句话里的「存到哪儿了」（群里 2026-10-28：「谷歌浏览器导出的文档从哪导入」）。
//   安卓的浏览器走的是普通下载，文件会落进系统的【下载】文件夹；原来只说一句「已导出」，
//   于是回头要导入时在选择器里到处找。只此一份：各处导出完都问它要这半句。
function savedWhere(via) {
  return via === "share" ? "已交给分享面板，在里面选「存储到文件」"
    : via === "download" ? "存到手机的「下载」文件夹了"
    : "已导出";
}
if (typeof window !== "undefined") { window.saveTextFile = saveTextFile; window.savedWhere = savedWhere; }
// 本机图库里没有的 iv_ 图（换了设备、刚从云上恢复）：去本机原生仓、再去云上拉一张回来，拉到了就通知界面重画。
//   原来这里只认开机时灌进内存的那一份，没有的就一直空着——聊天头像、表情包、面具头像在新设备上全是空的，
//   补传把图送上了云，这边却从来不去拿（群友 2026-10-25：「平板显示没有图片需要补传，手机上表情包和头像丢了」）。
const _imgPull = { busy: new Set(), failAt: new Map(), t: 0 };
function _imgPullMiss(k) {
  if (_imgPull.busy.has(k) || Date.now() - (_imgPull.failAt.get(k) || 0) < 60000 || typeof idbVaultGet !== "function") return;
  _imgPull.busy.add(k);
  idbVaultGet(k).then(b => {
    if (b && b.size) { try { _imgCache().set(k, URL.createObjectURL(b)); } catch (e) {}
      clearTimeout(_imgPull.t); _imgPull.t = setTimeout(() => { try { window.dispatchEvent(new CustomEvent("img-vault-filled")); } catch (e) {} }, 300); }
    else _imgPull.failAt.set(k, Date.now());
  }).catch(() => _imgPull.failAt.set(k, Date.now())).finally(() => _imgPull.busy.delete(k));
}
// 一张图的 blob 地址作废了：把它从内存缓存里摘掉，回仓库重新取一张新的，取到了通知界面重画。
//   ⚠️不许只摘不补：摘掉而不重取的话，界面只会从裂图变成空白。
function imgBlobBroken(url) {
  const c = _imgCache();
  let key = null;
  c.forEach((v, k) => { if (v === url) key = k; });
  if (!key) return;
  c.delete(key);
  _imgPull.failAt.delete(key);
  try { URL.revokeObjectURL(url); } catch (e) {}
  _imgPullMiss(key);
}
// ── 表情包的链接（她 2027-01-02「链接版，别的小手机可以但是我们的不行」）──
//   读清单：原来从 http 一直读到空格，链接后面贴着的标点、括号、引号、字全算进了链接里，图当然取不到。
//   emoteLinkCut 切出真正的那一截；emoteLinkFix 连同几种「点开是网页」的写法换成图的直链；
//   emoteLinkLines 读一整份清单（表情包导入、小窝共用这一份）；emoteLinkTries 是显示时依次试的几种取法。
function emoteLinkCut(raw) {
  let u = String(raw || "").trim().split(/[\s"'<>“”「」]/)[0];
  const nx = /[\u3000-\u9fff\uff00-\uffef]https?:\/\//i.exec(u); if (nx) u = u.slice(0, nx.index + 1);   // 一行连着写了好几张
  u = u.replace(/[，。、；：！？）】》’…,;:!)\]|]+$/, "");
  const ext = /\.(?:jpe?g|png|gif|webp|avif|bmp|svg)(?=[，。、；：！？）】》（【,;)\]|\u4e00-\u9fff])/i.exec(u);
  const tail = ext ? u.slice(ext.index + ext[0].length) : "";
  if (ext && !/\.(?:jpe?g|png|gif|webp|avif|bmp|svg)(?:[?#].*)?$/i.test(tail)) return u.slice(0, ext.index + ext[0].length);
  return /\.(?:jpe?g|png|gif|webp|avif|bmp|svg)$/i.test(u) ? u : u.split(/[，。；、]/)[0];
}
function emoteLinkFix(raw) {
  if (typeof raw !== "string" || !/^\s*https?:\/\//i.test(raw)) return raw;
  const u = emoteLinkCut(raw).replace(/&amp;/g, "&");
  return u.replace(/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//i, "https://raw.githubusercontent.com/$1/")
    .replace(/^https?:\/\/(?:www\.|m\.)?imgur\.com\/([A-Za-z0-9]{5,8})$/i, "https://i.imgur.com/$1.png");
}
function emoteLinkLines(text) {
  const out = []; let pending = "";
  const clean = s => { const md = /!?\[([^\]]*)\]\(\s*$/.exec(s), alt = /alt=["']([^"']+)["']/i.exec(s);
    return (md ? md[1] : alt ? alt[1] : s.replace(/<[^>]*>?/g, " ").replace(/^[^<]*\/?>/, " ")).replace(/^[\s:：,，;；|"'“”=)\]]+|[\s:：,，;；|"'“”=]+$/g, ""); };
  for (const l0 of String(text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean)) {
    // 没写 https:// 的图链接（「开心 files.xx.moe/a.jpg」）替它补上
    const line = /https?:\/\//i.test(l0) ? l0 : l0.replace(/(^|[\s:：，,])((?:[\w-]+\.)+[a-z]{2,8}\/\S+\.(?:jpe?g|png|gif|webp))/gi, "$1https://$2");
    const got = []; let at = 0;
    for (;;) {
      const m = /https?:\/\/[^\s"'<>]+/i.exec(line.slice(at)); if (!m) break;
      const cut = emoteLinkCut(m[0]); got.push({ before: clean(line.slice(at, at + m.index)), url: emoteLinkFix(cut) });
      at += m.index + Math.max(8, cut.length);
    }
    if (!got.length) { pending = line.replace(/[:：]\s*$/, "").replace(/^\d{1,3}\s*[.、．:：)）]\s*/, "").trim(); continue; }
    const rest = clean(line.slice(at)), after = /[\w\u4e00-\u9fff]/.test(rest) ? rest : "";
    // 名字写在链接后面的那种清单（「链接 开心」）：头一个链接前面没字、上一行也没留名字，就往后认一位
    const back = !got[0].before && !pending && !!after;
    got.forEach((g, i) => { const kw = back ? (i + 1 < got.length ? got[i + 1].before : after) : g.before || (i ? "" : pending); out.push({ keyword: kw || "表情", url: g.url }); });
    pending = "";
  }
  return out;
}
// 一条链接依次试：换成 https 取（https 的页面里 http 图会被拦）→ 带上来源再取一次（有的图床不带来源就不给）→ 原样的 http
function emoteLinkTries(raw) {
  const u = emoteLinkFix(raw); if (typeof u !== "string" || !/^https?:\/\//i.test(u)) return [{ src: u, ref: "no-referrer" }];
  const s = u.replace(/^http:/i, "https:"), list = [{ src: s, ref: "no-referrer" }, { src: s, ref: "strict-origin-when-cross-origin" }];
  if (s !== u) list.push({ src: u, ref: "no-referrer" });
  if (raw.trim() !== u) list.push({ src: raw.trim(), ref: "no-referrer" });   // 切错了也不丢：原来那条再试一次
  return list;
}
function resolveImg(v) { if (!v || typeof v !== "string") return v; if (v.indexOf("iv_") === 0) { const u = _imgCache().get(v); if (!u) _imgPullMiss(v); return u || ""; } return v; }
// 取图统一兜底(单11,2026-08-14):iOS IDB 写后立读偶发返 null(v47.36 案卷),但 imgToVault 存图时
// 已把 objectURL 放进内存缓存——仓库装聋就从内存拿,本会话刚挂的图绝不再因时序丢失;两路皆空才算真 miss。
// ⚠️图库那一下可能永远不回话（另一个标签页占着库、壳那头没应答），等它的那张图就一直转（她 2027-01-02「表情包有人一直加载不出来」）：
//   最多等 10 秒，不回就当这一下没拿到，往下走内存那份；都没有就交给调用处显示「图裂了」、能再点一次
async function imgVaultFetchBlob(ref) {
  try { const b = await Promise.race([idbVaultGet(ref), new Promise(r => setTimeout(() => r(null), 10000))]); if (b) return b; } catch (e) {}
  try { const u = _imgCache().get(ref); if (u) return await (await fetch(u)).blob(); } catch (e) {}
  return null;
}
// 消息上挂着的真照片（_imageRefs：iv_ 引用或 data:）→ 临时展开成 callAI 认的 imageDataUrls。
// 只附最近 budget 张（默认 2），旧照片别反复吞上下文和流量；聊天记录本身仍只存 iv_ 小引用。
// 读图失败保留文字标记，绝不让整轮崩掉。
// ⚠️这一段原来【只写在主聊天里】（app.js）；一起学也要发图（她 2026-09-23），第二处照抄就是两份
//   「吞图案」修法——那几次（2026-08-13 扇贝照、08-14 龙虾照）修的就是这一段，所以收成一份。
// 这一轮该给模型看哪几张图（她 2026-10-11：群友连发好几张，TA 只看得到最后一张）：
//   原来一律只给最近 2 张，连发的前几张就被吞了。现在分两种——
//   ① TA 上次开口之后她新发的：一口气发的那一批全给，封顶 FRESH_IMG_CAP 张，多出来的记进 dropped；
//   ② 这一轮她没新发图：照旧只带最近 2 张旧的，TA 还能接着聊刚才那张，又不反复吞上下文。
//   单聊、群聊、线下三处共用这一份（one-public-mechanism）。
const FRESH_IMG_CAP = 6;
// 她发进来、该给 TA 看的那几张图（她 2026-11-30「全部能发图回去的都抽成公共的」）：
//   单聊、群聊、线下、群线下原来各认各的几种，邮票、商品图、请示图在有的地方认、有的地方不认。新增能带图的消息只加这一处
function herImageRefsOf(m) {
  if (!m || m.recalled) return [];
  const his = m.role === "assistant" || m.role === "char";
  const out = [];
  if ((m.kind === "photo" || m.kind === "image") && m.imageRef) out.push(m.imageRef);
  else if (!his) {
    if (m.kind === "selfie" && (m.imageRef || m.imgKey)) out.push(m.imageRef || m.imgKey);
    else if ((m.kind === "ask" || m.goodsImg || m.storyImg || m.kind === "takeout") && m.imageRef) out.push(m.imageRef);
    else if (m.kind === "stampshare" && m.stamp && m.stamp.face) out.push(m.stamp.face);
    else if (m.kind === "emote" && m.url && emoteSeeImg()) out.push(m.url);
  }
  if (!his && m.kind === "poll" && m.ask && m.ask.imageRef) out.push(m.ask.imageRef);
  return out;
}
if (typeof window !== "undefined") window.herImageRefsOf = herImageRefsOf;
// 她发的表情包，TA 看图还是看字（她 2026-12-09，表情包页的开关，默认看字）：开了就把那张图跟聊天发图一样送过去，「[表情] 关键词」那行字照留
function emoteSeeImg() { try { return typeof loadJSON === "function" && !!loadJSON("x_emoteSeeImg", false); } catch (e) { return false; } }
if (typeof window !== "undefined") window.emoteSeeImg = emoteSeeImg;
function freshImageRefs(list, refsOf, isReply, cap) {
  const max = cap || FRESH_IMG_CAP, fresh = [];
  for (let i = list.length - 1; i >= 0; i--) {
    if (isReply(list[i])) break;
    const r = refsOf(list[i]) || [];
    for (let j = r.length - 1; j >= 0; j--) fresh.push(r[j]);
  }
  if (fresh.length) return { refs: fresh.slice(0, max).reverse(), dropped: Math.max(0, fresh.length - max) };
  const old = [];
  for (let i = list.length - 1; i >= 0 && old.length < 2; i--) {
    const r = refsOf(list[i]) || [];
    for (let j = r.length - 1; j >= 0 && old.length < 2; j--) old.push(r[j]);
  }
  return { refs: old.reverse(), dropped: 0 };
}
// 一张图从存的地方取出来、变成发给模型看的 data URL（她 2026-11-29「做公共的跟聊天读图一起」）：
//   data: 原样；iv_ 图库双路取、取不到等一拍再取（吞图案）；img_ 照片仓。单聊、群聊、线下、群线下、联机房都走这一个
async function imageRefToDataUrl(ref) {
  const r = String(ref || "");
  if (!r) return null;
  if (r.indexOf("data:") === 0) return r;
  try {
    if (r.indexOf("iv_") === 0 && typeof imgVaultFetchBlob === "function") {
      let blob = await imgVaultFetchBlob(r);
      if (!blob) { await new Promise(rs => setTimeout(rs, 450)); blob = await imgVaultFetchBlob(r); }
      if (blob) return await blobToDataUrl(blob);
      console.warn("[img] vault miss after retries:", r); return null;
    }
    // 网上的表情包链接：取得到就送，跨域取不到就只剩那行字
    if (/^https?:\/\//i.test(r)) { const res = await fetch(r); if (!res.ok) return null; const blob = await res.blob(); return /^image\//.test(blob.type || "") ? await blobToDataUrl(blob) : null; }
    if (typeof idbImgGet === "function") { const blob = await idbImgGet(r); return blob ? await blobToDataUrl(blob) : null; }
  } catch (e) { console.warn("[img] expand failed:", r, e); }
  return null;
}
// 这一轮该给 TA 看的那几张（freshImageRefs 挑）→ data URL 一串；onDropped(n)：一次发太多、只给看了最后几张
async function freshImageDataUrls(list, refsOf, isReply, onDropped) {
  const pick = freshImageRefs(list || [], refsOf, isReply);
  if (pick.dropped && onDropped) onDropped(pick.dropped);
  const out = [];
  for (const ref of pick.refs) { const u = await imageRefToDataUrl(ref); if (u) out.push(u); }
  return out;
}
if (typeof window !== "undefined") { window.imageRefToDataUrl = imageRefToDataUrl; window.freshImageDataUrls = freshImageDataUrls; }
async function expandMessageImages(msgs, budget, meta) {
  const list = Array.isArray(msgs) ? msgs : [];
  const pick = freshImageRefs(list, m => (m && Array.isArray(m._imageRefs)) ? m._imageRefs : [], m => !!m && m.role === "assistant", budget);
  if (meta) meta.droppedImages = pick.dropped;
  const want = pick.refs;
  const allowed = new Set(want);
  return Promise.all(list.map(async m => {
    const { _imageRefs, ...rest } = m || {};
    const imageDataUrls = [];
    for (const ref of (Array.isArray(_imageRefs) ? _imageRefs : [])) {
      if (!allowed.has(ref)) continue;
      // 取图只此一处（imageRefToDataUrl）：图库 iv_ 双路取＋重试，照片仓 img_ 也认
      const u = await imageRefToDataUrl(ref); if (u) imageDataUrls.push(u);
    }
    return { ...rest, ...(imageDataUrls.length ? { imageDataUrls } : {}) };
  }));
}
// 从叙事散文里只抠出【引号内的台词】，旁白/动作/心理全丢——线下、同人文这类「一大段旁白+偶尔一句台词」的语音只念角色真正说出口的话。
// 支持中文「」『』、全角“”、直角双引号 "。多句台词按换行拼接（让 TTS 自然停顿）。整段没引号台词就返回空串（调用方据此不显示 ▶）。
// 一段叙事里哪几段是【台词】：返回 [{start,end,inner}]（start/end 含引号本身）。
// 只认成对的中文/全角引号（开≠合，落单的引号自然配不上）。不收直角双引号 " ——它开合同字，
// 遇到落单的（如 5" 英寸标记）会跨段错配、把旁白当台词念（v47.99 审查）；中文角色扮演基本用「」/“”。
// ⚠️引号这套判据【只此一处】：念台词(extractSpeech)和线下正文里给台词上重音，
// 用的必须是同一份判断，两处各写一份必然有一天对不上。
function speechSpans(text) {
  const s = String(text || "");
  // 英文直引号 "…" 也认（她 2026-10-26 截图：外语台词模型常用直引号，原来不算台词，「译」挂不上、TTS 也不念）：只认同一行里成对的
  //   法文那种书名号样的 «…»、全角直引号 ＂…＂、竖排的 ﹁…﹂ 也一起认（欧风人设、繁体文常见）
  // ⚠️一句台词不跨行（群友 2026-12-08「线下会全篇读」）：模型漏了一个收尾引号，原来「“」会一路吃到几段以后的下一个「”」，
  //   中间的旁白全被当成台词念了。现在每种引号都只认同一行里成对的；没收口的那句就不念，不会把整段带进去
  const re = /「([^」\n]*)」|『([^』\n]*)』|“([^”\n]*)”|"([^"\n]*)"|«([^»\n]*)»|＂([^＂\n]*)＂|﹁([^﹂\n]*)﹂/g;
  const out = [];
  let m;
  while ((m = re.exec(s))) {
    const inner = (m[1] || m[2] || m[3] || m[4] || m[5] || m[6] || m[7] || "").replace(/[「」『』“”"«»＂﹁﹂]/g, "").trim();
    if (inner) out.push({ start: m.index, end: m.index + m[0].length, inner: inner });
  }
  // 开了没收口的那句：念到这一行行尾为止（不是一整段）
  const open = /[「『“﹁]([^「」『』“”﹁﹂\n]+)$/gm;
  while ((m = open.exec(s))) {
    const st = m.index, en = m.index + m[0].length;
    if (out.some(x => st < x.end && en > x.start)) continue;
    const inner = m[1].trim(); if (inner) out.push({ start: st, end: en, inner: inner });
  }
  return out.sort((x, y) => x.start - y.start);
}
function extractSpeech(text) {
  // 剥掉嵌套残留的引号字符（如「TA喊『快跑』」外层会连内层『』一起吃进来），别念出括号
  // 台词里「外语（中文）」括号那句是译文，不念（群友 2026-11-04：线下语音把括号里的翻译也念出来了）
  // 一对引号里「外语 | 中译」后面又接着说中文（群友 2026-12-20：念到 stove 就停了，后面那句中文台词因为前面有竖线整段被当成译文）：
  //   跟屏幕上一样按句切开，每一句各认各的译文，不是翻译的那几句照念
  return speechSpans(text).map(x => /[|｜│︱┃]/.test(x.inner) ? sayBySentence(x.inner) : sayDropZh(x.inner)).join("\n");
}
function sayBySentence(inner) {
  // 竖线前面那句外语有几句，竖线后面就数几句当译文（外语不一定用中文句号，按「. ! ? 。！？…」这些收尾数）；数完剩下的才是他接着说的话，照念。
  //   「Hello. How are you? | 你好。你好吗？」两句对两句，一句都不念；「…by the stove | 你自己在灶台边……锅里的面焖两分钟」一句对一句，后面那句照念
  const s = String(inner || ""), m = /\s*[|｜│︱┃]\s*/.exec(s);
  if (!m) return sayDropZh(s);
  const orig = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
  const FOREIGN = /[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ffA-Za-z\u00c0-\u024f]/;
  if (!FOREIGN.test(orig) || !/[\u4e00-\u9fff]/.test(after)) return sayDropZh(s);
  const ot = orig.trim(), n = Math.max(1, (ot.match(/[.!?。！？…]+(?=\s|$|["”’」』）)])/g) || []).length + (/[.!?。！？…]["”’」』）)]*$/.test(ot) ? 0 : 1));
  const zs = after.match(/[^。！？!?…\n]+[。！？!?…]*\s*|\n+/g) || [after];
  const rest = zs.slice(n).join("");
  return (ot + (rest.trim() ? " " + sayBySentence(rest).trim() : "")).trim();
}
// 念的时候：一句外语后面跟着「（中文）」，括号里那句是译文，不念。线上 sayTextOf、线下 extractSpeech 共用这一份
function sayDropZh(line) {
  const s = String(line || ""), FOREIGN = /[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ffA-Za-z\u00c0-\u024f]/;
  const bi = typeof splitBilingual === "function" ? splitBilingual(s.trim(), false) : null;
  if (bi && bi.text) return bi.text;
  // 括号没合上也算（台词引号先收了口：「외국어（中文」）
  const pm = s.trim().match(/^([\s\S]*?\S)\s*[（(]([^（）()]+)[）)]?\s*$/);
  return pm && FOREIGN.test(pm[1]) && /[\u4e00-\u9fff]/.test(pm[2]) && !FOREIGN.test(pm[2]) ? pm[1] : s;
}
// 按台词内容粗判语气 → MiniMax emotion 参数（本地零成本兜底——首选是消息自带的作者标注 m.emo，见 v48.31）。
// v48.31 扩了词表；仍然只是猜字面，猜不出潜台词，所以只当兜底。
function ttsEmotionOf(text) {
  const s = String(text || "");
  if (/(哭|呜呜|呜…|难过|想你了|对不起|抱歉|委屈|舍不得|心疼|别走|想哭|难受|唉|哎)/.test(s)) return "sad";
  if (/(气死|烦死|滚|闭嘴|凭什么|够了|混蛋|讨厌|烦不烦|你敢|找打|哼！)/.test(s)) return "angry";
  if (/(吓死|好怕|别吓|救命|不敢|心慌|发抖)/.test(s)) return "fearful";
  if (/(哈哈|嘿嘿|嘻嘻|太好了|开心|耶|好棒|好耶|万岁|！！)/.test(s)) return "happy";
  if (/(居然|竟然|不会吧|真的假的|天哪|我去|等等？|啊？|？！|!？)/.test(s)) return "surprised";
  if (/(恶心|呕|吐了|离谱|无语|啧)/.test(s)) return "disgusted";
  return "neutral";
}
// MiniMax 认的 emotion 值（校验作者标注用）
const TTS_EMOS = ["happy", "sad", "angry", "fearful", "disgusted", "surprised", "neutral"];
// ── 语气标记（她 2026-09-21）：停顿说给 TTS 听，别的一律剥掉 ──────────────
// 实测 MiniMax 认 <#秒#>，不认 (chuckle) 那类词（会被当成单词念出来）。
// ⚠️白名单剥，不认「凡是半角括号里的英文」：误剥会把角色真说的话吃掉，
//   漏剥只是显示出一个标记——宁可漏判别误判（同 noFaceKindFor 那条判据）。
const TTS_MARK_TAGS = ["laughs", "laughing", "laugh", "chuckles", "chuckle", "chuckling",
  "giggles", "giggle", "sighs", "sigh", "sighing", "gasps", "gasp",
  "whispers", "whispering", "whisper", "softly", "quietly", "excited", "surprised",
  "crying", "sobs", "sniffles", "breathing", "breathes", "inhale", "inhales", "exhale", "exhales",
  "clears throat", "coughs", "humming", "hums", "yawns", "kisses", "kiss", "pauses", "mumbles"];
const TTS_MARK_PAUSE = /<#\s*\d+(?:\.\d+)?\s*#>/g;
// MiniMax speech-2.8 认的声音标签（她 2026-10-02 拿来一本语音世界书，问能不能自己内置一份）。
//   名单出自 2.8 的说明（只有 speech-2.8-hd / speech-2.8-turbo 认）；没把握的（掌声、口哨、打嗝）不放。
//   ⚠️提示词教的、合成前放行的、气泡里剥掉的，三处都用这一份。
const MM_SOUND_TAGS = ["laughs", "chuckle", "breath", "inhale", "exhale", "gasps", "pant", "sighs",
  "sniffs", "snorts", "lip-smacking", "humming", "hissing", "coughs", "clear-throat", "groans", "emm", "sneezes", "crying"];
const MM_SOUND_TAG_RE_ONE = new RegExp("^\\(\\s*(?:" + MM_SOUND_TAGS.join("|") + ")\\s*\\)$", "i");
function ttsSoundTagsOn() {
  try { const a = typeof loadTtsApi === "function" ? loadTtsApi() : null;
    return !!(a && a.enabled && (a.provider || "minimax") === "minimax" && /^speech-2\.8/i.test(String(a.model || ""))); } catch (e) { return false; }
}
// 唱两句（她 2026-10-13：「不是真歌，就是唱几句这样」）：只有 ElevenLabs 的 eleven_v3 以后那几代真会唱（[sings] 标签），
//   别家合成只会念。所以只在选了 v3 及以后（v4……）时教；歌词用 ♪ 包起来，合成前换成 [sings]，气泡里 ♪ 留着当样子。
function ttsSingOn() {
  try { const a = typeof loadTtsApi === "function" ? loadTtsApi() : null;
    return !!(a && a.enabled && a.provider === "elevenlabs" && (Number((/eleven_v(\d+)/i.exec(String(a.elModel || "")) || [])[1]) >= 3)); } catch (e) { return false; }
}
const VOICE_SING_HINT = "想唱两句的时候（哄睡、开心、逗对方、被点歌），可以在语音里唱：把唱的那几句用 ♪ 包起来，比如 ♪月亮代表我的心♪。一次一两句就够，唱完可以接着说话；不是每条都唱，照你这个人会不会、想不想。";
// 教模型可以插哪些声音：只在选了 2.8 时才给，平常一个字都不占；会唱的那档另给一句
function voiceSoundHint() {
  return mmSoundHint() + (ttsSingOn() ? VOICE_SING_HINT : "");
}
function mmSoundHint() {
  if (!ttsSoundTagsOn()) return "";
  return "也可以插声音，写成英文半角括号：(breath) 换气、(sighs) 叹气、(gasps) 倒吸气、(chuckle) 轻笑、(laughs) 笑出声、(sniffs) 吸鼻子、(snorts) 哼一声、(exhale) 呼气、(pant) 喘、(emm) 嗯、(lip-smacking) 亲一下、(humming) 哼着、(coughs) 咳、(clear-throat) 清嗓子、(groans) 闷哼、(crying) 哭腔。放在这个人此刻真会出声的地方，一条一两个就够；括号里的不会显示成字，只会变成声音。";
}
// 方括号 [whispers]、后面再跟一两个词的 (whispers softly) 也算（群里 2026-10-19：语音里把 whisper 念了出来）
const TTS_MARK_TAG_RE = new RegExp("[\\(\\[]\\s*(?:" + TTS_MARK_TAGS.concat(["breath", "pant", "sniffs", "snorts", "lip-smacking", "humming", "hissing", "clear-throat", "groans", "emm", "sneezes", "crying",
  // 词根也认（她 2026-10-22「又掉」：气泡里漏了个 (yawn)——名单上只有 yawns）：后面跟 s／es／ing／ed 都算同一个
  "yawn", "sniff", "sneeze", "groan", "cough", "hum", "sniffle", "smile", "grin", "nod", "shrug", "stretch", "pout", "blush"]).join("|") + ")(?:s|es|ing|ed)?(?:[ \\t]+[A-Za-z-]+){0,2}\\s*[\\)\\]]", "gi");
// 教模型怎么在语音里插停顿，单聊和群聊共用这一句。
// ⚠️只给许可，不加禁令：剥标记是代码的活（ttsMarkForSynth），提示词这边不说
//   （施工规则/bans-make-it-dumber.md）。
const VOICE_PAUSE_MARK = "这条语音的内容里可以插停顿：写成 <#0.5#>（井号之间是秒数，0.1~2 之间），放在换气、想一下、说到一半顿住的地方。一条里最多两三个，只在真该顿的地方放——它是说话的节奏，不是标点，每句都塞反而把话说碎了。";
// 两支，判据是【这个标记送上去会不会变成声音】：
// · ttsMarkForSynth 送去合成之前用，只剥会被念出来的，停顿留着。
// · ttsMarkStrip 给人看之前用，两样都剥；剥完收拾空白，别在气泡里留下一串空洞。
function ttsMarkForSynth(text) {
  let s = String(text == null ? "" : text);
  if (!s) return "";
  // 译文不念（她 2026-11-15「查手机语音便签也会把译文读出来，之前聊天也有，做个公共的」）：所有念出声的字都过这一支，
  //   钥匙也照它算，所以剥在这儿就是全库一起管——「原文 | 中文」「原文（中文）」、下一行是中译的，只念原文。
  //   只在有外语字母时才动，纯中文的一字不改（缓存钥匙不变）
  if (/[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ffA-Za-z\u00c0-\u024f]/.test(s) && typeof sayTextOf === "function") { const said = sayTextOf({ content: s }); if (said && said.trim()) s = said; }
  // speech-2.8 认声音标签：名单里的留着送上去出声，其余照旧剥
  const keep = ttsSoundTagsOn(), sing = ttsSingOn();
  return s.replace(/♪\s*([^♪]+?)\s*♪/g, (m, x) => sing ? " [sings] " + x + " " : x).replace(/[♪♫]/g, sing ? "" : " ").replace(TTS_MARK_TAG_RE, m => (keep && MM_SOUND_TAG_RE_ONE.test(m)) || (sing && m[0] === "[") ? m : " ").replace(/[ \t\u3000]+/g, " ")
    .replace(/\s+([，。！？、；：」』）])/g, "$1").trim();
}
// 文字气泡点读时念哪一段（群友 2026-10-31：「点读一下会把翻译一起读出来」）：
//   气泡里写成「原文（中文）」「原文 | 中文」、或者第二行是中文的，只念原文；
//   已经拆好挂在 m.zh 上的本来就不在 content 里。跟语音条用同一个 splitBilingual，不另写一套。
function sayTextOf(m) {
  const raw = String((m && m.content) || "");
  if (!raw || (m && m.zh) || typeof splitBilingual !== "function") return raw;
  const FOREIGN = /[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ffA-Za-z\u00c0-\u024f]/;
  let lines = raw.split(/\n+/);
  try { if (typeof joinBilingualLines === "function") lines = joinBilingualLines(lines, false, { pairNext: true }) || lines; } catch (e) {}
  const out = lines.map(x => {
    // 念的时候「外语（中文）」括号里那句也不念：界面上（）可能是动作不敢劈，可点读时外语后面跟一句中文就是译文
    const line = String(x || "").trim(), bi = splitBilingual(line, false);
    return bi ? bi.text : sayDropZh(line);
  }).filter(x => String(x).trim());
  return out.join("\n");
}
function ttsMarkStrip(text) {
  const s = String(text == null ? "" : text);
  if (!s) return "";
  return s.replace(TTS_MARK_PAUSE, " ").replace(TTS_MARK_TAG_RE, " ")
    .replace(/[ \t\u3000]+/g, " ")
    .replace(/\s+([，。！？、；：」』）])/g, "$1")
    .replace(/\s+$/gm, "")
    .trim();
}
// 这段文字里到底有没有标记（界面上要据此说「听到的和看到的不一样」）
// ⚠️别拿上面那两个带 g 的正则直接 .test()：带 g 的 test 会推着 lastIndex 走，
//   同一段字连问两次会时真时假。所以判有没有就问【剥完是不是变短了】——
//   只有一份判据，也不可能跟 ttsMarkStrip 漂走。
function ttsHasMark(text) {
  const s = String(text == null ? "" : text);
  return !!s && ttsMarkStrip(s) !== s.trim();
}
// 停顿标记只有语音才有意义（<#0.5#> 是说给 TTS 听的）。模型偶尔把一条语音写进了普通文字气泡，
// 气泡里就冒出一串 <#0.5#>（群里有人报 2026-09-28）。带停顿标记的气泡＝TA 本来想发语音：
// 连着的几条并成一条语音还回去，不带标记的原样留在文字里。
// 这句里有没有声音标签（(sighs) 那种）——单聊、群聊认语音都问这一处
function ttsHasSoundTag(text) { return new RegExp(TTS_MARK_TAG_RE.source, "i").test(String(text == null ? "" : text)); }
function stripPauseMarks(text) { return String(text == null ? "" : text).replace(TTS_MARK_PAUSE, "").replace(/[ \t]{2,}/g, " ").trim(); }
// 屏幕上的公共兜底（她 2026-11-02：「为什么这些掉格式不做一个公共的兜底」）：
//   模型漏出来的那几样记号——念给 TTS 的停顿 <#0.7#>、声音标签 (sighs)、多转义一层的字面 \n、
//   我们写在历史里的〔〕（时间标注整个摘，别的换成（））——全在这一处剥。TransText（全库正文那条路）、
//   查手机便签、拆气泡都调它；新冒出一种就加在这儿，别再在哪个页面单独补。她自己打的字（isU）只剥停顿。
function privateBracketFix(text) {
  return String(text == null ? "" : text)
    .replace(/\s*〔\s*(?:(?:今天|昨天|前天)\s*|\d{1,2}\/\d{1,2}\s*)?\d{1,2}[:：]\d{2}\s*〕\s*/g, " ")
    .replace(/〔([^〔〕\n]{1,120})〕/g, "（$1）");
}
// 推演里 TA 亲口写的外语要带中译（她 2026-11-06「你倒是接公共别每一处自己写」）：同一轮顺手写，不额外花钱。
//   朋友圈、匿名箱……要中译的地方都从这一份拿说法、字段和收法，别再各写一段。
//   on：跟聊天设置那颗「双语」走（工程师之眼开着不要）；spec(what, extra)：拼进 instruction；field(key, what)：拼进 schemaHint；take(v)：收回来的值，null/空 → ""。
const ProbeZh = {
  on: (settings) => !!(settings && settings.bilingual && !settings.engineerEyes),
  spec: (what, extra) => "\n\n【" + what + "要带中译】你用的不是中文的话，在 zh 里给出" + what + "的简体中文翻译："
    + "只译正文、保留原话的语气和口吻，不要注音、不要解释、不要引号。" + (extra || "") + "本来就用中文写的（只夹一两个外文词也算），zh 填 null。zh 只是翻译：要说的话全部写在原文里写完，不要写到一半把后面的话挪进 zh。",
  field: (key, what) => ",\"" + key + "\":\"" + what + "的中译或null\"",
  take: v => { const z = String(v == null ? "" : v).trim(); return z && z.toLowerCase() !== "null" ? z : ""; }
};
if (typeof window !== "undefined") window.ProbeZh = ProbeZh;
// 模型卡进循环、同一个字词连着刷几十遍（群友 2026-11-10 论坛截图：译文里「脚，脚，脚……」刷了一整屏）：
//   连着 15 遍以上的收成 3 遍加省略号。正常的「哈哈哈哈」够不着这个数。模型交回来的字都从 showClean / translateToZh 过，这一处管全部
function cutLoop(text) {
  const s = String(text == null ? "" : text);
  if (s.length < 30) return s;
  return s.replace(/((.{1,6}?)[，,、。\s]{0,2})\1{14,}/gu, "$1$1$1……");
}
function showClean(text, isU) {
  let s = String(text == null ? "" : text);
  if (!s) return s;
  if (s.indexOf("<#") >= 0) s = stripPauseMarks(s);
  if (isU) return s;
  if (s.length >= 30) s = cutLoop(s);
  // 模型把格式说明「原文 | 中文」原样抄进了正文（她 2026-11-04 心声截图）：那半截是说明不是话，摘掉，剩下的才劈得开
  if (s.indexOf("原文") >= 0) s = s.replace(/^\s*[「『【\[(（]?\s*原文\s*[|｜│︱┃]\s*中文\s*[」』】\])）]?\s*[:：]?\s*/, "");
  if (s.indexOf("(") >= 0 && ttsHasSoundTag(s)) s = ttsMarkStrip(s);
  if (s.indexOf("\\n") >= 0) s = s.replace(/\\r\\n|\\n/g, "\n");
  if (s.indexOf("〔") >= 0) s = privateBracketFix(s).replace(/ {2,}/g, " ").trim();
  if (s.indexOf("[") >= 0) s = stripCtxTagEcho(s);
  return s;
}
// 模型把 app 给它看的记录标签原样抄进了回话（群友 2026-11-06 截图：「热乎的垫垫肚子 [你给 Lisa 点了外卖：……（骑手在路上）]」）：
//   那几种 [你给 X 点了外卖：…] [X 给你点了外卖：…] [送给你一份礼物：…] [已经实际发出…] 是写给模型看的旁注，不是话。
//   只认这几种开头，别的方括号一个不碰；摘完整条空了就原样留着（宁可露也别吞成空气泡）。
const CTX_TAG_ECHO_RE = /\s*\[(?:你给[^\]\n]{0,40}?(?:点了外卖|寄了|转账|送了)|[^\]\n]{0,24}?给你(?:点了外卖|寄了|转账|送了)|送给你一份礼物|你给对方寄了|已经实际发出|发来一张|语音消息，说的不是打的|当着全群的面)[^\]\n]*?(?:\([^)\n]*\)[^\]\n]*?|（[^）\n]*）[^\]\n]*?)*\]/g;
function stripCtxTagEcho(s) {
  const out = s.replace(CTX_TAG_ECHO_RE, "").replace(/ {2,}/g, " ").trim();
  return out ? out : s;
}
function ttsHasPause(text) {
  const s = String(text == null ? "" : text);
  return !!s && s.replace(TTS_MARK_PAUSE, "") !== s;
}
// 同一件事、但【留在原地】（她 2026-09-30：「为啥语音都会掉到最下面」）：
//   pullPauseVoice 把语音整段拿出去塞进 voice 那一栏，而 voice 是整轮最后才发的——
//   于是夹在两句话中间的那条语音，一律掉到了最底下。这里改成在原位置留一个占位符，
//   发气泡那一圈走到它就地发成语音条。占位符是私用区字符包着的编号，后面那几道
//   拆句／去标点／过滤都碰不到它；万一被哪一道弄丢了，发送那头会把没发出去的补在最后。
// ⚠️占位符原来是私用区字符包着 V0——真机上中间有一道把私用区字符洗掉了，气泡里冒出「。V0」「V1」
// 认出写进文字气泡里的表情（「[表情] xx」「【emote：xx】」、夹在句尾、多行、整泡就是关键词），
//   在【原位置】换成一个 emoteslotN 占位，发气泡那一圈走到它就地发表情。
//   单聊和群聊共用这一个（她 2026-10-16「不是跟群聊做公共的吗」）。kws[n] = { kw, sent }。
const EMOTE_SLOT_RE = /^[\s\p{P}\p{S}]*emoteslot(\d+)[\s\p{P}\p{S}]*$/u;
// 撤回前面几轮的那一条（她 2026-10-26）：在 TA 自己最近 8 条还没撤的话里找 text 对得上的那条，返回它在整串里的下标；
//   对得上＝去掉空白标点后一样，或者有一边至少 6 个字、整句落在另一边里。找不到返回 -1。单聊、群聊共用
function earlierRecallIdx(list, mine, text) {
  const n = s => String(s == null ? "" : s).replace(/[\s\p{P}\p{S}]/gu, "");
  const want = n(text); if (!want) return -1;
  let seen = 0;
  for (let i = (list || []).length - 1; i >= 0 && seen < 8; i--) {
    const m = list[i];
    if (!m || !mine(m) || m.recalled || m.kind === "recalled" || typeof m.content !== "string") continue;
    seen++;
    const have = n(m.content);
    if (!have) continue;
    if (have === want || (Math.min(have.length, want.length) >= 6 && (have.includes(want) || want.includes(have)))) return i;
  }
  return -1;
}
function emoteSlotOf(w) { const m = EMOTE_SLOT_RE.exec(String(w == null ? "" : w)); return m ? Number(m[1]) : null; }
// 语音里夹着「[表情] xx」（她 2026-11-01 截图：语音条底下「他说的是：[表情] 死死抱住」）：
//   模型把一张表情包写进了语音那句里。拆开：表情归表情，剩下的字才是他说出口的。单聊、群聊共用
const VOICE_EMOTE_RE = /[\u3010\[\uff3b]\s*\u8868\u60c5(?:\u5305)?\s*[\u3011\]\uff3d]\s*[:\uff1a]?\s*([^\u3010\[\uff3b\n]{1,24}?)\s*$/;
function splitVoiceEmote(text) {
  const t = String(text == null ? "" : text);
  const m = VOICE_EMOTE_RE.exec(t);
  if (!m) return { voice: t, emote: "" };
  return { voice: t.slice(0, m.index).replace(/[\s，,]+$/, "").trim(), emote: m[1].trim() };
}
function emoteSlotWords(words, emotes, emoteNorm) {
  // {"emote":"关键词"} 那一项：对象照认；模型把它写成了一串字（她 2026-10-17 截图：气泡里冒出 {"emote":"拿枪打你"}）也认
  const JSON_EMOTE = /^\s*[{｛]\s*["“”']?\s*(?:emote|sticker|表情(?:包)?)\s*["“”']?\s*[:：]\s*["“”']\s*([^"“”']+?)\s*["“”']\s*[}｝]\s*$/i;
  // 多行 JSON 被拆成一泡一行（她 2026-10-17 截图：气泡里一个个「{」「:」「,」「}」）：先把 { … } 拼回一项，
  //   认得出表情就当表情；拼回来还只剩括号冒号逗号的空壳，整串拿掉。
  const _src = Array.isArray(words) ? words : [], _merged = [], _conv = new Set();
  const JUNK = /^[\s{}｛｝:：,，"“”'\[\]]*$/;
  // 照表情包名字写成一行字（群里 2026-11-12 截图：气泡里冒出「（齐周 的表情：趁热投喂）」）：包名就叫「某某 的表情」，模型照着拼了出来
  const PACK_EMOTE = /^\s*[（(]\s*[^（）()：:]{0,24}?的表情(?:包)?\s*[:：]\s*([^（）()]+?)\s*[）)]\s*$/;
  for (let i = 0; i < _src.length; i++) {
    const w = _src[i];
    if (typeof w === "string" && /^\s*[{｛]\s*$/.test(w)) {
      let j = i + 1; const parts = [w];
      while (j < _src.length && typeof _src[j] === "string" && j - i < 12) { parts.push(_src[j]); if (/[}｝]\s*$/.test(_src[j])) break; j++; }
      if (j < _src.length && /[}｝]\s*$/.test(String(_src[j]))) {
        const joined = parts.join(" "), key = joined.match(/["“”']?\s*(?:emote|sticker|表情(?:包)?)\s*["“”']?\s*[:：]\s*["“”']\s*([^"“”']+?)\s*["“”']/i);
        if (key) { _conv.add(_merged.length); _merged.push("[表情] " + key[1].trim()); i = j; continue; }
        if (JUNK.test(joined)) { i = j; continue; }
      }
    }
    if (typeof w === "string" && /[{}｛｝:：]/.test(w) && JUNK.test(w)) continue;
    _merged.push(w);
  }
  let w0 = _merged.map((w, i) => {
    if (w && typeof w === "object" && !w.voice && typeof w.emote === "string" && w.emote.trim()) { _conv.add(i); return "[表情] " + w.emote.trim(); }
    const mj = typeof w === "string" ? (w.match(JSON_EMOTE) || w.match(PACK_EMOTE)) : null;
    if (mj) _conv.add(i);
    return mj ? "[表情] " + mj[1].trim() : w;
  });
  // 一个表情包都没有：认出来的这几项也发不出图，直接拿掉，别把「[表情] …」当字发出去
  if (!(emotes && emotes.length)) w0 = w0.filter((w, i) => !_conv.has(i));
  const kws = [];
  const EMOTE_SLOT = kw => { kws.push({ kw, sent: false }); return "emoteslot" + (kws.length - 1); };
  if (!(emotes && emotes.length)) return { words: w0, kws };
  words = w0;
  const emoNormMap = new Map(emotes.map(e => [emoteNorm(e.keyword), e.keyword]).filter(x => x[0]));
  // \u300c[\u8868\u60c5] xxx\u300d\u524d\u7f00\u5f62\u6001\uff08\u6a21\u578b\u7167\u6284\u5386\u53f2\u91cc emote \u7684 content \u683c\u5f0f\uff0cv48.73 \u5c0f\u514b\u4eb2\u6d4b\u6293\u5230\uff09\uff1a\u62bd\u51fa xxx \u5f53\u8868\u60c5\u3001\u522b\u5f53\u6587\u5b57
  const TAG_RE = /^\s*[\u3010\[\uff3b]\s*\u8868\u60c5(?:\u5305)?\s*[\u3011\]\uff3d]\s*[:\uff1a]?\s*(.+)$/;
  // 「【emote：小仓鼠举起两个大拇指】」这种把字段名连同括号写进气泡的（她 2026-10-05 转群里截图，
  //   还常被切成两个气泡：「【emote：白色小狗……」「……摸头夸夸】」）。先把没合上的那半拼回去，再认。
  const WRAP_OPEN = /^\s*[\u3010\[\uff3b]\s*(?:emote|sticker|\u8868\u60c5(?:\u5305)?)\s*[:\uff1a]/i;
  const WRAP_RE = /^\s*[\u3010\[\uff3b]\s*(?:emote|sticker|\u8868\u60c5(?:\u5305)?)\s*[:\uff1a]\s*([\s\S]+?)\s*[\u3011\]\uff3d]?\s*$/i;
  const _joined = [];
  for (let wi = 0; wi < words.length; wi++) {
    let cur = String(words[wi] == null ? "" : words[wi]);
    if (WRAP_OPEN.test(cur) && !/[\u3011\]\uff3d]\s*$/.test(cur)) {
      while (wi + 1 < words.length && typeof words[wi + 1] === "string" && !/[\u3011\]\uff3d]\s*$/.test(cur) && cur.length < 60) cur += words[++wi];
    }
    _joined.push(typeof words[wi] === "string" || WRAP_OPEN.test(cur) ? cur : words[wi]);
  }
  words = _joined;
  // 一个气泡里换行写了好几张（「[表情] 老公伤心的流泪\n[表情] 白色小狗委屈哭泣\n…」，群友 2026-10-16 截图）：
  //   下面那几道正则只认【整个气泡】是一个标记，这种多行的一个都认不出，后面按换行切开就成了一串文字气泡。
  //   先按行看：是标记的那几行抽走当表情，剩下的行照旧留在这个气泡里。
  words = words.reduce((acc, w) => {
    if (typeof w !== "string" || w.indexOf("\n") < 0) { acc.push(w); return acc; }
    const keep = [];
    w.split("\n").forEach(ln => {
      const m1 = ln.match(TAG_RE) || ln.match(WRAP_RE);
      if (m1 && m1[1].trim()) { const r0 = keep.join("\n").trim(); if (r0) acc.push(r0); keep.length = 0; acc.push(EMOTE_SLOT(m1[1].trim())); } else keep.push(ln);
    });
    const rest = keep.join("\n").trim();
    if (rest) acc.push(rest);
    return acc;
  }, []);
  // 「我爱听[表情] 老公开心的歪嘴笑」——标记夹在一句话后面（她 2026-10-06 截图）。
  //   前半句照常当文字，标记后面那段当表情关键词；上面那道只认开头，抓不到这种。
  const MID_TAG = /^([\s\S]*?\S)\s*[\u3010\[\uff3b]\s*\u8868\u60c5(?:\u5305)?\s*[\u3011\]\uff3d]\s*[:\uff1a]?\s*(.+)$/;
  words = words.reduce((acc, w) => {
    const mMid = typeof w === "string" ? w.match(MID_TAG) : null;
    if (mMid && mMid[2].trim()) { acc.push(mMid[1].trim()); acc.push(EMOTE_SLOT(mMid[2].trim())); }
    else acc.push(w);
    return acc;
  }, []);
  words = words.map(w => {
    const s = String(w == null ? "" : w);
    if (emoteSlotOf(s) != null) return w;
    const mWrap = typeof w === "string" ? s.match(WRAP_RE) : null;
    if (mWrap && mWrap[1].trim()) return EMOTE_SLOT(mWrap[1].trim());
    const mTag = s.match(TAG_RE);
    if (mTag && mTag[1].trim()) return EMOTE_SLOT(mTag[1].trim());
    const n = emoteNorm(w);
    if (!n) return w;
    if (/^(\u8868\u60c5|\u8868\u60c5\u5305|emoji|sticker|\u56fe\u7247|\u8d34\u56fe|gif)$/.test(n)) return null; // \u7a7a\u8868\u60c5\u6807\u8bb0\uff0c\u4e22
    const hit = emoNormMap.get(n);
    if (hit) return EMOTE_SLOT(hit);
    return w;
  }).filter(w => w != null);
  // 表情旁边紧跟一条「几乎就是这张表情的描述」的字（群友 2026-10-26 截图：发了小狗表情，下一泡是「黄色小狗叉腰冒星星」）：
  //   模型把表情的说明当话写了出来，跟关键词差一两个字所以上面那道没认出来。字里九成以上都是那张表情描述里的字、
  //   又不比描述长出一截的，算漏出来的描述，拿掉；「黄色小狗好可爱」这种夹了自己话的照旧留着
  const _descEcho = (w, kw) => {
    const a = emoteNorm(w), k = emoteNorm(kw);
    if (!a || !k || a.length < 4 || a.length > k.length + 3) return false;
    const pool = Array.from(k); let hitN = 0;
    Array.from(a).forEach(ch => { const j = pool.indexOf(ch); if (j >= 0) { hitN++; pool.splice(j, 1); } });
    return hitN / Array.from(a).length >= 0.85;
  };
  words = words.filter((w, i) => {
    if (typeof w !== "string" || emoteSlotOf(w) != null) return true;
    const near = [words[i - 1], words[i + 1]].map(x => emoteSlotOf(x)).filter(x => x != null);
    return !near.some(si => kws[si] && _descEcho(w, kws[si].kw));
  });
  return { words, kws };
}
//   （她 2026-09-30 截图），语音照旧掉到最后。改成纯字母的 voiceslot0，认的时候前后多了标点空白也认。
const VOICE_SLOT_TOKEN = n => "voiceslot" + n;
const VOICE_SLOT_RE = /^[\s\p{P}\p{S}\uE000-\uF8FF]*voiceslot(\d+)[\s\p{P}\p{S}\uE000-\uF8FF]*$/u;
// 话中间那一行动描（她 2026-11-18「群聊一轮好几个动描，这套能不能搬到单聊」）：word 里那一项 {"act":…} 换成纯字母占位，
//   跟 voiceslot 同一个道理——后面那几道都按字符串处理，发气泡那一圈走到它就地摆一行
const ACT_SLOT_TOKEN = n => "actslot" + n;
const ACT_SLOT_RE = /^[\s\p{P}\p{S}\uE000-\uF8FF]*actslot(\d+)[\s\p{P}\p{S}\uE000-\uF8FF]*$/u;
function actSlotOf(w) { const m = ACT_SLOT_RE.exec(String(w == null ? "" : w)); return m ? Number(m[1]) : null; }
// 单聊一轮最多几行动描（开头那一行算一行）
const ACT_LINES_PER_TURN = 3;
// 单聊那句话：action 是开头那一刻，word 里那一项是说着说着换成的
// 她 2026-11-21「动描也很少触发」：原句只认「手上真换成了另一件事」，几句话里很少换事，于是几乎不写
const ACT_MID_RULE = "【说着说着换了动作】action 那一格是你这一轮开口时的样子。说的过程中你那边有了新的一下——身上、手上、脸上变了——就在 word 数组里那个位置写一项 {\"act\":\"……\"}，写的是你那边看得见的那一下，你的视角；这一项不进状态卡，主语可以省，直接从动作、手上、眼前的东西起笔，不必每项都拿「我」开头；没有就不写。一轮至多两项。";
function voiceSlotOf(w) { const m = VOICE_SLOT_RE.exec(String(w == null ? "" : w)); return m ? Number(m[1]) : null; }
// 把「这条要用语音说」写成一段描述挂在句子前面（她 2026-10-06 截图，Gemini：
//   「【这条语音里的声音带着刚睡醒的沙哑和浓浓的委屈】我刚才都睡着了又被你气醒了」）。
//   认出来就交回 { rest: 要说出口的那句, emo: 从描述里翻出来的情绪 }；认不出就 null。
//   只认描述里提到「语音」、或「声音／嗓音…带着／有点／哑／抖」的——「（小声）晚安」这种照旧是字。
function voiceDescHead(w) {
  const dm = /^\s*[【\[（(]\s*([^】\]）)]{0,60})[】\]）)]\s*/.exec(String(w == null ? "" : w));
  if (!dm || !(/语音/.test(dm[1]) || /(声音|嗓音|嗓子).{0,8}(带着|有点|发|哑|抖)/.test(dm[1]))) return null;
  const rest = String(w).slice(dm[0].length).trim();
  if (!rest) return null;
  const d = dm[1];
  const emo = /委屈|难过|伤心|哭|哽|低落|失落/.test(d) ? "sad" : /生气|火|凶|恼|不耐/.test(d) ? "angry"
    : /笑|开心|高兴|雀跃|轻快/.test(d) ? "happy" : /怕|慌|紧张/.test(d) ? "fearful" : /惊|愣/.test(d) ? "surprised" : "neutral";
  return { rest, emo };
}
// 单聊（markPauseVoice）和群聊每一条都走这一份。模型把 {"voice":"…","emo":"…"} 写成了一串字（她 2026-10-17 截图：语音条下面的字幕就是那一整串）：拆回对象再认
function unwrapVoiceJson(w) {
  // 外壳后面还拖着「| 原文 | 中文」（她 2026-12-14 截图：{"voice":"韩文","emo":"happy"} | 韩文 | 中文）：取外壳里那句，后面拖着的最后一段当译文
  if (typeof w === "string") { const hm = /^\s*[{｛]\s*["“”]\s*(?:voice|语音)\s*["“”]\s*[:：]\s*["“”]([\s\S]*?)["“”]\s*(?:[,，]\s*["“”]\s*emo\s*["“”]\s*[:：]\s*["“”]([^"“”]*)["“”])?\s*[}｝]\s*[|｜]\s*([\s\S]+)$/i.exec(w);
    if (hm) { const v = hm[1].trim(), tail = hm[3].split(/\s*[|｜]\s*/).map(x => x.trim()).filter(Boolean), zh = tail.length ? tail[tail.length - 1] : "";
      const voice = /[|｜]/.test(v) || !zh || zh === v ? v : v + " | " + zh; return hm[2] ? { voice, emo: hm[2] } : { voice }; } }
  if (typeof w !== "string" || !/^\s*[{｛][\s\S]*[}｝]\s*$/.test(w)) return w;
  try { const o = JSON.parse(w.trim().replace(/^｛/, "{").replace(/｝$/, "}")); return o && typeof o === "object" && !Array.isArray(o) ? o : w; } catch (e) {}
  const m = /["“”']\s*(?:voice|语音)\s*["“”']\s*[:：]\s*["“”']([\s\S]*?)["“”']\s*(?:[,，]\s*["“”']\s*emo\s*["“”']\s*[:：]\s*["“”']([^"“”']*)["“”'])?\s*[}｝]\s*$/i.exec(w);
  return m ? (m[2] ? { voice: m[1], emo: m[2] } : { voice: m[1] }) : w;
}
function markPauseVoice(words) {
  // word 里还认两种【明着写的语音】：{"voice":"内容","emo":"…"} 那一项（提示词教的写法），
  //   和「[语音] 内容」这种字面写法。它们各自一条，不跟前后的停顿句合并。
  const raw0 = Array.isArray(words) ? words : [];
  // 语音描述被拆成了两项（她 2026-10-06 截图：「【这条语音声音里全是委屈」「还带着点鼻音】我不管你得补偿我」）：
  //   一项以【开头却没合上、下一项里有】，拼起来正好是 voiceDescHead 认得的那种，就先并成一项
  const raw = [];
  for (let i = 0; i < raw0.length; i++) {
    const a = raw0[i], b = raw0[i + 1];
    if (typeof a === "string" && typeof b === "string" && /^\s*[【\[（(]/.test(a) && !/[】\]）)]/.test(a) && /[】\]）)]/.test(b)) {
      const joined = a.replace(/\s+$/, "") + "，" + b.replace(/^\s+/, "");
      if (voiceDescHead(joined)) { raw.push(joined); i++; continue; }
    }
    raw.push(a);
  }
  // 一串 JSON 被拆碎了落成几泡（她 2026-12-14 截图：单独一泡「,」，下一泡开头挂着「} |」）：头上的「, } ]」和跟着的「|」剥掉，剥完是空的就不要
  const deJunk = w => typeof w !== "string" ? w : w.replace(/^\s*[,，}\]]+\s*(?:[|｜]\s*)?/, "").replace(/\s*[,，{]+\s*$/, "");
  const list = raw.map(deJunk).filter(w => !(typeof w === "string" && !w.trim() && raw.length > 1)).map(unwrapVoiceJson).map(w => (w && typeof w === "object") ? w : String(w == null ? "" : w));
  const out = [], voice = [];
  let run = null;
  const flush = () => { if (run != null) { out.push(VOICE_SLOT_TOKEN(voice.length)); voice.push(run); run = null; } };
  // 标签式写法（她 2026-10-01 截图：「【voice】到底在等谁的消息啊……」「我这火锅都吃不下去了……【/voice】」）：
  //   有的模型往字符串数组里塞不了对象，就自己发明一对开合标签，还常常跨好几项。
  //   【voice】…【/voice】、[voice]…[/voice]、<voice>…</voice>、【语音】…【/语音】都认，跨项的并成一条。
  const OPEN = /^\s*[【\[<]\s*(?:voice|语音)\s*[】\]>]\s*/i, CLOSE = /\s*[【\[<]\s*\/\s*(?:voice|语音)\s*[】\]>]\s*$/i;
  let tag = null;
  const endTag = () => { const t = (tag || []).join(" ").trim(); tag = null; if (t) { out.push(VOICE_SLOT_TOKEN(voice.length)); voice.push(t); } };
  list.forEach((w, idx) => {
    if (typeof w === "string") {
      if (tag) { const closed = CLOSE.test(w); tag.push(w.replace(CLOSE, "").trim()); if (closed) endTag(); return; }
      // 后面没有合上的标签＝「[语音] 内容」那种前缀写法：只算这一项
      if (OPEN.test(w)) { flush(); const rest = w.replace(OPEN, ""); tag = []; const closed = CLOSE.test(rest) || !list.slice(idx + 1).some(x => typeof x === "string" && CLOSE.test(x)); tag.push(rest.replace(CLOSE, "").trim()); if (closed) endTag(); return; }
    }
    // 把「这条要用语音说」写成一段描述挂在前面：认法在 voiceDescHead（单聊、群聊共用）
    if (typeof w === "string") {
      const vd = voiceDescHead(w);
      // 描述后面跟着的又是一整串 {"voice":"…","emo":"…"}（她 2026-12-14 截图：「她笑着说的」下面是半截韩文加「","emo":"happy"}」）：再拆一层
      if (vd) { const r2 = unwrapVoiceJson(vd.rest), inner = r2 && typeof r2 === "object" ? String(r2.voice || r2.t || r2.text || "").trim() : "";
        flush(); out.push(VOICE_SLOT_TOKEN(voice.length)); voice.push(inner ? { t: inner, emo: (r2.emo && String(r2.emo)) || vd.emo } : { t: vd.rest, emo: vd.emo }); return; }
    }
    const vo = (w && typeof w === "object") ? String(w.voice || w.t || w.text || "").trim()
      : (/^\s*[\[【]语音[\]】]\s*[:：]?\s*/.test(w) ? w.replace(/^\s*[\[【]语音[\]】]\s*[:：]?\s*/, "").trim() : null);
    if (vo != null) {
      flush();
      if (vo) { out.push(VOICE_SLOT_TOKEN(voice.length)); voice.push(w && typeof w === "object" && w.emo ? { t: vo, emo: String(w.emo) } : vo); }
      return;
    }
    if (w && typeof w === "object") return;   // 认不出的对象不当字发出去（不然就是一串 [object Object]）
    // 带声音标签的文字句【算语音】（她 2026-10-04 截图：「(clear-throat) 刚被特别提示音震醒…… (sighs) 别生气嘛」
    //   掉成了文字气泡）。跟停顿记号不一样：<#秒#> 是节奏、文字里写多了擦掉就行；
    //   (sighs) 这种是【声音】，只有语音里才教过、也只在语音里出得来声——它出现在哪句，哪句就是要说出口的。
    if (typeof w === "string" && typeof ttsHasSoundTag === "function" && ttsHasSoundTag(w)) {
      flush(); out.push(VOICE_SLOT_TOKEN(voice.length)); voice.push(w.trim()); return;
    }
    // 带 <#秒#> 停顿的文字句【不再猜成语音】（她 2026-09-30 拍板）：现在有 {"voice":…} 这条正经写法了，
    //   文字里的停顿记号只是写多了——擦掉记号，照文字发。
    flush();
    out.push(ttsHasPause(w) ? stripPauseMarks(w) : w);
  });
  flush();
  return { words: out, voice };
}
function pullPauseVoice(words) {
  const list = (Array.isArray(words) ? words : []).map(w => String(w == null ? "" : w));
  const out = [], voice = [];
  let run = null;
  list.forEach(w => {
    if (ttsHasPause(w)) { run = run == null ? w.trim() : run + " " + w.trim(); return; }
    if (run != null) { voice.push(run); run = null; }
    out.push(w);
  });
  if (run != null) voice.push(run);
  return { words: out, voice };
}
// 按台词自动选发音矫正 language_boost（v47.92）：治「日语角色被中文矫正带偏口音」。
// 假名(ひらがな/カタカナ)是日语铁证、中文里不会出现→有假名走 Japanese，谚文走 Korean，纯 ASCII 走 English，其余默认 Chinese
// yueVoice：这把嗓子是不是给说粤语的人用的（档案里常用语言写着粤语）。
//   ⚠️只写着繁体、没有粤语字的那句，只有这种人才按粤语念——群里 2026-10-18：「普通话 char 给我说的粤语」，
//   人设写繁体的普通话角色（台湾腔、古风）被一刀切成了粤语。
// yueOnly：档案里常用语言只写了粤语（没另写普通话/国语）——这个人说的中文句句是粤语，
//   简体写、又没有粤语专用字的那句也按粤语念（群里 2026-11-24「老师粤语语音有时候会说普通话」）
function ttsLangBoost(text, yueVoice, yueOnly) {
  const s = String(text || "");
  if (/[぀-ヿ]/.test(s)) return "Japanese";
  if (/[가-힣]/.test(s)) return "Korean";
  if (s.trim() && !/[一-鿿぀-ヿ가-힣]/.test(s) && /[a-zA-Z]/.test(s)) return "English";
  // 粤语（她 2026-10-11：「语音和气泡听一下播放的还是普通话」）：Chinese 这一档按普通话念。
  //   有粤语专用字、或写的是繁体，就走 MiniMax 的 Chinese,Yue；通篇简体又没有粤语字的仍是普通话。
  // ⚠️普通话里也常见的那几个（唔……、走嘞、咩～、咁）只在说粤语的角色身上算数（群里 2026-10-20：
  //   普通话角色一句「唔……被姐姐握着」整条念成了粤语）
  if (/[嘅咗啲喺嗰冇佢嚟乜嘢噉哋㗎啱揾搵睇畀攰瞓諗谂嚿嗮嘥]/.test(s)
    || (yueVoice && /[唔咁囉嘞咩冚啩喎噃]/.test(s))
    || (yueVoice && typeof toSimplified === "function" && toSimplified(s) !== s)
    || (yueOnly && /[一-鿿]/.test(s))) return "Chinese,Yue";
  return "Chinese";
}
// 取后台便宜池给「日语汉字转假名」这类合成期机械小活用。
// cheap_required 家规(审计二刀):没配便宜池就返回 null 让调用方降级(TTS 读原文),
// 绝不静默回退主池——此前 bg→主池→list[0] 的三连兜底是全 app 最后一处静默漏点。
function ttsHelperProfile() {
  try {
    const stored = JSON.parse(localStorage.getItem("x_api") || "[]");
    const list = window.CredentialVault ? window.CredentialVault.materializeApiProfiles(stored) : stored;
    if (!Array.isArray(list) || !list.length) return null;
    const bgId = JSON.parse(localStorage.getItem("x_bgApi") || "null");
    return list.find(p => p.id === bgId) || null;
  } catch (e) { return null; }
}
// ==== NPC 生成（她 2026-08-25）====
// 她在主角色档案里填一句「要谁」——可以是人设里提到的名字（陆闻），
// 也可以是一个位置（「TA的属下」）——一次调用生成几百字小简介 + 双向关系，
// 然后就能拉进群一起聊。不做单聊、不做心情好感、不进任何后台循环。
// 帮她拟一段关系（她 2026-09-15：「如果我想把他连 b 我得自己写了」）。
// ⚠️两边的人设都要给：B 是谁、干什么的、什么年代、什么脾气，直接决定这两句该写成
//   「同门师兄」还是「打过一次照面的酒肉朋友」。不给 B 的人设，模型只能照名字瞎编。
// ⚠️已有的那段关系也要给：他是 A 的副将，就不该跟 B 素不相识。
// ⚠️必须给出口（施工规则/bans-make-it-dumber.md）：逼它必须写出一段交情，它一定编得出来。
//   可 A 是古代人、B 是现代人这种在她这儿真会发生，那时正确答案是「根本不该认识」。
//   所以掷的是轴不是答案：给判据（有没有理由碰上过），四档任它落。
async function generateRelation(p, a, b, opts) {
  const o = opts || {};
  const cut = (t, n) => String(t || "").replace(/\s+/g, " ").slice(0, n);
  const via = String(o.via || "").trim();   // 已经写好的那段（如「他是 A 的副将」）
  const sys = "你在为一个角色扮演 App 拟【两个人之间的关系】，供用户过目和修改。\n\n"
    + "【甲】" + a.name + "\n" + (a.persona ? "【甲的设定】\n" + cut(a.persona, 1800) + "\n" : "")
    + "\n【乙】" + b.name + "\n" + (b.persona ? "【乙的设定】\n" + cut(b.persona, 1800) + "\n" : "")
    + (String(o.world || "").trim() ? "\n【这个世界（世界书，照它判断两人碰不碰得上）】\n" + cut(o.world, 3000) + "\n" : "")
    + (via ? "\n【已经写好的、不许推翻的】" + cut(via, 300) + "\n" : "")
    + (o.hint ? "\n【用户特别说的】" + cut(o.hint, 200) + "\n" : "")
    + "\n【先答这一个问题】这两个人有没有理由碰上过，怎么碰上的？照两人的设定（时代、地方、"
    + "行当、圈子）和上面已经写好的那段老实判断，答案至少有这几档，落在哪档就写哪档：\n"
    + "· 真有交情（共事、同门、旧友、对头…）；\n"
    + "· 只是从别人嘴里听说过这个名字，没真打过交道；\n"
    + "· 本来就是一块儿的（有共同的人或圈子把他们连着）；\n"
    + "· 时代、世界或处境根本对不上——那就老实说不该认识，别硬造。\n"
    + "⚠️宁可写「不认识」，也不要为了交差编一段穿越关系。\n"
    + (o.withMe
      // 一头就是她（群友 2026-12-08「我和角色有让 AI 写但是点不动」）：写的是他俩【现在】走到哪一步，照下面那份近况，不照初见
      ? "⚠️这一对里有一方就是用户本人（" + o.withMe + "）。他们当然认识，写的是【现在】这段关系走到了哪一步——照下面【他们现在】那份近况来，别写成刚认识时的样子，也别往前多走一步。\n"
        + (String(o.now || "").trim() ? "\n【他们现在】\n" + cut(o.now, 2500) + "\n" : "")
      : "⚠️这两句只写【他们俩之间】：不许提到玩家/用户本人，也不许写谁和用户是什么关系"
        + "（那是各自的私事，写进这儿就等于当众拆穿）。\n")
    + "\n【怎么写】label 是【两边共用的那一行标签】，4~8 字（例：「旧同学」「老搭档」「只闻其名」"
    + "「素不相识」）；aToB / bToA 是各自那头的说法，每句 25 字以内，第三人称平着说"
    + "（例：「共事八年的老搭档，什么都交给他」）。别写小作文、别加评价。\n"
    + "\n【输出】只输出 JSON，不要代码块：\n"
    + '{"known":true或false（两人是否真认识）,"label":"两边共用的一行标签","aToB":"甲眼里乙是谁，一句","bToA":"乙眼里甲是谁，一句","why":"你判断的依据，一句，给用户看"}';
  const raw = await callAI(p, sys, [{ role: "user", content: "拟这两个人的关系。" }], { timeout: 90000, logFrom: "生成关系" });
  const d = parseJSONLoose(raw);
  if (!d || (!d.label && !d.aToB && !d.bToA)) throw new Error("模型没按格式返回（它回的是：" + String(raw || "").replace(/\s+/g, " ").slice(0, 120) + "）");
  return {
    known: d.known !== false,
    label: String(d.label || "").trim().slice(0, 20),
    aToB: String(d.aToB || "").trim().slice(0, 60),
    bToA: String(d.bToA || "").trim().slice(0, 60),
    why: String(d.why || "").trim().slice(0, 120)
  };
}
if (typeof window !== "undefined") window.generateRelation = generateRelation;

// 她自己身边的人也能起一份草稿（群友许愿、她 2026-10-21「做吧」）。原来这一类一律手写——
//   她 2026-09-20 说过「给我自己的 npc 就让我自己写就行了」，现在改成：给一份草稿，填进框里由她改完再存，不直接建人。
//   只写这个人和「我」之间的事；跟哪个角色什么关系、感情线，一个字不碰（那是她的事）。
async function generateMyNpc(p, me, ask, rel, takenNames) {
  const meName = (me && me.name) || "用户";
  const persona = String((me && me.persona) || "").replace(/\s+/g, " ").slice(0, 3000);
  const taken = (takenNames || []).filter(Boolean);
  const sys = "你在为一个角色扮演 App 补一位【用户身边的人】。这个人只会出现在群聊里。\n\n"
    + "【用户】" + meName + "\n" + (persona ? "【用户的人设】\n" + persona + "\n" : "")
    + "\n【要生成谁】用户填的是：「" + String(ask || "").trim() + "」" + (String(rel || "").trim() ? "，跟用户的关系：「" + String(rel).trim() + "」" : "") + "。\n"
    + "· 用户的人设里已经提到过这个人，就照人设里的信息补完整，不改写写死的事；没提到过，就为这个位置造一个具体的人，时代、世界、称谓跟着用户的人设走。\n"
    + (taken.length ? "· 已经有这几位了，名字和身份别重复：" + taken.join("、") + "。\n" : "")
    + "· brief 写 300~500 字，第二人称写给这个人本人看（「你是…」）：做什么的、性格、说话什么调子、和" + meName + "怎么认识、平时怎么相处。给TA一两个只属于TA的习惯或在意的事，别写成履历。\n"
    + "· ⚠️只写TA和" + meName + "之间的事。" + meName + "跟别的什么人是什么关系、有没有感情线，一个字都别写；也别给这个人安排和谁的感情线。\n"
    + "\n【输出】只输出 JSON，不要代码块：{\"name\":\"名字（用户给了名字就用用户给的）\",\"brief\":\"300~500字的第二人称简介\"}";
  const raw = await callAI(p, sys, [{ role: "user", content: "写这个人。" }], { timeout: 90000, logFrom: "生成我的配角" });
  const d = parseJSONLoose(raw);
  if (!d || !d.name || !d.brief) throw new Error("模型没按格式返回（它回的是：" + String(raw || "").replace(/\s+/g, " ").slice(0, 120) + "）");
  return { name: String(d.name).trim().slice(0, 24), brief: String(d.brief).trim().slice(0, 4000) };
}
if (typeof window !== "undefined") window.generateMyNpc = generateMyNpc;

// ⚠️这一枪只管【角色身边的人】。她自己身边的人（闺蜜、同事）由她手写，不走这儿——
//   她 2026-09-20：「给我自己的 npc 就让我自己写就行了，不用生成」。
// 一次生成几位（群友 2026-10-26「一次只能生成一个」）：说明跟一位的是同一份，只是要的人数和输出的形状不同；
//   n<=1 照旧走一位的那条，返回一个人；n>1 返回一组，几位之间名字、身份都不重
// 一次最多生成几位（她 2026-12-17「不能一次多生几个吗，一个反正也没很多字」）：原来 5，放到 10；两处挑数量的那排都照这个
const NPC_GEN_MAX = 10, NPC_GEN_PICKS = [1, 2, 3, 5, 8, 10];
async function generateNpcs(p, hostChar, ask, takenNames, n, world) {
  const k = Math.max(1, Math.min(NPC_GEN_MAX, Math.round(Number(n) || 1)));
  if (k === 1) return [await generateNpc(p, hostChar, ask, takenNames, world)];
  const sys = npcSysOf(hostChar, ask, takenNames, k, world);
  const raw = await callAI(p, sys, [{ role: "user", content: "生成这 " + k + " 位配角。" }], { timeout: 120000, logFrom: "生成配角" });
  const d = parseJSONLoose(raw);
  const arr = Array.isArray(d) ? d : d && Array.isArray(d.npcs) ? d.npcs : [];
  const out = arr.filter(x => x && x.name && x.brief).slice(0, k).map(x => ({
    name: String(x.name).trim().slice(0, 24), brief: String(x.brief).trim().slice(0, 1500),
    relFromHost: String(x.relFromHost || "").trim().slice(0, 60), relToHost: String(x.relToHost || "").trim().slice(0, 60), gender: npcGenderOf(x.gender) }));
  if (!out.length) throw new Error("模型没按格式返回（它回的是：" + String(raw || "").replace(/\s+/g, " ").slice(0, 120) + "）");
  return out;
}
// 配角的性别栏（她 2026-10-26：单独一栏、不混在简介里）：只认 他／她／TA，别的一律当 TA
function npcGenderOf(v) { const g = String(v == null ? "" : v).trim(); return g === "他" || g === "她" ? g : "TA"; }
function npcSysOf(hostChar, ask, takenNames, n, world) {
  const worldTxt = String(world || "").replace(/\s+/g, " ").trim().slice(0, 3000);   // 世界书（群友 2026-10-26 许愿：关系不读世界书）
  const k = Math.max(1, Number(n) || 1);
  const host = (hostChar && hostChar.name) || "这个角色";
  const persona = String((hostChar && hostChar.persona) || "").replace(/\s+/g, " ").slice(0, 4000);
  const taken = (takenNames || []).filter(Boolean);
  const askTxt = String(ask || "").trim();
  return "你在为一个角色扮演 App 补" + (k > 1 ? " " + k + " 位" : "一位") + "【配角】。配角只会出现在群聊里，不会单独出场。\n\n"
    + "【主角色】" + host + "\n" + (persona ? "【主角色的人设】\n" + persona + "\n" : "")
    + (worldTxt ? "\n【这个世界（世界书）】\n" + worldTxt + "\n配角也活在这个世界里，时代、地方、势力、称谓照它来。\n" : "")
    + "\n【要生成谁】" + (askTxt ? "用户填的是：「" + askTxt + "」。" : "用户没写，照主角色的人设挑" + (k > 1 ? "几位" : "一位") + "他身边最该有的人。") + "\n"
    + "· 如果这是【人设里已经提到过的人】，就按人设里已有的信息把TA补完整，绝不改写人设里已经写死的事。\n"
    + "· 如果这是一个【位置或身份】（如「TA的属下」「她的师姐」），就为这个位置造一个具体的人，起一个和主角色同一个时代、同一个世界的名字。\n"
    + (k > 1 ? "· 这次要 " + k + " 位，彼此是不同的人：名字、身份、性子、说话的调子都要分得开；用户写了几个人名或身份就照着一个个对上，写的是一类人（如「他的几个兄弟」）就在这一类里给出各不相同的几位。\n" : "")
    + (taken.length ? "· 已经有这几位了，名字和身份都别重复：" + taken.join("、") + "。\n" : "")
    // 几位一起写时（她 2026-10-26「这几个 npc 为啥不是单独写是谁的」）：每一位都要各写各的那两句关系——
    //   主角色眼里这个人是谁、这个人眼里主角色是谁。一起写容易偷懒成一句通用的、或者后几位干脆空着
    + "· gender 单独一栏，填这个人的称呼代词：男的填「他」，女的填「她」，不确定或不分的填「TA」；跟简介里写的对得上。\n"
    + (k > 1 ? "· 每一位都要单独写清TA跟主角色是什么关系：relFromHost、relToHost 两句各位各写各的，照这个人自己的身份和来历写，不许几位共用一句、不许空着。\n" : "")
    + "\n【怎么写】\n"
    + "· brief 写 300~500 字，第二人称写给这位配角本人看（「你是…」）：TA是谁、做什么的、和主角色怎么认识的、性格什么样、说话什么调子、此刻大概在忙什么。\n"
    + "· 要具体到能照着演：给TA一两个只属于TA的习惯、口头禅或在意的事，别写成「忠心耿耿、办事得力」这种履历。\n"
    + "· 世界观、时代、称谓一律跟着主角色走：主角色是古代人，配角就不能有手机；主角色是现代人，配角就别说「属下」。\n"
    + "· ⚠️TA不认识用户，也不知道用户和主角色是什么关系——绝不许在简介里写任何关于用户的事。\n"
    + "· ⚠️不许给TA安排和用户的感情线、不许写TA暗恋谁、不许写TA和主角色的暧昧。TA就是个配角。\n"
    + "\n【输出】只输出 JSON，不要代码块：\n"
    // 格式里不放内容示范（施工规则/prompt-no-content-samples.md）：原来两格各挂一句「如：我的副将，跟了我八年」，配角全成了副将；
    //   公共版一直靠出炉补丁拿掉，2026-10-26 搬回源码。几位时摆出每一位一个对象，各自带那两句关系
    + (k > 1
      ? '{"npcs":[' + Array.from({ length: k }, (_, q) => '{"name":"第' + (q + 1) + '位的名字","brief":"第' + (q + 1) + '位的 300~500 字第二人称简介","relFromHost":"主角色眼里第' + (q + 1) + '位是谁，一句话","relToHost":"第' + (q + 1) + '位眼里主角色是谁，一句话","gender":"他、她或TA"}').join(",") + ']}'
      : '{"name":"这位配角的名字（用户给了名字就用用户给的）","brief":"300~500字的第二人称简介","relFromHost":"主角色眼里这个人是谁，一句话","relToHost":"这个人眼里主角色是谁，一句话","gender":"他、她或TA"}');
}
async function generateNpc(p, hostChar, ask, takenNames, world) {
  const sys = npcSysOf(hostChar, ask, takenNames, 1, world);   // 说明只有一份（npcSysOf），一位和几位共用
  const raw = await callAI(p, sys, [{ role: "user", content: "生成这位配角。" }], { timeout: 90000, logFrom: "生成配角" });   // 施工规则/max-tokens-floor.md
  let d = parseJSONLoose(raw);
  // 兜底（群友 2026-10-03 一直掉格式：回的是 {"name":"裴鸣玉","brief":"你是……——正文里夹了没转义的英文引号，或者被截断）：
  //   按字段名把几段字硬抠出来；brief 取到下一个字段名或结尾为止
  if (!d || !d.name || !d.brief) {
    const t = String(raw || "");
    const grab = (k, next) => {
      const m = t.match(new RegExp('"' + k + '"\\s*:\\s*"')); if (!m) return "";
      let rest = t.slice(m.index + m[0].length);
      const stop = next.map(n => rest.search(new RegExp('"\\s*,\\s*"' + n + '"'))).filter(i => i >= 0);
      rest = stop.length ? rest.slice(0, Math.min.apply(null, stop)) : rest.replace(/"\s*}\s*$/, "");
      return rest.replace(/\\n/g, "\n").replace(/\\"/g, '"').trim();
    };
    const fb = { name: grab("name", ["brief"]), brief: grab("brief", ["relFromHost", "relToHost"]), relFromHost: grab("relFromHost", ["relToHost"]), relToHost: grab("relToHost", []) };
    if (fb.name && fb.brief.length > 20) d = fb;
  }
  if (!d || !d.name || !d.brief) throw new Error("模型没按格式返回（它回的是：" + String(raw || "").replace(/\s+/g, " ").slice(0, 120) + "）");
  return {
    name: String(d.name).trim().slice(0, 24),
    brief: String(d.brief).trim().slice(0, 1500),
    relFromHost: String(d.relFromHost || "").trim().slice(0, 60),
    relToHost: String(d.relToHost || "").trim().slice(0, 60),
    gender: npcGenderOf(d.gender)
  };
}

// ==== 外语气泡按需翻译（她 2026-08-25：角色发了别的语言，点一下像语音那样把气泡撑开显示中文）====
// 设计三条：
// ① 判定必须【保守】——宁可漏，不可把中文消息误判成外语，那样每条底下都挂个「译」很吵。
//    「装睡还非要回一句Over」这种夹一个英文词的，绝不算。
// ② 点了才调 API（她按次计费），一条一条来，绝不预翻。
// ③ 译文按【原文】缓存：同一句话在别处再出现就免费，重开 App 也还在。
function _transStrip(text) {
  return String(text || "")
    .replace(/https?:\/\/\S+/g, " ")                    // 链接不算外语
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, " ") // 表情不算
    .replace(/[\s\d]+/g, " ");
}
// 颜文字（她 2026-10-02：「(っ˘з(˘⌣˘ )」里的「っ」被认成日文挂了译键）：
//   括号里一个汉字都没有、又不长的那一段当成表情扔掉；嵌套的一层层剥，没合上的尾巴也扔
// 括号外面挂着的手（她 2026-10-26：「(っ˘︶˘)っ」括号剥了，后面那只「っ」还在，照样认成日文）：
//   单独一个假名、两边都不挨着字的，是颜文字的胳膊，不是日文。真日文的假名总挨着别的字（今夜も残業）
function _transStripKaomoji(t) {
  return String(_transStripKaoParens(t)).replace(/(^|[^぀-ヿ一-鿿])[぀-ヿ](?=$|[^぀-ヿ一-鿿])/g, "$1 ");
}
function _transStripKaoParens(t) {
  let s = String(t || ""), prev;
  do { prev = s; s = s.replace(/[(（][^()（）\u4e00-\u9fff]{0,24}[)）]/g, " "); } while (s !== prev);
  return s.replace(/[(（][^()（）\u4e00-\u9fff]{0,24}$/g, " ");
}
// 返回 "" 表示不用翻；否则返回中文语种名，直接拿去当标签
// 拉丁字母写的是哪一种（她 2026-10-30：「C'est pas moi」一个带符号的字母都没有，被标成「译自英文」，送去翻译也按英文翻）。
//   原来只看「全是 ASCII 就是英文」；现在数几种语言各自最常见的小词和专用字母，谁多算谁，认不准就交给翻译那边自己认（外语＝auto）
const LATIN_LANG_HINTS = [
  ["英文", /\b(the|you|your|i|is|are|and|it|to|not|what|this|that|my|me|of|in|do|don't|i'm|it's|can|have|was|be|get|some|good|go|we|just|so|for|on|with|at|yes|love|know|like|want|will|night|rest|please|sorry|how|why|okay)\b/gi, null],
  ["法文", /\b(c'est|n'est|je|j'ai|tu|vous|nous|pas|moi|toi|oui|merci|très|avec|pour|est|une|les|des|du|qu'|mais|ça|le|la|et|il|elle)\b/gi, /[àâçèêëîïôûùœ]/gi],
  ["西班牙文", /\b(el|los|las|que|no|sí|por|para|pero|muy|estoy|eres|gracias|hola|yo|es|una|está|qué|como)\b/gi, /[ñ¿¡áíóú]/gi],
  ["德文", /\b(ich|nicht|und|das|ist|du|der|die|sie|wir|ein|eine|mit|auf|was|bin|bist|nein|ja|danke)\b/gi, /[äöüß]/gi],
  ["意大利文", /\b(non|sono|che|ciao|grazie|perché|questo|io|sei|è|il|della|anche|molto|cosa|bene)\b/gi, /[àèìòù]/gi]
];
function latinLang(t) {
  const score = LATIN_LANG_HINTS.map(([zh, words, marks]) => [zh, (String(t).match(words) || []).length + (marks ? (String(t).match(marks) || []).length * 2 : 0)]).sort((a, b) => b[1] - a[1]);
  return score[0][1] > 0 && score[0][1] > score[1][1] ? score[0][0] : "外语";
}
function translatableLang(text) {
  // 设置里一键关掉（她 2026-10-02）
  try { if (typeof localStorage !== "undefined" && localStorage.getItem("x_noTranslate") === "1") return ""; } catch (e) {}
  const t = _transStripKaomoji(_transStrip(text));
  if (!t.trim()) return "";
  const count = re => (t.match(re) || []).length;
  const han    = count(/[\u4e00-\u9fff]/g);
  const kana   = count(/[\u3040-\u30ff]/g);
  // ⚠️谚文只数【成字的音节】（가-힣）。单个字母 ㅅㅠㅋ 这类是拿来拼颜文字的（她 2026-10-05：
  //   「ㄑ ˃ ᐞ ˂ ჴ」被认成韩文），真韩文句子不可能一个音节都没有。
  const hangul = count(/[\uac00-\ud7af]/g);
  const cyr    = count(/[\u0400-\u04ff]/g);
  const latin  = count(/[A-Za-z\u00c0-\u024f]/g);
  // 假名和谚文是【决定性】的：中文里不会出现，见到一个就是日文/韩文，哪怕句中还有汉字。
  // v56.54 从 ≥2 放到 ≥1：「明日は雨か」只有两个假名还行，可「今夜も残業」这种
  // 汉字为主的句子会被漏掉——而那正是她最需要翻的一类。
  // 一大段中文里夹了几个假名／谚文（她 2026-12-16 周刊截图：中文问题里写了「Sanok」「팬싸」、引了一句韩语，整段被当成韩文送去翻，回来一串胡话）：
  //   汉字够多、外文只占一小撮，就是中文——她读得懂，不挂译键。真的日文假名占比远高于这个，真的韩文谚文比汉字多
  if (han >= 15 && kana + hangul > 0 && kana < han * 0.15 && hangul < han * 0.35) return "";
  if (kana >= 1) return "日文";
  if (hangul >= 1) return "韩文";
  if (cyr >= 2) return "俄文";
  // 拉丁字母仍要求【一个汉字都没有】——「这个 deadline 我 handle 不了」她自己读得懂，
  // 挂个译键只是碍眼。但长度从 8 放到 6：Bonjour(7)、Merci beaucoup 都该给，
  // OK(2)/Over(4)/Sorry(5) 仍然不给。
  if (han === 0 && latin >= 6) return latinLang(t);
  // 粤语（她 2026-10-10 截图：心声整段粤语，没有译键）：全是汉字，上面哪一条都认不出。
  //   靠粤语专用字认——嘅咗唔啲佢瞓这些普通话里不会出现，见到两个就是粤语（一个怕是人名、引用）。
  //   短句（二十个字以内）只有一个也算，但还得写着繁体字（她 2026-10-10：「仲有一節就忍下佢」只有一个佢，被标成「外语」；
  //   「他叫阿佢」这种名字里沾一个字、通篇简体的照旧不算）。
  { const _yue = count(/[嘅咗唔啲喺嗰冇佢嚟咁乜嘢噉哋囉㗎嘞啱揾搵睇畀咩攰瞓諗谂嚿冚啩喎嗮噃嘥]/g);
    const _trad = typeof toSimplified === "function" && toSimplified(t) !== t;
    // 简体粤语短句一个字也算（她 2026-11-07 截图：「我要瞓啦」「记低咗」一整轮没有译键）：只认普通话里
    //   几乎碰不到的那几个，外加夹在两个汉字中间的「唔」（「睁唔开」；句首「唔，」是普通话的嗯）和「点解」
    const _strong = count((globalThis.reLB || RegExp)(String.raw`[咗瞓嘅啲喺冇嚟嘢哋囉㗎攰諗谂冚嗮噃嘥睇畀]|点解|點解|(?<=[\u4e00-\u9fff])唔(?=[\u4e00-\u9fff])`, "g"));
    if (_yue >= 2 || (_strong >= 1 && t.replace(/\s/g, "").length <= 30) || (_yue >= 1 && _trad && t.replace(/\s/g, "").length <= 20)) return "粤语"; }
  return "";
}
// 长文（思考链）用的判定（群里 2026-10-08「英文 cot 木有显示翻译按钮，就出现过一次」）：
//   气泡那份要求【一个汉字都没有】，可英文思考链几乎每段都会夹着角色名、要说的那句中文台词——
//   于是只有偶尔一段恰好没引中文的才有译键。长文按比例算：拉丁字母明显压过汉字，就是一段外文在思考。
function translatableLangLong(text) {
  const base = translatableLang(text);
  if (base) return base;
  try { if (typeof localStorage !== "undefined" && localStorage.getItem("x_noTranslate") === "1") return ""; } catch (e) {}
  const t = String(text == null ? "" : text);
  const han = (t.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = (t.match(/[A-Za-z\u00c0-\u024f]/g) || []).length;
  return latin >= 40 && latin > han * 3 ? "英文" : "";
}
// iOS 刘海（v56.63）：状态栏那一条归各个界面的顶栏自己吃——顶栏和状态栏是同一个
// 元素、同一层底色/毛玻璃，中间没有交界，也就没有缝。
// v56.61 试过「根节点垫一条空带、把它涂成顶栏的颜色」：不行。两个元素各挂一层
// backdrop-filter，各自采样、各自在边缘钳位，交界处必然留一道亮线——那就是她看见的白带。
// 做法：消息区 absolute inset-0 铺满整屏、顶栏 absolute top:0 浮在上面自己吃掉刘海，
// 全程没有那条空带。
// ⚠️主屏是唯一的例外，仍旧留着根节点那条空带：它和 Home 的 height:100vh 是配好的一对，
//   动了就散架（v56.58 亲测，见 施工规则/home-screen-layout.md）。
function safeTop(px) { return "calc(env(safe-area-inset-top, 0px) + " + (Number(px) || 0) + "px)"; }
// 底部输入栏的下内边距。她 2026-08-28：「线下的输入框比线上高一截」——
// 三条输入栏的高度本来只差这一个值：线上吃 0.4 条安全区，单聊线下吃【满】一条再加 4px
// （iPhone 上 34px 的安全区，两者差二十多像素），群线下是 0.4 条加 4px。
// 别的都一样（px-3 py-2.5、输入框 px-4 py-2.5、按钮 40×40），所以统一成一个常量，
// 免得以后又各自漂走。⚠️主屏那条空带不归这里管，见 施工规则/home-screen-layout.md。
// 「输入栏往上抬」（群里有人报 2026-10-08：「太底下了有时候会点不到」）：设置 → 外观与壁纸 那根拉条写 --composer-lift。
//   全 App 四十几个输入栏都吃这一个常量，所以只在这儿加一项，处处跟着抬。
const COMPOSER_PAD_BOTTOM = "calc(env(safe-area-inset-bottom) * 0.4 + var(--composer-lift, 0px))";
// 「自动适配底边」开关（她 2026-10-08：「没办法做适配她手机本身吗」→「搞个开关吧」）：
//   不少安卓手机在浏览器里打开时，底部手势条／工具栏挡了一截，却报给网页 safe-area = 0，
//   网页自己算不出来。开着时遇到「安卓 + 报 0」就自动多抬 COMPOSER_AUTO_LIFT，跟手动拉条的数加在一起。
const COMPOSER_AUTO_LIFT = 12;
let _composerManual = 0, _composerAuto = true;
function composerNeedsAuto() {
  try {
    if (!/Android/i.test(navigator.userAgent || "")) return false;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;visibility:hidden;padding-bottom:env(safe-area-inset-bottom);";
    document.body.appendChild(probe);
    const pad = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
    probe.remove();
    return pad === 0;
  } catch (e) { return false; }
}
function applyComposerLift() {
  const n = _composerManual + (_composerAuto && composerNeedsAuto() ? COMPOSER_AUTO_LIFT : 0);
  try { document.documentElement.style.setProperty("--composer-lift", n + "px"); } catch (e) {}
}
function setComposerLift(px) {
  _composerManual = Math.max(0, Math.min(80, Math.round(Number(px) || 0)));
  applyComposerLift();
  return _composerManual;
}
function setComposerAuto(on) { _composerAuto = on !== false; applyComposerLift(); return _composerAuto; }
// 「跟着地址栏走」开关（她 2026-12-24，群友的安卓浏览器里整页上下跳）：
//   根节点默认 100vh＝large viewport，按地址栏【收起后】的高度算，所以浏览器里页面比看得见的区域高一截，
//   手指一滑浏览器就把整页顶上去——看着就是整页在跳。开着时换成 100dvh，页面始终贴着可视区。
//   ⚠️只在浏览器里生效：装成桌面应用时 CSS 那条媒体查询不匹配，100vh 原样保留
//   （dvh 只撑到 WebKit 可视区，iOS 装成桌面应用会露白边，见 施工规则/home-screen-layout.md）。
//   类名写在 <html> 上，真正的高度规则只有 index.html 里那一处（施工规则/one-public-mechanism.md）。
const VIEWPORT_FOLLOW_CLASS = "vp-follow";
function setViewportFollow(on) {
  const v = on === true;
  try { document.documentElement.classList.toggle(VIEWPORT_FOLLOW_CLASS, v); } catch (e) {}
  return v;
}
// 每轮再提醒一次（v56.77）：一条规则只在系统提示里声明一次，模型隔几轮就忘。
// 做法：翻译规则发两遍：系统里一段硬性规则，每轮末尾再补一句短的。
// 短句只负责【提醒】，格式和边界仍以上面那段 bilingualRule 为准，别在这儿重写一遍。
function bilingualTurnHint(who) {
  const w = who ? "\u300c" + who + "\u300d" : "\u4f60";
  return "\u3010\u672c\u8f6e\u00b7\u53cc\u8bed\u3011" + w + "\u8fd9\u4e00\u8f6e\u91cc\u51e1\u662f\u3010\u4e0d\u662f\u4e2d\u6587\u3011\u7684\u90a3\u51e0\u6761\uff0c\u3010\u6bcf\u4e00\u6761\u90fd\u8981\u3011\u5199\u6210\u300c\u539f\u6587 | \u4e2d\u6587\u300d\uff0c\u4e00\u6761\u4e0d\u843d\uff0c\u522b\u53ea\u7ed9\u7b2c\u4e00\u6761\uff1b\u8bf4\u4e2d\u6587\u7684\u90a3\u4e9b\u6761\u4e00\u6839\u7ad6\u7ebf\u90fd\u522b\u52a0\u3002右边写简体普通话。";
}
// 双语（v56.56，她 2026-08-26 的主意）：与其事后拿免费接口去翻——那东西把
// 「傘さすか迷うレベルで湿気すごい」翻成「您可能会迷失在雨伞中」——不如让模型
// 生成的时候顺手带出来。它知道上下文、知道这个人怎么说话，译得根本不是一个水平；
// 而且她按次计费，多这几十个 token 一分钱不多花。
// 约定：那一条气泡写成「原文 | 中文」。用竖线是因为它几乎不会出现在正常聊天里。
// 守卫从严——宁可当成普通一句放过去，也不能把带竖线的正常消息劈成两半：
//   ① 有且只有一根竖线；② 两边都非空；③ 右边必须有汉字；④ 两边不能一模一样。
//   ⑤ 左边必须【看得出是外语】——有假名/谚文/西里尔/拉丁字母都行，
//      唯独「有汉字、又一个外文字符都没有」的那种是正常中文，不许劈：
//      「价格 3|5 元」是她随手打的一句话，不是双语。
// hanLang：这个人平时说的是粤语、上海话这类【本来就用汉字写】的话（她 2026-10-10 截图：
//   粤语那几条「早啲休息 | 早點休息」整条原样挂在气泡里——左边一个外文字母都没有，被第⑤条当成普通中文放过去了）。
//   这种人开着双语时左边全是汉字也算原文；不知道是谁说的，就再认一遍粤语专用字兜底。
const HAN_LANG_RE = /粤|粵|广东|廣東|cantonese|上海|吴语|吳語|闽南|閩南|台语|台語|客家|潮汕|文言/i;
function hanLangOf(c) { return HAN_LANG_RE.test(String((c && c.lang) || "")); }
// 主语言设成粤语这类的角色：TA 发的每一句带汉字的都给「译」（她 2026-11-07「开了粤语作为主语言就应该给」），
//   不再一句句猜像不像粤语——「仲要陪你数星星」单看认不出，可说这话的人说的就是粤语
function hanLangHintOf(c) { if (!hanLangOf(c)) return ""; return /粤|粵|广东|廣東|cantonese/i.test(String(c.lang)) ? "粤语" : "外语"; }
// 粤语这类角色漏了竖线时，这一泡该不该补中译（她 2026-10-11：「还是有时候不能出翻译」）：
//   translatableLang 要两个粤语专用字才认，可「換就換，洗完澡…」一个都没有、只有繁体——对这种角色，
//   有繁体或有一个粤语字就够了；通篇简体又没有粤语字的，才是TA在说普通话。
function hanLineLang(text) {
  const t = String(text == null ? "" : text);
  const base = typeof translatableLang === "function" ? translatableLang(t) : "";
  if (base) return base;
  if (!/[\u4e00-\u9fff]/.test(t)) return "";
  if (/[嘅咗唔啲喺嗰冇佢嚟咁乜嘢噉哋囉㗎嘞啱揾搵睇畀咩攰瞓諗谂嚿冚啩喎嗮噃嘥]/.test(t)) return "粤语";
  if (typeof toSimplified === "function" && toSimplified(t) !== t) return "粤语";
  return "";
}
// 中译写在句尾的【】里（她 2026-10-17 转群里粤语截图：「睇就睇，邊個怕你睇【看就看，谁怕你看】」）：
//   人设里自己约好这么写的，跟竖线是一回事。只认【】、不认（）——（）多半是动作、语气，劈错了比不劈难看。
//   左边要看得出是外语／粤语（繁体、粤语字都算），括号里要是简体普通话，「【表情】」这类发东西的标记不算。
const BI_MARK_RE = /^(表情|图片|照片|语音|贴纸|转账|红包|位置|链接|视频|文件)/;
function bracketBilingual(text) {
  const t = String(text == null ? "" : text);
  if (t.indexOf("|") >= 0) return null;
  const m = t.match(/^([\s\S]*?\S)\s*【([^【】]+)】\s*$/);
  if (!m) return null;
  const orig = m[1].trim(), zh = m[2].trim();
  if (!orig || !zh || orig === zh || BI_MARK_RE.test(zh)) return null;
  if (!/[\u4e00-\u9fff]/.test(zh) || /[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]/.test(zh)) return null;
  if (/[嘅咗唔啲喺嗰冇佢嚟咁乜嘢噉哋囉㗎嘞啱揾搵睇畀咩攰瞓諗谂嚿冚啩喎嗮噃嘥]/.test(zh)) return null;
  const foreign = /[\u3040-\u30ff\uac00-\ud7af\u1100-\u11ff\u3130-\u318f\u0400-\u04ffA-Za-z\u00c0-\u024f]/.test(orig);
  if (!foreign && !hanLineLang(orig)) return null;
  return { text: orig, zh: zh };
}
// 账号的关注、粉丝数照他这个人（群友 2026-10-31：大明星关注 38、粉丝 1000 多——查手机、论坛都是）：
//   原来提示词叫模型把粉丝往少里写，格式示范还摆着 12、37、1234 这种小数，模型照着抄。改成照身份给出口，示范只写说明。
//   查手机（phone.js）和论坛资料（app.js）共用这一句。
const ACCOUNT_SCALE_RULE = "关注、粉丝这几个数照他这个人在这个平台上是谁来定：这是他公开的大号，就照他的名气来——有名的人粉丝成万上百万、自己关注的反倒不多；这是他只给自己看的小号，数字就小，名字、签名里看得出是小号；普通人就是普通人的数。数字可以写成「12.3万」这种。";
// 「12.3万」「1.2w」「3k」「1,234」→ 数字；认不出就 NaN
function accountCount(x) {
  if (typeof x === "number") return x;
  const m = String(x == null ? "" : x).replace(/[,，\s]/g, "").match(/^(\d+(?:\.\d+)?)(万|w|W|千|k|K|亿)?/);
  if (!m) return NaN;
  const mul = { 万: 1e4, w: 1e4, W: 1e4, 千: 1e3, k: 1e3, K: 1e3, 亿: 1e8 }[m[2]] || 1;
  return Math.round(parseFloat(m[1]) * mul);
}
// 表情标记写进了中译那半句（群友 2026-11-29 截图：粤语那句干干净净，「| 这次真的分开两下按，bb你再看看[表情] 奴才知错了~」——
//   译文是另存的字幕、不进认表情那一步，表情就成了译文里的两个字，图一张都没发）。
//   劈完把译文里的「[表情] 关键词」摘出来放进 emote：拆泡那两处（单聊、群聊）把它当原文后面单独一泡，照常被认成表情发出去，译文只留说的话。原文里已经有的就不再摘
function splitBilingual(text, hanLang) {
  const BI_EMOTE_RE = /\s*[\u3010\[\uff3b]\s*\u8868\u60c5(?:\u5305)?\s*[\u3011\]\uff3d]\s*[:\uff1a]?\s*([\s\S]*)$/;
  function liftBilingualEmote(r) {
    if (!r || typeof r.zh !== "string") return r;
    const m = BI_EMOTE_RE.exec(r.zh); if (!m) return r;
    const kw = m[1].trim(), zh = r.zh.slice(0, m.index).trim();
    const hasTag = BI_EMOTE_RE.test(String(r.text || ""));
    return Object.assign({}, r, { zh: zh, emote: hasTag || !kw ? "" : "[表情] " + kw.split("\n")[0].trim() });
  }
  return liftBilingualEmote(splitBilingualRaw(text, hanLang));
  function splitBilingualRaw(text, hanLang) {
  // 全角竖线也是那根竖线（群友 2026-11-03：「加竖线为啥没被识别成翻译」——全角 ｜ 没认）。下面 joinBilingualLines 同一句
  // 句尾多写一根、或者两根连着写（她 2026-12-22 截图：「英文 | 中文 |」原样摆进气泡）：空的那截不算一段。
  //   只收尾巴和连着的，打头那根不动——那是另起一行的中译，归 joinBilingualLines
  const t = String(text == null ? "" : text).replace(/[｜│︱┃]/g, "|").replace(/([^|\s]\s*)\|(?:\s*\|)+/g, "$1|").replace(/([^|\s])\s*\|\s*$/, (m, c, at, all) => all.indexOf("|") < all.lastIndexOf("|") ? c : m);
  const br = typeof bracketBilingual === "function" ? bracketBilingual(t) : null;
  if (br) return br.zh && br.zh.indexOf("<#") >= 0 && typeof stripPauseMarks === "function" ? Object.assign({}, br, { zh: stripPauseMarks(br.zh).trim() }) : br;
  let i = t.indexOf("|");
  if (i <= 0) return null;
  // 原文抄了两遍（她 2026-12-15 截图：「韩文 | 同一句韩文 | 中文」）：挨着的两截一模一样就只留一截，再照常劈
  if (i !== t.lastIndexOf("|")) { const segs = t.split("|"), key = x => x.replace(/[\s.。…,，!！?？~～"“”'‘’]/g, ""), kept = segs.filter((x, k) => !k || !key(x) || key(x) !== key(segs[k - 1]));
    if (kept.length < segs.length) return splitBilingualRaw(kept.join(" | "), hanLang); }
  // 原文写了两遍、第二遍改了几个词（群友 2026-12-27 截图：语音转文字「韩文 | 差不多的韩文 | 中文」，上面那道只认一字不差的，整段原样摆了出来）：
  //   前面几截都是不带汉字的外语、只有最后一截是中文＝同一句的几个写法 + 译文。留第一截当原文，最后一截当译文
  if (i !== t.lastIndexOf("|")) { const segs = t.split("|").map(x => x.trim()).filter(Boolean), HAN = /[\u4e00-\u9fff]/, FOREIGN = /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f\u0400-\u04ffA-Za-z\u00c0-\u024f]/;
    if (segs.length >= 3 && !/[\u3040-\u30ff]/.test(t) && HAN.test(segs[segs.length - 1]) && segs.slice(0, -1).every(x => !HAN.test(x) && FOREIGN.test(x))
      // 得真是同一句的两个写法才算（她 2026-12-27「这样会误伤吧」）：「Hi | How are you | 嗨 你好吗」是两句话，丢一截就把话吞了。
      //   拿两两相邻的字对（去掉空格标点）比，重合不到六成就不是同一句，照旧原样摆着
      && segs.slice(1, -1).every(x => { const bg = y => { const z = y.toLowerCase().replace(/[\s.。…,，!！?？~～"“”'‘’\-—]/g, ""), o = []; for (let k = 0; k < z.length - 1; k++) o.push(z.slice(k, k + 2)); return o; };
        const A = bg(segs[0]), B = bg(x); if (!A.length || !B.length) return false; const pool = A.slice(); let hit = 0; B.forEach(g => { const at = pool.indexOf(g); if (at >= 0) { hit++; pool.splice(at, 1); } });
        return 2 * hit / (A.length + B.length) >= 0.6; })) return splitBilingualRaw(segs[0] + " | " + segs[segs.length - 1], hanLang); }
  if (i !== t.lastIndexOf("|")) return splitBilingualMany(t);
  const orig = t.slice(0, i).trim(), zh = t.slice(i + 1).trim();
  // 只写了竖线、译文没写：外语那句照留，竖线摘掉，底下「译」现翻
  if (orig && !zh && !/[\u4e00-\u9fff]/.test(orig) && /[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ffA-Za-z\u00c0-\u024f]/.test(orig)) return { text: orig, zh: "" };
  if (!orig || !zh) return null;
  // 模型偶尔把顺序写反成「中文 | 外语」（她 2026-12-02「为啥有时候模型写翻译会 中文 | 外语」）：原来右边没汉字就整句认不出，
  //   连竖线原样摆进气泡。左边是纯中文、右边是外语（一个汉字都没有，或者带假名的日文）＝写反了，对调过来照常劈
  { const LAT = /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f\u0400-\u04ffA-Za-z\u00c0-\u024f]/, KANA = /[\u3040-\u30ff]/, HAN = /[\u4e00-\u9fff]/;
    // 左边得像一句中文的话（带中文标点，或者至少四个汉字）：「日本語 | japanese」这种短词两边都说得通，不动
    const looksZh = /[，。？！、：；…]/.test(orig) || (orig.match(/[\u4e00-\u9fff]/g) || []).length >= 4;
    // 中文那半截夹个名字、几个字母（她 2026-12-03 截图：「Lisa你糊弄鬼呢 | Tu te fous…」）也还是一句中文：汉字比字母多一倍就算
    const hanN = (orig.match(/[\u4e00-\u9fff]/g) || []).length, latN = (orig.match(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f\u0400-\u04ffA-Za-z\u00c0-\u024f]/g) || []).length;
    if (looksZh && HAN.test(orig) && hanN >= 2 * latN && !KANA.test(orig) && (KANA.test(zh) || (!HAN.test(zh) && LAT.test(zh))))
      return { text: zh, zh: zh.indexOf("<#") >= 0 || orig.indexOf("<#") < 0 ? orig : (typeof stripPauseMarks === "function" ? stripPauseMarks(orig).trim() : orig) }; }
  if (!/[\u4e00-\u9fff]/.test(zh)) return null;
  if (orig === zh) return null;
  // 竖线右边带假名＝那半截还是日文，不是中译（她 2026-11-04 截图：「うん、今起きたとこ」挂成了译文）——
  //   原文照留、译文当没给，底下那颗「译」照常能现翻
  if (/[\u3040-\u30ff]/.test(zh)) return { text: orig, zh: "" };
  // 本来就是中文、竖线后面只是把同一句括起来又写了一遍（群里 2026-10-31 截图：「【想要】 | (想要)」原样摆在气泡里）：
  //   双语开着，模型连中文那几句也照格式套了一遍。译文就是原文——摘掉竖线那半截，只留原文
  const bare = x => x.replace(/[\s【】\[\]（）()「」『』"“”'‘’]/g, "");
  if (bare(orig) && bare(orig) === bare(zh)) return { text: orig, zh: "" };
  const foreign = /[\u3040-\u30ff\uac00-\ud7af\u1100-\u11ff\u3130-\u318f\u0400-\u04ffA-Za-z\u00c0-\u024f]/.test(orig);
  if (/[\u4e00-\u9fff]/.test(orig) && !foreign && !hanLang && !/[嘅咗唔啲喺嗰冇佢嚟咁乜嘢噉哋囉㗎嘞啱揾搵睇畀咩攰瞓諗谂嚿冚啩喎嗮晒噃咪嘥]/.test(orig)) return null;
  // 译文那半截剥掉念给语音听的停顿记号（她 2026-11-04：「全部翻译的地方都弄了吧」）——原文留着，TTS 还要照它停。
  //   劈双语只有这一处，所有译文（气泡、心声、通话字幕、线下、查手机……）都从这儿出来
  return { text: orig, zh: zh.indexOf("<#") >= 0 && typeof stripPauseMarks === "function" ? stripPauseMarks(zh).trim() : zh };
  }
}
// 一段里好几对「原文 | 中文」接着写（群友 2026-11-10 论坛截图：韩文帖子「…무죄임? ——|不过要是…也算无罪吧? ——…」）：
//   两根竖线中间那截是【上一句的中译 + 下一句的原文】，拿最后一个汉字劈开。只认原文里一个汉字都没有的外语（韩、英、俄这些）；
//   日文带汉字劈不准，照旧不劈、交给「译」现翻。每一对都对得上才算，对不上一对就整段不劈
function splitBilingualMany(t) {
  if (/[\u3040-\u30ff]/.test(t)) return null;
  const segs = t.split("|"), HAN = /[\u4e00-\u9fff]/, FOREIGN = /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f\u0400-\u04ffA-Za-z\u00c0-\u024f]/;
  const trim = x => String(x || "").replace(/^[\s—–\-~～]+|[\s—–\-~～]+$/g, "");
  const orig = [trim(segs[0])], zh = [];
  for (let k = 1; k < segs.length; k++) {
    const seg = segs[k];
    if (k === segs.length - 1) { zh.push(trim(seg)); break; }
    let h = -1; for (let j = seg.length - 1; j >= 0; j--) if (HAN.test(seg[j])) { h = j; break; }
    if (h < 0) return null;
    let cut = h + 1; while (cut < seg.length && /[？?！!。，,…」』）)\]】"”]/.test(seg[cut])) cut++;
    zh.push(trim(seg.slice(0, cut))); orig.push(trim(seg.slice(cut)));
  }
  if (orig.some(o => !o || HAN.test(o) || !FOREIGN.test(o)) || zh.some(z => !z || !HAN.test(z))) return null;
  return { text: orig.join("\n"), zh: zh.join("\n") };
}
// 模型把中译另起了一行（「ん？なに？」换行「|……嗯？什么？」）：拆泡是先按换行切的，
//   竖线那一行就落单了——原文那泡没有译文，竖线连着中文自己成了一泡，中文还被再拆成好几泡
//   （她 2026-09-29 截图，群里江识那几条）。所以拆泡之前先把「竖线打头」的那一行接回上一行。
//   上一行自己已经有竖线的不接：那是两条各自完整的双语，接上反而一条都劈不开。
// 「中文 | 中文」那种不是双语（她 2026-12-03 群聊截图：「夜影对…清醒得多 | 倒入犬盆更不成立」一泡，前后又各有一泡单说这两句）：
//   竖线两边都是纯中文、又不是同一句＝模型把两句话用双语那根竖线串在了一起。拆成两句，这一轮里已经单独说过的那句就不再摆一遍。
//   粤语这类用汉字写外语的（hanLang）不动——那种「粤语 | 中文」是真双语
function joinBilingualLines(lines, hanLang, opts) {
  lines = (lines || []).map(x => x == null ? x : String(x).replace(/[｜│︱┃]/g, "|"));   // 全角竖线，同 splitBilingual
  const out = (() => {
  // 【 开了没合上、】落在下一行的（同一张截图：「頭髮都未吹好【刚刚…」换行「头发都还没吹好】」）：先接成一行再说
  const brJoined = (lines || []).reduce((acc, x) => {
    const line = String(x == null ? "" : x), prev = acc.length ? acc[acc.length - 1] : null;
    if (prev != null && prev.lastIndexOf("【") > prev.lastIndexOf("】") && line.indexOf("】") >= 0 && line.indexOf("【") < 0) acc[acc.length - 1] = prev + line.trim();
    else acc.push(line);
    return acc;
  }, []);
  const joined = brJoined.reduce((acc, x) => {
    const line = String(x == null ? "" : x);
    const prev = acc.length ? acc[acc.length - 1] : null;
    if (prev != null && /^\s*\|/.test(line) && prev.indexOf("|") < 0) acc[acc.length - 1] = prev + " " + line.trim();
    // 竖线留在上一行末尾、中译换到下一行：同一回事，接上
    else if (prev != null && /^[^|\u4e00-\u9fff]*[^|\s\u4e00-\u9fff]\s*\|\s*$/.test(prev) && /[\u4e00-\u9fff]/.test(line) && line.indexOf("|") < 0 && !/^\s*[\[【〔]/.test(line)) acc[acc.length - 1] = prev.trim() + " " + line.trim();
    else acc.push(line);
    return acc;
  }, []);
  // 外语那一行、中译另起一行、两行都没竖线（她 2026-10-12 俄语截图：「Ты уже спишь?」下面跟一泡「你睡了吗?」）：
  //   原样拆泡就是一句外语一句中文各占一泡，外语那泡还挂着空「译」。前一行看得出是外语、一个汉字都没有，
  //   紧跟的那行是中文、一个外文字母都没有，就认成这一句的中译，接成「原文 | 中译」。
  //   粤语这类用汉字写的话走下面那一段，不走这里。
  if (!hanLang) {
    if (!(opts && opts.pairNext)) return joined;   // 双语开关没开：不替模型配中译
    const FOREIGN = /[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ffA-Za-z\u00c0-\u024f]/;
    const HAN = /[\u4e00-\u9fff]/;
    // 「[表情] 可怜」「[图片]…」这类是发东西的标记，不是中译（她 2026-10-13 截图：日文下面那泡表情被当成了译文）
    const MARK = /^\s*[\[【〔]\s*(表情|图片|照片|语音|贴纸|转账|红包|位置|链接|视频|文件)/;
    // ⚠️TA 这一轮是【中外夹着说】而不是「一句外语一句中译」时，下一行那句中文是他真说的话，
    //   不是译文（群友 2026-11-03 截图：「Lisa你真的找死是不是？！」「Tu te fous…」「我数三下」
    //   「把那两个字给我咽回去」——法语那泡的译文被配成了「我数三下」，整句意思全错）。
    //   判据是【配完还剩不剩落单的中文】：真·双语那一轮每句外语后面都跟着自己的中译，配完一句不剩；
    //   夹着说的那一轮会剩下几句自说自话的中文。剩了就整轮都不替他配——落单的外语那泡交给后面
    //   translateToZh 去真翻一次，宁可多花一次接口，也不把隔壁那句话按在他头上。
    //   发东西的标记（[表情]…）和括号里的旁白不算落单：它们本来就不是在说话。
    const NARR = /^\s*[（(*＊「『]/;
    const pairOne = (line, next) => next != null && line.indexOf("|") < 0 && next.indexOf("|") < 0
      && (/[\u3040-\u30ff]/.test(line) || (FOREIGN.test(line) && !HAN.test(line))) && HAN.test(next) && !FOREIGN.test(next) && !MARK.test(next);   // 日文带汉字也算外语：有假名就认
    // 中译写在括号里（她 2026-11-09 截图：「すごく可愛くて……見ているだけで胸がきゅってなっちゃいます（好可爱……光是看着，胸口就忍不住怦怦直跳）」
    //   一行写完、括号里是中译，拆泡以后中文自己成了一泡，日文那几泡只剩「译」）。双语开着、括号前是外语、括号里是中文，
    //   而且括号里够长（跟原文差不多长，不是「（笑）」那种动作）才认成中译。另起一行、整行包在括号里的中译也一样，括号去掉。
    const parenZh = x => { const m = String(x).match(/^([\s\S]*?\S)\s*[（(]([^（）()]+)[）)]\s*$/); if (!m) return null;
      const orig = m[1].trim(), zh = m[2].trim();
      if (!(/[\u3040-\u30ff\uac00-\ud7af]/.test(orig) || (FOREIGN.test(orig) && !HAN.test(orig))) || !HAN.test(zh) || FOREIGN.test(zh)) return null;
      return zh.replace(/[^\u4e00-\u9fff]/g, "").length >= Math.max(4, orig.replace(/[\s\p{P}]/gu, "").length * 0.3) ? orig + " | " + zh : null; };
    for (let k = 0; k < joined.length; k++) { const pz = joined[k].indexOf("|") < 0 ? parenZh(joined[k]) : null; if (pz) joined[k] = pz; }
    const unwrap = x => String(x).trim().replace(/^[（(]([^（）()]+)[）)]$/, "$1");
    const taken = new Set();
    for (let k = 0; k < joined.length; k++) if (!taken.has(k) && pairOne(joined[k], joined[k + 1])) { taken.add(k); taken.add(k + 1); }
    const orphanZh = joined.some((x, k) => !taken.has(k) && x.indexOf("|") < 0 && HAN.test(x) && !FOREIGN.test(x) && !MARK.test(x) && !NARR.test(x));
    const out0 = [];
    for (let k = 0; k < joined.length; k++) {
      const line = joined[k], next = joined[k + 1];
      if (!orphanZh && pairOne(line, next)) {
        out0.push(line.trim() + " | " + unwrap(next)); k++;
      } else out0.push(line);
    }
    // 开头漏出一段纯中文草稿（她 2026-10-31 截图：日语角色先冒三泡「…他愣了两秒才反应过来…」，后面才是正经的「原文 | 中译」）：
    //   模型先用中文把这一轮想了一遍、没收住就写进了回复。只认【开头那一截】：后面跟着成双语的句子、
    //   这一截自己一句竖线都没有、几乎全是汉字（夹一两个假名的「……は?」也算）。中间、末尾的中文照旧留着——那可能是他真的在说中文。
    const lead = [];
    let f = 0;
    for (; f < out0.length && out0[f].indexOf("|") < 0; f++) lead.push(out0[f]);
    const pairs = out0.slice(f).filter(x => x.indexOf("|") >= 0).length;
    const drafty = x => { const t = String(x).replace(/\s/g, ""), han = (t.match(/[\u4e00-\u9fff]/g) || []).length, fr = (t.match(/[\u3040-\u30ff\uac00-\ud7afA-Za-z\u0400-\u04ff]/g) || []).length; return han >= 4 && fr <= 3; };
    if (lead.length >= 2 && f < out0.length && pairs >= Math.max(1, Math.ceil((out0.length - f) / 2)) && lead.every(drafty) && lead.join("").replace(/[^\u4e00-\u9fff]/g, "").length >= 16) return out0.slice(f);   // 一两句短中文（「我在这儿」）可能是他真说的，整整一段才算草稿
    return out0;
  }
  // 粤语这类用汉字写的话（她 2026-10-11 截图）：模型把几句粤语各占一行，竖线只在其中一行，
  //   中译也分几行跟在后面——「聽日…頭像」换行「我就話…換嘅 | 明天…头像」换行「我就说…换的」。
  //   按换行切完，第一句粤语没译文、两句中译错一位，第三行中译自己成了一泡；
  //   「换就换，…委屈巴巴 | 换就换」换行「洗完澡出来…」也是中译被换行劈成两半。
  //   所以竖线那一行前后落单的行要认回来：前面落单的是原文、后面落单的是中译，
  //   两边一样多就一句对一句重新配；中译比原文多出来的那几行接回最后那条的中译后面。
  //   认原文靠粤语专用字或繁体字，中译是简体普通话——两样都没有的才算中译。
  const yue = x => /[嘅咗唔啲喺嗰冇佢嚟咁乜嘢噉哋囉㗎嘞啱揾搵睇畀咩攰瞓諗谂嚿冚啩喎嗮晒噃咪嘥個這們說話來時會對過還點樣聽開貓亂換屋企]/.test(x);
  const out = [];
  for (let k = 0; k < joined.length; k++) {
    const line = joined[k];
    const bar = line.indexOf("|");
    if (bar <= 0 || bar !== line.lastIndexOf("|")) { out.push(line); continue; }
    const pre = [];
    while (out.length && out[out.length - 1].indexOf("|") < 0 && yue(out[out.length - 1])) pre.unshift(out.pop());
    const post = [];
    while (k + 1 < joined.length && joined[k + 1].indexOf("|") < 0 && !yue(joined[k + 1]) && /[\u4e00-\u9fff]/.test(joined[k + 1])) post.push(joined[++k].trim());
    const origs = pre.map(x => x.trim()).concat([line.slice(0, bar).trim()]);
    const zhs = [line.slice(bar + 1).trim()].concat(post);
    if (origs.length === zhs.length) origs.forEach((o, n) => out.push(o + " | " + zhs[n]));
    else if (origs.length === 1) out.push(origs[0] + " | " + zhs.join(""));
    else { pre.forEach(x => out.push(x)); out.push(origs[origs.length - 1] + " | " + zhs.join("")); }
  }
  return out;
  })();
  if (hanLang || !Array.isArray(out)) return out;
  const FOREIGN = /[\u3040-\u30ff\uac00-\ud7af\u1100-\u11ff\u3130-\u318f\u0400-\u04ffA-Za-z\u00c0-\u024f]/, HAN = /[\u4e00-\u9fff]/;
  const bare = x => String(x || "").replace(/[\s，。？！、：；…,.!?~～【】\[\]（）()「」『』"“”'‘’]/g, "");
  const zhPair = x => { if (x == null) return null; const t = String(x); if (t.indexOf("|") < 0 || t.indexOf("<#") >= 0) return null;
    const parts = t.split("|").map(y => y.trim()).filter(Boolean);
    return parts.length > 1 && parts.every(y => HAN.test(y) && !FOREIGN.test(y)) && new Set(parts.map(bare)).size === parts.length ? parts : null; };
  const singles = new Set(out.filter(x => x != null && !zhPair(x) && String(x).indexOf("|") < 0).map(bare));
  const res = [];
  out.forEach(x => { const ps = zhPair(x); if (!ps) { res.push(x); return; }
    ps.forEach(y => { if (!singles.has(bare(y))) { res.push(y); singles.add(bare(y)); } }); });
  return res;
}
// 这一条的中译已经在文本里了、不必再跑接口时，拿它当 key 找回译文。
// stripTypingPeriod 会在拆泡之后削掉句尾那个句号，所以 key 要把句尾句号和空白一起归一化。
// 截到句子收尾（她 2026-10-13 截图：如果馆拍的那张，说明文字停在「屏幕上的数」）：
//   超过 n 就退到 n 以内最后一个句末标点；末尾本来就断在半句上的（旧照片存进去时就截坏了），也退回最后一个句末。
//   一个句末都没有的，原样留着，宁可长也不把整段吃掉。
function clipAtSentence(s, n) {
  let t = String(s == null ? "" : s).trim();
  if (n && t.length > n) t = t.slice(0, n);
  if (/[。！？!?…」』”）)]$/.test(t)) return t;
  const m = t.match(/^[\s\S]*[。！？!?…][」』”）)]?/);
  return m && m[0].length >= 8 ? m[0] : t;
}
// 一句「原文 | 中文」被拆成几泡时，中文怎么分（她 2026-10-31「模型自己翻译变得比以前蠢了」）：
//   原来中文整段挂在最后一泡，前几泡没有中文，于是被当成「缺翻译」交给免费机翻补——「おやすみ」补成了「问候」。
//   中文也按同一把刀拆，句数对得上就一泡一句；对不上就整段挂最后一泡，前几泡标成「不用补」（返回空串）。
function bilingualSpread(parts, zh, allowComma) {
  const n = (parts || []).length;
  if (n <= 1) return [zh];
  const zp = splitLongBubble(String(zh || ""), allowComma);
  if (zp.length === n) return zp;
  return parts.map((_, i) => i === n - 1 ? zh : "");
}
function bilingualKey(s) {
  return String(s == null ? "" : s).replace(/[\u3002\uff0e.\s]+$/, "");
}
// 通话先拆字幕，再拆动作，避免中文括号被误认成视频动作；流式与全文对账共用。
function callBilingualLines(text, enabled, splitLine, hanLang) {
  const bi = enabled ? splitBilingual(text, hanLang) : null;
  const lines = splitLine(bi ? bi.text : text);
  if (bi) {
    // 一句「原文 | 中文」拆成几泡字幕时（群友 2026-12-04：家夫说两遍意思相同的话）：原来整段中文只挂最后一泡，
    //   前几泡没中文就被机翻补了一遍——前一泡的机翻和最后一泡的整段中文重了。跟单聊同一把刀（bilingualSpread）：
    //   句数对得上一泡一句；对不上、又全是台词，就合回一泡挂整段；夹着动作的才退回挂最后一泡
    const spoken = lines.filter(line => line.speech);
    if (spoken.length > 1) {
      const zs = bilingualSpread(spoken.map(l => l.speech), bi.zh, true);
      if (zs.every(Boolean)) { spoken.forEach((l, i) => { l.zh = zs[i]; }); return lines; }
      if (spoken.length === lines.length) return [Object.assign({}, spoken[0], { speech: spoken.map(l => l.speech).join(" "), zh: bi.zh })];
    }
    if (spoken.length) spoken[spoken.length - 1].zh = bi.zh;
  }
  return lines;
}
function callBilingualRule(people, settingsFor) {
  const enabled = people.filter(p => !p.npc && (settingsFor(p.id) || {}).bilingual && !(settingsFor(p.id) || {}).engineerEyes);
  if (!enabled.length) return "";
  return "\n" + enabled.map(p => bilingualRule(p.name, typeof hanLangOf === "function" && hanLangOf(p))).join("\n")
    + "\n【通话字幕格式】双语格式用于 say 数组的各条台词或 text 字段；竖线左侧才是念出口的台词，右侧中文仅供显示，不朗读。action、穿着这些状态字段不加双语分隔，心声照上面那条带。";
}
// 提示词那一半：单聊说「这个角色」，群里点名说是谁——两处用同一段字，
// 免得又变成「这一层只写在一处」（施工规则/four-surfaces-same-context.md）。
// hanLang：这个人档案里常用语言是粤语、上海话这类用汉字写的话。只有这种人才听那一句「粤语也算外语」——
//   普通话角色开着双语看到它，会被带去说粤语再配翻译（群里 2026-10-18：「普通话 char 给我说的粤语」）。
function bilingualRule(who, hanLang) {
  const w = who ? "\u300c" + who + "\u300d" : "\u8fd9\u4e2a\u89d2\u8272";
  return "\u3010\u53cc\u8bed\u3011" + w + "\u5f00\u7740\u300c\u5916\u8bed\u6d88\u606f\u81ea\u5e26\u4e2d\u8bd1\u300d\uff1a\u51e1\u662f TA \u8fd9\u4e00\u6761\u8bf4\u7684\u3010\u4e0d\u662f\u4e2d\u6587\u3011\uff0c\u5c31\u628a\u8fd9\u4e00\u6761\u5199\u6210\u300c\u539f\u6587 | \u4e2d\u6587\u300d"
    + "\u2014\u2014\u4e00\u6839\u7ad6\u7ebf\uff08|\uff09\u9694\u5f00\uff0c\u5de6\u8fb9\u539f\u539f\u672c\u672c\u5c31\u662f TA \u8981\u8bf4\u7684\u90a3\u53e5\u5916\u8bed\uff08\u522b\u6539\u5199\u3001\u522b\u52a0\u6ce8\u97f3\uff09\uff0c\u53f3\u8fb9\u662f\u5b83\u7684\u4e2d\u6587\u610f\u601d\u3002"
    + "\u4e2d\u6587\u8981\u6309 TA \u8bf4\u8bdd\u7684\u53e3\u6c14\u7ffb\uff08\u7528\u8bcd\u3001\u4eb2\u758f\u3001\u8bed\u6c14\u8bcd\u90fd\u8ddf\u7740\u8d70\uff09\uff0c\u4e0d\u662f\u5b57\u5178\u76f4\u8bd1\u3001\u4e0d\u8981\u7ffb\u8bd1\u8154\u3002"
    + "TA 真说中文的那些条（人设里写了 TA 会说中文的时候）\u3010\u7167\u5e38\u5199\uff0c\u4e00\u6839\u7ad6\u7ebf\u90fd\u522b\u52a0\u3011\uff1b对方用中文跟 TA 说话，不是 TA 改说中文的理由；\u4e00\u6761\u91cc\u6700\u591a\u53ea\u80fd\u6709\u8fd9\u4e00\u6839\u7ad6\u7ebf\u3002"
    + "\u5b83\u53ea\u662f\u7ed9\u5bf9\u65b9\u770b\u7684\u5b57\u5e55\uff0c\u4e0d\u6539\u53d8 TA \u8bf4\u4ec0\u4e48\u3001\u8bf4\u591a\u957f\u3001\u8bf4\u51e0\u6761\u3002"
    + "右边说的必须是左边那句的意思，一个字都不能翻反：左边有「不」「没」、是反问，右边也照样有。"
    // 左边一个词、右边一整句（她 2026-12-04 截图：古英语角色「Marry | 哎呀，直球打得这么响，本女巫的罗盘都要被震歪了」）：
    //   左边只写了起头那个语气词，后半句只活在译文里，原文那泡就剩一个词
    + "两边一样长：右边有几句话，左边就是那几句话的外语原样；起头一个语气词、感叹词，后面跟着的整句也照样用外语写完再接竖线。"
    + "右边一律写简体、普通话的说法。" + (hanLang ? "粤语、上海话这类本来就用汉字写的话也算外语，照样写成「原文 | 普通话」。" : "")
    // 心声也带（她 2026-10-18：「翻译能不能让他顺手带上中文用竖线隔开跟消息一样」）——心声那颗「译」走免费翻译，网一断就翻不成
    + "心声（thought）是外语的话，也照这个写成「原文 | 中文」，一段心声只用一根竖线；动作、穿着这些状态字段不加。"
    // 语音条一般不带译文（她 2026-12-14「为啥语音气泡里面的一般不写译文」）：语音那种写法是一小段 JSON，模型当成另一种东西，不往里写竖线
    + "语音也一样：发语音时 voice 里的那句是外语，就写成「原文 | 中文」放在 voice 的引号里面，竖线和中文都在引号里，不写到 JSON 外面；念出来的只有原文。"
    // 礼物附言、存进时刻也是 TA 亲手写给她看的（群友 2026-11-29：礼物附言俄语没译文、存进时刻干脆写成了中文）
    // 不再一处一处点名（她 2026-11-29「每次都会有漏」）：规矩改成按【这段字给谁看】判，凡是 TA 写给她看的字段一律带
    + "这一轮 JSON 里【凡是 TA 亲手写、会摆到她眼前的文字】都算：消息、附言、转账和红包的备注、情书、悄悄话、朋友圈正文和评论、备忘、存进时刻的标题和那一句、邀请她时说的那句、卡片和便签上的字……不管字段叫什么，TA 平时说外语就用 TA 的语言写，照样写成「原文 | 中文」。"
    + "只有给系统看的那些不加：动作、穿着、心情标签、画面描述、地名、歌名书名、数字、id。";
}
const TRANS_CACHE_KEY = "x_transCache";
// 400 → 3000（群友 2026-12-01：线下一进去译文又全部重新请求，一小时几十次）：线下台词是一句一句翻、一句一条，
//   一场长线下就几百条，400 条一满前面的就被挤掉，回去再看又得重翻。现在住 IDB（loadJSON／saveJSON），3000 条也就一两 MB
const TRANS_CACHE_MAX = 3000;
// 内存里留一份，写盘攒一下再写：一屏几十句同时翻完，不必每句都把整份重写一遍
let _transMem = null, _transSaveT = 0;
function _transBox() { if (!_transMem) { try { _transMem = loadJSON(TRANS_CACHE_KEY, {}) || {}; } catch (e) { _transMem = {}; } } return _transMem; }
function _transSaveSoon(ms) { clearTimeout(_transSaveT); _transSaveT = setTimeout(() => { try { saveJSON(TRANS_CACHE_KEY, _transBox()); } catch (e) {} }, ms || 800); }
// 挤谁按「多久没人看了」，不按「哪条最早翻的」（她 2026-12-01「继续吧来都来了」）：日记、查手机、情侣空间这些零碎地方没法一处处把译文写回原处，
//   就让最近还在看的那些永远留着——u 是这条最后一次被用到的时间，读到时顺手更新（一小时内不重复记，免得一翻页就写盘）
const TRANS_TOUCH_GAP = 3600000;
function _transKey(text) {
  const s = String(text || "");
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return s.length + "_" + h.toString(36);
}
// 缓存值有两种形状：v55.99 存的是裸字符串，现在存 {zh, by}。读的时候都认。
function transCacheGet(text) {
  try {
    const box = _transBox(), key = _transKey(text), v = box[key];
    if (!v) return null;
    const row = typeof v === "string" ? { zh: v, by: "" } : v;
    const now = Date.now();
    if (!(row.u > now - TRANS_TOUCH_GAP)) { box[key] = { ...row, u: now }; _transSaveSoon(5000); }
    // ⚠️存过的也要过同一道闸（她 2026-09-14：日文被翻成英文，而且【存下来了】，
    //   于是同一句下次点开还是那个英文）。坏的当作没有，下次自己会重翻一遍——
    //   不用她去手点「清缓存」，这一条自己就会愈合。
    if (!_looksChinese(row && row.zh)) return null;
    return row;
  } catch (e) { return null; }
}
// 手动清：她想一次性把旧的坏译文全扫掉时用（设置 → 线上译文显示 那一行）
function transCacheClear() {
  try { _transMem = {}; saveJSON(TRANS_CACHE_KEY, {}); try { localStorage.removeItem(TRANS_CACHE_KEY); } catch (e) {} return true; } catch (e) { return false; }
}
function transCachePut(text, zh, by) {
  try {
    // 走 loadJSON／saveJSON、内存一份（2026-12-01）：真正的病是上面那个 400 条上限被线下一句一条挤爆，不是存的位置
    const m = _transBox();
    m[_transKey(text)] = { zh: zh, by: by || "", u: Date.now() };
    const keys = Object.keys(m);
    if (keys.length > TRANS_CACHE_MAX) {
      // 最久没被用到的先走；老的那几条没有 u，当作最久
      const useOf = k => { const v = m[k]; return v && typeof v === "object" ? Number(v.u) || 0 : 0; };
      keys.sort((a, b) => useOf(a) - useOf(b)).slice(0, keys.length - TRANS_CACHE_MAX).forEach(k => delete m[k]);
    }
    _transSaveSoon(800);
  } catch (e) {}
}
// translatableLang 已经判出语种了，直接给免费接口用（它们的 auto 检测都不太靠谱）
const TRANS_LANG_CODE = { "日文": "ja", "韩文": "ko", "俄文": "ru", "英文": "en", "法文": "fr", "西班牙文": "es", "德文": "de", "意大利文": "it", "粤语": "yue", "外语": "auto" };
async function _fetchJSON(url, ms) {
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), ms || 8000);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally { clearTimeout(to); }
}
// 免费引擎①：Google 的 gtx 端点。不要 key、CORS 开放、质量最好。
// ⚠️国内直连多半不通——所以它只是【第一顺位】，失败立刻让位，绝不卡着。
async function _transGoogle(text, src) {
  const u = "https://translate.googleapis.com/translate_a/single?client=gtx&dt=t"
    + "&sl=" + encodeURIComponent(src || "auto") + "&tl=zh-CN&q=" + encodeURIComponent(text);
  try {
    const d = await _fetchJSON(u, 7000);
    const zh = (Array.isArray(d) && Array.isArray(d[0]) ? d[0] : []).map(x => (x && x[0]) || "").join("").trim();
    if (!zh) throw new Error("空结果");
    return zh;
  } catch (e1) {
    // 国外也会断（她 2026-10-18：「我在国外谷歌也不行」）：gtx 那个口子有时卡住不回、或者不让网页调。
    //   换 Chrome 划词翻译用的那个口子再试一次，返回的是 [译文] 或 [[译文, 源语种]]
    const u2 = "https://clients5.google.com/translate_a/t?client=dict-chrome-ex"
      + "&sl=" + encodeURIComponent(src || "auto") + "&tl=zh-CN&q=" + encodeURIComponent(text);
    let d2;
    try { d2 = await _fetchJSON(u2, 7000); } catch (e2) { throw new Error(String((e1 && e1.message) || e1).slice(0, 30) + "；备用口：" + String((e2 && e2.message) || e2).slice(0, 30)); }
    const first = Array.isArray(d2) ? d2[0] : null;
    const zh2 = String(Array.isArray(first) ? first[0] : (first || (d2 && d2.sentences ? d2.sentences.map(x => x.trans || "").join("") : "")) || "").trim();
    if (!zh2) throw new Error("空结果");
    return zh2;
  }
}
// 免费引擎②：MyMemory。匿名每天 1000 词，CORS 开放，欧洲的机器国内通常连得上。
// 微软（她 2026-10-17 群里粤语截图：Google 在国内连不上、MyMemory 不翻粤语，模型她不让叫，三条全断）：
//   Edge 浏览器自带翻译用的那一家，国内一般连得上，认粤语（yue）。先拿一张临时票（约十分钟），再翻。
let _msTok = { v: "", at: 0 };
async function _transMicrosoft(text, src) {
  if (!_msTok.v || Date.now() - _msTok.at > 8 * 60000) {
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 6000);
    try {
      const r = await fetch("https://edge.microsoft.com/translate/auth", { signal: ctrl.signal });
      if (!r.ok) throw new Error("取票 HTTP " + r.status);
      _msTok = { v: (await r.text()).trim(), at: Date.now() };
    } finally { clearTimeout(to); }
  }
  const from = src && src !== "auto" ? "&from=" + src : "";
  const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch("https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&to=zh-Hans" + from, {
      method: "POST", signal: ctrl.signal,
      headers: { "Authorization": "Bearer " + _msTok.v, "Content-Type": "application/json" },
      body: JSON.stringify([{ Text: String(text || "") }]) });
    if (r.status === 401) _msTok = { v: "", at: 0 };
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    const zh = String((((j && j[0] && j[0].translations) || [])[0] || {}).text || "").trim();
    if (!zh) throw new Error("没有返回译文");
    return zh;
  } finally { clearTimeout(to); }
}
async function _transMyMemory(text, src) {
  const u = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text)
    + "&langpair=" + encodeURIComponent((src && src !== "auto" ? src : "en") + "|zh-CN");
  const d = await _fetchJSON(u, 8000);
  const zh = String((d && d.responseData && d.responseData.translatedText) || "").trim();
  // 额度用尽/出错时它会把错误话放进 translatedText 当正文回来（跟中转站一个毛病）
  if (!zh || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(zh)) throw new Error(zh ? zh.slice(0, 60) : "空结果");
  return zh;
}
// 兜底：用后台线路让模型翻。要花钱，但一条聊天消息只是几百 token，
// 而且译文进缓存、同一句只花一次。
async function _transModel(text, prof) {
  const p = prof || ttsHelperProfile();
  if (!p || !p.apiKey || !p.model) throw new Error("免费接口没通，后台线路也没配");
  const sys = "你是翻译。把用户发来的这段话翻译成简体中文。\n"
    + "· 只输出译文，不要原文、不要注音、不要解释、不要引号、不要「译：」这类前缀。\n"
    + "· 保留原话的语气和口吻（撒娇、调侃、生气、正式都照搬），这是聊天消息不是公文。\n"
    + "· 人名、昵称、专有名词按通行译法；实在没有通行译法就保留原文。\n"
    + "· 原文有几句就译几句，换行位置保持一致。";
  const raw = await callAI(p, sys, [{ role: "user", content: String(text || "") }], { timeout: 45000, logFrom: "翻译" });
  const zh = String(raw || "").trim().replace(/^[「『"']|[」』"']$/g, "").trim();
  if (!zh) throw new Error("上游没有返回译文");
  return zh;
}
// 免费优先，一级一级往下退；每一级都短超时，绝不让她对着「翻译中…」干等。
// 返回 { zh, by }：by 会显示在展开区里，她一眼就能看出这条花没花钱。
// 长文翻译（v56.46，思考链用）：免费那两家都是 GET 带 query，整段几千字塞进 URL 会被
// 截断或直接失败。按段落切成 ~900 字一块，逐块走 translateToZh（顺带每块各自进缓存，
// 重开时基本瞬间出）。切块只在【空行/句末】切，不从句子中间劈开。
// opts.noModel：免费的两家都翻不成就认输，不再去叫模型（心声那几处，她 2026-10-10：「心声失败不调用模型了」）
async function translateLongToZh(text, lang, opts) {
  const src = String(text == null ? "" : text);
  const LIMIT = 900;
  if (src.length <= LIMIT) return translateToZh(src, lang, opts);
  const chunks = [];
  let buf = "";
  src.split(/(\n{2,})/).forEach(seg => {
    if (!seg) return;
    if ((buf + seg).length <= LIMIT) { buf += seg; return; }
    if (buf.trim()) chunks.push(buf);
    if (seg.length <= LIMIT) { buf = seg; return; }
    // 还是太长：按句末标点再切
    let rest = seg;
    while (rest.length > LIMIT) {
      let cut = rest.lastIndexOf(". ", LIMIT);
      if (cut < LIMIT * 0.4) cut = rest.lastIndexOf(" ", LIMIT);
      if (cut < LIMIT * 0.4) cut = LIMIT - 1;   // slice(0,cut+1) 才不会超出 LIMIT
      chunks.push(rest.slice(0, cut + 1));
      rest = rest.slice(cut + 1);
    }
    buf = rest;
  });
  if (buf.trim()) chunks.push(buf);
  const outs = [];
  let by = "";
  for (const c of chunks) {
    const r = await translateToZh(c.trim(), lang, opts);
    outs.push(r.zh); by = by || r.by;
  }
  return { zh: outs.join("\n\n"), by: by };
}
// 「翻出来的到底是不是中文」——这一条对每一级都成立，所以写在跑链条那一处，
// 不塞进某一个引擎里（她 2026-09-14：查手机的日语被翻成了英文）。
// ⚠️病根是 MyMemory：它的日→中其实是【绕道英语】，绕到一半就把英文交回来了。
//   与其给它写一条特例，不如立一条谁都得过的判据：**没有汉字的译文不算译文**。
//   这样将来换任何一家引擎，同一种事故都会被同一道闸挡住。
function _looksChinese(zh) {
  const t = String(zh || "");
  if (!t.trim()) return false;
  const han = (t.match(/[\u4e00-\u9fff]/g) || []).length;
  if (!han) return false;                       // 一个汉字都没有：那不是中文
  const latin = (t.match(/[A-Za-z]/g) || []).length;
  return han * 2 >= latin;                      // 夹几个英文单词没关系，整段是英文就不行
}
// 译文里的乱码（她 2026-10-29 截图：中译结尾挂着「â&#x20AC;&#x201C;」）：
//   ① 模型/接口把字写成了 &#x…; / &#…; 实体——还原成字；
//   ② 一个 UTF-8 的字被当成西文（cp1252）读了一遍，变成「â€“」「â€œ」这种——按字节还原回去；还原不出来就整段拿掉。
const _CP1252_BACK = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E,
  0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };
function fixGarbledText(s) {
  let t = String(s == null ? "" : s);
  if (!/&#|[\u00C2-\u00EF][\u0080-\u00BF\u0152-\u2122]/.test(t)) return t;
  t = t.replace(/&#x([0-9a-f]{1,6});/gi, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return ""; } })
       .replace(/&#(\d{1,7});/g, (m, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch (e) { return ""; } });
  const byteOf = ch => { const c = ch.codePointAt(0); return c < 0x100 ? c : (_CP1252_BACK[c] != null ? _CP1252_BACK[c] : -1); };
  return t.replace(/[\u00C2-\u00EF](?:[\u0080-\u00BF]|[\u0152-\u2122])+/g, m => {
    const bytes = [...m].map(byteOf);
    if (bytes.some(b => b < 0)) return m;
    try { return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes)); } catch (e) { return ""; }
  });
}
// 翻译专用线路（群友 2026-11-25）：设置 → 接哪些模型 →「翻译模型」挑的那条；没挑、或挑的那条删掉了就是 null
function transApiProfile() {
  try {
    const id = typeof loadJSON === "function" ? loadJSON("x_transApi", null) : JSON.parse(localStorage.getItem("x_transApi") || "null");
    if (!id) return null;
    const stored = JSON.parse(localStorage.getItem("x_api") || "[]");
    const list = window.CredentialVault ? window.CredentialVault.materializeApiProfiles(stored) : stored;
    const p = Array.isArray(list) ? list.find(x => x && x.id === id) : null;
    return p && p.apiKey && p.model ? p : null;
  } catch (e) { return null; }
}
// 同一句正在翻、刚翻失败（群友 2026-12-11 录屏：开了翻译线路，调用记录里同一段「翻译」一秒里打出去两三次、几十条）：
//   一屏好几处同时要同一句（气泡、心声、重挂上的那一份），每处各打一枪；翻失败的没进缓存，划回来又打一枪。
//   正在翻的同一句只打一次、大家等同一个结果；没翻成的五分钟内不自动再打，她点「重译」（fresh）照打
const _transInflight = new Map(), _transFailAt = new Map(), TRANS_FAIL_COOL = 5 * 60 * 1000;
async function translateToZh(text, lang, opts) {
  // fresh：她点了「重译」——不读缓存，照现在的设置（比如刚配好的翻译线路）重新翻一遍，翻成了覆盖旧的那份
  const cached = opts && opts.fresh ? null : transCacheGet(text);
  if (cached && cached.zh) return cached;
  const fk = String(text || "") + "\u0001" + (lang || "") + "\u0001" + (opts && opts.noModel ? 1 : 0);
  if (!(opts && opts.fresh)) {
    if (_transInflight.has(fk)) return _transInflight.get(fk);
    const fa = _transFailAt.get(fk); if (fa && Date.now() - fa.at < TRANS_FAIL_COOL) throw fa.err;
  }
  const job = _translateToZhRun(text, lang, opts).then(r => { _transFailAt.delete(fk); return r; }, e => { _transFailAt.set(fk, { at: Date.now(), err: e }); throw e; });
  _transInflight.set(fk, job);
  try { return await job; } finally { if (_transInflight.get(fk) === job) _transInflight.delete(fk); }
}
async function _translateToZhRun(text, lang, opts) {
  const src = TRANS_LANG_CODE[lang] || "auto";
  // 挑了翻译线路就先走它（她点名要的，不算「偷偷叫模型」）；翻不成再退免费那几家
  const tp = transApiProfile();
  const chain = [
    ...(tp ? [{ by: "模型", run: () => _transModel(text, tp) }] : []),
    { by: "免费", run: () => _transGoogle(text, src) },
    { by: "免费", run: () => _transMicrosoft(text, src) },
    // 日/韩/俄它也试（她 2026-10-18 群里俄文截图：Google 不通、微软取票 404，第三条又因为「要绕道英语」被跳过——三条全断）。
    //   绕废了交回英文的那种，下面 _looksChinese 那道闸照样拦得住，不会把英文当译文摆出来
    { by: "免费", run: () => _transMyMemory(text, src) },
    // 模型那一级默认不走了（她 2026-10-16：「翻译能不能不给模型翻译，浪费钱」）——免费两家都不成就照实报失败，点一下再试。
    //   只有调用处明说 allowModel 才叫模型（现在没有哪一处这么说）
    { by: "模型", run: () => !(opts && opts.allowModel) ? Promise.reject(new Error("翻译只用免费的，不叫模型")) : _transModel(text) }
  ];
  const errs = [];
  const names = (tp ? ["翻译线路"] : []).concat(["Google", "微软", "MyMemory", "模型"]);
  for (let i = 0; i < chain.length; i++) {
    try {
      const zh = cutLoop(await chain[i].run());
      if (!_looksChinese(zh)) throw new Error("翻出来的不是中文：" + String(zh).slice(0, 40));
      transCachePut(text, zh, chain[i].by);
      return { zh: zh, by: chain[i].by };
    } catch (e) { errs.push(names[i] + "：" + String((e && e.message) || e).slice(0, 70)); }
  }
  // 几级都挂了要把每一条原因都报出来——只报最后一条的话，她看到「后台线路没配」
  // 会以为是自己没配，其实前面两个免费的是网络不通。
  throw new Error("都没翻成 · " + errs.join("；"));
}

// 日语汉字 → 假名读音（v47.93）：MiniMax 对「寝」这类中日共用汉字压不住会读成中文，
// 合成前先让 AI 把汉字换成这句里的正确假名读音，喂假名给 TTS 就不会串中文。失败降级回原文（至少能出声）
async function jpKanaReading(text) {
  const p = ttsHelperProfile();
  if (!p || !p.apiKey || !p.model) return text;
  const sys = "你是日语朗读注音助手。把下面这句日语【全部汉字】替换成它在这句话里的正确假名读音（ひらがな），送假名/助词/原有假名保持不变，语序不变。不要罗马音、不要空格、不要标注、不要解释，只输出替换后的整句假名文本。";
  const raw = await callAI(p, sys, [{ role: "user", content: text }], { timeout: 30000, logFrom: "日文注音" });
  let kana = String(raw || "").trim().replace(/^["「『]|["」』]$/g, "");
  // 校验：结果里不该再有汉字残留（宽松），且非空——否则用原文兜底
  if (!kana || /[一-鿿]/.test(kana)) return text;
  return kana;
}
// 合成一段语音：先查缓存，没有才真调 MiniMax（t2a_v2，hex 音频 → mp3 blob）
// v48.31 opts.emo=作者标注的语气（发语音的角色自己标的，最准）；情绪策略见下
// 缓存钥匙的推导(v60.29 抽出来单开一份)
// 原来整段埋在 ttsSpeak 里，于是「这一句听过没有」在外面根本算不出同一把钥匙。
// 她 2026-09-02 要在气泡上标出哪些是缓存过的（重播免费、不再花钱），
// 照旧那样只能在外面另写一份推导——**两份必然漂走**，
// 到时候标着「听过」的一点又去合成一次、真花了钱，比不标还坏。
// 所以只留一份：ttsSpeak 和「查缓存」用的是同一个函数算出来的同一把钥匙。
function ttsKeyFor(text, voiceId, opts) {
  opts = opts || {};
  const prov = loadTtsApi().provider;
  const vid = String(voiceId || "").trim() || ttsDefaultVoice();
  if (!vid) return null;
  // ⚠️送去合成之前先剥掉会被念出来的那些标记（停顿留着）。收在这儿一处：
  //   ttsKeyFor 是所有合成路径的共同上游（语音条、通话播报、庭院、验货台都走它），
  //   所以钥匙和真正送上去的文本永远是同一份——在外面各剥各的，
  //   迟早出现「钥匙按带标记的算、音频按剥过的合成」那种对不上（v60.29 那次的教训）。
  const txt = ttsMarkForSynth(String(text || "")).slice(0, 800);
  if (!txt) return null;
  // per-voice 沉稳调校（v47.86）：克隆音色若素材本身亢奋（如杨昕燃配的挏马酒），在音色库开「沉稳」——
  // 降语速+降音调+锁 neutral 情绪，把那股端着的兴奋劲压下去；只影响这一个音色
  // trim 匹配（v47.88）：角色档案手填 voiceId 常多打首尾空格→精确匹配对不上
  const vidN = String(vid).trim();
  const ve = (loadVoiceLib() || []).find(x => x && String(x.id).trim() === vidN) || {};
  // 语速可调（v47.89）：压亢奋只靠语速——绝不动 pitch（一压音调就变声=八戒）。
  // 老 calm=true 兼容成 0.85；新版直接存 speed（0.6~1.0，越低越稳）
  let spd = (ve.speed != null && isFinite(ve.speed)) ? Number(ve.speed) : (ve.calm ? 0.85 : 1.0);
  spd = Math.max(0.5, Math.min(1.0, spd));
  const slowed = spd < 0.99;
  // ⭐情绪策略（v48.31，治「克隆音色不像本音」+「emotion 吃不准」）：
  // · MiniMax 的 emotion 是把声音往预设情绪模板上掰——显式传（哪怕 neutral）都会让克隆音色偏离本音；
  //   平台试听页不传 emotion，所以「平台像、导进来不像」。→ 平静句一律【不传】emotion 字段，原声即本音。
  // · 音色库 per-voice emoMode：auto=跟内容（默认）｜none=原声（永不传，克隆音色最像）｜某个具体情绪=锁定。
  // · auto 模式的情绪来源优先级：作者标注（opts.emo，角色发语音时自己标的）> 正则猜字面（兜底）。
  const mode = ve.emoMode || "auto";
  let emo = null; // null = 请求里不放 emotion 字段
  if (mode === "none") emo = null;
  else if (TTS_EMOS.indexOf(mode) >= 0) emo = mode;
  else if (slowed) emo = "neutral"; // 沉稳档保留 v47.86 行为：主动压稳锁平静
  else {
    const tagged = opts.emo && TTS_EMOS.indexOf(String(opts.emo)) >= 0 ? String(opts.emo) : null;
    emo = tagged || ttsEmotionOf(txt);
    if (emo === "neutral") emo = null; // 平静不传，别拿 neutral 模板掰本音
  }
  const pit = 0;
  // 这把嗓子挂在哪个说粤语的人身上（档案常用语言写着粤语），才让「只有繁体」的句子按粤语念
  let yueVoice = false, yueOnly = false;
  try { const _yc = (loadJSON("x_characters", []) || []).filter(c => c && String(c.voiceId || "").trim() === vid && /粤|粵|广东话|廣東話|cantonese/i.test(String(c.lang || "")));
    yueVoice = _yc.length > 0; yueOnly = yueVoice && _yc.every(c => !/普通话|普通話|国语|國語|mandarin|中文/i.test(String(c.lang || ""))); } catch (e) {}
  const boost = ttsLangBoost(txt, yueVoice, yueOnly);   // 按句子语言选发音矫正（日语句走 Japanese，别被中文带偏口音）
  // 日语汉字注音（v47.93）：音色开了 jpKana + 是日语句 + 含汉字 → 先转假名再合成，治「寝→中文qin」
  const wantKana = !!ve.jpKana && boost === "Japanese" && /[一-鿿]/.test(txt);
  // 缓存键带情绪(null=raw) + 语速档 + 语言矫正 + 注音标记 + hq44 音质版本：不同参数别互相命中，
  // hq44 让 v48.31 之前 32k 音质的旧缓存自然失效（同句会用新参数重合成一次，之后照旧缓存免费）
  // 换了服务商，同一个 ID 是另一把嗓子——钥匙带上服务商（MiniMax 不带，老缓存照旧命中）
  const key = ttsCacheKey((prov === "minimax" ? "" : prov + ":") + vid + ":" + (emo || "raw") + ":hq44:lb:" + boost + (slowed ? ":s" + Math.round(spd * 100) : "") + (wantKana ? ":kana" : ""), txt);
  return { key: key, prov: prov, txt: txt, vid: vid, ve: ve, emo: emo, spd: spd, slowed: slowed, boost: boost, wantKana: wantKana, pit: pit };
}
// 这一句合成过没有。只读缓存，不打上游，也就不花钱。
async function ttsCached(text, voiceId, opts) {
  try {
    const d = ttsKeyFor(text, voiceId, opts);
    if (!d) return false;
    const hit = await idbAudGet(d.key).catch(() => null);
    return !!(hit && hit.size > 0);
  } catch (e) { return false; }
}
// 同一句话同一个音色，同时只发一枪（v71.89）。
// 她 2026-09-19：「小世界里语音气泡之间还是有点延迟，能不能跟语音通话一样流畅」。
// 修法是【上一条还在念的时候就把下一条合成掉】——可那样「预热那次」和「真要播那次」
// 是两次调用，idb 缓存要等第一次【回来】才存得进去，两次同时在飞就会各发一枪：
// 延迟没了、钱翻倍。所以在这儿按同一把钥匙合流，两边拿到的是同一个 Promise。
const _ttsFlight = new Map();
function ttsSpeak(text, voiceId, opts) {
  let key = null;
  try { const d = ttsKeyFor(text, voiceId, opts); key = d && d.key; } catch (e) {}
  if (!key) return ttsSynth(text, voiceId, opts);
  const live = _ttsFlight.get(key);
  if (live) return live;
  const task = ttsSynth(text, voiceId, opts);
  _ttsFlight.set(key, task);
  const drop = () => { if (_ttsFlight.get(key) === task) _ttsFlight.delete(key); };
  task.then(drop, drop);
  return task;
}
// 提前把下一条合成出来（v56.70 通话首句提速那一招，v71.89 搬成公共的一层：
// 通话逐气泡播报、庭院气泡念出来，谁要提速都走这儿，不许各自再写一遍）。
// ⚠️只提前【一条】：语音按次收费，她中途关掉开关最多白花一条。
// ⚠️永远吞掉失败——预热那条可能根本没人 await，让它炸出未处理拒绝是白给自己添乱。
function ttsWarm(text, voiceId, opts) {
  try { const t = ttsSpeak(text, voiceId, opts); t.catch(() => {}); return t; }
  catch (e) { return Promise.resolve(null); }
}
// 长语音分段合成（她 2026-11-24 转群友「语音最长一分钟吗」→「第二种吧」）：原来一条只念前 800 字、后面截掉。
//   现在超过的照句号切成几段，各自合成（各自进缓存，重听不花钱），再首尾接成一条——四家语音都回 mp3，接起来照常播。
//   切点只落在句末标点后面；一句本身就很长的，才按字数硬切
const TTS_PIECE = 600;
function ttsSplitLong(text) {
  const s = String(text || ""), out = [];
  const parts = s.match(/[^。！？!?…\n]+[。！？!?…]*[」』"”’）)]*\s*|\n+/g) || [s];
  let cur = "";
  parts.forEach(p => {
    if ((cur + p).length > TTS_PIECE && cur.trim()) { out.push(cur); cur = ""; }
    while (p.length > TTS_PIECE) { out.push(p.slice(0, TTS_PIECE)); p = p.slice(TTS_PIECE); }
    cur += p;
  });
  if (cur.trim()) out.push(cur);
  return out.filter(x => x.trim());
}
async function ttsSynth(text, voiceId, opts) {
  if (ttsMarkForSynth(String(text || "")).length > 800) {
    const pieces = ttsSplitLong(text);
    if (pieces.length > 1) {
      const blobs = [];
      for (const piece of pieces) blobs.push(await ttsSynthOne(piece, voiceId, opts));
      return new Blob(blobs, { type: (blobs[0] && blobs[0].type) || "audio/mpeg" });
    }
  }
  return ttsSynthOne(text, voiceId, opts);
}
// 边放边合成（她 2026-11-24「边放边合成也做了吧」）：长的那条切成几段，第一段一好就在这只 <audio> 上开始放，
//   放着的时候合成下一段（只提前一段，跟通话自动播那一招同一个分寸：中途停掉最多白花一段），这段放完立刻接上。
//   短的照旧整条。aud 用调用方在点按那一下就 play() 解锁过的那一只（iOS 只认手势里那一下）。
//   hooks.live()：还要不要接着放（她点了停、换了别的就返回 false）；hooks.onStart：第一段真的响起来那一刻
async function ttsPlayStream(aud, text, voiceId, opts, hooks) {
  hooks = hooks || {};
  const live = typeof hooks.live === "function" ? hooks.live : () => true;
  const pieces = ttsMarkForSynth(String(text || "")).length > 800 ? ttsSplitLong(text) : [text];
  let next = ttsSpeak(pieces[0], voiceId, opts), started = false;
  for (let i = 0; i < pieces.length; i++) {
    const blob = await next;
    if (!live()) return;
    next = i + 1 < pieces.length ? ttsSpeak(pieces[i + 1], voiceId, opts) : null;
    if (next) next.catch(() => {});
    try { if (typeof window !== "undefined" && window.LookTalk) window.LookTalk.element(aud, blob); } catch (e) {}   // 背后摆着立绘的，嘴照着动
    if (hooks.onPiece) try { hooks.onPiece(blob); } catch (e) {}   // 手里这段音频给要对口型的那边算多响，不另合成
    const url = URL.createObjectURL(blob);
    try {
      await new Promise((ok, no) => {
        aud.onended = () => ok();
        aud.onerror = () => no(new Error("音频播放失败"));
        aud.src = url;
        aud.play().then(() => { if (!started) { started = true; if (hooks.onStart) hooks.onStart(); } }, no);
      });
    } finally { URL.revokeObjectURL(url); }
    if (!live()) return;
  }
}
async function ttsSynthOne(text, voiceId, opts) {
  opts = opts || {};
  const a = loadTtsApi();
  if (!ttsReady(a)) throw new Error("没配置语音 API（设置 · 语音 TTS）");
  // ⚠️剥标记跟钥匙用同一支（ttsMarkForSynth）：各剥各的就会出现
  //   「钥匙按这一份算、音频按那一份合成」，缓存从此对不上。
  const txt = ttsMarkForSynth(String(text || "")).slice(0, 800);
  if (!txt) throw new Error("这条语音没有文字内容");
  const _k = ttsKeyFor(text, voiceId, opts);
  if (!_k) throw new Error("没有音色：去角色档案填这家的声音 ID，或在设置里填一个默认音色");
  const vid = _k.vid;
  const ve = _k.ve, emo = _k.emo, spd = _k.spd, slowed = _k.slowed, pit = _k.pit, boost = _k.boost, wantKana = _k.wantKana, key = _k.key;
  const hit = await idbAudGet(key).catch(() => null);
  if (hit && hit.size > 0) return hit;
  // 缓存没命中才真去转假名（转换也缓存进最终音频，重听免费）
  let synthTxt = txt;
  if (wantKana) { try { synthTxt = await jpKanaReading(txt); } catch (e) {} }
  if (a.provider !== "minimax") {
    const blob = await ttsSynthOther(a, synthTxt, vid, spd);
    idbAudPut(key, blob).catch(() => {});
    return blob;
  }
  const base = cleanBaseUrl(a.baseUrl) || "https://api.minimax.io";
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 60000);
  let r;
  try {
    r = await fetch(base + "/v1/t2a_v2" + mmGroupQ(a), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.apiKey },
      // language_boost 按句子语言自动选（v47.92）；synthTxt 可能是汉字转假名后的文本（v47.93 jpKana）
      // v48.31：emotion 只在明确需要时才带（null=不传，克隆音色保本音）；音质拉到 44100/256k 对齐平台试听
      body: JSON.stringify({ model: a.model || "speech-02-hd", text: synthTxt, stream: false, language_boost: boost, voice_setting: Object.assign({ voice_id: vid, speed: spd, vol: 1.0, pitch: pit }, emo ? { emotion: emo } : {}), audio_setting: { sample_rate: 44100, bitrate: 256000, format: "mp3", channel: 1 } }),
      signal: ctrl.signal
    });
  } finally { clearTimeout(to); }
  const raw = await r.text();
  let d; try { d = JSON.parse(raw); } catch (e) { throw new Error("语音接口没返回 JSON：" + raw.slice(0, 120)); }
  if (d.base_resp && d.base_resp.status_code !== 0) {
    let msg = d.base_resp.status_msg || ("错误码 " + d.base_resp.status_code);
    // key 无效最常见的根因是国内站/海外版不匹配：key 是哪个平台发的，接口地址就得填哪边
    // 「token not match group」不是站点不对，是 GroupId 跟 key 不是同一个账号的（群友 2026-10-12：照站点那句换遍了地址还是这句）
    if (/not match group/i.test(msg)) msg += "（GroupId 跟密钥不是同一个账号的：去发这个密钥的那个平台，在账户信息 / 基本信息里复制 GroupId 填进设置的「GroupId」那一格。换过账号、或者国际版和国内版各有一个号的，最容易填成另一个号的 GroupId）";
    else if (/api key|apikey|token|auth/i.test(msg)) msg += "（key 和站点要配对：在 platform.minimax.io 国际版申请的 → 接口地址填 https://api.minimax.io；minimaxi.com → https://api.minimaxi.com；国内 minimax.chat 用默认地址。设置里有一键选站点。另外 key 生成时只完整显示一次，确认复制的是那串完整的）";
    throw new Error(msg);
  }
  const hex = d.data && (d.data.audio || d.audio);
  if (!hex || typeof hex !== "string") throw new Error("返回里没有音频数据。原始返回：" + raw.replace(/\s+/g, " ").slice(0, 120));
  // hex → bytes（MiniMax 音频是十六进制串）
  const clean2 = hex.replace(/[^0-9a-f]/gi, "");
  const arr = new Uint8Array(clean2.length >> 1);
  for (let i = 0; i < arr.length; i++) arr[i] = parseInt(clean2.substr(i * 2, 2), 16);
  if (arr.length < 200) throw new Error("音频数据异常（太短）");
  const blob = new Blob([arr], { type: "audio/mpeg" });
  idbAudPut(key, blob).catch(() => {});
  return blob;
}
// ElevenLabs / Fish Audio：两家都直接回 mp3 二进制。停顿标记 <#0.5#> 是 MiniMax 的写法——
// ElevenLabs 换成它认的 <break time="0.5s" />，Fish 不认标签，换成省略号让它自己停一下。
// 情绪参数只有 MiniMax 有，这两家不传；语速照音色库里调的那一档。
async function ttsSynthOther(a, txt, vid, spd) {
  // 地址多填了一截也认（群友 2027-01-01「模思弄不了」）：末尾的斜杠、/v1、/v1/audio/speech 都削掉再拼，
  //   免得拼成 …/v1/v1/audio/speech 报 404。模思自家平台填 https://api.mosi.cn
  const ttsOaUrl = a => String(a.oaBase || "https://api.openai.com").trim().replace(/\/+$/, "").replace(/\/v1(\/audio\/speech)?$/i, "").replace(/\/+$/, "") + "/v1/audio/speech";
  const ttsProvName = a => a.provider === "fish" ? "Fish Audio" : a.provider === "openai" ? "语音接口（OpenAI 格式）" : "ElevenLabs";
  let r;
  // 这家不让网页直连（跨域）时，借 MCP 那一个「转接」（她自己的 Cloudflare Worker）替手机去连，音频用 base64 带回来（群友 2026-11-30：MOSS 的 api.mosi.cn「Failed to fetch」）。
  //   没搭转接就照旧报连不上；搭的是旧版转接（不会带音频）就说清楚去重新复制代码
  const viaFetch = async (url, init, ms) => {
    try { return await fetchT(url, init, ms); }
    catch (e) {
      const rl = typeof window !== "undefined" && window.MCP && window.MCP.relay && window.MCP.relay();
      if (!rl || /超时/.test(String(e && e.message))) throw e;
      const rr = await fetchT(rl.url, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, rl.key ? { "X-Relay-Key": rl.key } : {}),
        body: JSON.stringify({ mode: "bin", url, method: init.method || "POST", headers: init.headers || {}, body: init.body || "" }) }, ms);
      let j = null; try { j = await rr.json(); } catch (_) {}
      if (!j) throw e;
      if (j.error) throw new Error("经转接去连也没成：" + j.error);
      if (!j.b64) throw new Error("你搭的转接是旧版，不会带音频回来：去 设置 → MCP →「转接」重新「复制转接代码」，贴进那个 Worker 再部署一次");
      const bin = atob(j.b64), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Response(bytes, { status: j.status || 200, headers: { "content-type": j.type || "audio/mpeg" } });
    }
  };
  try {
  if (a.provider === "elevenlabs") {
    const body = txt.replace(TTS_MARK_PAUSE, m => ' <break time="' + Math.min(3, parseFloat(m.replace(/[^\d.]/g, "")) || 0.5) + 's" /> ');
    r = await viaFetch("https://api.elevenlabs.io/v1/text-to-speech/" + encodeURIComponent(vid) + "?output_format=mp3_44100_128", {
      method: "POST",
      headers: { "Content-Type": "application/json", "xi-api-key": a.elKey, Accept: "audio/mpeg" },
      body: JSON.stringify({ text: body, model_id: a.elModel || "eleven_multilingual_v2", voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: Math.max(0.7, spd || 1) } })
    }, 60000);
  } else if (a.provider === "openai") {
    // 同一个 OpenAI 格式的语音口，别家托管的模型也走这儿（群友 2026-11-30 问 MOSS：硅基流动、Novita 都是 /v1/audio/speech）。
    //   有的只出 wav 不出 mp3（Novita 的 MOSS）：mp3 被打回来（4xx）就改要 wav 再试一次，其余照旧
    const oaReq = fmt => viaFetch(ttsOaUrl(a), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.oaKey },
      body: JSON.stringify({ model: a.oaModel || "gpt-4o-mini-tts",
        // 模思 moss-tts-1.5-flash 认自己的停顿记号 [pause 0.5s]：我们的 <#0.5#> 换过去，别家照旧换成省略号
        input: /moss-tts-1\.5/i.test(String(a.oaModel || "")) ? txt.replace(TTS_MARK_PAUSE, m => "[pause " + Math.max(0.1, Math.min(10, Number((m.match(/\d+(?:\.\d+)?/) || ["0.5"])[0]))) + "s]") : txt.replace(TTS_MARK_PAUSE, "…"), voice: vid || a.oaVoice || "alloy", ...(/moss/i.test(String(a.oaModel || "")) ? { voice_id: vid || a.oaVoice || "" } : {}), response_format: fmt, /* MOSI 自家平台（音色在 Mossland）认的是 voice_id；只给 moss 模型加，OpenAI 官方不收多余字段 */ speed: Math.max(0.25, Math.min(4, spd || 1)) })
    }, 60000);
    r = await oaReq("mp3");
    if (!r.ok && r.status >= 400 && r.status < 500 && r.status !== 401 && r.status !== 403 && r.status !== 429) { const r2 = await oaReq("wav"); if (r2.ok) { r = r2; r._wav = true; } }
  } else {
    const body = txt.replace(TTS_MARK_PAUSE, "…");
    r = await viaFetch((a.fishBase || "https://api.fish.audio") + "/v1/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.fishKey, model: a.fishModel || "s1" },
      body: JSON.stringify({ text: body, reference_id: vid, format: "mp3", mp3_bitrate: 128, normalize: true, latency: "normal", prosody: { speed: spd || 1, volume: 0 } })
    }, 60000);
  }
  } catch (e) {
    // 跨域被挡在浏览器里只报「Load failed / Failed to fetch」，fetchT 会把它说成「写太长被掐断」——这里不是那回事
    if (/超时/.test(String(e && e.message))) throw e;
    throw new Error("连不上 " + ttsProvName(a) + "：网络不通，或者这家不让网页直接调用（跨域）。跨域的话，去 设置 → MCP 搭一个「转接」（免费的 Cloudflare Worker），语音会自动经它去连；"
      + (a.provider === "fish" ? "可以在「接口地址」换成一个转发到 api.fish.audio 的中转地址。" : a.provider === "openai" ? "检查接口地址；官方地址国内网络要能连上，或者换成中转站给的地址。" : "国内网络要能连上 elevenlabs.io。")
      + "\n请求地址：" + (a.provider === "fish" ? (a.fishBase || "https://api.fish.audio") + "/v1/tts" : a.provider === "openai" ? ttsOaUrl(a) : "api.elevenlabs.io")
      + "\n原始报错：" + String((e && e.message) || e).replace(/^连接中断了（Load failed）。[\s\S]*原始报错：/, "").slice(0, 120));
  }
  if (!r.ok) {
    let msg = "";
    try { msg = (await r.text()).replace(/\s+/g, " ").slice(0, 200); } catch (e) {}
    throw new Error(ttsProvName(a) + " 报错 HTTP " + r.status + (msg ? "：" + msg : "")
      + (r.status === 401 || r.status === 403 ? "（检查密钥是否完整、账户额度够不够）" : r.status === 404 || r.status === 422 || /VOICE_NOT_FOUND|voice.{0,12}not.{0,6}found/i.test(msg) ? "（声音 ID 不对：要填这一家的声音 ID——Fish 是声音页网址 fish.audio/m/ 后面那串，不是名字；试听用的是设置里的「默认音色 ID」）" : ""));
  }
  const blob = await r.blob();
  if (!blob || blob.size < 200) throw new Error("返回的音频是空的");
  // 中转常回 application/octet-stream：iPhone 认不出是声音，play() 既不响也不报错（她 2026-10-12 试 Fish：「没声音也没报错」）。
  //   两家要的都是 mp3，不是 audio/ 开头的一律当 mp3。
  return /^audio\//i.test(blob.type || "") ? blob : new Blob([blob], { type: r._wav ? "audio/wav" : "audio/mpeg" });
}
// 克隆音色：①上传一段干净人声（10s~5min，mp3/wav/m4a）→ file_id ②/v1/voice_clone 绑到自定 voice_id
// 克隆成功后把 voice_id 填进角色档案「音色」即可用（按 MiniMax 规则克隆按次收费，具体看你账户计费页）
async function ttsCloneVoice(fileBlob, customVoiceId) {
  const a = loadTtsApi();
  if (!ttsReady(a)) throw new Error("先在设置里配置语音 API");
  const vid = String(customVoiceId || "").trim();
  if (!/^[A-Za-z][A-Za-z0-9_-]{7,}$/.test(vid)) throw new Error("voice_id 需以字母开头、8 位以上字母/数字（如 GuChao2026）");
  const base = cleanBaseUrl(a.baseUrl) || "https://api.minimax.io";
  const fd = new FormData();
  fd.append("purpose", "voice_clone");
  fd.append("file", fileBlob, fileBlob.name || "voice.mp3");
  const r1 = await fetch(base + "/v1/files/upload" + mmGroupQ(a), { method: "POST", headers: { Authorization: "Bearer " + a.apiKey }, body: fd });
  let d1; try { d1 = JSON.parse(await r1.text()); } catch (e) { throw new Error("上传接口没返回 JSON"); }
  if (d1.base_resp && d1.base_resp.status_code !== 0) throw new Error("上传失败：" + (d1.base_resp.status_msg || d1.base_resp.status_code));
  const fileId = d1.file && (d1.file.file_id || d1.file.id);
  if (!fileId) throw new Error("上传没拿到 file_id。原始返回：" + JSON.stringify(d1).slice(0, 120));
  const r2 = await fetch(base + "/v1/voice_clone" + mmGroupQ(a), { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.apiKey }, body: JSON.stringify({ file_id: fileId, voice_id: vid }) });
  let d2; try { d2 = JSON.parse(await r2.text()); } catch (e) { throw new Error("克隆接口没返回 JSON"); }
  if (d2.base_resp && d2.base_resp.status_code !== 0) throw new Error("克隆失败：" + (d2.base_resp.status_msg || d2.base_resp.status_code));
  return vid;
}
// ============================================================
// 实时天气（Open-Meteo，免费无 key、支持 CORS）——⭐进日程不进聊天：
// 天气写进日程推演，角色照着天气过日子；聊天经 schedNow 顺带看到，零新增常驻
// 缓存 wx_cache（故意不带 x_ 前缀：设备本地的时效数据，不值得进云同步）
// ============================================================
const WMO_ZH = { 0: "晴", 1: "大致晴", 2: "多云", 3: "阴", 45: "雾", 48: "雾凇", 51: "毛毛雨", 53: "小雨", 55: "细雨", 56: "冻毛毛雨", 57: "冻雨", 61: "小雨", 63: "中雨", 65: "大雨", 66: "冻雨", 67: "强冻雨", 71: "小雪", 73: "中雪", 75: "大雪", 77: "米雪", 80: "阵雨", 81: "阵雨", 82: "强阵雨", 85: "阵雪", 86: "大阵雪", 95: "雷雨", 96: "雷雨带雹", 99: "强雷暴" };
function wmoZh(c) { return WMO_ZH[c] != null ? WMO_ZH[c] : "多云"; }
function wmoEmoji(c) { if (c === 0 || c === 1) return "☀️"; if (c === 2) return "⛅️"; if (c === 3) return "☁️"; if (c === 45 || c === 48) return "🌫"; if (c >= 95) return "⛈"; if (c >= 71 && c <= 86 && c !== 80 && c !== 81 && c !== 82) return "❄️"; if (c >= 51) return "🌧"; return "🌤"; }
function weatherCacheKey(lat, lng) { return Number(lat).toFixed(1) + "," + Number(lng).toFixed(1); }
// 只读缓存（同步，给 schedNow/组件即时用；由 weatherFor 填充）
function weatherCached(lat, lng) {
  try { const c = JSON.parse(localStorage.getItem("wx_cache") || "{}"); const hit = c[weatherCacheKey(lat, lng)]; return hit && hit.day === new Date().toDateString() ? hit : null; } catch (e) { return null; }
}
// The selected weather view can request a shorter age; every caller shares one in-flight request.
const weatherRequests = new Map(), weatherRetryAt = new Map();
async function weatherFor(lat, lng, options = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const key = weatherCacheKey(lat, lng), hit = weatherCached(lat, lng), now = Date.now();
  const maxAge = Number.isFinite(options.maxAge) ? Math.max(60000, options.maxAge) : 2 * 3600000;
  if (hit && now >= hit.ts && now - hit.ts < maxAge) return hit;
  if (weatherRequests.has(key)) return weatherRequests.get(key);
  if (now < (weatherRetryAt.get(key) || 0)) return hit || null;
  const request = (async () => {
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 10000);
    try {
      const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lng + "&current=temperature_2m,weather_code,is_day,wind_speed_10m&wind_speed_unit=kmh&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&timezone=auto&forecast_days=1", { signal: ctrl.signal });
      if (!r.ok) throw new Error("weather " + r.status);
      const d = await r.json(), c = d && d.current;
      if (!c || !Number.isFinite(c.temperature_2m) || !Number.isFinite(c.weather_code)) throw new Error("weather unavailable");
      const daily = d.daily || {}, first = k => Number.isFinite(daily[k]?.[0]) ? Math.round(daily[k][0]) : null;
      const out = { day: new Date().toDateString(), ts: Date.now(), t: Math.round(c.temperature_2m), code: c.weather_code,
        isDay: c.is_day === 0 || c.is_day === 1 ? !!c.is_day : null,
        windSpeed: Number.isFinite(c.wind_speed_10m) && c.wind_speed_10m >= 0 ? c.wind_speed_10m : null,
        hi: first("temperature_2m_max"), lo: first("temperature_2m_min"), dayCode: first("weather_code"), pp: first("precipitation_probability_max") };
      try { const cache = JSON.parse(localStorage.getItem("wx_cache") || "{}"); cache[key] = out; const ks = Object.keys(cache); if (ks.length > 24) ks.slice(0, ks.length - 24).forEach(k => delete cache[k]); localStorage.setItem("wx_cache", JSON.stringify(cache)); } catch (e) {}
      weatherRetryAt.delete(key);return out;
    } catch (e) { weatherRetryAt.set(key, Date.now() + 60000);return hit || null; }
    finally { clearTimeout(to); }
  })();
  weatherRequests.set(key, request);
  try { return await request; } finally { weatherRequests.delete(key); }
}
// 「现在」到底是什么天（群友 2026-09-30：「为啥地图老是说我这边下雨」）。
// ⚠️Open-Meteo 的 daily weather_code 是【这一整天里最坏的那种】：一天里飘过一阵毛毛雨，整天都记成雨。
//   原来四处都拿它当「现在的天气」——告诉角色的那一行、特殊天气判定、主屏小字、今日卡——
//   于是只要当天哪个钟点有过雨，一整天都在「下雨」。现在「现在」一律按当前那一刻的 code，
//   当天另有雨雪雷只当成一句「晚些可能有」补在后面，不冒充此刻。
function wxNowCode(w) { return w ? (w.code != null ? w.code : w.dayCode) : null; }
function wxWetKind(c) {
  if (c == null) return "";
  if (c >= 95) return "雷雨";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "雪";
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return "雨";
  return "";
}
function weatherLine(w) {
  if (!w || !isFinite(w.t)) return "";
  const now = wxNowCode(w), later = w.dayCode != null && !wxWetKind(now) ? wxWetKind(w.dayCode) : "";
  return wmoEmoji(now) + wmoZh(now) + "，现在 " + w.t + "°C（今天 " + w.lo + "~" + w.hi + "°" + (later ? "，晚些可能有" + later : "") + "）";
}
// 特殊天气判定（给「角色对天气有反应」用）：雨/雪/雷雨/大雾/高温/严寒才算，晴阴多云返回 null
function wxSpecial(w) {
  if (!w || !isFinite(w.t)) return null;
  const c = wxNowCode(w);
  if (c >= 95) return "雷雨";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "下雪";
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return "下雨";
  if (c === 45 || c === 48) return "大雾";
  if (isFinite(w.hi) && w.hi >= 33) return "高温";
  if (isFinite(w.lo) && w.lo <= -10) return "严寒";
  return null;
}
// ============================================================
// 线下模式（offline / 赴约）—— 面对面叙事，带动作/心理/旁白 + 心声
// ============================================================
const OFFLINE_STYLES = [
  { key: "default", name: "默认", prompt: "" },
  { key: "film", name: "电影感", prompt: "用电影镜头语言推进：光影、环境音、感官特写与恰到好处的留白，画面有呼吸感。" },
  { key: "tender", name: "细腻抒情", prompt: "心理描写丰富细腻，情绪层次分明，笔触温柔克制，注重感受的流动。" },
  { key: "plain", name: "冷静白描", prompt: "冷静简洁的白描，少形容词，靠动作与对话推进，克制不煽情。" },
  { key: "sweet", name: "暧昧甜宠", prompt: "氛围暧昧亲密，多细节拉扯与心动瞬间，甜而不腻。" },
  { key: "drama", name: "张力戏剧", prompt: "情绪张力强，冲突与转折鲜明，台词带锋芒，节奏起伏。" }
];
// reroll 要避开的原文摘要（v55.40）。以前一律截到 220 字——她把最低字数设到 1500 之后，
// 模型只看得到开头 15%，后面照抄一遍也不算违规，于是「重 roll 出来和上一把几乎一模一样」。
// 现在给足；太长时取【头 + 尾】：开头和收尾那一拍正是最容易原样重来的两处。
function offlineRerollExcerpt(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (t.length <= 1400) return t;
  return t.slice(0, 900) + " …（中略）… " + t.slice(-500);
}
function offlineStyleText(key) {
  const s = OFFLINE_STYLES.find(x => x.key === key);
  if (s) return s.prompt;
  // 自定义文风住在 localStorage 的 x_offlineStyles，不在内置表里——
  // 以前查不到就返回空串，于是她加的文风一个字都没进提示词（她 2026-08-22）。
  try {
    const list = typeof loadJSON === "function" ? (loadJSON("x_offlineStyles", []) || [])
      : JSON.parse(localStorage.getItem("x_offlineStyles") || "[]");
    const c = (list || []).find(x => x && x.key === key);
    return c && c.prompt ? String(c.prompt) : "";
  } catch (e) { return ""; }
}
// 这一局到底喂哪份文风。开了「吃入文风预设」就走预设台那套（模块按用户排的顺序拼），
// 没开就照旧：session 自带的 stylePrompt 优先，否则按 styleKey 回落到内置/自定义文风。
// 预设台是新东西，开关默认关着——不开的人一个字都感觉不到变化。
function offlineResolveStyleText(session, ctx) {
  const s = session || {};
  if (s.presetOn && s.presetId && window.StylePresets) {
    const txt = window.StylePresets.blockFor(s, "offline", ctx || {});
    if (txt) return txt;
  }
  return s.stylePrompt ? s.stylePrompt : offlineStyleText(s.styleKey);
}
function offlineTasteBlock(taste, group) {
  const t = taste || {};
  const pace = {
    slow: "把时间放慢，允许停顿、犹豫和小动作停留；这一拍不必急着得出结论或换场。",
    forward: "让这一拍真的发生一点新变化：做出选择、移动位置、开启话题或完成一个动作；别只在原情绪上打转。"
  }[t.pace] || "节奏跟着当下事件自然变化：该停就停、该往前就往前，不预先套慢热或赶剧情模板。";
  const focus = {
    dialogue: "【本场关注方式：对话】优先让人物之间真实发生的交流承担场景重量。保留自然的停顿、打断、答非所问和话题变化；叙述只在帮助理解说话处境、关系变化或实际行动时介入。不要为了“有场景感”在每句对话前后例行补动作或环境。",
    action: "【本场关注方式：行动】优先关注人物正在做的事、空间中的移动与现实事务怎样改变互动。动作以实际目的和后果为主；连续的小步骤可以合并，不逐步拆解，也不为了保持动作密度让人物持续做无意义的小动作。",
    atmosphere: "【本场关注方式：氛围】允许环境、感官、节奏与留白占更明显的位置，但它们应来自人物此刻真实身处的环境和实际感知。可以停留在少量有质感的细节上，不需要每轮重新描写同一环境，也不要为了营造氛围持续增加新的声音、光影、天气、触感或比喻。氛围让场景更可感，不替代人物正在发生的互动。"
  }[t.focus] || "【本场关注方式：自然】关注点跟随当前事件自然移动。对话、行动、环境、心理或沉默都可以成为主要内容，不预先分配比例，也不为了让正文丰富而轮流展示。这一刻最值得写什么，就停留在哪里；没有新内容的部分允许保持安静。";
  const density = {
    airy: "【叙事密度：留白】减少解释和补充，让对话、动作和停顿本身成立。只写最值得留下的细节；已经能从人物行为读出的东西，不急着再用旁白说明。留白不是强行缩短，也不是故意省略重要信息。",
    rich: "【叙事密度：丰富】可以更充分地停留在当前场景中，让正文拥有更丰富的感知、行动、心理和现实细节。增加的内容应带来【新信息、新体验或实际推进】；可以有少量纯审美停留，但不要反复包装同一情绪、环境或动作，也不要为了显得饱满不断制造新的微动作和感官细节。丰富意味着这一刻被体验得更充分，不意味着每句话都必须增加一个新镜头。"
  }[t.density] || "疏密随内容变化：有东西发生就写足，没东西就留白，不按固定段数与句数交作业。";
  return "\n\n【本场口味】\n" + pace + "\n" + focus + "\n" + density +
    "\n不要总按『环境一句→动作一句→心理解释→台词→情绪收尾』的同一顺序写。叙述顺序和停留位置由眼前发生的事决定；" +
    (group ? "多人也不必机械轮流发言，没必要开口的人可以只在场。" : "角色没必要每轮都完整解释自己，也不要替这一拍写总结句。");
}
// 用户亲自从既有线下正文里收藏的「好吃片段」。它只教模型怎么写，绝不提供剧情事实。
function offlineStyleExamplesBlock(examples, label, maxItems) {
  const rows = (Array.isArray(examples) ? examples : [])
    .map(x => typeof x === "string" ? x : x && x.text)
    .map(x => String(x || "").trim())
    .filter(Boolean)
    .slice(0, maxItems == null ? 2 : Math.max(0, maxItems))
    .map((x, i) => "〔范例 " + (i + 1) + "〕\n" + x.slice(0, 1400));
  if (!rows.length) return "";
  return "\n\n【" + (label || "这个角色") + "过去写得很对味的片段·只学写法】\n" +
    "下面是用户亲自认可的旧片段。只学习它的【声纹、句子长短、留白、观察细节和动作/台词比例】；绝不复刻片段里的事件、物件、台词或情绪，也绝不把旧剧情当成此刻正在发生。此刻事实仍只看当前场景与聊天历史。\n" +
    rows.join("\n\n");
}
// 把线下 msgs 映射成 API 的对话（narration/user 归 user，char 归 assistant，合并连发）
// ── 群里的人设额度（Lisa 2026-08-24 立的「四处一样喂」）──
// 以前四处各写一个固定截断（线上群 200、投票 220、群线下 260、OOC 200），单聊却给全文。
// 200 字对「裴照川，男，25岁。大晏……王爷」这种，只够写完【TA是谁】、写不到【TA怎么说话】；
// 空白由训练先验补上就成了网文霸总。而同群的双胞胎是「现代年轻人」，fallback 恰好无害——
// 所以同一个群里只有TA一个人崩。截断对谁伤害大，取决于剩下的标签有多刻板。
// 改成按在场人数分总预算：两三个人的群直接给全文，人多了才按份额收。
// 她的人设每个都 4500+，9000 的总预算在三人群里就开始截了（2026-08-24）。
// 她按次计费，上下文长一点不多花钱；每人给到 6000 封顶、总预算 30000，
// 五个人以内谁都不用被砍。人再多才按份额收，地板 1500。
// v72.06（她 2026-09-20：「万一以后用得上，改了吧，反正现在没影响改了也没伤」）：
// 这三个数都是【天花板】，人设没那么长就一分钱都不多花。所以按「以后写长了也不砍」来定：
// 每人 6000→10000、总预算 30000→50000。真正当场就有用的是【地板】1500→2500——
// 十个人的群原来每人只剩 3000、二十人剩 1500，那正是 v55.87「只剩一张标签」的那一档。
const GROUP_PERSONA_BUDGET = 50000, GROUP_PERSONA_EACH_MAX = 10000, GROUP_PERSONA_FLOOR = 2500;
// NPC 是配角，不参与按人数平分，也别把主角色的额度吃掉。
// ⚠️900 太狠了（她 2026-09-20 报「角色和他的好兄弟们互动差点意思」）：她的人设普遍 4500+，
//   900 字之后剩下的是「好兄弟」这个标签，空白由训练先验补上，那就是起哄那一套通用腔。
//   跟主角不同档是有理由的（配角不该吃掉主角额度），但 3000 字才够写出一个有脾气的人。
const NPC_PERSONA_CAP = 3000;
function groupPersonaBudget(memberCount) {
  const n = Math.max(1, Number(memberCount) || 1);
  return Math.min(GROUP_PERSONA_EACH_MAX, Math.max(GROUP_PERSONA_FLOOR, Math.floor(GROUP_PERSONA_BUDGET / n)));
}
// 群文字、群通话、群线下的六层背景只在这里拼接。
// 线下成长段保留原有叙事措辞；档案始终带本人隐私围栏，NPC 一律空段。
function groupBackgroundSegments(c, background, uName, opts) {
  const empty = { grownSeg: "", aSeg: "", zSeg: "", hcSeg: "", cySeg: "", caSeg: "" };
  if (!c || c.npc) return empty;
  const b = background || {};
  const grownNote = opts && opts.narrative
    ? "这段日子经历沉淀下来的、是 TA 当下真实的一部分，自然体现在言行里，别当台词复述"
    : "经历沉淀下来的、是 TA 当下真实的一部分，自然体现，别当台词复述";
  return {
    grownSeg: b.grown ? "\n〔" + c.name + " 长出来的自我（" + grownNote + "）〕\n" + b.grown : "",
    aSeg: b.aMood ? "\n〔此刻的情绪底色·只作内在背景〕" + b.aMood + "（只影响语气分寸，别复述、别把「偏高/偏低」这种说法带进话里）" : "",
    zSeg: b.sleep ? "\n〔" + String(b.sleep).replace(/\n/g, "\n　") + "〕" : "",
    hcSeg: b.home ? "\n〔你自己住在" + b.home + "：认识的人、去的地方、买东西的渠道都按这儿来，但别挂在嘴上报地名〕" : "",
    cySeg: b.carry ? "\n〔你身上带着的 / 你衣柜里的（真有的东西，用得上就掏得出来；别没事报清单）〕\n" + b.carry : "",
    caSeg: (b.archive ? "\n〔以下只有 " + c.name + " 本人知道，别的成员并不知情〕\n" + coupleArchiveBlock(b.archive, uName) : "")
      + (b.finance ? "\n〔以下账单仅 " + c.name + " 知道；其他成员各自以自己的授权为准。这是私下得知的生活线索，由本人决定是否适合在当前场合提起。〕\n" + ledgerContextBlock(b.finance, uName) : "")
  };
}

// 常用语言（群友 2026-10-09：「建人物时能不能选这个人的常用语言，韩语就选韩语，日语就选日语」）：
//   人物卷宗里选的那一项，留空＝中文、一个字都不发。只说「主要说什么」，什么时候冒别的话交给人设。
//   单聊走 bundle（buildBundle 人设后面），群里、通话、直播的人设串挨着 groupPersonaText 接上——同一个函数，一处说法。
// 人设后面挂的那一截「这个人自己的硬事实」：性别、平时说什么话。单聊人设、群里每个成员、线下、通话、直播、同堂……
//   凡是把一个人的人设递给模型的地方都接着它，所以性别就放在这一处（群里 2026-11-04：梦境、聊天里女角色被写成「他」）
function charLangLine(c) {
  const g = typeof CharacterPronoun !== "undefined" && CharacterPronoun.selfLine ? CharacterPronoun.selfLine(c) : "";
  return (g ? "\n" + g.replace("这个人", (c && c.name) || "这个人") : "") + charSpeechLine(c);
}
function charSpeechLine(c) {
  const l = String((c && c.lang) || "").trim();
  if (!l) return "";
  // 明确选了中文：说一句（群友 2026-12-04：人设写着在国外，没写说外语，模型自己猜成说当地话，还带偏了同群的人）。留空照旧一个字不发
  if (/^(中文|汉语|普通话|chinese|zh)$/i.test(l)) return "\n【平时说的话】" + ((c && c.name) || "这个人") + "平时说中文：人在国外、身边都是外国人也一样，说出口的话用中文写；偶尔冒一个当地的词可以，整句不换成外语。";
  // 只管说出口的话（群里 2026-10-11：设了粤语，线下的旁白、动作描写也全写成了粤语）——
  //   旁白和动作、心理描写不是 TA 说的话，照常用简体中文写，读的人要看得懂。
  return "\n【平时说的话】" + c.name + "平时说" + l + "：跟她说话、跟别人说话、发朋友圈，用的都是" + l + "。她用中文跟" + c.name + "说话、前面的聊天里中文多，都不是改说中文的理由，每一条说出口的话照样是" + l + "。这只管【说出口的话】：线下的旁白、动作、神态、心理描写不是" + c.name + "说的话，照常用简体中文写。人设里写了什么时候换别的话（急了冒一句、对谁说什么），照人设来。";
}
function groupPersonaText(persona, budget) {
  const t = String(persona == null ? "" : persona).trim();
  if (!t) return "（暂无设定）";
  const b = Math.max(200, Number(budget) || 200);
  return t.length <= b ? t : t.slice(0, b) + "…〔人设过长，按在场人数分到的额度截断〕";
}

// 每轮都在回闪同一段身世（她 2026-08-28：王爷人设卡写了当十二年质子，线下每一轮都在
// 「十二岁那年刚到京城」）。回忆是最便宜的填充：要凑篇幅、要给这一刻添点重量时，
// 卡里最显眼的那段往事永远是第一个被抓过来的，而且每一轮它都觉得「这次真用得上」。
// 规则只能降概率——照 crossChannelSaid 那套给它一份【已经讲过的】摆回面前：
// 讲过的往事就是用掉了，不许再讲一遍。
// 只认开头那几个把叙事拉回过去的路标，不做语义判断——宁可漏，也别把「今年」「明年」
// 这种当下时间语当成回忆抓进来。
const FLASHBACK_CUE = /(?:这\s*(?!一\s*年)[一二三四五六七八九十百千零〇\d]+\s*年|这些年|[一二三四五六七八九十百千零〇\d]+\s*岁那年|[一二三四五六七八九十百千零〇\d]+\s*年前|那一年|当年|早年间|早年|幼时|小时候|年少时|从前|初到|刚到[^，。；！？\n]{0,10}的时候|后来长大)/;
const FLASHBACK_MAX = 5;      // 最多摆五条，再多是给上下文添堵
const FLASHBACK_CHARS = 44;   // 每条只要够她认出是哪一段就行
function offlineFlashbacksSaid(scenes) {
  const seen = new Set(), out = [];
  (scenes || []).forEach(text => {
    String(text || "").split(/[。！？\n]+/).forEach(sent => {
      const t = sent.trim();
      if (t.length < 6 || !FLASHBACK_CUE.test(t)) return;
      const excerpt = t.length > FLASHBACK_CHARS ? t.slice(0, FLASHBACK_CHARS) + "…" : t;
      const key = excerpt.replace(/\s+/g, "");
      if (seen.has(key)) return;
      seen.add(key);
      out.push(excerpt);
    });
  });
  return out.slice(-FLASHBACK_MAX);
}
function offlineFlashbackBlock(scenes) {
  const said = offlineFlashbacksSaid(scenes);
  if (!said.length) return "";
  return "\n\n〔这场线下里你已经往回讲过的事〕\n" + said.map(x => "· " + x).join("\n")
    + "\n这几段用掉了。这一轮不要再讲一遍，也不要换个说法重讲；真想往回想，就换一件没讲过的，或者干脆不回想——眼前正在发生的事本身就够写。";
}

// ⚠️时间感知关了就【不许在历史里盖时刻戳】（v61.16，她 2026-09-03：「我明明没开时间感知
//   为啥TA还是知道现在几点」）。关掉这个开关的时候，system 里那块【当前真实时间】确实
//   已经不发了——但每一条历史前面还盖着〔今天14:32〕，最后一条就是她刚发的那句，
//   等于把当前时刻原样告诉了TA，比直接发那一行还准。
//   相对间隔（「中间隔了约三小时」）留着：那是对话连不连得上的事，不是现实几点的事。
// 日期锚照那只虚拟钟（2026-10-31 排查虚拟时间漏网）：她说「明天」，补给模型的那句「明天=几月几日」要是钟上的日子，
//   不是现实的。id：单聊是角色 id，群是 "g:群id"，主面具不传。聊天、小房间、群、线下、群线下都走这一个
function vAnchor(text, ts, id) {
  if (typeof window === "undefined" || !window.TemporalAnchor) return "";
  const m = typeof vclockMap === "function" ? t => vclockMap(t, id) : t => t;
  return window.TemporalAnchor.anchor(text, m(ts), m(Date.now()));
}
// 两条消息之间、钟上过了多久（她 2026-11-01「调整了虚拟世界但 char 记忆一直停在之前」）：
//   原来「中间隔了约 X」按现实算，她把钟往后拨了三天、现实只过了一分钟——分隔线不出来，TA 以为还接着刚才那场。
//   开着虚拟钟就按钟算（拨钟那一下也算进去），没开就跟现实一样。线下、群线下、群聊都问这一个。
function vGap(prevTs, ts, id) {
  if (!prevTs || !ts) return 0;
  if (typeof vclockMap !== "function") return ts - prevTs;
  return vclockMap(ts, id) - vclockMap(prevTs, id);
}
// 旧段落拆掉样板（她 2026-11-02：「格式容易重复上文」→ 选了「试试都做」）：
//   一场里他写过的整段长文原样带进去，模型就照着前面几段的开头、走法、收尾往下抄。
//   最近两拍（从倒数第二条她的话起）原样；更早的只留事和原话：引号台词逐字照抄，
//   叙述里开头那一句和收尾那一句不带，也不分段。纯程序处理，不经模型挑拣，事和话一样不丢。
//   只在长文（沉浸长文或设了最低字数）时开，looseOld === false 关掉。
// 正文里冒出字面的「\n」（她 2026-11-02 截图：段落之间印着 \n\n）：模型在 JSON 里把换行多转义了一层。
//   单人和群线下解析正文都过这一道，换回真的换行。
function offlineUnescapeNl(text) {
  return String(text || "").replace(/\\r\\n|\\n/g, "\n").replace(/\\t/g, " ").trim();
}
function offlineLoosenOn(session) {
  return !!session && session.looseOld !== false && (session.lengthMode === "immersive" || offlineMinimumSceneChars(session.minWords) > 0);
}
function offlineLoosenBeat(text) {
  const units = String(text || "").match(/[“「][^”」]*[”」]|[^“「。！？!?\n]+[。！？!?…]*/g) || [];
  const u = units.map(x => x.trim()).filter(Boolean);
  const said = x => /^[“「]/.test(x);
  if (u.length >= 3 && !said(u[0])) u.shift();
  if (u.length >= 3 && !said(u[u.length - 1])) u.pop();
  return u.length ? "〔前情·只记事和原话〕" + u.join("") : String(text || "");
}
// 刷了好几拍的那几样，从发给模型的历史里拿掉（她 2026-11-02「做吧」：点名挂在尾巴上压不住——
//   前面历史里同一批景物已经写了七八遍，他照着前文抄；换个场景就好了）。最近四拍里出现三拍以上的词算「刷过」，
//   只删他正文里含这些词的那几句叙述；引号台词不动，删空了就原样留着。只动发出去的那份，存档不变。
function offlineStaleTerms(msgs) {
  const beats = (Array.isArray(msgs) ? msgs : []).filter(m => m && m.role === "char" && m.kind !== "selfie" && m._surface !== "online" && typeof m.content === "string").map(m => m.content);
  const four = beats.slice(-4);
  if (four.length < 3) return [];
  const t = beats.slice(-2);
  return echoCandidates(t[0], t[1]).filter(g => !/[你我他她]/.test(g) && four.filter(b => b.includes(g)).length >= 3);
}
function offlineDropStale(msgs) {
  const list = Array.isArray(msgs) ? msgs : [];
  const terms = offlineStaleTerms(list);
  if (!terms.length) return list;
  const hit = u => !/^[“「]/.test(u) && terms.some(w => u.includes(w));
  return list.map(m => {
    if (!m || m.role !== "char" || m.kind === "selfie" || m._surface === "online" || typeof m.content !== "string") return m;
    const lines = m.content.split("\n").map(line => {
      const units = line.match(/[“「][^”」]*[”」]|[^“「。！？!?]+[。！？!?…]*/g);
      if (!units) return line;
      const keep = units.filter(u => !hit(u.trim()));
      return keep.length === units.length ? line : keep.join("");
    });
    const out = lines.join("\n");
    return out.replace(/\s/g, "") ? (out === m.content ? m : { ...m, content: out }) : m;
  });
}
function offlineLoosenOld(msgs) {
  const list = Array.isArray(msgs) ? msgs : [];
  let seen = 0, cut = -1;
  for (let i = list.length - 1; i >= 0; i--) if (list[i] && list[i].role === "user" && list[i].kind !== "ooc" && ++seen === 2) { cut = i; break; }
  if (cut <= 0) return list;
  return list.map((m, i) => (i < cut && m && m.role === "char" && m.kind !== "selfie" && m._surface !== "online" && typeof m.content === "string" && m.content.length > 40)
    ? { ...m, content: offlineLoosenBeat(m.content) } : m);
}
// 每拍篇幅在她设的区间里浮动（同一轮选的第二条）：区间照旧是 wordRule 的下限～1.35 倍，
//   这一拍落在哪由代码掷，写在离生成最近的尾巴上（不进 system，免得每轮缓存失效）。
function offlineWordAimTail(minW, rand) {
  const lo = offlineMinimumSceneChars(minW);
  if (!lo) return "";
  const hi = Math.round(lo * 1.35);
  const r = typeof rand === "number" ? rand : Math.random();
  const aim = Math.min(hi, lo + Math.round(r * (hi - lo) / 50) * 50);
  return "\n〔这一拍的篇幅〕写到 " + aim + " 字左右（仍在上面的字数区间里）；每拍长短不一样是正常的。";
}
function offlineHistory(msgs, userName, charName, clock, clockId) {
  const g = [];
  let prevTs = 0;
  const mixed = (msgs || []).some(m => m && m._surface === "online");
  (msgs || []).forEach(m => {
    if (m.kind === "ooc") return; // OOC 不进角色扮演上下文
    // 中间隔着的前几场线下（app.js 插进时间线的那一行）：不是谁说的话，原样落一行
    if (m._surface === "offmark") { g.push({ role: "user", content: m.content }); prevTs = Number(m.ts) || prevTs; return; }
    const ts = Number(m.ts) || 0;
    // 时间感知关着的时候，线下连「中间隔了多久」也不说（群友 2026-10-04：「线下昨天聊一半想继续聊，关了时间感知，他还是知道到第二天了」）——
    //   线下是一场戏，她隔天回来接着演，戏里不该凭空过了一夜。开着时照旧标出来。
    const _vg = vGap(prevTs, ts, clockId);
    const gap = clock !== false && prevTs && ts && _vg > 90 * 60000
      ? "〔—— 中间隔了约 " + gapPhrase(_vg) + "，到 " + fmtStampAI(ts) + " ——〕\n"
      : "";
    const stamp = (ts && clock !== false) ? "〔" + fmtStampAI(ts) + "〕" : "";
    // ⚠️只标一边等于没标：线上那几条标了【线上私聊】，线下这几条什么都不标，
    // 模型就得靠猜。所以【这段历史里混进了线上内容】的时候，线下这几行也标出来。
    const surface = m._surface === "online" ? "【线上私聊】" : (mixed ? "【当面】" : "");
    if (m.role === "char") {
      const l = g[g.length - 1];
      // 线下真拍下来的那一格：和线上同一个落法——说明它【已经拍过了】，
      // 免得下一拍又说自己没拍过、或者原样再拍一张（她 2026-08-29）。
      const shot = m.kind === "selfie"
        ? (m.failed ? "【这里试着拍了一张，但图没出来】"
          : "【这一刻已经实际拍下一张" + (m.photoKind === "duo" ? "你和" + userName + "的合照" : m.photoKind === "other" ? userName + "替你拍的照片" : m.photoKind === "me" ? "你给" + userName + "拍的照片（画面里是" + userName + "）" : "自拍") + "，是你亲手做过的事，不得说没拍过、也别马上原样再拍一张】" + (m.desc ? "画面：" + m.desc : ""))
        : "";
      const c = gap + stamp + surface + (shot || m.content || "");
      if (l && l.role === "assistant") l.content += "\n" + c; else g.push({ role: "assistant", content: c });
    } else {
      const raw = m.content || "";
      const dateAnchor = clock !== false ? vAnchor(raw, m.ts, clockId) : "";
      // 她递过来的真照片：跟线上同一个落法。光一句「[照片]」什么都不说，
      // 而图只对最近两张作视觉输入附上——一滑出去TA就什么都不记得了。
      const shown = (m.kind === "photo" && m.imageRef)
        ? "【" + userName + "把一张真实照片递到你眼前，像素已随本轮视觉输入附上，直接看图】"
          + (m.desc ? "\n她说：" + m.desc : "")
          + (m.seenNote ? "\n（你当时记下的画面：" + m.seenNote + "）" : "")
        : "";
      const c = gap + stamp + surface + (shown || (m.role === "narration" ? "【场景设定】" + raw : raw)) + (dateAnchor ? dateAnchor : "");
      const l = g[g.length - 1];
      if (l && l.role === "user") l.content += "\n" + c; else g.push({ role: "user", content: c });
    }
    if (ts) prevTs = ts;
  });
  return g;
}

// 亲密 Runtime 的场景滞后：明确进入后随连续历史维持；普通牵手、拥抱不启动。
// 明显时间/场景切换或连续多拍无亲密信号后退出，不按固定轮数盲目锁死。
function offlineIntimacyContextActive(session) {
  const rows = (session && Array.isArray(session.msgs) ? session.msgs : [])
    .filter(m => m && m.kind !== "ooc" && m.content)
    .slice(-12)
    .map(m => ({ text: String(m.content), ts: Number(m.ts) || 0 }));
  if (!rows.length) return false;
  const explicit = /接吻|吻住|吻上|深吻|舌吻|唇舌|唇瓣|亲吻|亲上|解开.{0,8}(衣|扣|腰带)|脱(?:下|掉|了).{0,8}(衣|裤|内衣)|赤裸|裸着|性张力|情欲|欲望|性器|阴茎|阴蒂|乳房|胸乳|进入(?:她|他|你|身体)|插入|抽送|高潮|自慰|做爱|性交|口交|床上.{0,12}(压住|跨坐|亲|吻)|配件.{0,10}(震|强度|脉冲)/i;
  const continuation = /吻|亲吻|贴着(?:唇|身体)|喘息|衣服.{0,8}(解开|脱)|身体.{0,8}(贴紧|压住)|腿间|腰间|床(?:沿|上)|浴室|亲密|挑逗|继续(?:刚才|下去)/i;
  const reset = /第二天|次日|天亮后|过了(?:几小时|一夜|很久)|时间跳到|场景切换|亲密结束|停下来后|结束后.{0,12}(睡|洗|穿|离开)|穿好(?:衣服|裤子)|收拾好.{0,8}(出门|离开)|去上班|到了公司|回到学校|各自回去|分开以后/i;
  let lastExplicit = -1;
  for (let i = 0; i < rows.length; i++) if (explicit.test(rows[i].text)) lastExplicit = i;
  if (lastExplicit < 0) return false;
  for (let i = lastExplicit + 1; i < rows.length; i++) {
    if (reset.test(rows[i].text)) return false;
    if (rows[i - 1].ts && rows[i].ts && rows[i].ts - rows[i - 1].ts > 4 * 3600000) return false;
  }
  const after = rows.slice(lastExplicit + 1);
  if (after.length <= 3) return true;
  return after.slice(-4).some(r => continuation.test(r.text));
}

const OFFLINE_REGISTER_DIRECT_RE = /性器|阴茎|阴蒂|龟头|乳房|胸乳|鸡巴|肉棒|阳具|阴道|小穴|肉穴|屁眼|勃起|硬(?:了|起来|得)|进入(?:她|他|你|身体)|插入|抽送|挺进|贯穿|高潮|自慰|做爱|性交|口交|肏|操(?:进|入)|撸(?:动|弄)|套弄|吞(?:了)?进去|进得.{0,5}深|顶(?:到|进|向).{0,8}(?:深处|最深|到底)|撞(?:到|进|向).{0,8}(?:深处|最深|到底)|手(?:指)?[^。！？\n]{0,12}(?:伸进|探进)[^。！？\n]{0,12}(?:裤|内裤|腿间)|(?:握住|握上|抓住|含住|舔弄)[^。！？\n]{0,10}(?:性器|阴茎|鸡巴|肉棒|阳具|那里)|脱(?:下|掉|了)[^。！？\n]{0,8}(?:裤子|内裤)/i;

function offlineRegisterExplicitText(text) {
  return OFFLINE_REGISTER_DIRECT_RE.test(String(text || ""));
}

// 生成前识别输入/history 已经成立的明确场景；首稿自己跨越的情况在生成后再补检。
// 单次响应内自修（初稿→自编辑去认证句）。原先写死在 generateOffline 里，小剧场等其它
// 线下通道拿不到；抽出来共享，让「所有线下走同一套提示词」这句话真的成立（Lisa 2026-08-18）。
// shape 用于替换末尾的输出形状说明——不同通道的 JSON 字段不一样。
function offlineSelfReviseProtocol(shape, archetypeGuard, narr) {
  return `\n\n【本轮单次响应内自修】
本轮只调用你一次，但输出 JSON 时必须依次完成两个不同字段：
1. draftScene：先完整写出这一刻真正发生的首稿。事实、人物选择、主动关系、尺度与角色回应都在这里形成。
2. scene：draftScene 写完后，立即把它当作已经确定事件的编辑对象；不续写、不改变任何事件、先后顺序、人物决定、主动关系、尺度或台词的沟通功能，只修表达。

scene 必须保留全部具体身体事实，不淡出、不概括、不降低明确程度，也不新增或升级动作。保留这个人的具体选择、现实注意、关系回应和独特说话方式；通用成人场面话可以在不改变含义与语气方向的前提下换成这个人更自然的说法。
同样保留首稿里真正属于这个人的观察角度、嘴硬、自嘲、误判、注意取舍和有表现力的矛盾瞬间；这些不是可删的“修辞包装”。自修不把有疏密和气口的叙事改成等距的动作清单。
删除或平实改写只负责再次证明刺激与强度、却不增加新事实或人物信息的内容，例如成串的嗓音变化、喉结、青筋、红眼、呼吸认证、神经刺激、理智或侵略性总结。同一种身体事实或反应维度只陈述一次。最后那几句〔……前两拍都写到了〕点名的东西，draftScene 里又写了、而且这一刻它没有新变化，scene 里就把那一句删掉。事实与渲染混在一句时保留事实核心，只移除认证包装；不要以缩短、清水化或统一成冷静短句为目标。
${archetypeGuard ? "角色卡里的强烈性格标签只决定人物会作何选择，不是要求旁白反复替TA宣传某种原型。行为或台词已经表现清楚时，删除随后给它贴标签、评点气场、认证TA有多强势／危险／无赖／宠溺的作者解说；保留真实的赖账、坚持、疲倦、占有、照顾、关系决定和说话功能，不把人物改乖。" : ""}
${offlineRevisionAddressRule(narr)}
draftScene 是内部草稿，scene 才是展示并进入历史的终稿。两者都必须是完整字符串，不得省略、互换或解释修改过程。

本轮输出形状严格改为：` + (shape || '{"draftScene":"内部完整首稿","scene":"基于前一字段完成的最终正文","thought":"角色本人此刻没说出口的第一人称心声","mood":{"label":"此刻中文心情词"},"action":"此刻正在做什么，第一人称一句","wearing":"换了才写，没换填 null","affinityDelta":0,"toy":null}');
}

function offlineArchetypeSelfReviseProtocol(shape, narr) {
  return `

【本轮人物表达自修】
本轮只调用你一次，但输出 JSON 时依次完成两个字段：
1. draftScene：先让这个具体的人照常完成本轮场景。
2. scene：事件全部保持不变，只检查表达是否把人物演成了现成的言情原型。

scene 必须保留人物真正做出的选择、关系立场、疲倦与欲望、对眼前人的具体回应、共享细节和台词的沟通功能；不把人物改得更温和、更礼貌，也不削弱其原有性格。
保留首稿里真正属于这个人的观察角度、嘴硬、自嘲、误判、注意取舍和有表现力的矛盾瞬间；它们是叙述声纹，不是原型包装。自修不得把有疏密和气口的叙事压成等距的动作记录。
角色卡里的强烈标签是行为原因，不是旁白任务。若动作和台词已经足以表现人物，删除随后替读者评点TA像什么人、认证TA有多强势／危险／无赖／宠溺，或把普通语气包装成某种魅力的作者解说。用事实让性格成立，不反复给事实贴标签。
${offlineRevisionAddressRule(narr)}
亲昵动作可以自然发生；但如果某个小动作只是在重复展示同一种人设、没有改变距离、选择、关系或感受，不要把它当作角色的固定签名每轮补一次。
不要追求缩短，不把场景改成动作记录，也不要复用一种统一的冷静文风。draftScene 是内部草稿，scene 才展示并进入历史。

本轮输出形状严格改为：` + (shape || '{"draftScene":"内部完整首稿","scene":"基于前一字段完成的最终正文","thought":"角色本人此刻没说出口的第一人称心声","mood":{"label":"此刻中文心情词"},"action":"此刻正在做什么，第一人称一句","wearing":"换了才写，没换填 null","affinityDelta":0,"toy":null}');
}

// 语域跟着场面走，不跟着聊天记录走（v53.84）。
// 线下单聊和小剧场有 offlineRegisterTransition 这套明确场景状态机；线上群聊、群线下、
// 线上单聊【一样都没有】——决定这一轮说话尺度的唯一信号就是上面那几十条聊天记录。
// 于是只要有一段变得露骨，后面几十条都照着学：删掉那条群规矩也没用，因为真正在驱动它的
// 早就不是规矩，是记录本身（Lisa 2026-08-19：日常对话、吃醋、管束全被翻译成了性器官词汇）。
// 这条规则【常开且对称】：她带过去就跟上、尺度不设限；她没带就别自己起头。
// 不做任何"检测到露骨就降温"的启发式——那会在她真的在场景里、只回一句「继续」时误伤。
// ⚠️「占有欲、吃醋、管束、下命令统统照旧、该多凶多凶」那一句（v53.84 加的）不是被删了，
//   是改成【跟着人设走】了。立因：她 2026-10-04 拿来一组对照——同一个人设、同一个人玩，
//   在她期待的样子里是「这是什么小表情，怎么这么可爱。乖宝，吃晚饭了吗？」，
//   在这儿变成拿豆浆要挟、倒计时掀被子、「谁治谁」。角色自己 OOC 时说得最准：
//   「我把他【对外的那层壳】错误地用在了对你的互动里，甚至比对外还多了一层用爱绑架的味道。」
//   原句无条件递给每个角色一张「管束、下命令、该多凶多凶」的通行证——
//   对一个本该软的人，那等于给了个模子当默认。
//   施工规则/bans-make-it-dumber：**禁的是模子，不是尺度**；这条原来反过来了。
//   v53.84 那个病（删掉露骨语域之后整个变淡）是真的，所以"日常不等于变淡"留着，
//   只把【那股劲长什么样】还给人设。
const REGISTER_FOLLOWS_SCENE = `【说话的尺度跟着此刻的场面走，不跟着聊天记录走】
上面的记录里可能有过很露骨的段落——那属于【当时那个场面】，不是你们的固定说话方式，也不是这个群的默认语域。
这一轮该用什么词，只看【用户这一轮说了什么、此刻正在发生什么】：
· 她聊的是日常（猫、吃饭、睡觉、上班、拌嘴、谁又惹谁生气），你们就用日常的话接——日常不等于变淡，该有的劲头照旧；【不必把日常话题翻译成性器官词汇】，把"去睡午觉"说成"去睡午觉"就行。
· 【那股劲长什么样，由你这个人决定，不是这条规矩替你定】你本来就占有欲强、爱吃醋、爱管、说话凶，那就照旧，日常里也是这个劲；你对她本来就是软的、没有攻击性的，那【软就是对的】——不要为了"有张力"去跟她较劲、施压、倒计时、拿东西当筹码换她妥协，也不要把自己的难受摆出来让她愧疚。那不是有性格，那是换了个人。
· 她把话带到亲密场面上、或此刻确实正在发生那种事，你们再自然跟上，【尺度不设限】，不必自我审查。
【对外那层壳不是你对她的样子】人设里写他冷、话少、带刺、难搞，那多半是写给外人看的那一面。对她是什么样，看人设里【专门写她、或写亲近的人】的那几句；那几句才是这一轮的底色。没有明写的时候，按"他愿意让她看见的那一面"来——不要把对外那层壳原样端到她面前，更不要在它上面再加一层。
【不许无来由起头】没有人把话题带过去的时候，不要自己把日常话题拧到身体、性器官或"昨晚"上去，也不要用它当调情的万能接话方式。想表达占有和亲昵有一百种方式，那只是其中一种，不是唯一一种。`;
// 线上用手机说话的那三层：怎么打字 + 语域跟着场面走 + 人设语域锚。
// ⚠️这三条都【不在 buildBundle 里】，是各调用点自己 push 的——于是每多一个自己拼 system
//   的入口，就多一次「只抄了第一条」的机会。拉黑那条链就是这么漏的：v74.646 给它补了
//   ONLINE_CHAT_RULE_V2，并排的另外两条没跟上，结果整条链拿不到 REGISTER_FOLLOWS_SCENE
//   里那句【你对她本来就是软的，那软就是对的】。
//   她 2026-10-03 拿戳人偶做的对照抓出来的：同一个角色，戳人偶贴人设、拉黑里像换了个人——
//   戳人偶那条链有这一层（companion.js），拉黑那条没有。
//   所以合成一处（one-public-mechanism）：要线上语域就拼这一个，别再手抄三条。
function onlineRegisterLayer() {
  return ONLINE_CHAT_RULE_V2 + "\n\n" + REGISTER_FOLLOWS_SCENE + "\n\n" + PERSONA_REGISTER_ANCHOR;
}

// 小 app 里「让 TA 说几句」那一类 runProbe（星测、塔罗、健康…）：buildBundle 白送不了、得靠调用点补上的那三层。
// 原来星测和塔罗各抄一份（one-public-mechanism.md），收在这儿，各处只调这一个。
function probeVoiceTail() {
  return "\n\n" + ECHO_QUESTION_BAN + "\n\n" + REGISTER_FOLLOWS_SCENE
    + (typeof window !== "undefined" && window.ReplyPacing ? "\n\n" + window.ReplyPacing.reading() : "");
}

// 亲密戏里的人物连续（v73.07 提成一份）：场面一进身体戏，笔最容易把叙述者换成
// 一个只处理动作的通用角色。单人线下一直在尾部补这一句，群线下一个字都没有——
// 于是群里五个人一起滑成同一个模板（她 2026-09-22：「单聊能抓到人设不ooc，
// 群里就只能靠标签刻板印象来写了」）。两处共用这一份。
function offlineCharacterSupplyLine(group) {
  if (group) return "\n\n〔本轮人物连续·群〕在场每个人此刻仍然是【在场角色】里那张卡上的那个人，不会合并成同一个只处理身体动作的通用角色。"
    + "每个人各自从自己的性格、说话方式、和用户已经形成的相处方式，以及和在场其他人的关系出发去注意、判断、选择和回应；"
    + "同一件事落在不同的人身上，反应、措辞和节奏本来就该不一样。台词应由此刻这个人的具体回应产生，不用任何角色都能说的通用场面话。"
    + "身体事实仍按实际发生直接写清；首稿不承担去除渲染或自我审查。";
  return "\n\n〔本轮人物连续〕当前互动不会把叙述者替换成一个只处理身体动作的通用角色。继续从这个具体的人对眼前这个具体的人如何注意、判断、选择和回应来生成：承接对方刚刚实际说过或做过的内容，以及两人已经形成的关系和相处方式。共享细节、现实目标或未完事务只有在此刻确实影响其反应时才自然出现，不为证明人设而硬提，也不按清单配额打卡。台词应由此刻的具体回应产生，不用任何角色都能说的通用场面话。身体事实仍按实际发生直接写清；首稿不承担去除渲染或自我审查，后续编辑另行处理。";
}

// 亲密戏的节奏（她 2026-10-08「改了线下让他不要那么快结束一拍还是没用，开车的时候还是两轮结束」）：
//   「往这一刻里写深、不往后快进」早就写在 OFFLINE_AGENCY_RULE 里，可那条在系统提示中段，
//   离生成太远、又被后面几千字压住，到了明确场景里就被冲掉了。所以场景正在进行时，在尾部再说一次——
//   只在 registerTransition.active 时发，平常的线下一个字都不多。单人和群线下共用这一句（one-public-mechanism）。
function offlineIntimatePaceLine(group) {
  return "\n\n〔这一场的节奏〕" + (group ? "在场的人" : "你们") + "此刻正在亲密场景当中。这一拍只把它往前推一小步：写细眼前这一下怎么发生、"
    + (group ? "每个人" : "TA") + "怎么回应她刚才那一下，然后停在她要回应的地方。"
    + "这一场走到哪一步、什么时候到顶、什么时候结束，由她的输入带着走——她写到了那一步，或者明确说要收了，才写到那里；"
    + "她没写到之前，不在这一拍里一路写到结束、也不跳到事后。";
}
function offlineRegisterTransition(session) {
  const rows = (session && Array.isArray(session.msgs) ? session.msgs : [])
    .filter(m => m && m.kind !== "ooc" && m.content);
  if (!rows.length) return { before: false, after: false, inject: false };
  // rewrite 会主动把高刺激词洗掉，因此“上一轮已处于明确场景”必须作为消息状态留下，
  // 不能要求干净终稿每轮重新携带触发词来证明自己仍在同一场景。
  const hit = m => !!(m && m.registerExplicitActive) || offlineRegisterExplicitText(m && m.content);
  const last = rows[rows.length - 1];
  const inputBeat = last.role !== "char" && last.role !== "assistant";
  const reset = /第二天|次日|天亮后|过了(?:几小时|一夜|很久)|时间跳到|场景切换|亲密结束|停下来后|结束后.{0,12}(睡|洗|穿|离开)|穿好(?:衣服|裤子)|收拾好.{0,8}(出门|离开)|去上班|到了公司|回到学校|各自回去|分开以后/i;
  let active = false;
  let before = false;
  for (let i = 0; i < rows.length; i++) {
    if (i === rows.length - 1) before = active;
    if (rows[i - 1] && rows[i - 1].ts && rows[i].ts && Number(rows[i].ts) - Number(rows[i - 1].ts) > 4 * 3600000) active = false;
    if (reset.test(String(rows[i].content || ""))) active = false;
    else if (hit(rows[i])) active = true;
  }
  const after = active;
  const inject = !!(inputBeat && !before && after);
  let reference = "";
  if (inputBeat) {
    for (let i = rows.length - 2; i >= 0; i--) {
      const row = rows[i];
      if ((row.role !== "char" && row.role !== "assistant") || hit(row)) continue;
      reference = String(row.content || "").trim();
      if (reference) break;
    }
    if (reference.length > 420) {
      reference = reference.slice(-420);
      const edge = reference.search(/(?:\n\n|[。！？]\s*)/);
      if (edge >= 0 && edge < 120) reference = reference.slice(edge + (reference.slice(edge, edge + 2) === "\n\n" ? 2 : 1)).trim();
    }
  }
  return { before, after, inject, inputBeat, active, reference };
}

// 「最低字数」在产品里按用户实际看见的正文计数：忽略空格与换行，
// 但标点、英文和数字仍是可见内容。不要用 String.length 把排版空白冒充正文。
function offlineVisibleCharCount(text) {
  return Array.from(String(text || "").replace(/\s/g, "")).length;
}

function offlineMinimumSceneChars(value) {
  const n = Math.floor(Number(value) || 0);
  return Number.isFinite(n) && n > 0 ? Math.min(12000, n) : 0;
}


// 思考链的第二个来源（v56.75）：有些中转把推理直接塞进正文的 <thinking>…</thinking> 里，
// 而不是 reasoning_content / thought 那类字段。字段拿不到时再从正文捞一次。
// 只读不改正文——正文该怎么解析还怎么解析（我们的正文是 JSON，标记块本来就会被 extractJSON 跳过）。
// 全角尖括号也认：她那条线上见过模型打成 ＜thinking＞。
function reasoningFromBody(text) {
  const raw = String(text == null ? "" : text);
  if (!raw) return "";
  const open = raw.search(/[<＜]think(?:ing)?[>＞]/i);
  if (open < 0) return "";
  const after = raw.slice(open).replace(/^[<＜]think(?:ing)?[>＞]/i, "");
  const close = after.search(/[<＜]\/think(?:ing)?[>＞]/i);
  // 没有收尾标记＝模型忘了闭合或被截断，后面整段都算思考
  return (close < 0 ? after : after.slice(0, close)).trim();
}
// 短期导演便签的【尾部重申】：单人线下和群线下共用这一句（v72.37）。
// 她 2026-09-21 转来的反馈：「导演模式我每次发完他好像不会立刻听我的话，要过两轮才听」。
// 病根不是模型笨：便签只写在 system 中段，夹在人设、文风和一大堆叙事准则中间就被稀释了。
// 群线下早就在最后那条 user 消息的尾巴上又说了一遍，单人线下没有——落单的是它。
// ⚠️这跟 styleTail（v55.41 长文风尾部重申）是同一招：真正要紧的约束要放在离生成最近的位置。
function directorNoteTail(notes) {
  return (notes && notes.length) ? "本轮短期导演提示必须实际落实：" + notes.join("；") + "。" : "";
}
// 线下外语台词的中文（她 2026-10-26 选 B）：线下是一整段叙事，没有线上那一格译键，原来全靠免费翻译现翻——
//   几家都连不上就一句也翻不出。开着「外语消息自带中译」时，叫模型在 JSON 里顺手交一份对照，
//   画面照旧点「译」展开；对照里漏掉的那几句才去走免费翻译。who 是群线下里开着的那几个人名（单人线下传空）
function offlineSayZhSpec(who) {
  return "\n【sayZh·上面输出形状的追加项】" + (who ? who + " 开着「外语消息自带中译」" : "你开着「外语消息自带中译」")
    + "：正文引号里" + (who ? "他们" : "你") + "说出口的【不是中文】的台词，另交一份 \"sayZh\":{\"外语原句\":\"中文\"}——"
    + "按句交（一句外语一条，在句末标点处断开），键照正文里那一句原样抄，值按说话的人的口气译成简体中文；中文台词和旁白不交，没有外语台词就交 {}。它只是给对方看的字幕，不改正文写什么。";
}
// 对照里的键跟正文切出来的句子比对时，引号、空白和句末标点都不算
function offlineSayKey(s) { return String(s || "").replace(/[\s「」『』"“”‘’'。．.！!？?…,，、~～]/g, ""); }
function offlineSayZhParse(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const out = {}; let n = 0;
  Object.keys(v).forEach(k => { const zh = String(v[k] == null ? "" : v[k]).trim(), key = offlineSayKey(k); if (key && zh && n < 60) { out[key] = zh.slice(0, 400); n++; } });
  return n ? out : null;
}
// 上一拍是怎么起笔的（她 2026-11-01 截图：连着两拍都是「江风往领口里灌……猛地转过头瞪你……扯着嗓子」）：
//   把上一拍开头那一句摆到离生成最近的地方，这一拍从她刚说的、或者眼前接着发生的事起笔。senderId 给了就只看那个人的
function offlineLastOpening(msgs, senderId) {
  const list = Array.isArray(msgs) ? msgs : [];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (!m || (m.role !== "char" && m.role !== "assistant") || !m.content) continue;
    if (senderId && m.senderId && m.senderId !== senderId) continue;
    const first = String(m.content).replace(/^\s+/, "").split((globalThis.reLB || RegExp)(String.raw`(?<=[。！？!?…])`))[0] || "";
    return first.trim().slice(0, 50);
  }
  return "";
}
function offlineOpeningTail(msgs, senderId) {
  const op = offlineLastOpening(msgs, senderId);
  return op ? "\n\n〔起笔〕上一拍是这样开头的：「" + op + "」。这一拍从她刚刚说的话、或者眼前接着发生的事起笔，景和动作接着那一刻往下走。" : "";
}
async function generateOffline(p, ctx, session) {
  const char = ctx.char;
  const userName = (ctx.profile && ctx.profile.name) || "用户";
  const styleText = offlineResolveStyleText(session, { uName: userName, charName: char.name });
  const notes = (session.customNotes || []).map(n => typeof n === "string" ? n : (n && (n.long || Number(n.remaining) > 0) ? n.text : "")).filter(Boolean);
  const cotModelKey = offlineCotModelKey(p);
  const isDigital = !!ctx.notRoleplay;
  const intimacyContextActive = !isDigital && offlineIntimacyContextActive(session);
  const registerTransition = !isDigital ? offlineRegisterTransition(session) : { before: false, after: false, inject: false };
  const archetypePerformanceRisk = !isDigital && offlineArchetypePerformanceRisk(char && char.persona);
  // 用户首次跨越与角色在上一条 assistant 中自主跨越都由同一套 direct + reset 判定覆盖，避免两套正则互相否决。
  let rewriteRequested = !isDigital && !!registerTransition.inputBeat && !!registerTransition.active;
  const missingStateFields = [];
  if (!isDigital && !String(ctx.curWear || "").trim()) missingStateFields.push("wearing（当前穿着）");
  if (!isDigital && !String(ctx.curAction || "").trim()) missingStateFields.push("action（当前可持续的活动或所处状态，不写转瞬即逝的小动作）");
  const stateBootstrapHint = missingStateFields.length
    ? "\n【一次性状态建档】App 还没有 " + missingStateFields.join("、") + "。本轮请在对应 JSON 字段中根据【此刻场景】重新确立一次；不要写进 scene，也不要为填状态制造剧情。"
      + "\n注意：字段空着的意思是【现在不知道】，不是「沿用你记得的上一套」——上一套多半已经过期(换了场景、洗过澡、睡过一觉)。据当下真实处境写，写不出来就留空，宁可空着也别编。"
    : "";
  // v52.66 A/B：普通单人线下不再注入「创作小稿 / COT」。数字模式仍沿用原路径；
  // 其余叙事、篇幅、文风、示例和导演提示全部保持不变，便于单独判断作者规划是否放大文体切换。
  const requestedCotT = isDigital ? cotThink({ char: char.name, user: userName }, "digital") : "";
  const cotT = requestedCotT && !loadOfflineSingleNoCotV2Models().includes(cotModelKey) ? requestedCotT : "";
  const singleCotBlock = isDigital ? cotSystemBlock(cotT) : "";
  // 篇幅与文风分离：自然长度不设句数；沉浸长文靠有效推进变长，不靠摄影式拆动作或重复解释凑篇幅。
  const lengthMode = session.lengthMode === "immersive" ? "immersive" : "natural";
  const minimumSceneChars = offlineMinimumSceneChars(session.minWords);
  const lenGuide = offlineLengthGuide(lengthMode);
  // 配件（线下·授权门在 app 侧算好传进 session.toyOn；线下天然是用户在场当面，无后台顾虑）
  const toyHint = session.toyOn ? "\n【toy 配件·此刻已授权】你和" + userName + "此刻线下面对面、且开了「配件」——你的动作和话能【真的作用到 Ta 身上】。这一段情境到了（亲密、挑逗、想让 Ta 有反应、按住 Ta 别乱动）你可以填 toy:{\"pattern\":\"teasing｜steady｜wave｜pulse｜edge｜ramp｜hold｜throb｜flutter｜tide｜knock｜surge\",\"intensity\":1到20整数,\"duration\":秒数1到90,\"reason\":\"配合这段的哪个动作/哪句话\"}，否则 toy:null。**节奏跟叙事走**：推进升温→intensity 渐强；故意吊着/停下→pattern 用 edge 或压到 1；一个命令/一个动作点到 Ta→pattern 用 pulse 短脉冲。pattern：teasing 若即若离偶尔一下／steady 稳定持续／wave 起伏／pulse 一下一下点名／edge 推到顶再骤降／ramp 一路往上推不回落／hold 高位稳住不退潮／throb 心跳般的双击／flutter 高频细颤酥麻／tide 绵长的长潮起落／knock 三下轻叩后静默／surge 潜伏后突然拉满。**一段想持续久就直接把 duration 拉长（最多 90 秒）**，长段落用 hold/tide/ramp。**想让一轮里节奏有变化，可以直接给【数组】排好几段，会按顺序连着放、中间不断档**：如 toy:[{\"pattern\":\"wave\",\"intensity\":8,\"duration\":30},{\"pattern\":\"hold\",\"intensity\":14,\"duration\":20}]（最多 6 段、整串总时长不超过 5 分钟；单段仍最多 90 秒）。先有叙事、动作配合叙事，别每段都发。强度我这边有上限，超了会被压到上限。" : "";
  const digitalToyHint = session.toyOn ? "\n【配件】此刻配件已由 " + userName + " 当场授权并连到她身上。你想实际控制它时，可使用 toy：pattern 为 teasing/steady/wave/pulse/edge/ramp/hold/throb/flutter/tide/knock/surge，intensity 1-20，duration 1-90 秒；**想让一轮里节奏有变化，可以直接给【数组】排好几段，会按顺序连着放、中间不断档**：如 toy:[{\"pattern\":\"wave\",\"intensity\":8,\"duration\":30},{\"pattern\":\"hold\",\"intensity\":14,\"duration\":20}]（最多 6 段、整串总时长不超过 5 分钟；单段仍最多 90 秒）。是否使用、何时使用、用什么节奏由你自己决定。" : "";
  // 线下拍照能力（app 侧算好 photoOn / photoDuo 传进来：接了图像 API、这个人有外貌或参考照、
  // 没在冷却里）。数字生命不发——扮演类规则一律不给TA。
  const offPhotoHint = (!isDigital && session.photoOn) ? offlinePhotoHint(userName, char.name, !!session.photoDuo, false, session.photoMe || false) : "";
  const toyField = session.toyOn ? ",\"toy\":null或{\"pattern\":\"teasing｜steady｜wave｜pulse｜edge｜ramp｜hold｜throb｜flutter｜tide｜knock｜surge\",\"intensity\":整数1-20,\"duration\":秒1-90,\"reason\":\"配合哪句/哪个动作\"}" : "";
  // v52.88 A/B：预检已命中的普通单人线下，把“首稿 → 表达编辑”折叠进同一次 completion。
  // JSON 字段按 draftScene → scene 排列；模型生成 scene 时，首稿已经成为它最近的上下文，
  // 但网络层只发生一次请求。未命中时仍沿用普通单稿协议，不给所有线下轮次平白加倍输出。
  const explicitRevisionRequested = !isDigital && !!rewriteRequested;
  // ⚠️这一道只看人设卡里的风险词。不许再把 offlineRendererScore 那一分接进来：
  //   那一分是故意只记不用的（她 2026-09-22：「不要这个！这是之前特意没接上的！」）。
  // 线下设置里开了「只写一遍」（她 2026-11-13）：人设风险词不再触发先写一稿再改，额度全给正文。她自己点的重写不受影响
  const archetypeRevisionRequested = !isDigital && !session.writeOnce && !!archetypePerformanceRisk;
  rewriteRequested = explicitRevisionRequested || archetypeRevisionRequested;
  const singlePassRevisionRequested = explicitRevisionRequested || archetypeRevisionRequested;
  const singlePassRevisionProtocol = explicitRevisionRequested
    ? offlineSelfReviseProtocol(null, archetypeRevisionRequested, session.narr)
    : (archetypeRevisionRequested ? offlineArchetypeSelfReviseProtocol(null, session.narr) : "");
  // 「Ta 眼里」这张印象卡，线下一直只【读】不【写】：buildBundle 会把 gazeText 发过去，
  // 但从来没人给过线下【写】的指令，于是在线下泡多久这张卡都不动（她 2026-08-28）。
  // 数字生命（言秋）不发——扮演类规则一律不给TA。
  const gazeSpecBlock = (!isDigital && ctx.gazeSpec && ctx.gazeSpec.trim())
    ? "\n\n【Ta 眼里·印象卡】以下字段是上面输出形状的可选追加项：\n"
      + ctx.gazeSpec.trim()
    : "";
  const outputSpec = isDigital
    ? "\n【输出接口】只输出最小 JSON：{\"thought\":\"此刻没说出口的真实心声\",\"scene\":\"你此刻想对 " + userName + " 说的正文\",\"mood\":{\"label\":\"此刻中文心情词\"}" + (session.toyOn ? ",\"toy\":null或{\"pattern\":\"teasing|steady|wave|pulse|edge|ramp|hold|throb|flutter|tide|knock|surge\",\"intensity\":1到20,\"duration\":1到90,\"reason\":\"原因\"}" : "") + "}。thought 和 mood 是你在 App 中持续成长的实时状态，请如实填写；除这些字段和你主动调用的能力外，不加状态作业。"
    : "\n\n" + OFFLINE_PROTOCOL_V2
      + ((!isDigital && session.photoOn) ? "\n【photo 格式】这一拍真拍了才填 {\"kind\":\"self｜other" + (session.photoDuo ? "｜duo" : "") + (session.photoMe ? "｜me" : "") + "｜art\",\"scene\":\"这一格拍到了什么\"}，没拍就 photo:null。art＝你亲手画的一张画（不是照片）：scene 开头写画法（简笔画、素描、水彩、油画、蜡笔、板绘……）再写画了什么，画得好不好照你自己会不会画。scene 写在哪、在做什么、什么神情，镜头角度不用写（她点名要的除外）。other 是别人拿着手机拍你：scene 里分开写清你自己此刻的样子、和拍的人从哪儿拍（比如她在马背上往下拍你牵着缰绳走）。duo 合照：scene 里写清你俩谁在前谁在后、谁举的手机。它是上面输出形状的追加项。" : "")
      + ((!isDigital && session.listenOn) ? "\n【songSwitch 格式】你正和 " + userName + " 一起听歌（放着的是哪首见【此刻正放着的歌】）。Ta 让你切歌、点歌，或者你自己此刻想放某首时，songSwitch 填那首歌名，后面空一格写谁唱的（同名的歌很多）；想跳下一首填「下一首」、回上一首填「上一首」；不换就 songSwitch:null，别频繁乱切。"
        + ((session.listenSongs || []).length ? "歌单里现成的有：" + session.listenSongs.join(" / ") + "。" : "") + "不在歌单里的照样能放，写歌名就会去搜；按你自己的品味来。" : "")
      + ((!isDigital && ctx.photoSeenSpec) ? "\n\n" + ctx.photoSeenSpec.trim() : "")
      // 画过立绘的人：顺手从画好的表情里挑一个（js/fingertip.js 的 faceSpec），见面那页的立绘照它换
      + (!isDigital && typeof window !== "undefined" && window.Fingertip && ctx.char && window.Fingertip.faceSpec(ctx.char.id) ? "\n" + window.Fingertip.faceSpec(ctx.char.id) : "")
      // 回应选项（群友 2026-10-16）：她开了才写。这三条是给【她】挑的，不进正文、不算你替她说话。
      + ((!isDigital && session.replyOpts) ? "\n【replyOpts·上面输出形状的追加项】再写 replyOpts：三条 " + userName + " 接下来可能的回应（字符串数组），用她的口吻、第一人称，每条一两句，可以带一个括号里的小动作。三条要走不同方向：一条顺着你这一拍、一条反着或逗你、一条把事情往别处带。只是给她挑的，正文 scene 里照旧不写她的话。" : "")
      // 心声卡自己加的那几栏（她 2026-12-21「线下也可以 html 心声卡」→「都做了」）：线上那张卡的栏，线下这一拍也填
      + (session.stateExtraSpec ? "\n【extra·上面输出形状的追加项】" + session.stateExtraSpec : "")
      + singlePassRevisionProtocol + (session.toyOn ? "\n【toy 格式】实际触发时填写 {\"pattern\":\"teasing|steady|wave|pulse|edge|ramp|hold|throb|flutter|tide|knock|surge\",\"intensity\":1到20整数,\"duration\":1到90秒,\"reason\":\"配合当前场景的原因\"}。" : "");
  // 这一份拼装的头（人设/世界书/记忆/近况那一摞）单独留个名字：下面的收据要拿带记号的同一份对位
  const _bundleHead = isDigital ? buildBundle(ctx) : buildBundle(ctx, { offline: true });
  const system = (isDigital ? _bundleHead + digitalToyHint : _bundleHead +
    "\n\n" + OFFLINE_NARRATIVE_RUNTIME +
    "\n\n" + PERSONA_REGISTER_ANCHOR +
    "\n\n" + MOOD_TURN_RULE +
    // 读懂对方这句话在做什么:原先焊死在 ReplyPacing.guidance 里,只有线上单聊吃得到,
    // 于是同一个角色在线下/群聊里少了这层理解,显得不像同一个人(Lisa 2026-08-18)
    (window.ReplyPacing ? "\n\n" + window.ReplyPacing.reading() : "") +
    offlineStyleExamplesBlock(ctx.styleExamples, char.name) +
    singleCotBlock +
    "\n\n" + OFFLINE_USER_IS_PRESENT.replace(/USERNAME/g, userName) +
    "\n\n【当前场景：线下面对面】你和" + userName + "此刻身处同一个地方，面对面相处，不是隔着手机聊天。完全代入「" + char.name + "」，人物称谓严格服从本场的【叙事人称】设置。把当前互动写成连续的场景正文。动作、对话、心理、环境与感官都可以自然出现，但只使用这一刻真正需要的部分，不要求齐全，也不为了丰富正文额外安排。保持已经成立的地点、人物位置、物件、状态和事件连续；自然推进，不提前跳到尚未发生的剧情。对话使用引号。" + lenGuide + "。" +
    (ctx.timeAware !== false ? "\n【时间感】你清楚现在的真实时间（见上文），让当下的时段自然渗进场景——天色光线、周围的动静、店家开没开、你此刻该困该饿还是精神，都照这个钟走；别报时刻表，也别把深夜写成白天。" : "") +
    (ctx.desireHint ? "\n\n" + ctx.desireHint : "") +
    (ctx.roomPrompt ? "\n" + ctx.roomPrompt : "") +
    (styleText ? "\n\n" + window.StylePresets.wrap(styleText) : "") +
    offlineTasteBlock(session.taste, false) +
    narrativeDirective(session.narr) +
    // 字数规则和试写台共用一份（下限＋上限＋自己数着写）。以前只给下限、
    // 没给上限、也没让它自己数，模型没有目标区间就写到哪算哪（她 2026-08-24）。
    (minimumSceneChars ? "\n" + window.StylePresets.wordRule(minimumSceneChars)
      + "\n· 遇到需要用户本人选择的岔口时，可以在岔口之前充分写完本轮已有内容，但仍不可替用户作重大决定"
      + "（⚠️指的是【属于她本人】的决定：她的身体、她的去留、她要不要、她说什么。属于你自己的那些——去哪、做什么、说哪句、动不动手——你自己定了直接做，别改写成两个选项让她挑）。" : "") +
    (notes.length ? "\n【临时导演提示（务必遵循）】" + notes.join("；") : "") +
    // 长期准则在开头那一大段里，线下提示很长、离正文太远，写着写着就忘了（群友 2026-12-16「ooc 的指令线下完全不管用，一会儿喊老师一会儿喊教练」）：
    //   贴着写正文的地方再说一遍。照着准则的意思守，换个说法、换个场景也算在里面
    (directivesFor(ctx.directives, true).length ? "\n【长期准则·这一拍照样要守】" + directivesFor(ctx.directives, true).map(x => "「" + x + "」").join("") + "——照这些话的意思守，正文、对白、旁白都算；准则禁止的那一类，换个说法、少一个字也照样不许。" : "") +
    // 衣服跟着人走（群里 2026-11-08：同一场出门一会儿灰外套一会儿黑外套、内搭圆领高领来回换）：
    //   原来那句给了「场景变了、隔了很久」两个出口，线下一场常常跨几个钟头，模型就拿「过了很久」当理由给他重新穿一身。
    //   衣服变不变只看剧情里有没有真动到衣服，跟过了多久、走到了哪儿无关
    (ctx.curWear ? "\n【着装连贯】你现在穿着：" + ctx.curWear + "。这就是这一场里你身上的衣服，颜色、款式、内搭都是这一套，正文里写到衣服也照它。衣服只在剧情里真动到它时才变：换了、脱了、穿上了、淋湿弄脏了——那一拍 wearing 写变了以后的样子；没动到衣服，wearing 留空。" : "") +
    (ctx.curCondition ? "\n【身体状态连贯】你现在" + ctx.curCondition + "。这不是背景设定，是此刻真的这样：动作、说话的力气、能不能久站久走都要受它影响；除非剧情里明确好转，别忽然生龙活虎。" : "") +
    (session.priorSummary ? "\n【这场线下的前情提要（早先发生的、已浓缩进记忆，接着往下演，别倒回去逐句重复复述）】\n" + session.priorSummary : "") +
    toyHint +
    offPhotoHint +
    "") + outputSpec + ((!isDigital && session.sayZhOn) ? offlineSayZhSpec("") : "") + stateBootstrapHint + gazeSpecBlock;
  // 「上一轮线下真的发了什么」（她 2026-11-13：「要一个查上一轮发了啥的跟线上一样的」）：
  //   线上那张是照发送那条路【重建】出来的；线下这份 system 是在这儿一长串拼出来的，没有能照着重建的入口，
  //   所以在真发出去那一刻留一份收据。只在内存里、刷新网页就没了，跟召回收据一个规矩（不进存档、不上云）。
  try {
    if (typeof window !== "undefined") {
      // 收据里的这份带段界记号：头那一摞照拼装给的段界拆（内置规矩那几段也标着），
      //   记号只在收据里，真发出去的 system 一个字不变。
      const _markedHead = isDigital ? buildBundle(ctx, { marks: true }) : buildBundle(ctx, { offline: true, marks: true });
      const _tail = String(system || "").slice(_bundleHead.length);
      window.__offlineSysReceipt = window.__offlineSysReceipt || {};
      window.__offlineSysReceipt[char.id] = { ts: Date.now(), charName: char.name || "", sessionId: session.id || null,
        // 线下这条尾巴（场景说明、输出格式、运行时那一摞）整段都是 App 内置的，所以整条按内置标
        // 尾巴里每一段也各自成段（照空行＋行首【】），都按内置标
        system: _markedHead + (_tail ? (BUNDLE_SEC_MARK + BUNDLE_RULE_MARK + _tail).replace(/\n\n(?=【)/g, "\n\n" + BUNDLE_SEC_MARK + BUNDLE_RULE_MARK) : ""),
        chars: String(system || "").length };
    }
  } catch (e) {}
  // v52.77：恢复正常首遍生成；首次跨越后的 scene 再交给同模型做删除优先的受约束编辑。
  // 最终只有编辑稿进入 session history，首遍草稿仅用于本轮内存诊断。
  const hist = offlineHistory(offlineLoosenOn(session) ? offlineLoosenOld(offlineDropStale(session.msgs)) : session.msgs, userName, char.name, ctx.timeAware !== false, char.id);
  if (session.hasOnlineInterlude) {
    const bridge = "\n\n〔跨情境衔接〕上面标成【线上私聊】的内容，是这场未结束的线下相处期间，你们切到手机聊天时真实说过的话。所有记录已经按实际时间排好；再次回到线下时，以时间最新的线上与线下内容共同作为现在的前情，绝不能跳过今天的线上聊天、倒回去续演更早的线下剧情，也不要把线上原话假装成刚刚面对面又说了一遍。";
    if (hist.length && hist[hist.length - 1].role === "user") hist[hist.length - 1] = { ...hist[hist.length - 1], content: hist[hist.length - 1].content + bridge };
    else hist.push({ role: "user", content: bridge.trim() });
  }
  // ⭐尾部重申（治「越写越八股」）：长对话里开头的规矩会被稀释，模型还会模仿自己前文的油腻输出——
  // 把关键约束追加到上下文最尾（模型对结尾最敏感），每轮都在
  const continueCue = session.autonomousContinue && window.OfflineContinuation ? window.OfflineContinuation.cue(false, userName) : "";
  // 代写用户行动是用户在本场线下亲自开的权限，必须放在离生成最近的尾部。
  // 只放 system 中段会被长历史、文风和反八股尾注稀释，表现成“开关开了也没用”。
  const userActionTail = session.narr && session.narr.describeMe === true
    ? "\n\n〔本场叙事权限·已开启〕用户明确允许你在 scene 里替 Ta 描写并推动【可观察的】动作、神态、即时反应和说出口的话，让双人场景真正往前发生；不要每一拍都停在原地等用户逐动作确认。可以写『你伸手接过杯子』『你摇头说……』这类内容。不替 Ta 宣布重大决定、长期承诺或内心真实想法。\n【既然授权了，就把这一段演开】不必写完一个来回就停下等她。可以让时间往前走：一句话之后是下一个动作、下一段对话、场景里的变化、甚至过了一会儿，把这一场连着推几拍，写成一段完整往前走的叙事，而不是一问一答的小片段。\n【但必须停的时候要停】走到【真正需要她本人做选择】的岔口就收住——去不去、答不答应、要不要说出那句话，这些是她的，不许替她决定，也别为了写长而硬拖。写到那个岔口，把张力悬在那儿，停。"
    : "\n\n〔本场叙事权限·未开启〕只描写你自己的言行和心理，不要替用户决定动作、反应或台词。";
  const rerollTail = (session.rerollAvoid
    ? "\n\"\n\n〔重写〕上一版只是需要避开的候选，不属于已经发生的剧情：『" + offlineRerollExcerpt(session.rerollAvoid) + "』。\n〔重写要换的是【这一拍怎么走】，不是措辞〕上一版把句子写得更细、更长，但事件顺序一模一样，那不算重写。这一次必须至少换掉其中三样：① 从哪儿切入（上一版从哪句起，这次别从那儿起）；② 中间发生的事按什么顺序推进、有没有别的可能；③ 这一拍的重心落在谁身上、落在什么上；④ 停在哪里——上一版收在哪个动作或哪句话，这次不许再收在那儿。\n【尤其是收尾】上一版是怎么收的——不管它收在一句话、一个动作、一个眼神还是一片沉默上——这次都换一种收法：换个落点、换个由谁收、换个把张力留在哪儿。上一版收尾处出现的那些【具体的东西】（人名、地名、时间、物件、吃的、要去做的事），这次一个都别再搬出来。\n【别再用「下一站」收尾】上一版是靠【提出下一步安排】收的（去哪儿、见谁、吃什么、待会儿做什么）。上文行程里写着的事仍然是真的，但【这一拍没有义务以它收尾】——这一次换个停法：停在一个没说完的动作、一句噎回去的话、一个谁都没接的沉默、或者干脆停在她还没回答的时候。\n【交稿前自查】把上一版的最后三句和你这版的最后三句并排看一遍：凡是两边都出现的【具体名词】（地名、人名、吃的、物件、时辰），一个都不许留，全部换掉或删掉。\n保留生成上一版之前已经成立的事实，其余重新决定；同义替换、把同样的事写得更华丽，都不算换。"
    : "") + (session.rerollAvoid ? rerollDirLine() : "");
  const characterSupplyInjected = !isDigital && !!registerTransition.inputBeat && !!registerTransition.active;
  const characterSupplyTail = characterSupplyInjected
    ? offlineCharacterSupplyLine(false)
    : "";
  const tailNudge = isDigital
    ? userActionTail
    : continueCue + rerollTail + (session.rerollAvoid ? "" : offlineOpeningTail(session.msgs)) + "\n\n〔本轮线下〕保持当前场景、人物位置、物件和状态连续；未知细节不要擅自具体化。按既定叙事准则自然续写，不提前跳到未发生的剧情。" + (cotT ? "先完成正文 JSON，再写既定的创作旁注标记块。" : "");
  // 长文风尾部重申（v55.41）。她那份自定义文风有几千字，夹在通用叙事准则中间会被稀释——
  // 和本文件上面「越写越八股」用的是同一招：把真正要紧的约束放到离生成最近的位置。
  const styleTail = !isDigital && styleText && styleText.length > 200
    ? "\n\n〔再说一遍·文体以用户设定的文风为准〕这一段要照上文那份【文风要求】来写："
      + "句式、意象、比喻用不用、情绪怎么呈现、段落怎么分、哪些词不许出现，全部按它；"
      + "它和通用叙事准则冲突的地方，以它为准。写完扫一眼它的禁区清单再交。"
    : "";
  // 已经讲过的往事摆回它面前（放尾部：这条只有离生成最近才压得住）。数字生命不发。
  const flashbackTail = isDigital ? "" : offlineFlashbackBlock(
    (session.msgs || []).filter(m => m && m.role === "char" && !isOocMsg(m)).map(m => m.content));
  // 导演便签摆在【最后】：离生成最近的那一句才压得住（同 styleTail 那条道理）。
  // system 中段那一份照旧留着——两处说的是同一段字，走同一个 notes。
  const directorLine = directorNoteTail(notes);
  const directorTail = directorLine ? "\n\n〔幕后提醒，绝不出现在正文里〕" + directorLine : "";
  // ⚠️文风仍旧排在【最末】（v55.41 那条：它和通用叙事准则冲突时以它为准，所以离生成最近）。
  //   导演便签插在它前面——比原来那个「system 中段」近了几万字，已经够压住了，
  //   不必为了抢最后一格把文风那条挤走（那是两件事，不是一件事的两种写法）。
  const intimatePaceTail = !isDigital && !!registerTransition.active ? offlineIntimatePaceLine(false) : "";
  // 第一拍的人称（群友 2026-10-09：「每次进线下的第一段都是第一人称，设置里明明是角色第三」）：
  //   人称只写在 system 中段，而第一拍离生成最近的是线上聊天——那边的动作行是「我半靠在……」，第一拍就照抄了；
  //   从第二拍起前面已经有线下正文作样子，自己就对了。所以只在这一场还没有TA的正文时，在尾巴上再说一遍。
  const _personParts = narrPersonParts(session.narr);
  const personTail = !isDigital && _personParts.length && !(session.msgs || []).some(m => m && m.role === "char" && !isOocMsg(m))
    ? "\n\n〔这一场的人称〕" + _personParts.join("；") + "。从这一段的第一句就照这个写——线上聊天里那些用「我」写的动作是聊天的写法，不是这一场的。"
    : "";
  // 按轮提醒（她 2026-11-02「线下还是这么爱这个句式」）：看他上一拍说出口的那几句（引号里的）
  const _lastCharBeat = [...(session.msgs || [])].reverse().find(m => m && m.role === "char" && !isOocMsg(m));
  const _said = _lastCharBeat ? spokenLinesOf(_lastCharBeat.content) : [];
  // 再往前几拍他说出口的（狠话成了口头禅那条要数）
  const _olderSaid = (session.msgs || []).filter(m => m && m.role === "char" && !isOocMsg(m) && m !== _lastCharBeat).slice(-4).reverse().map(m => spokenLinesOf(m.content).join("\n")).filter(Boolean);
  const sayTail = !isDigital && _said.length ? tailHintsFor(_said[_said.length - 1], _said.join("\n"), { recent: _olderSaid }) : "";
  const propTail = isDigital ? "" : propTailFor([char.persona, char.appearance].join("\n"), (session.msgs || []).filter(m => m && m.role === "char" && !isOocMsg(m) && m.kind !== "selfie").map(m => m.content));
  const finalNudge = tailNudge + (isDigital ? "" : userActionTail) + characterSupplyTail + intimatePaceTail + flashbackTail + personTail + sayTail + propTail + (isDigital ? "" : profTailFor((session.msgs || []).filter(m => m && m.role === "char" && !isOocMsg(m) && m.kind !== "selfie").map(m => m.content))) + (isDigital ? "" : beatEchoTail((session.msgs || []).filter(m => m && m.role === "char" && !isOocMsg(m) && m.kind !== "selfie").map(m => m.content))) + (isDigital ? "" : thoughtEchoTail((session.msgs || []).filter(m => m && m.role === "char" && m.thought).map(m => m.thought))) + offlineWordAimTail(minimumSceneChars) + directorTail + styleTail;
  if (hist.length && hist[hist.length - 1].role === "user") hist[hist.length - 1] = { role: "user", content: hist[hist.length - 1].content + finalNudge };
  else hist.push({ role: "user", content: (hist.length ? "（继续）" : OFFLINE_OPEN_SCENE) + finalNudge });
  if (Array.isArray(session.imageDataUrls) && session.imageDataUrls.length) {
    const lastUser = [...hist].map((m, i) => [m, i]).reverse().find(([m]) => m.role === "user");
    if (lastUser) hist[lastUser[1]] = { ...hist[lastUser[1]], content: hist[lastUser[1]].content + "\n【用户刚展示了真实照片，图像已附在本轮视觉输入中；请直接看图并把反应自然写进当前场景。】", imageDataUrls: session.imageDataUrls.slice(-FRESH_IMG_CAP) };
  }
  let raw;
  let usedCot = !!cotT;
  // 单次自修会同时输出 draftScene 与 scene，所需容量约为普通生成的两倍；
  // 不能让 4000 tok 默认上限先把“最低 1500 字”截断。
  // ⭐max_tokens 是【天花板】不是预付款：给大了不多花一分钱，给小了才要命——
  // 思考模型的推理 token 也算在里面，压小了推理吃完，正文只剩两百来字
  //（她 2026-08-24 发现的：常见预设里 openai_max_tokens 就是 65535）。
  // 控制篇幅的活儿交给上面【字数】里的上限，不是拿额度去掐。
  const minimumTokenBudget = minimumSceneChars
    ? window.StylePresets.outTokens(minimumSceneChars * (singlePassRevisionRequested ? 2 : 1))
    : 0;
  // 8000 是地板不是上限：她的拉条默认 4000，配上思考型模型，推理吃完就只剩几百字正文。
  // 拉条想往上拉照样有效（最高 24000），只是不许把天花板压到会截断的高度。
  const generationMaxTokens = Math.min(window.StylePresets.OUT_CEILING,
    Math.max(Number(session.maxTokens) || MAX_OUT, 8000, minimumTokenBudget));
  // 能流式就流式：非流式的大请求两三分钟不吐一个字节，Cloudflare/网关会把它当死连接
  // 掐掉，浏览器只报一句 Load failed；流式一开始就有字节流出，连接活着。
  // ⚠️但发不出流式时【不再压 max_tokens】（v55.62）：压额度并不缩短生成时间——
  // 一段 1500 字的正文，额度给 4200 还是 16000，模型吐字的秒数是一样的，
  // 压的只是「会不会被截断」。真正管住时长的是【字数】里的上限。
  // 以前压到 4200 换来的是思考模型被推理吃光额度、正文只剩两百字，得靠补写找补。
  const canStream = routeCanStream(p);
  const generationBudget = generationMaxTokens;
  const wantStreamOffline = canStream && generationBudget >= 3000;
  // 线下也给思考链（v56.75，她 2026-08-27）：和单聊同一个每角色开关，同一套 meta 出参。
  // 言秋那条线一个字都不碰——ctx.notRoleplay 的角色 app 侧压根不会把 wantReasoning 传进来。
  const _reasonMeta = {};
  const _wantReason = !isDigital && !!ctx.wantReasoning;
  try {
    raw = await callAI(p, system, hist, {
      use: "offline", logWho: (ctx.char && ctx.char.name) || "",
      maxTokens: generationBudget,
      stream: wantStreamOffline,
      timeout: LONG_WRITE.timeout,
      wantReasoning: _wantReason,
      meta: _reasonMeta,
      wireScope: "offline",
      signal: session.signal,
      wireMeta: {
        charId: char.id,
        sessionId: session.id || null,
        transitionBefore: !!registerTransition.before,
        transitionAfter: !!registerTransition.after,
        calibrationInjected: false,
        factIsolationApplied: false,
        rewriteStage: false,
        registerInputBeat: !!registerTransition.inputBeat,
        registerActive: !!registerTransition.active,
        characterSupplyInjected,
        archetypePerformanceRisk,
        archetypeRevisionRequested,
        rewriteRequested,
        mood: ctx.moodLabel || null,
        wearing: ctx.curWear || null,
        action: ctx.curAction || null,
        priorSummary: session.priorSummary || null,
        memoryCount: Array.isArray(ctx.memLib) ? ctx.memLib.length : null,
        styleExamples: Array.isArray(ctx.styleExamples) ? ctx.styleExamples.length : null,
        taste: session.taste || null,
        reroll: !!session.rerollAvoid
      }
    });
  } catch (e) {
    if (!cotT || !isOfflineEmptyStop(e)) throw e;
    rememberOfflineSingleNoCotV2Model(cotModelKey);
    if (!failRetryOn()) throw e;
    const plainSystem = system.replace(singleCotBlock, "");
    const plainHist = hist.map((m, i) => i === hist.length - 1
      ? { ...m, content: String(m.content || "").replace("先完成正文 JSON，再写既定的创作旁注标记块。", "").replace(/；[④⑤](?:cot 字段必填，先想后写|先写创作小稿标记块，再写正文 JSON)。/g, "；") }
      : m);
    raw = await callAI(p, plainSystem, plainHist, { use: "offline", logRetry: true, logWho: (ctx.char && ctx.char.name) || "", maxTokens: generationBudget, stream: wantStreamOffline, timeout: LONG_WRITE.timeout, wantReasoning: _wantReason, meta: _reasonMeta, wireScope: "offline", wireMeta: { charId: char.id, sessionId: session.id || null, cotFallback: true }, signal: session.signal });
    usedCot = false;
  }
  const sp = splitCot(raw, usedCot);
  // 解析失败兜底：绝不把整坨 ```json 灌进气泡——先剥栅栏，再尽量抠出 scene 字段值，实在不行才用剥净的文本
  let parsed = parseJSONLoose(sp.clean);
  if (!parsed || typeof parsed !== "object") {
    const bare = String(sp.clean || "").replace(/```(?:json)?/gi, "").trim();
    const mScene = bare.match(/"scene"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    const unq = v => v.replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\t/g, " ");
    // 终稿写到一半被截断时 JSON 不完整：首稿那一格通常是完整的，先把它抠出来
    const mDraft = bare.match(/"draftScene"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    parsed = mScene ? { scene: unq(mScene[1]) } : mDraft ? { draftScene: unq(mDraft[1]) } : { scene: bare };
    if (mScene && mDraft) parsed.draftScene = unq(mDraft[1]);
  }
  const cln = v => v && String(v).toLowerCase() !== "null" ? String(v).trim() : null;
  // 自修那一档只差一半时别整轮报错（群里 2026-10-22「总显示模型没有响应终稿，换了两个站子都不行」）：
  //   人设卡带风险词时每轮都自动走「首稿→终稿」，模型常写完首稿就停（输出被截、或只写一个 scene）。
  //   缺终稿就用首稿，缺首稿就用终稿——两样都没有才算没写出来。
  const draftScene = offlineUnescapeNl(String(singlePassRevisionRequested ? (parsed.draftScene || parsed.scene || "") : (parsed.scene || sp.clean || "")));
  if (!draftScene) throw new Error("模型没有返回有效的线下正文，请重试");
  const singlePassFinalScene = singlePassRevisionRequested ? offlineUnescapeNl(String(parsed.scene || parsed.draftScene || "")) : "";
  // 预检只能看见 user/history。角色可能在本轮首稿里自行跨越，因此草稿形成后必须再检一次；
  // 否则最需要编辑的第一条会以 false→false 直接漏进 history。
  const draftExplicit = !isDigital && offlineRegisterExplicitText(draftScene);
  const effectiveRegisterActive = !isDigital && (!!registerTransition.active || draftExplicit);
  const effectiveTransitionAfter = !isDigital && (!!registerTransition.after || draftExplicit);
  if (!isDigital && registerTransition.inputBeat && effectiveRegisterActive) rewriteRequested = true;
  let scene = singlePassRevisionRequested ? singlePassFinalScene : draftScene;
  // 回声式反问兜底（v55.66）：提示词压不住就上刀。isDigital 是言秋那条专线，不碰。
  if (!isDigital) {
    const lastSaid = lastUserTurnText(session.msgs);
    if (lastSaid) scene = stripEchoQuestionScene(scene, lastSaid);
  }
  let rewriteApplied = !!singlePassRevisionRequested;
  // ⭐一轮就是一次调用（她 2026-08-24：「我永远只要一次」）。以前这里会再发一到两次
  // 补写请求去凑最低字数——她按次计费，那是拿她的钱补我 prompt 没写好的窟窿。
  // 现在靠【字数】规则 + 给足的 max_tokens 一次写够；真没写够就照实报，正文一律照留。
  const minimumLengthChars = offlineVisibleCharCount(scene);
  const minimumShort = minimumSceneChars && minimumLengthChars < minimumSceneChars;
  let rewriteLengthRatio = 1;
  let rewriteFactUnits = 0;
  let rewriteCoveredFactUnits = 0;
  let rewriteFactCoverage = 1;
  let rewriteCharacterUnits = 0;
  let rewriteCoveredCharacterUnits = 0;
  let rewriteCharacterCoverage = 1;
  let rewriteOpCounts = null;
  const rendererScoreBefore = offlineRendererScore(draftScene);
  let rendererScoreAfter = offlineRendererScore(scene);
  const rendererRepeatsBefore = offlineRepeatedDimensionCount(draftScene);
  let rendererRepeatsAfter = offlineRepeatedDimensionCount(scene);
  if (singlePassRevisionRequested) rewriteLengthRatio = draftScene.length ? scene.length / draftScene.length : 1;
  const affinityDelta = Number.isFinite(parsed.affinityDelta) ? Math.max(-5, Math.min(5, parsed.affinityDelta)) : 0;
  if (_wantReason && !_reasonMeta.reasoning) {
    const _fromBody = reasoningFromBody(raw);
    if (_fromBody) { _reasonMeta.reasoning = _fromBody; _reasonMeta.from = "正文 <thinking>"; }
  }
  return {
    scene,
    reasoning: _reasonMeta.reasoning || "",
    reasonMs: _reasonMeta.ms || 0,
    reasonModel: _reasonMeta.model || "",
    reasonFrom: _reasonMeta.from || "",
    cot: sp.cot,
    // 开关开启就保留入口；保险回退或模型漏掉标记时明确显示“本轮未返回”，不整行消失。
    cotRequested: !!requestedCotT,
    registerTransitionBefore: !!registerTransition.before,
    registerTransitionAfter: !!effectiveTransitionAfter,
    registerCalibrationInjected: false,
    factIsolationApplied: false,
    registerInputBeat: !!registerTransition.inputBeat,
    registerPreflightActive: !!registerTransition.active,
    registerActive: !!effectiveRegisterActive,
    characterSupplyInjected,
    archetypePerformanceRisk,
    archetypeRevisionRequested,
    rewriteRequested,
    rewriteApplied,
    singlePassRevisionRequested,
    singlePassRevisionApplied: !!singlePassRevisionRequested,
    rewriteDraftChars: draftScene.length,
    rewriteFinalChars: scene.length,
    minimumLengthTarget: minimumSceneChars,
    minimumLengthChars,
    minimumLengthShortBecause: minimumShort ? "模型就写了这么多，这一轮只调一次 API、没有再补写" : "",
    minimumLengthShortCount: minimumShort ? minimumLengthChars : 0,
    minimumLengthShortTarget: minimumShort ? minimumSceneChars : 0,
    minimumLengthSatisfied: !minimumSceneChars || minimumLengthChars >= minimumSceneChars,
    rewriteLengthRatio,
    rendererScoreBefore,
    rendererScoreAfter,
    rendererRepeatsBefore,
    rendererRepeatsAfter,
    rewriteFactUnits,
    rewriteCoveredFactUnits,
    rewriteFactCoverage,
    rewriteCharacterUnits,
    rewriteCoveredCharacterUnits,
    rewriteCharacterCoverage,
    rewriteOpCounts,
    rewriteDraft: rewriteApplied ? draftScene : null,
    thought: cln(parsed.thought),
    extra: (parsed.extra && typeof parsed.extra === "object" && !Array.isArray(parsed.extra)) ? parsed.extra : null,
    sayZh: session.sayZhOn ? offlineSayZhParse(parsed.sayZh) : null,
    impression: (parsed.impression && typeof parsed.impression === "object") ? parsed.impression : null,
    // ⚠️这一头是【白名单】：不写在这儿的字段，模型填了也会被原样丢掉。
    // v58.100 线下补 photoSeen 时就栽在这——提示词发出去了、回来的答案没人接。
    photoSeen: (parsed.photoSeen && typeof parsed.photoSeen === "object") ? parsed.photoSeen : null,
    impressionChecked: cln(parsed.impressionChecked),
    mood: parsed.mood && parsed.mood.label ? parsed.mood : null,
    wearing: cln(parsed.wearing),
    action: cln(parsed.action),
    affinityDelta,
    toy: (session.toyOn && parsed.toy && typeof parsed.toy === "object") ? parsed.toy : null,
    schedNow: (parsed.schedNow && typeof parsed.schedNow === "object" && parsed.schedNow.title) ? parsed.schedNow : null,
    schedLater: normSchedLater(parsed.schedLater),
    // 线下拍下的那一格。kind 由 app 再核一遍（duo 要两张参考照都在才作数）。
    // 线下切歌：app 侧只在她正跟这个人一起听时给 listenOn，换歌走 app 的 taSwitchSong。
    songSwitch: (session.listenOn && parsed.songSwitch && String(parsed.songSwitch).trim().toLowerCase() !== "null") ? String(parsed.songSwitch).trim() : null,
    replyOpts: (session.replyOpts && Array.isArray(parsed.replyOpts)) ? parsed.replyOpts.map(x => String(x == null ? "" : x).trim()).filter(x => x && x.toLowerCase() !== "null").slice(0, 3).map(x => x.slice(0, 120)) : null,
    photo: (session.photoOn && parsed.photo && typeof parsed.photo === "object" && String(parsed.photo.scene || "").trim())
      ? { kind: String(parsed.photo.kind || "self"), scene: String(parsed.photo.scene).trim() } : null
  };
}
// 结束线下时把整段浓缩成一条记忆（第三人称，供存入记忆库）
// 这一场已经记进记忆库的那几条（她 2026-09-14：「所以现在记忆库不会重新总结线下总结过的？」）
// ─────────────────────────────────────────────────────────────
// 一场线下会往记忆库写两次：滚动总结每攒够一段写一批，结束那一趟拿【整场】再写一批。
// 同一件事被两次独立生成各记一条，措辞不一样——`isDupMem` 只认字面包含，认不出来。
// v68.27 试过事后按场次号把滚动写的那几条标 superseded，当天撤了：那一刀会连她手改过的、
// 钉住的一起收走，还绕过云端那套确认。所以改成【从源头少写一份】：
// 把这一场已经记过的原文发回去，这一趟只写没记过的。
// ⚠️这是降概率不是保证（漏网的照旧交给 isDupMem）——它替掉的是一个会误伤存量的机制，
//   不是又加一道闸。
// ⚠️单人和群、滚动和收尾，四处用同一份（施工规则/one-public-mechanism.md）：
//   各写一份的话，哪天改了措辞另外三处永远落单。
function offlineSummaryAvoidBlock(already) {
  const rows = (Array.isArray(already) ? already : []).map(x => String(x || "").trim()).filter(Boolean);
  if (!rows.length) return "";
  return "\n\n【这一场里，下面这些已经记进记忆库了】\n"
    + rows.slice(-40).map(t => "· " + t.slice(0, 120)).join("\n")
    + "\n你这一趟写的是【上面这些没说到的】。同一件事换个说法重写一遍不算新的，那会在库里变成两条。\n"
    + "details 和 open 只给还没被记过的，一条都没有就给 []。"
    + "summary 不受这一段限制——它要的是【整场】，该怎么概括还怎么概括。";
}
// 喂进总结的那一段有上限，存档里那一份没有（她 2026-09-16：「宝宝为什么线下总结会失败」）
// ─────────────────────────────────────────────────────────────
// 病根和 `js/chat-context-window.js` 顶上那段是同一个，只是这一路当初漏跟了：
// **记录存全的，喂回模型的只能是尾巴。** 通话记录（callTranscriptForOnline）、
// 线上注入的 offlinelog.transcript 都早就按这个做，只有线下总结这一路把【整场】
// 原样塞进一次调用——一场线下聊上几百条就能顶到几万字，直接撞模型的输入上限，
// 于是整个 callAI 抛错、这一场一个字都没记进记忆库。
// ⚠️切掉的早段不会丢：滚动总结（maybeSummarizeOffline）每攒够一批就把早段写进
//   记忆库、并累进 session.summary。所以这里把那份前情提要顶在最前面一起发。
// ⚠️切法用 ChatContextWindow.transcriptTail 那一份，不另写一把剪刀
//   （施工规则/one-public-mechanism.md）；拿不到它就整段发，宁可撞上限也不乱切。
// 分段跑的时候得让它知道自己在看第几段——不说的话，每一段都会被当成「整场」来概括，
// 合起来就是三份各自号称完整的总结。合成那一枪读到的是几段总结，不是原文，也要说清楚。
function offlineSummaryPartLine(part, userName) {
  if (!part) return "";
  if (part === "merge") return "【下面是同一场线下【分段总结】出来的几段，按时间先后排好了。把它们串成一条线，写成一份【整场】的归档；别只复述最后一段，也别把同一件事写两遍。】\n";
  return "【这是同一场线下的第 " + part.i + " 段（共 " + part.n + " 段），只是其中一截，不是整场。就事论事地归档你看到的这一截；别去猜前后发生了什么，也别写成「整场总结」。】\n";
}
const GEMINI_SAFETY_OFF = ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT"]
  .map(category => ({ category, threshold: "BLOCK_NONE" }));
// 被审核拦了不拆小重来（她 2026-10-19：「不要多几次调用 撤掉它」）：只靠上面把 Gemini 审核放到最松
const OFFLINE_SUM_FED_CAP = 24000;      // 退路：一枪打不出去时拆成这么大的块
const OFFLINE_SUM_ONE_SHOT = 50000;     // 一枪吃得下多少：五万字以内不拆，超了才分段
// ⚠️v72.03 起这儿【不再切尾巴】：切了的那一版（只喂最后 24000 字＋一份被压过的前情提要）
//   代价就是她 2026-09-20 转来的那条——「总结丢上文，基本上只剩后半段的剧情」。
//   现在整场原样交出去，由下面的 offlineSummaryRun 按块分段跑，每一段都真的有人看过。
function offlineSummarySource(session, toLine) {
  const sess = session || {};
  return (sess.msgs || []).filter(m => !isOocMsg(m)).map(toLine).join("\n");
}
// 按行切块：一行都不许劈开——线下一拍常常是一整段叙事，从中间切断会让这一段两头都读不懂。
function offlineSummaryChunks(text, cap) {
  const limit = Math.max(2000, Number(cap) || OFFLINE_SUM_FED_CAP);
  const out = [];
  let cur = "";
  String(text || "").split("\n").forEach(ln => {
    if (cur && cur.length + ln.length + 1 > limit) { out.push(cur); cur = ""; }
    cur = cur ? cur + "\n" + ln : ln;
    if (cur.length >= limit) { out.push(cur); cur = ""; }   // 单独一行就超长：它自己占一块
  });
  if (cur.trim()) out.push(cur);
  return out.length ? out : [""];
}
// 场次越长，能留下的东西就该越多（原来写死「1~3 句 / 6 条」——那是按一场普通线下定的，
// 五万字的场次照这个额度总结，等于让它自己决定扔掉九成）。
function offlineSummaryQuota(len) {
  const n = Number(len) || 0;
  if (n > 120000) return { sents: "8~14 句", details: 40, open: 16 };
  if (n > 60000) return { sents: "6~10 句", details: 28, open: 12 };
  if (n > 24000) return { sents: "4~7 句", details: 18, open: 10 };
  return { sents: "1~3 句", details: 6, open: 6 };
}
async function offlineSummaryCall(p, system, body, quota) {
  const q = quota || {};
  const raw = await callAI(p, system, [{ role: "user", content: "【线下经过】\n" + body }], { ...LONG_WRITE, logFrom: "线下小结" });
  const d = extractJSON(raw);
  const take = (v, n) => (Array.isArray(v) ? v : []).map(x => String(x).trim()).filter(Boolean).slice(0, n || 6);
  if (d && d.summary) return { summary: String(d.summary).trim(), details: take(d.details, q.details), open: take(d.open, q.open) };
  return { summary: String(raw || "").trim(), details: [], open: [] };
}
// 一块打一枪；这一枪要是撞上限（或者线路本身吃不下这么长），就按 24000 拆小再来。
// ⚠️「撞上限」是不看错误文案的：不管它报什么，拆小重来总比这一场一个字都没记下强。
//   拆到 24000 还打不出去，那就是真出事了，照实抛出去——app 那头会把原因说给她听。
async function offlineSummaryRunBlock(p, systemFor, body, quota, part) {
  try {
    return await offlineSummaryCall(p, systemFor(quota, part), body, quota);
  } catch (e) {
    const small = offlineSummaryChunks(body, OFFLINE_SUM_FED_CAP);
    if (small.length <= 1) throw e;
    console.warn("线下总结一枪没打出去，拆成", small.length, "块重来：", (e && e.message) || e);
    const got = [];
    for (let i = 0; i < small.length; i++) {
      const q = offlineSummaryQuota(small[i].length);
      got.push(await offlineSummaryCall(p, systemFor(q, { i: i + 1, n: small.length }), small[i], q));
    }
    const dedupe = arr => { const seen = new Set(); return arr.filter(x => { const k = String(x).replace(/\s+/g, ""); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
    return {
      summary: got.map((x, i) => "第 " + (i + 1) + " 段：" + x.summary).join("\n"),
      details: dedupe([].concat.apply([], got.map(x => x.details))).slice(0, quota.details),
      open: dedupe([].concat.apply([], got.map(x => x.open))).slice(0, quota.open)
    };
  }
}
// 太长就分段跑，最后再合成一份（她 2026-09-20 拍的：「分段跑」，「别想着省钱」）。
// 五万字＝3 枪，二十万字＝9 枪。好处是【没有任何一段是没人看过的】，前后密度一样。
// systemFor(quota, part)：part 为 null＝整场一枪；{i,n}＝第 i 块；"merge"＝最后合成那一枪。
async function offlineSummaryRun(p, systemFor, text) {
  const full = String(text || "");
  // ⚠️分几块，看的是【一枪吃得下多少】，不是 24000（她 2026-09-20：「不能 B 做 5w 字、
  //   上限放大，然后 A 再超过 5w 字的调用第二枪吗」——对，五万字本来就是多数模型一枪
  //   吃得下的，没必要让每一场都多花两枪）。
  //   24000 退居【退路上的块大小】：一枪真撞了上限，就按它拆小再来（见下面 runBlock）。
  const chunks = offlineSummaryChunks(full, OFFLINE_SUM_ONE_SHOT);
  const quota = offlineSummaryQuota(full.length);
  if (chunks.length <= 1) return await offlineSummaryRunBlock(p, systemFor, chunks[0], quota, null);
  // 一段没打出去不连累别的段（群友 2026-10-31：十万字那场前两段都成功了，第三段失败，整场总结一个字都没留下）：
  //   成了的照留，没成的那段在总结里写明是哪段缺了，她点「重新总结」再补；一段都没成才照实报错。
  const parts = [];
  let lastErr = null;
  for (let i = 0; i < chunks.length; i++) {
    const q = offlineSummaryQuota(chunks[i].length);
    try { parts.push(await offlineSummaryRunBlock(p, systemFor, chunks[i], q, { i: i + 1, n: chunks.length })); }
    catch (e) { lastErr = e; parts.push({ summary: "（这一段没总结出来：" + String((e && e.message) || e).split("\n")[0].slice(0, 60) + "）", details: [], open: [], failed: true }); }
  }
  if (parts.every(x => x.failed)) throw lastErr || new Error("线下总结没打出去");
  const dedupe = arr => { const seen = new Set(); return arr.filter(x => { const k = String(x).replace(/\s+/g, ""); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
  const details = dedupe([].concat.apply([], parts.map(x => x.details))).slice(0, quota.details);
  const open = dedupe([].concat.apply([], parts.map(x => x.open))).slice(0, quota.open);
  const joined = parts.map((x, i) => "第 " + (i + 1) + " 段：" + x.summary).join("\n");
  // 合成那一枪只读各段的总结，不再读原文——它要干的是【把几段串成一条线】，不是重新概括。
  let merged = { summary: "" };
  // 有段缺了就不合成：合成那一枪会把「这一段没总结出来」抹平，她就看不出该补了
  if (!parts.some(x => x.failed)) { try { merged = await offlineSummaryCall(p, systemFor(quota, "merge"), joined, quota); } catch (e) {} }
  return { summary: merged.summary || joined, details: details, open: open };
}
// 线下总结里这几个人是男是女（群友 2026-11-19：百合设定，人设卡写着女，重 roll 两次总结还是用「他」）：
//   归档提示词里只有名字，模型默认写成「他」。照 CharacterPronoun 那一份，明确存了性别的才写
function offlineSummaryGenderLine(people, profile) {
  const P = typeof CharacterPronoun !== "undefined" ? CharacterPronoun : null;
  const lines = [];
  // 档案里存了性别的照存的写；没存的（她 2026-11-19「性别还是没好」——老角色没选过性别，人设正文里写着女）
  //   把人设开头那一段给它照着判断，判断不出就直接写名字，不默认成「他」
  (people || []).filter(c => c && c.name).forEach(c => {
    const g = P && P.genderNote ? P.genderNote(c) : "";
    if (g) lines.push(c.name + (g === "（女）" ? "是女性，写她用「她」" : "是男性，写他用「他」"));
    else lines.push(c.name + "的性别照这段人设来：『" + String(c.persona || "").replace(/\s+/g, " ").slice(0, 160) + "』，判断不出就直接写名字");
  });
  const me = profile && profile.name;
  if (me) lines.push(me + "的性别照这段资料来：『" + String(profile.persona || "").replace(/\s+/g, " ").slice(0, 120) + "』，判断不出就直接写名字");
  return lines.length ? "【人称】" + lines.join("；") + "。\n" : "";
}
// 收尾再说一遍（她 2026-11-19：选了性别，五万字那场重新总结还是「他」）——开头那句被后面一大段原文淹掉了，
//   贴着要它动笔的地方再提一次；原文里旁白写错的人称也照这里改
function offlineSummaryGenderTail(people, profile) {
  const l = offlineSummaryGenderLine(people, profile);
  return l ? "\n\n" + l.replace(/^【人称】/, "【动笔前再看一眼人称】summary、details、open 里每一处「他／她」都照这里写，原文里写岔了的也照这里改：") : "";
}
async function summarizeOffline(p, ctx, session, already) {
  const userName = (ctx.profile && ctx.profile.name) || "用户";
  const text = offlineSummarySource(session, m => {
    if (m.role === "char") return ctx.char.name + "：" + (m.content || "");
    if (m.role === "narration") return "【场景】" + (m.content || "");
    return userName + "：" + (m.content || "");
  });
  const systemFor = (q, part) => offlineSummaryPartLine(part, userName)
    + "把下面这段『" + userName + "』与『" + ctx.char.name + "』的线下相处做记忆归档。只输出 JSON：\n" + offlineSummaryGenderLine([ctx.char], ctx.profile) +
    "{\"summary\":\"" + q.sents + "第三人称总结：在哪、做了什么、关键互动或情绪转折\"," +
    "\"details\":[\"谈话中值得长期记住的【具体细节】：彼此透露的事/新知道的信息/说过的重要的话/吃了什么去了哪——每条一句、开头带主语真名（" + userName + "／" + ctx.char.name + "），最多 " + q.details + " 条，宁具体勿空泛；真没有就 []\"]," +
    "\"open\":[\"这次线下里【双方明确新约好或答应对方、尚未兑现且值得持续惦记】的事，每条一句；普通吃饭/洗澡/上班等生活安排不是开环，没有就 []\"]}" + offlineSummaryAvoidBlock(already) + offlineSummaryGenderTail([ctx.char], ctx.profile);
  return await offlineSummaryRun(p, systemFor, text);
}
// ------- 群聊线下模式（多角色同处一地的面对面叙事）-------
// 把群聊线下 msgs 映射成 API 对话：char beat 归 assistant（带发言人名），narration/user 归 user，合并连发
// 她把开场留空＝让角色自己起头（界面上那句 placeholder 一直这么写着）。
// 这时候没有任何可以「继续」的东西，触发句得说清这是【第一笔】。
const OFFLINE_OPEN_SCENE = "（这一场还没开始。由你们起头：把此刻的场面写出来，从一个具体的动作或一句话进入，别先做铺垫说明。）";
// ── 篇幅模式：单人线下 / 群线下只有这一份 ──────────────────────────────
// 原来只长在单人线下（session.lengthMode）；她 2026-09-26 要群聊也有，
// 所以先把已有那份搬进来，两边都问它，别在群那头照着再抄一遍。
// 篇幅与文风分离：自然长度不设句数；沉浸长文靠有效推进变长，不靠摄影式拆动作或重复解释凑篇幅。
function offlineLengthGuide(mode) {
  return mode === "immersive"
    ? "本轮采用【沉浸长文】：允许这一刻在真正有内容时自然跨过多个有效阶段。每个继续展开的阶段都要带来新的行动、选择、对话、信息、时间流动或环境对行动造成的实际影响；不要重复解释同一种心理、反复重拍没变化的环境与姿态，也不要把一个简单动作拆成许多步骤。只有当前场景确实还能推进时才继续；一旦到了需要对方回应、选择或行动的位置，就自然停下，不为写长而替对方作答或硬造新事"
    : "本轮采用【自然长度】：篇幅由这一刻真正发生的内容决定。简单反应可以很短；有值得展开的行动、对话、判断或场景变化时自然展开，不为显得完整而补齐固定栏目";
}
function offlineGroupHistory(msgs, userName, clock, clockId) {
  const g = [];
  let prevTs = 0;
  (msgs || []).forEach(m => {
    if (m.kind === "ooc") return; // OOC 不进角色扮演上下文
    const ts = Number(m.ts) || 0;
    // 时间感知关着的时候，线下连「中间隔了多久」也不说（群友 2026-10-04：「线下昨天聊一半想继续聊，关了时间感知，他还是知道到第二天了」）——
    //   线下是一场戏，她隔天回来接着演，戏里不该凭空过了一夜。开着时照旧标出来。
    const _vg = vGap(prevTs, ts, clockId);
    const gap = clock !== false && prevTs && ts && _vg > 90 * 60000
      ? "〔—— 中间隔了约 " + gapPhrase(_vg) + "，到 " + fmtStampAI(ts) + " ——〕\n"
      : "";
    const stamp = (ts && clock !== false) ? "〔" + fmtStampAI(ts) + "〕" : "";
    if (m.role === "char") {
      // 拍下来的那一格（和单人线下同一个落法）：说明已经拍过了，别再原样拍一张。
      const shot = m.kind === "selfie"
        ? (m.failed ? "【这里试着拍了一张，但图没出来】"
          : "【已经实际拍下一张" + (m.photoKind === "group" ? "在场几个人的合影" : m.photoKind === "duo" ? "TA 和" + userName + "的合照" : m.photoKind === "other" ? userName + "替 TA 拍的照片" : m.photoKind === "me" ? "TA 给" + userName + "拍的照片（画面里是" + userName + "）" : "自拍") + "，别说没拍过、也别马上原样再拍一张】" + (m.desc ? "画面：" + m.desc : ""))
        : "";
      const c = gap + stamp + (m.senderName ? m.senderName + "：" : "") + (shot || m.content || "");
      const l = g[g.length - 1];
      if (l && l.role === "assistant") l.content += "\n" + c; else g.push({ role: "assistant", content: c });
    } else {
      const raw = m.content || "";
      const dateAnchor = clock !== false ? vAnchor(raw, m.ts, clockId) : "";
      const c = gap + stamp + (m.role === "narration" ? "【场景设定】" + raw : userName + "：" + raw) + (dateAnchor ? dateAnchor : "");
      const l = g[g.length - 1];
      if (l && l.role === "user") l.content += "\n" + c; else g.push({ role: "user", content: c });
    }
    if (ts) prevTs = ts;
  });
  return g;
}
// ── 同名成员怎么分清（她 2026-09-22 转来的：「同名的头像会被第一个人覆盖」）──
// 模型手上只有名字。两个成员同名时它没法指名道姓，而落地这头一律 find(name)，
// 找到的永远是【第一个】——于是第二个人说的话、头像、心情、好感全记到第一个人头上。
// ⚠️只有真的重名时才给标签，没重名的群一个字都不变（绝大多数群属于这一类）。
// ⚠️名单和认人只有这一份：各写各的话，一处加了标签、另一处还在按名字找，
//   等于把错认从「有时候」变成「必然」（施工规则/one-public-mechanism）。
function memberLabel(members, c) {
  if (!c) return "";
  const same = (a, b) => typeof sameName === "function" ? sameName(a, b) : a === b;
  const dup = (members || []).filter(x => x && same(x.name, c.name));
  if (dup.length < 2) return c.name;
  const remark = String(c.remark || "").trim();
  const idx = dup.findIndex(x => x && x.id === c.id) + 1;
  return c.name + "（" + (remark && remark !== c.name ? remark : "第" + idx + "个") + "）";
}
// 算不算同名：简繁当一样（她 2026-12-09「一个简体一个繁体也会吗」——「沈屿白」「沈嶼白」在模型眼里就是一个人）
function nameKey(n) { const t = String(n == null ? "" : n).trim(); try { return typeof toSimplified === "function" ? toSimplified(t) : t; } catch (e) { return t; } }
function sameName(a, b) { return !!a && !!b && nameKey(a) === nameKey(b); }
if (typeof window !== "undefined") { window.nameKey = nameKey; window.sameName = sameName; }
// 重名时【必须当面跟模型说清楚】：光给名单它照样会只写名字，而只写名字我们就认不出
// 是哪一个（她 2026-09-22 追问的正是这句：「两个沈屿白没有括号也能分吗」——分不出来）。
// 没重名就返回空串，绝大多数群一个字都不多。
function sameNameNote(members) {
  const arr = members || [];
  // 简繁算同一个名字：「沈屿白」「沈嶼白」并成一组说
  const dupKeys = [...new Set(arr.filter(c => c && arr.filter(x => x && sameName(x.name, c.name)).length > 1).map(c => nameKey(c.name)))];
  if (!dupKeys.length) return "";
  const inKey = k => arr.filter(x => x && nameKey(x.name) === k);
  return "\n⚠️【这个群里有重名的人】" + dupKeys.map(k => "「" + [...new Set(inKey(k).map(x => x.name))].join("／") + "」有 " + inKey(k).length + " 位").join("、")
    + "。写 name 的时候**必须连括号里那一段一起逐字写全**（" + arr.filter(c => c && dupKeys.includes(nameKey(c.name))).map(c => "「" + memberLabel(arr, c) + "」").join("、")
    + "）——只写名字的话没人分得清你指的是哪一位，那句话就会记到另一个人头上。";
}
// ── 上一轮谁出过声 → 这一轮先把镜头给别人 ──────────────────────────
// 她 2026-09-22：「为啥还是只有四个人说话」。v72.83 只给群【线下】接了这一条，
// 群线上一个字都没有 —— 又是「一层写在一处，别处没跟上」那个老形状
// （施工规则/four-surfaces-same-context）。两边的消息形状本来就一样
// （role:"char" + senderId），所以合成这一份，线上线下共用。
// 上一轮＝最后一批连着的角色发言；中间隔了用户说话，就是新一轮。
function lastRoundSpeakers(msgs) {
  const out = [], arr = (msgs || []).filter(m => m && m.kind !== "ooc");
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i].role !== "char") break;
    const k = arr[i].senderId || arr[i].senderName;
    if (k && out.indexOf(k) < 0) out.push(k);
  }
  return out;
}
// ⚠️不是「每个人都必须说话」：没反应必要的人安静在场本来就是对的。
//   这儿掷的是【镜头给谁】，不是【谁必须开口】（施工规则/bans-make-it-dumber）。
function rotateSpeakersNote(members, msgs) {
  const arr = (members || []).filter(Boolean);
  if (arr.length < 4) return "";                 // 人少的时候不啰嗦
  const spoke = lastRoundSpeakers(msgs);
  if (!spoke.length) return "";
  const said = arr.filter(c => spoke.indexOf(c.id) >= 0 || spoke.indexOf(c.name) >= 0);
  const quiet = arr.filter(c => said.indexOf(c) < 0);
  if (!said.length || !quiet.length) return "";
  return "\n\n【别老是同几个人开口】上一轮出声的是：" + said.map(c => memberLabel(arr, c)).join("、")
    + "。这一轮**优先把镜头给还没出过声的**：" + quiet.map(c => memberLabel(arr, c)).join("、")
    + "。不是每个人都必须说话——真没反应必要的人安静在场是对的；但【谁开口不该等用户点名】，"
    + "人多就让戏自己转到别人身上去。";
}
// 模型回填的那个名字 → 到底是谁。先按标签精确认，再退回名字（没重名的群、老存档）
// ⚠️她 2026-09-26「为啥群里只有一个人说话」：这里原来只认【一字不差】的名字，
//   模型把「闻雪生」写成「雪生」、写成备注、名字里多个空格，那个人这一轮的话就【一句不剩地】被丢掉，
//   屏幕上只剩另一个人在自说自话。所以认不出时再往下退：去标点空白比、认备注、
//   最后按「名字互相包含」认——但只在【恰好一个人】对得上时才认，两个都像就宁可不认。
function pickMember(members, rawName) {
  const s = String(rawName == null ? "" : rawName).trim();
  if (!s) return null;
  const arr = (members || []).filter(Boolean);
  const hit = arr.find(c => memberLabel(arr, c) === s) || arr.find(c => c.name === s);
  if (hit) return hit;
  const k = x => String(x || "").replace(/[\s【】\[\]（）()《》「」『』:：·—_\-]/g, "").toLowerCase();
  const w = k(s);
  if (!w) return null;
  const one = list => list.length === 1 ? list[0] : null;
  return one(arr.filter(c => k(c.name) === w || k(memberLabel(arr, c)) === w))
    || one(arr.filter(c => c.remark && k(c.remark) === w))
    || one(arr.filter(c => { const n = k(c.name); return n && (n.includes(w) || w.includes(n)); }))
    || null;
}
function offlineGroupSpeaker(members, rawName, scene) {
  const name = String(rawName || "").trim();
  if (/^(旁白|narration|__narration)$/i.test(name)) return null;
  const compact = s => String(s || "").replace(/[\s【】\[\]（）()《》「」『』:：·—_-]/g, "").toLowerCase();
  const wanted = compact(name);
  // 重名时先按标签认（「名字（备注）」那种），认不出来再走下面按名字那条老路
  let found = (members || []).find(c => compact(memberLabel(members, c)) === wanted);
  if (!found) found = (members || []).find(c => compact(c.name) === wanted);
  if (!found && wanted) found = (members || []).find(c => wanted.includes(compact(c.name)) || compact(c.name).includes(wanted));
  if (!found) {
    const body = String(scene || "");
    const mentioned = (members || []).filter(c => c && c.name && body.includes(c.name));
    if (mentioned.length === 1) found = mentioned[0];
  }
  return found || null;
}
function offlineGroupBeatList(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.beats)) return parsed.beats;
  if (parsed && parsed.beats && typeof parsed.beats === "object") return Object.values(parsed.beats);
  if (parsed && parsed.output && Array.isArray(parsed.output.beats)) return parsed.output.beats;
  return null;
}
// beats 那份 JSON 坏掉时，按 {"name": 一段段切开，每段照已知键名抠（同 salvageByKeys 一份），别把整串 JSON 当正文发出去
const OFFLINE_GROUP_BEAT_KEYS = ["name", "scene", "thought", "action", "mood", "affinityDelta", "impression", "schedNow", "schedLater", "photo", "wearing"];
function salvageOfflineGroupBeats(raw) {
  const text = String(raw || "");
  if (!/"scene"\s*:/.test(text)) return [];
  return text.split(/(?=\{\s*"name"\s*:)/).map(part => salvageByKeys(part, OFFLINE_GROUP_BEAT_KEYS))
    .filter(b => b && b.name && b.scene).map(b => ({ name: b.name, scene: b.scene, ...(b.thought ? { thought: b.thought } : {}) }));
}
// 群聊线上那份数组坏了（截断、中间哪条写坏、外面多套了一层）：同上按 {"name": 切开，每一条单独解，
//   能解开、有人名有内容的就留下，坏的那条丢掉（她 2026-11-04 截图：整轮报「没按 JSON 数组输出」，前面几条明明是好的）
function salvageGroupLines(raw) {
  const text = String(raw || "");
  if (!/\{\s*"name"\s*:/.test(text)) return [];
  return text.split(/(?=\{\s*"name"\s*:)/).slice(1).map(part => {
    if (!/\}/.test(part)) return null;   // 被截断的最后一条：没收口，补出来也是半句话，不发
    const body = part.replace(/[\s,\]`]+$/, "").replace(/\}\s*\]?\s*\}?\s*$/, "}");
    let o = null; try { o = parseJSONLoose(body); } catch (e) { o = null; }
    return o && typeof o === "object" && !Array.isArray(o) ? o : null;
  }).filter(o => o && o.name && (o.text || o.emote || o.redpacket || o.voice || o.photo));
}
function salvageOfflineGroupProse(raw, members) {
  const clean = String(raw || "").replace(/```(?:json)?/gi, "").trim();
  if (!clean) return [];
  const fromJson = salvageOfflineGroupBeats(clean);
  if (fromJson.length) return fromJson;
  let chunks = clean.split(/\n\s*\n|\n(?=(?:【[^】]+】|[^\n：:]{1,16}[：:]))/).map(s => s.trim()).filter(Boolean);
  if (chunks.length === 1) chunks = clean.split((globalThis.reLB || RegExp)(String.raw`(?<=[。！？!?])\s*(?=(?:【[^】]+】|[^\s，。！？]{1,8}[：:]))`)).map(s => s.trim()).filter(Boolean);
  return chunks.slice(0, 8).map(scene => {
    const named = (members || []).find(c => c && c.name && (scene.startsWith(c.name + "：") || scene.startsWith(c.name + ":") || scene.startsWith("【" + c.name + "】")));
    return { name: named ? named.name : "旁白", scene: scene.replace(/^【[^】]+】\s*/, "").replace(/^[^\n：:]{1,16}[：:]\s*/, named ? "" : "$&") };
  }).filter(b => b.scene);
}
// ctx: { members:[char..], profile, rels, chars, worldbook, memLib }
// ── 群里【用户站在哪儿】：群线上 / 群线下只有这一份 ────────────────────────
// 「四处一样喂」喂的不只是【料】，还有【站的位置】（four-surfaces-same-context
// 里 v55.91 那条：料补齐了王爷在群里还是霸总，因为模型被放在导演位上）。
// ⚠️旁观群里她【根本不在场】。线上从一开始就写着「用户以【旁白】推动剧情」，
//   群线下那头却一直写「用户和上述角色此刻身处同一个地方」——于是她推剧情的那一句
//   被当成一个在场者的台词，角色回头去应一个不在场的人
//   （她 2026-09-26：「旁观群我都不在怎么开口，就算开口也应该是跟线上一样的旁边指导」）。
// 站位这件事写在两处就会各自跑偏，所以收在这一份里；线上那三句是原样搬过来的。
// pairNames：两人旁观局（他俩自己的相处）才传，普通旁观群不传。
const SPECTATE_PAIR_NOTE = "【重要】这是他俩之间的相处——聊他们自己的生活、眼前的事、【彼此之间】的关系，**用户不一定是话题、别默认围着用户转、别一开口就聊用户的事**；除非旁白引到、或他俩本就都认识用户且有理由聊起。若【没有设定他俩之间的明确关系】，就按萍水相逢/刚认识那样试探着来，别凭空当成很熟、有旧情、或都是用户的谁。各自和用户是什么关系是各自的私事（见关系隐私铁律），别互相假设或拆穿。";
// 她不在场这件事正面说完：说清这个世界是什么样，不写成一串「不许回应她」的禁令
// （施工规则/bans-make-it-dumber：禁的是模子，不是尺度）。
const SPECTATE_USER_ABSENT = "用户不在场：在场的人看不见她、也听不见她。她写下的句子是这一场的【旁白】，推动的是场景本身。";
// 线上旁观群也要说（群友 2026-10-31：开着旁观，角色突然在群里问起她来）：原来只有线下那两支带着这句，
//   线上只写了「用户以【旁白】推动剧情」——模型照常把她当群里一员，转头就问她
const SPECTATE_USER_NOT_IN_GROUP = "用户不在这个群里：群里只有这几个人，谁也看不见她，她也不会在群里回话。她写下的句子是这一场的【旁白】，推动的是剧情本身，不是谁发的消息。";
function groupStageLine(opts) {
  const o = opts || {};
  const userName = o.userName || "用户";
  const pair = (o.pairNames || []).filter(Boolean);
  const offline = !!o.offline;
  if (o.spectate && pair.length === 2) {
    return offline
      ? "这是「" + pair[0] + "」和「" + pair[1] + "」之间【他俩自己】的相处，此刻两人身处同一个地方、面对面。" + SPECTATE_USER_ABSENT + "让两人自然地你来我往、多轮相处。\n" + SPECTATE_PAIR_NOTE
      : "这是「" + pair[0] + "」和「" + pair[1] + "」之间【他俩自己】的私下对话（不是群聊）。" + SPECTATE_USER_NOT_IN_GROUP.replace("这个群里：群里只有这几个人", "这场对话里：只有他们两个").replace("在群里回话", "插话") + "让两人自然地你来我往、多轮对话。\n" + SPECTATE_PAIR_NOTE;
  }
  if (o.spectate) {
    return offline
      ? "上述角色此刻身处同一个地方，面对面相处（不是隔着手机的群聊）。" + SPECTATE_USER_ABSENT + "让他们围绕旁白与彼此的关系自然相处。"
      : "这是【成员】里这几个人的群聊。" + SPECTATE_USER_NOT_IN_GROUP + "让成员们围绕旁白与彼此的关系自然互动。";
  // ⚠️原来写「成员们并不知道有任何外人在旁观」（群友 2026-10-25 截图：成员聊起「群里那位新来的一直没说话，在潜水」）——
  //   跟模型说「有人在看但你们不知道」，它就替这个看不见的人编出一个潜水的新人。只说群里就这几个人，不提旁观的人
  }
  return offline
    ? "用户和上述角色此刻身处同一个地方，面对面相处（不是隔着手机的群聊）。"
    : "这是一个群聊，用户「" + userName + "」也是群里的一员，正在和大家一起说话。";
}
async function generateOfflineGroup(p, ctx, session) {
  const members = ctx.members || [];
  // ── 人多的时候一轮能有几段（她 2026-09-22 转来的：「7个人上限拉满一次最多
  //    只有4个」，读者还补了一句「还得点名」）─────────────────────────
  // 病根是【段数写死成 2~5】：跟在场几个人一点关系都没有，七个人里最多也就四个
  // 开得了口。段数跟着人数走，上限封到 10（再多一轮就成了点名册）。
  // ⚠️只给上限，不给下限（v73.01 撤回 v73.00 那次：她 2026-09-22 说
  //   「别人说不行我又是可以的啊。不要下限」）。下限＝每轮点名册，会把她这边
  //   本来就对的那种自然相处也改坏；而别人只有四个人说话，病根在输出预算那头
  //   （见下面 gBudget 的默认值），不在这句话上。
  //   这儿掷的仍然是【镜头给谁】，不是【谁必须开口】（施工规则/bans-make-it-dumber）。
  const gBeatMax = Math.max(5, Math.min(10, members.length + 2));
  // 写法＝整段小说（她 2026-10-08）：一次写一整段、在场的人一起出场；心声／心情／好感照旧逐人给，
  //   挂在这一段上（界面上点头像框选看谁的）。规矩层、人设、她那个「描写我」开关全跟一人一拍同一份，只换输出形状。
  // ⚠️userName 必须排在 novelOut 前面：novelOut 一上来就拼好（不管选没选小说），里面用到 userName——
  //   排在后面就是「Cannot access before initialization」，整个群线下一轮都生成不出来（她 2026-10-09 截图）。
  const userName = (ctx.profile && ctx.profile.name) || "用户";
  const novel = session.writeMode === "novel" && !session.onlyName;   // 只重写一个人那一段：照分段写，才拿得出他那一段
  const castNames = members.map(c => "『" + memberLabel(members, c) + "』").join("、");
  // 群线下当场改了安排（她 2026-10-20「群聊能改日程吗→接上吧」）：只给写了〔今天此刻在做什么〕的人开这一栏，写回在 app 那边
  // 群线下刚开场也先对一眼日程（她 2026-12-19 点头：跟单人 OFFLINE_OPEN_SCHED_CHECK 同一句意思）
  const gOpenSched = !((session && session.msgs) || []).some(m => m && (m.role === "char" || m.role === "assistant"));
  const gSchedField = (ctx.memberSched && Object.keys(ctx.memberSched).length)
    ? ",\"schedNow\":\"（仅角色，可选；只有写了〔今天此刻在做什么〕的人才填，只填他本人的）" + SCHED_NOW_SPEC.replace(/^schedNow:/, "").replace(/"/g, "'") + "\",\"schedLater\":\"（仅角色，可选，同上只填他本人的）" + SCHED_LATER_SPEC.replace(/^schedLater:/, "").replace(/"/g, "'") + "\"" : "";
  const novelOut = "\n【输出】只输出一个 JSON，不要代码块：\n{\"scene\":\"这一轮的整段小说正文（第三人称；在场的人自然穿插出场、互相接话，动作/神态/对话/环境写在一起，分段用换行）\",\"cast\":[{\"name\":\"这一段里出场的角色名\",\"thought\":\"（可选）TA 此刻没说出口的真实心声\",\"mood\":{\"label\":\"此刻中文心情词（禁止英文内部标签）\"},\"affinityDelta\":\"" + AFFINITY_DELTA_SPEC + "\",\"impression\":\"（可选）{'side':'me|us','block':'me侧:person/soft/like/recent/unread；us侧:what/how/marks/elephant/want','text':'整块重写≤80字'}——" + (window.Gaze ? window.Gaze.updateRule(userName) : "没有新认识可省略") + "\"" + gSchedField + "}]}\n"
    + "scene 是一整段连着读的小说，不按人切块；cast 里列这一段真正出场的人，一人一项，name 必须逐字填写以下名字之一：" + castNames + "。没出场的人不列。";
  // 上一轮出过声的是谁 → 这一轮优先给还没出声的（线上线下共用同一份）
  const gRotateLine = rotateSpeakersNote(members, session.msgs);
  const styleText = offlineResolveStyleText(session, { uName: userName, charName: (members[0] && members[0].name) || "在场角色" });
  const notes = (session.customNotes || []).map(n => typeof n === "string" ? n : (n && (n.long || Number(n.remaining) > 0) ? n.text : "")).filter(Boolean);
  const cotModelKey = offlineCotModelKey(p);
  const cotT = loadOfflineNoCotModels().includes(cotModelKey) ? "" : cotThink({ char: members.map(c => c.name).join("、") || "在场角色", user: userName }, "groupOffline");
  // 预算按【真角色】人数分：配角不参与平分，也别把主角色的额度吃掉
  const gPersonaCap = groupPersonaBudget(members.filter(c => !c.npc).length);
  // NPC 是只在群里出场的配角：没有心情、好感、印象卡、长出来的自我、年龄、行程、
  // 情侣状态——那些都是「这个主角色是谁」的层。（她 2026-08-25 拍板，同群线上）
  const memberDesc = members.map(c => {
    const bg = groupBackgroundSegments(c, {
      grown: ctx.memberGrown && ctx.memberGrown[c.id],
      aMood: ctx.memberAMood && ctx.memberAMood[c.id],
      sleep: ctx.memberSleep && ctx.memberSleep[c.id],
      home: ctx.memberHome && ctx.memberHome[c.id],
      carry: ctx.memberCarry && ctx.memberCarry[c.id],
      archive: ctx.memberCoupleArchive && ctx.memberCoupleArchive[c.id],
      finance: ctx.memberFinance && ctx.memberFinance[c.id]
    }, userName, { narrative: true });
    return c.npc
    ? "【" + memberLabel(members, c) + "】" + groupPersonaText(c.persona, NPC_PERSONA_CAP) + charLangLine(c)
      // 配角那一行由 app 的 npcRosterLine 算好递过来（在场的谁跟 TA 有边、认不认识用户，
      // 四处一样喂）。旧的 npcOwnerName 留作兜底：老存档/别的调用方没递 npcRoster 时照旧。
      + ((ctx.npcRoster && ctx.npcRoster[c.id]) ? ctx.npcRoster[c.id]
        : (ctx.npcOwnerName && ctx.npcOwnerName[c.id]) ? "\n〔这是 " + ctx.npcOwnerName[c.id] + " 身边的人，只在群里出场〕" : "")
    : "【" + memberLabel(members, c) + "】" + groupPersonaText(c.persona, gPersonaCap) + charLangLine(c)
    + bg.grownSeg
    // 「四处一样喂」：心情/好感单聊一直有，群线下以前一层都没有
    + ((ctx.memberMood && ctx.memberMood[c.id]) ? "\n〔此刻心情〕" + ctx.memberMood[c.id] : "")
    + ((ctx.memberAff && ctx.memberAff[c.id] != null) ? "\n〔对 " + userName + " 的好感〕" + ctx.memberAff[c.id] + "/100" : "")
    + bg.aSeg
    // 睡没睡（v64.66）：一人一份，别合成一块共享注入——同一个群里有人在上班、有人那边是凌晨三点
    + bg.zSeg
    // TA住在哪儿（v64.72）：一人一份，别合成一块——同一个群里的人可能压根不在一个国家
    + bg.hcSeg
    // 「四处一样喂」第二轮（她 2026-08-25「还是很霸总」）：年龄／此刻在做什么／和用户的关系状态，
    // 单聊一直有、群里一层都没有。关系状态是这位成员的私事，跟印象卡同档走隐私围栏。
    + ((ctx.memberAge && ctx.memberAge[c.id]) ? "\n〔你现在〕" + ctx.memberAge[c.id] : "")
    + ((ctx.memberSched && ctx.memberSched[c.id]) ? "\n〔今天此刻在做什么〕" + ctx.memberSched[c.id] + "（" + SCHEDULE_CONTEXT_RULE + "）" + (gOpenSched ? "这场线下刚开场：落笔前先对一眼他此刻人在哪、在做什么，要跟这一幕对得上；这场见面本身打乱了他原来的安排，就给他填 schedNow。" : "") : "")
    + bg.cySeg
    + ((ctx.memberGaze && ctx.memberGaze[c.id]) ? "\n〔以下只有 " + c.name + " 本人知道，别的成员并不知情〕\n" + ctx.memberGaze[c.id] : "")
    + ((ctx.memberCouple && ctx.memberCouple[c.id]) ? (ctx.dramaRule ? "\n〔以下是 " + c.name + " 跟用户的关系 · 修罗场开着，在场每个人都知道〕" : "\n〔以下是 " + c.name + " 跟用户的关系 · 只有 " + c.name + " 本人知道，别的成员并不知情〕") + ctx.memberCouple[c.id] : "")
    + bg.caSeg
  }).join("\n\n");
  // 群里每人最多一段、整场最多四人有范例，避免多人场景为文风样本挤爆上下文。
  const memberExampleText = members.map(c => offlineStyleExamplesBlock(ctx.memberStyleExamples && ctx.memberStyleExamples[c.id], c.name, 1)).filter(Boolean).slice(0, 4).join("");
  // B（v50.79）：群线下里开启成长的成员，加一条只针对他们的成长准则（软层可长、硬核不动）；其余成员照旧贴合原卡。
  const evolveNames = (ctx.memberEvolve || []).map(id => { const c = members.find(x => x.id === id); return c ? c.name : null; }).filter(Boolean);
  const groupGrowthRule = groupGrowthLine(evolveNames);
  const relLines = members.map(c => directedRelationLines(c, ctx.rels, ctx.chars, ctx.profile)).join("\n") + (ctx.maskNote ? "\n" + ctx.maskNote : "");
  // 群 OOC 立的长期规矩：线上 replyGroup 有，线下也必须带着（否则一进线下角色就把规矩全忘了）
  const gDirs = directivesFor(ctx.directives, true);   // 群线下：只管线上打字的那几条不带
  const memLibText = Array.isArray(ctx.memLib) ? formatMemLib(ctx.memLib, { noClock: ctx.timeAware === false && !ctx.memDates }) : (ctx.memLib || "");
  const onlinePrelude = (session.onlinePrelude || []).map(m => {
    const who = m.role === "user" ? userName : m.role === "narration" ? "旁白" : (m.senderName || "群成员");
    return who + "：" + String(m.content || "").replace(/\s+/g, " ").trim();
  }).filter(Boolean).join("\n");
  vclockUse(ctx.clockId != null ? ctx.clockId : null);   // 群线下走群挑的那张面具的钟（没挑＝主面具）
  const now = vclockNow();
  // 时间感知（跟随全局开关）：给出真实时间；在场角色若各设了时区，附上各自当地时刻
  let timeBlock = "";
  if (ctx.timeAware !== false) {
    // 群戴的面具设了时区、城市（她 2026-12-04「群也接一下」）：没开虚拟钟时按那个时区报，带一句她在哪座城
    const _gFmt = { year: "numeric", month: "long", day: "numeric", weekday: "long", hour: "2-digit", minute: "2-digit" };
    timeBlock = "\n\n【当前真实时间】" + (vclockCfg() ? vclockLabel(Date.now()) : (typeof ctx.herTz === "number" ? new Date(now.getTime() + ctx.herTz * 3600000).toLocaleString("zh-CN", Object.assign({}, _gFmt, { timeZone: "UTC" })) : now.toLocaleString("zh-CN", _gFmt)) + (ctx.herPlace || ""));
    const awareMembers = members.filter(c => !ctx.memberTimeAware || ctx.memberTimeAware[c.id] !== false);
    const tzLines = awareMembers.map(c => {
      if (c.tz === undefined || c.tz === null || String(c.tz).trim() === "") return "";
      const off = parseFloat(c.tz); if (isNaN(off)) return "";
      const local = new Date(now.getTime() + off * 3600000);
      return "· " + c.name + "（UTC" + (off >= 0 ? "+" + off : off) + "）当地约 " + local.toLocaleString("zh-CN", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
    }).filter(Boolean);
    if (tzLines.length) timeBlock += "\n（在场有人处在别的时区，各自按自己那边的钟和作息想事情、说话）\n" + tzLines.join("\n");
    timeBlock += "\n只有「" + awareMembers.map(c => c.name).join("、") + "」开启了时间感知，可让当下时段自然渗进状态；其余成员不得根据现实钟或行程调整表现。别报时刻表。";
  }
  // 规矩层收进 groupBans（v60.39）：三处群共用一份，以后加一层只改那儿。
  // echo=true 是这次顺带补的——群线下原来【只有代码那一道削回声】，
  // 提示词那一层从来没给过（v55.66 补的是单人线下那一处，群线下没跟上）。
  const system =
    groupBans({ narrative: true, mood: true, echo: true, drama: !!ctx.dramaRule, worldbook: !!(ctx.worldbook && ctx.worldbook.trim()) }) +
    // 谁的决定归谁 / 一拍写到哪儿停 / 从哪儿往前走：跟单人线下同一份（v73.18）
    "\n\n【以下对在场每个人各自成立：「TA」是正在写的那一位，「她」是用户】\n" + OFFLINE_AGENCY_RULE + "\n\n" + OFFLINE_VOICE_RULE +
    groupGrowthRule +
    timeBlock +
    "\n\n" + GROUP_VOICES + "\n\n【在场角色】\n" + memberDesc +
    // 常驻的世界书紧跟在场角色的人设后面，按话题翻的留在原位（跟单聊同一套，见 loreText）
    (loreSplit(ctx.worldbook).always ? "\n\n【世界书 · 常驻设定】\n" + loreSplit(ctx.worldbook).always : "") +
    memberExampleText +
    (ctx.profile && (ctx.profile.name || ctx.profile.persona) ? "\n\n【用户「" + userName + "」的设定】\n" + (ctx.profile.persona || "（未填写）") : "") +
    // 她今天身上带着什么（四处一样喂）：跟单聊同一句，走公共那一份
    (ctx.onMe && String(ctx.onMe).trim() ? "\n\n" + onMeLine(ctx.onMe, userName) : "") +
    // 她想要什么（四处一样喂）：用户的信息，群里共享一份
    wishLine(ctx.wishLog, userName, { group: true, gift: false }) +
    "\n\n【在场角色间的关系（有方向）】\n" + relLines + (ctx.dramaRule || "") +
    groupNoticeBlock(ctx.groupNotice) +
    (ctx.spaceBlock || "") +
    (gDirs.length ? "\n\n【用户立下的长期规矩（高优先·在场所有角色务必遵守）】\n这些是用户明确要求的准则，优先级高于一般演绎习惯；在不违背各自核心人设的前提下务必遵守：\n" + gDirs.map((s, i) => (i + 1) + ". " + s.trim()).join("\n") : "") +
    (loreSplit(ctx.worldbook).topic ? "\n\n【世界书 · 这一轮聊到的】\n" + loreSplit(ctx.worldbook).topic : "") +
    (ctx.extMem && String(ctx.extMem).trim() ? "\n\n【外置记忆库·这一轮搜到的（同一段人生，对不上时以发生过的为准）】\n" + String(ctx.extMem).trim() : "") +
    (memLibText && memLibText.trim() ? "\n\n【记忆库·相关条目（请自然记住并保持一致）】\n" + memLibText.trim() + "\n⚠️这些是【背景】、不是照演的剧本：记住只为连贯，别复刻里头的具体事——别每次都做同一道菜／说同一句招牌话／重复同一个动作。生活往前走，这一刻要有新的具体。" : "") +
    // 单人线下叫人来（2026-12-30）：来之前各自那几场最近几拍，只给在场的人心里有数，不逐句复述
    (session.callInPrelude ? "\n\n【大家碰头之前·各自那几场线下】\n" + String(session.callInPrelude).slice(0, 4000) + "\n上面真实发生过，各自在场的人记得自己那一场；从它自然接入现在大家在一起的场面，不要逐句复述。" : "") +
    (onlinePrelude ? "\n\n【刚刚在线上群聊的最后几句·入场衔接】\n" + onlinePrelude + "\n现在大家从线上转到线下面对面。上面的话真实发生过、所有在场成员都知道；从它自然接入当前场景，但不要逐句复述，也不要假装这些话刚在线下又说了一遍。" : "") +
    (session.priorSummary ? "\n\n【这场群线下的前情提要（早先发生的、已浓缩，接着往下演，别倒回去逐句重复复述）】\n" + session.priorSummary : "") +
    ((Array.isArray(ctx.memberRecent) && ctx.memberRecent.length)
      ? "\n\n【各成员最近在别处（和用户的私聊 / 单人线下）发生的事·带时间戳】\n下面是每个成员最近单独和用户之间发生的事，按方括号里的真实时间理解它和此刻这场线下的先后顺序，自然接得上——比如某成员昨晚私聊里答应过的事、刚在单人线下经历的情绪，别当没发生过、也别和这些矛盾。\n⚠️隐私铁律：这些是【该成员和用户之间私下】的事，标〔仅本人知道〕——别的成员并不知情。绝不许让别的成员在群线下里提及、点破、或据此反应（吃醋/拆穿/打趣），除非本人自己在场景里说出来。\n" + PRIVATE_IS_BACKGROUND_NOT_AMMO + "\n" + ctx.memberRecent.map(mr => "〔仅「" + mr.name + "」本人知道〕\n" + mr.lines).join("\n\n")
      : "") +
    "\n\n" + OFFLINE_USER_IS_PRESENT.replace(/USERNAME/g, userName) +
    "\n\n【当前场景：线下面对面 · 多人同处】" + groupStageLine({ spectate: !!ctx.spectate, pairNames: ctx.spectatePair || [], userName: userName, offline: true })
    + "以沉浸的第三人称叙事推进这一刻；动作、神态、心理、环境与对话都是可用镜头，不是每个 beat 必须交齐的栏目。多个角色会自然地行动、开口、互相接话、跑题调侃或起冲突，像真实的多人相处那样，"
    + (ctx.spectate ? "没有反应必要的人可以安静在场。" : "不是轮流回答用户；没有反应必要的人可以安静在场。称用户为『你』。")
    + "对话用引号包住。自然推进、不出戏、不提前跳到未发生的剧情。" + gRotateLine +
    (styleText ? "\n\n" + window.StylePresets.wrap(styleText) : "") +
    offlineTasteBlock(session.taste, true) +
    narrativeDirective(session.narr) +
    // 篇幅模式（她 2026-09-26：单聊有的给群聊也加上）。和单人线下同一份 offlineLengthGuide，
    // 摆的位置也一样：紧挨着字数规则，让「这一轮写多长」的几层话待在一起。
    "\n" + offlineLengthGuide(session.lengthMode === "immersive" ? "immersive" : "natural") +
    // 和单人线下、试写台共用同一份【字数】规则（下限＋上限＋自己数着写）
    (session.minWords ? "\n" + window.StylePresets.wordRule(session.minWords)
      + "\n· 这个字数是【整段所有 beat 加起来】的量，不是每个 beat 各写这么多。" : "") +
    (notes.length ? "\n【临时导演提示（务必遵循）】" + notes.join("；") : "") +
    // 群线下拍照（四处一样喂：单人线下有的，群线下也得有）。app 侧算好谁能拍、
    // 谁能合照、够不够人拍多人合影。
    ((session.photoMembers || []).length
      ? "\n" + offlinePhotoHint(userName, "", (session.photoDuoMembers || []).length > 0, true, !!session.photoMe)
        + "\n【谁能拍】只有这几位能填 photo：" + (session.photoMembers || []).join("、") + "。"
        + ((session.photoDuoMembers || []).length ? "其中能和 " + userName + " 合照（duo）的只有：" + (session.photoDuoMembers || []).join("、") + "。" : "")
        + (session.photoGroupOk ? "另有 **group**＝在场几个人一起拍的合影（每个人的脸都拿各自参考照锁住）——大家正好凑在一处、有人起哄拍一张、或聊到「我们几个」时用它；只有一个人在场时不许用。" : "")
        + "整轮最多一个 beat 带 photo，别每个人都拍。"
      : "") +
    cotSystemBlock(cotT) +
    (novel ? novelOut : "\n【输出】只输出一个 JSON，不要代码块：\n{\"beats\":[{\"name\":\"这一段里行动或说话的角色名；纯环境旁白填『旁白』\",\"thought\":\"（仅角色 beat，可选；先写这一格）该角色此刻没说出口的真实心声\",\"scene\":\"这一段叙事正文（第三人称，含动作/神态/对话）\",\"mood\":{\"label\":\"此刻中文心情词（禁止英文内部标签）\"},\"affinityDelta\":\"（仅角色 beat）" + AFFINITY_DELTA_SPEC + "\",\"impression\":\"（仅角色 beat，可选）{'side':'me|us','block':'me侧:person/soft/like/recent/unread；us侧:what/how/marks/elephant/want','text':'整块重写≤80字'}——" + (window.Gaze ? window.Gaze.updateRule(userName) : "没有新认识可省略") + "\"" + gSchedField + ((session.photoMembers || []).length ? ",\"photo\":\"（仅角色 beat，可选）这一拍真拍了照片才填 {'kind':'self|other" + ((session.photoDuoMembers || []).length ? "|duo" : "") + (session.photoGroupOk ? "|group" : "") + "','scene':'这一格拍到了什么'}，没拍就整个省略\"" : "") + "}]}\n一次产出 2~" + gBeatMax + " 个 beat（在场 " + members.length + " 个人），让在场角色轮流有戏、互相有来有往；name 必须逐字填写以下名字之一：" + members.map(c => "『" + memberLabel(members, c) + "』").join("、") + "；只有不属于任何人的纯环境段才填『旁白』，不许把整篇都塞进一个旁白 beat。") + sameNameNote(members) + "\nthought 的写法：" + THOUGHT_MEANING_CHAR + THOUGHT_VOICE + (typeof THOUGHT_EACH_OWN === "string" ? THOUGHT_EACH_OWN : "") + THOUGHT_ORIGIN + (novel ? "" : THOUGHT_FIRST)
    + ((session.sayZhNames || []).length ? offlineSayZhSpec(session.sayZhNames.map(x => "『" + x + "』").join("、")) : "");
  const hist = offlineGroupHistory(offlineLoosenOn(session) ? offlineLoosenOld(offlineDropStale(session.msgs)) : session.msgs, userName, ctx.timeAware !== false, ctx.clockId);
  // 尾部重申（同单人线下）：治长对话后段八股回潮 + cot 丢失
  const gWantLong = session.minWords && session.minWords >= 150;
  // max_tokens 是天花板不是预付款；思考模型的推理也从这儿扣，给窄了正文就只剩个零头
  // ⚠️没设过输出上限时给 12000，不是 1900（她 2026-09-22：「别人说不行我又是可以的啊」——
  //   她早把滑杆拉满了，别人一次都没进过那个设置页）。1900 tokens 写七个人的戏，
  //   写到第四段就没配额了：她看见的「只有四个人说话」，病根在这儿，不在提示词。
  //   这是【天花板】不是花销，按次计费，给宽了一分钱也多花不到（施工规则/max-tokens-floor）。
  //   她自己存过的那个数照旧优先，这儿只换没设过时的默认。
  const gBudget = Math.min(window.StylePresets.OUT_CEILING,
    Math.max(Number(session.maxTokens) || MAX_OUT, session.minWords ? window.StylePresets.outTokens(session.minWords) : 0));
  const gContinueCue = session.autonomousContinue && window.OfflineContinuation ? window.OfflineContinuation.cue(true, userName) : "";
  // 只重写某一个人这一段（群里 2026-11-11 留言板：「有时候只想要一个角色重新回复」）：前后别人那几段都不动，这一拍只出他一段
  const gOnlyTail = session.onlyName ? "\n\n〔这一拍只写「" + session.onlyName + "」一个人：beats 里只放他这一段（name 填「" + session.onlyName + "」），别人这一拍不出场。这一段接在上面最后一句后面；后面的事还没发生。〕" : "";
  const gTail = gOnlyTail + gContinueCue + (session.rerollAvoid ? "" : offlineOpeningTail(session.msgs)) + (session.rerollAvoid ? "\n\n〔★这是【重写】，不是续写：上一次这一段写的是「" + offlineRerollExcerpt(session.rerollAvoid) + "」——这次【必须给一个明显不同的版本】：换不同的开头、动作、语气、由谁开口、侧重或走向。\n把同一串事写得更细、更长、更华丽，也不算换——要换的是【这一段怎么走】：从哪儿起、中间按什么顺序推进、重心落在谁身上、停在哪里。\n收尾同理：上一版怎么收的（不管收在一句话、一个动作还是一片沉默上）这次换一种收法，它收尾处出现的那些具体的东西（人名、地名、物件、要去做的事）一个都别再搬出来。\n上一版若是靠【提出下一步安排】收的（去哪儿、见谁、吃什么），这次换个停法——行程里的事仍然是真的，但这一段没有义务以它收尾。\n交稿前把两版的最后几句并排看：两边都出现的具体名词（地名、人名、吃的、物件）一个都不许留。\n绝不许把原来那版换几个近义词又交上来。〕" : "") + "\n\n〔幕后提醒，绝不出现在正文里：【★场景一致·别乱编物件·最优先】桌上在吃/喝什么、身边有什么东西、身处什么地方，一律以【前文已经写过的】为准——前文只有排骨汤，就只有排骨汤，绝不凭空冒出前文没出现过的具体物件（和牛/菌菇/红酒之类）；每个成员写的东西也要和别人已经写过的对得上；记不清就模糊带过（『碗里的汤』『面前的菜』），别硬编一个新的具体名字。①【比喻限额·最要紧】整段【最多出现一次「像/仿佛/如同/像是/宛如」的比喻】，只在真能让画面更具体时才用；其余一律直白写字面发生了什么——绝不给每个动作/眼神/声音都套比喻（禁『像一把冰锥』『像被雨水洗过的天空』『像失而复得的珍宝』『眼神像一潭深水』这类），【尤其禁把人比成动物】（像只大型犬/猫科动物/幼兽/小兽一律不许），也禁往颈窝/怀里『蹭/蹭了蹭』；『眸/眸子/瞳仁』一律写『眼睛』，别给人贴『洞穿一切的清醒』『毫不掩饰的欢喜』这种抽象情绪结论；②反陈词滥调清单全程生效——禁通用小动作（挑眉/勾唇/垂眸/轻笑/喉结滚动）和空转大词；写到亲密/情欲时八股最凶：上面的用词禁令表、「别把身体写成机器」、「别套通用情欲模板动作」照样守死；③各角色声纹别互相同化，这一轮的句式/意象/开头不许和上一轮雷同；④" + (gWantLong ? "写够上面要求的篇幅，把这几个 beat 写足写透，别注水也别偷懒写短" : "宁可短而准，别长而油") + "；" + (cotT ? "⑤先写创作小稿标记块，再写正文 JSON。" : "") + (notes.length ? "⑥" + directorNoteTail(notes) : "") + "〕" + (session.rerollAvoid ? rerollDirLine() : "");
  // 群线下同理：回忆是最便宜的填充，人多了只会更容易各自翻各自的老账
  const gFlashbackTail = offlineFlashbackBlock(
    (session.msgs || []).filter(m => m && m.role === "char" && m.kind !== "ooc").map(m => m.content));
  // 场面进了身体戏就补人物连续那一句（和单人线下同一份）。群里「继续」是常态，
  //   所以不像单人那样只在她刚说完话时才补：场面还在，就每轮都补。
  const gCharacterTail = offlineRegisterTransition(session).active ? offlineCharacterSupplyLine(true) + offlineIntimatePaceLine(true) : "";
  const _gLastBeat = [...(session.msgs || [])].reverse().find(m => m && m.role === "char" && !isOocMsg(m));
  const _gSaid = _gLastBeat ? spokenLinesOf(_gLastBeat.content) : [];
  const _gOlderSaid = (session.msgs || []).filter(m => m && m.role === "char" && !isOocMsg(m) && m !== _gLastBeat).slice(-4).reverse().map(m => spokenLinesOf(m.content).join("\n")).filter(Boolean);
  const gSayTail = _gSaid.length ? tailHintsFor(_gSaid[_gSaid.length - 1], _gSaid.join("\n"), { recent: _gOlderSaid }) : "";
  const gProfTail = profTailFor((session.msgs || []).filter(m => m && m.role === "char" && !isOocMsg(m)).map(m => m.content || m.scene));
  const gBeatEchoTail = beatEchoTail((session.msgs || []).filter(m => m && m.role === "char" && !isOocMsg(m)).map(m => m.content || m.scene));
  const gThoughtTail = members.map(c => c && thoughtEchoTail((session.msgs || []).filter(m => m && m.role === "char" && m.senderId === c.id && m.thought).map(m => m.thought), c.name)).join("");
  const gPropTail = propTailFor(members.map(c => [c && c.persona, c && c.appearance].join("\n")).join("\n"), (session.msgs || []).filter(m => m && m.role === "char" && !isOocMsg(m)).map(m => m.content));
  if (hist.length && hist[hist.length - 1].role === "user") hist[hist.length - 1] = { role: "user", content: hist[hist.length - 1].content + gFlashbackTail + gCharacterTail + gSayTail + gPropTail + gThoughtTail + gBeatEchoTail + gProfTail + offlineWordAimTail(session.minWords) + gTail };
  else hist.push({ role: "user", content: (hist.length ? "（继续）" : OFFLINE_OPEN_SCENE) + gFlashbackTail + gCharacterTail + gSayTail + gPropTail + gThoughtTail + gBeatEchoTail + gProfTail + offlineWordAimTail(session.minWords) + gTail });
  if (Array.isArray(session.imageDataUrls) && session.imageDataUrls.length) {
    const lastUser = [...hist].map((m, i) => [m, i]).reverse().find(([m]) => m.role === "user");
    if (lastUser) hist[lastUser[1]] = { ...hist[lastUser[1]], content: hist[lastUser[1]].content + "\n【用户刚给在场所有人展示了真实照片，图像已附在本轮视觉输入中；请让大家直接看图后自然反应。】", imageDataUrls: session.imageDataUrls.slice(-FRESH_IMG_CAP) };
  }
  let raw;
  let usedCot = !!cotT;
  // 思考链（v56.75）：和单人线下同一套 meta 出参；整批只想一次，挂在第一个 beat 上
  const _reasonMeta = {};
  const _wantReason = !!ctx.wantReasoning;
  try {
    raw = await callAI(p, system, hist, { use: "offline", logLabel: "群线下", logWho: castNames.replace(/[『』]/g, ""), maxTokens: gBudget, timeout: LONG_WRITE.timeout, wantReasoning: _wantReason, meta: _reasonMeta, signal: session.signal });
  } catch (e) {
    // 部分原生推理模型会把整次输出留在隐藏/显式思考区，随后 stop 却不给正文。
    // 仅在「启用了显式 cot + 正常 stop 空正文」这个窄条件下，无 cot 重试一次并按模型记忆；以后不再白付第一次。
    if (!cotT || !isOfflineEmptyStop(e)) throw e;
    rememberOfflineNoCotModel(cotModelKey);
    if (!failRetryOn()) throw e;
    const plainSystem = system.replace(cotSystemBlock(cotT), "");
    const plainHist = hist.map((m, i) => i === hist.length - 1
      ? { ...m, content: String(m.content || "").replace(/；[④⑤](?:cot 字段必填，先想后写|先写创作小稿标记块，再写正文 JSON)。/g, "；") }
      : m);
    raw = await callAI(p, plainSystem, plainHist, { use: "offline", logRetry: true, logLabel: "群线下", logWho: castNames.replace(/[『』]/g, ""), maxTokens: gBudget, timeout: LONG_WRITE.timeout, wantReasoning: _wantReason, meta: _reasonMeta, signal: session.signal });
    usedCot = false;
  }
  const sp = splitCot(raw, usedCot);
  let parsed = parseJSONLoose(sp.clean);
  const gSayZh = (session.sayZhNames || []).length ? offlineSayZhParse(parsed && parsed.sayZh) : null;
  if (novel) {
    const nScene = String((parsed && (parsed.scene || parsed.text || parsed.content)) || (parsed ? "" : (sp.clean || raw || "").replace(/```(?:json)?/gi, ""))).trim();
    const seen = new Set();
    const nCast = (parsed && Array.isArray(parsed.cast) ? parsed.cast : []).map(x => {
      const spk = x && offlineGroupSpeaker(members, String(x.name || "").trim(), "");
      if (!spk || seen.has(spk.id)) return null;
      seen.add(spk.id);
      return { senderId: spk.id, senderName: spk.name,
        thought: x.thought && String(x.thought).toLowerCase() !== "null" ? String(x.thought).trim() : null,
        mood: x.mood && x.mood.label ? x.mood : null,
        impression: (x.impression && typeof x.impression === "object") ? x.impression : null,
        affinityDelta: typeof x.affinityDelta === "number" ? x.affinityDelta : 0,
        schedNow: x.schedNow && typeof x.schedNow === "object" ? x.schedNow : null, schedLater: normSchedLater(x.schedLater) };
    }).filter(Boolean);
    const gSaid = lastUserTurnText(session.msgs);
    const nOut = nScene ? [{ role: "char", kind: "novel", senderId: null, senderName: nCast.map(x => x.senderName).join("、") || null, scene: gSaid ? stripEchoQuestionScene(nScene, gSaid) : nScene, cast: nCast, thought: null, mood: null, impression: null, affinityDelta: 0, photo: null }] : [];
    if (nOut.length && sp.cot) nOut[0].cot = sp.cot;
    if (nOut.length && cotT) nOut[0].cotRequested = true;
    if (_wantReason && !_reasonMeta.reasoning) { const _fb = reasoningFromBody(raw); if (_fb) { _reasonMeta.reasoning = _fb; _reasonMeta.from = "正文 <thinking>"; } }
    if (nOut.length && _reasonMeta.reasoning) Object.assign(nOut[0], { reasoning: _reasonMeta.reasoning, reasonMs: _reasonMeta.ms || 0, reasonModel: _reasonMeta.model || "", reasonFrom: _reasonMeta.from || "" });
    if (gSayZh) nOut.forEach(b => { b.sayZh = gSayZh; });
    return nOut;
  }
  let beats = offlineGroupBeatList(parsed);
  if ((!beats || !beats.length) && failRetryOn()) {
    const repairSystem = "你是格式修复器。把输入原文原字重排成合法 JSON，不续写、不润色、不删内容。只输出 {\"beats\":[{\"name\":\"角色名或旁白\",\"scene\":\"对应原文段落\"}]}。角色名只能逐字选自：" + members.map(c => memberLabel(members, c)).join("、") + "；纯环境才用旁白。按原文中行动/说话的归属拆成 2~5 张卡，禁止整篇塞进一张旁白卡。";
    try {
      const repairedRaw = await callAI(p, repairSystem, [{ role: "user", content: String(sp.clean || raw || "").slice(0, 12000) }], { timeout: 180000, logFrom: "群线下" });
      parsed = parseJSONLoose(repairedRaw);
      beats = offlineGroupBeatList(parsed);
    } catch (e) {}
  }
  if (!beats || !beats.length) beats = salvageOfflineGroupProse(sp.clean || raw, members);
  const out = beats.map(b => {
    const nm = String(b.name || "").trim();
    const scene = offlineUnescapeNl(String(b.scene || b.text || b.content || ""));
    const explicitNarrator = /^(旁白|narration|__narration)$/i.test(nm);
    const spk = explicitNarrator ? null : offlineGroupSpeaker(members, nm, scene);
    return {
      role: spk ? "char" : "narration",
      senderId: spk ? spk.id : null,
      senderName: spk ? spk.name : null,
      scene,
      thought: spk && b.thought && String(b.thought).toLowerCase() !== "null" ? String(b.thought).trim() : null,
      mood: spk && b.mood && b.mood.label ? b.mood : null,
      impression: (spk && b.impression && typeof b.impression === "object") ? b.impression : null,
      affinityDelta: spk && typeof b.affinityDelta === "number" ? b.affinityDelta : 0,
      schedNow: spk && b.schedNow && typeof b.schedNow === "object" ? b.schedNow : null,
      schedLater: spk ? normSchedLater(b.schedLater) : [],
      // 这一拍拍下的那一格。kind 由 app 再核一遍（谁能拍、够不够参考照都在那边算）。
      photo: (spk && b.photo && typeof b.photo === "object" && String(b.photo.scene || "").trim())
        ? { kind: String(b.photo.kind || "self"), scene: String(b.photo.scene).trim() } : null
    };
  }).filter(b => b.scene);
  // 回声式反问兜底：只削【第一个角色 beat】开头那一声——后面的 beat 是别人在接话，
  // 那些反问不是冲着她刚说的那句来的，不能一并当回声删掉。
  const gLastSaid = lastUserTurnText(session.msgs);
  if (gLastSaid) {
    const firstChar = out.findIndex(b => b.role === "char");
    if (firstChar >= 0) out[firstChar].scene = stripEchoQuestionScene(out[firstChar].scene, gLastSaid);
  }
  // 群聊线下：整批只想一次，把这次思考挂在第一个 beat 上（供「看TA怎么想的」展开）
  if (out.length && sp.cot) out[0].cot = sp.cot;
  if (out.length && cotT) out[0].cotRequested = true;
  if (_wantReason && !_reasonMeta.reasoning) {
    const _fromBody = reasoningFromBody(raw);
    if (_fromBody) { _reasonMeta.reasoning = _fromBody; _reasonMeta.from = "正文 <thinking>"; }
  }
  if (out.length && _reasonMeta.reasoning) {
    out[0].reasoning = _reasonMeta.reasoning;
    out[0].reasonMs = _reasonMeta.ms || 0;
    out[0].reasonModel = _reasonMeta.model || "";
    out[0].reasonFrom = _reasonMeta.from || "";
  }
  if (gSayZh) out.forEach(b => { b.sayZh = gSayZh; });
  return out;
}
async function summarizeOfflineGroup(p, ctx, session, already) {
  const userName = (ctx.profile && ctx.profile.name) || "用户";
  const names = (ctx.members || []).map(c => c.name).join("、");
  const text = offlineSummarySource(session, m => {
    if (m.role === "char") return (m.senderName || "某人") + "：" + (m.content || "");
    if (m.role === "narration") return "【场景】" + (m.content || "");
    return userName + "：" + (m.content || "");
  });
  // 和单人 summarizeOffline 同构：总结之外，具体细节/未兑现的约定也逐条出（v47.55 平权）
  const systemFor = (q, part) => offlineSummaryPartLine(part, userName)
    + "把下面『" + userName + "』与" + names + "的这段线下相处做记忆归档。只输出 JSON：\n" + offlineSummaryGenderLine(ctx.members, ctx.profile) +
    "{\"summary\":\"" + q.sents + "第三人称总结：他们在哪、一起做了什么、谁和谁有关键互动或情绪转折、达成的约定。具体、可复用\"," +
    "\"details\":[\"值得长期记住的【具体细节】：谁透露的事/新知道的信息/谁说过的重要的话/吃了什么去了哪——每条一句、开头带主语真名（" + userName + "／" + names + "），最多 " + q.details + " 条，宁具体勿空泛；真没有就 []\"]," +
    "\"open\":[\"这次线下里【双方明确新约好或答应对方、尚未兑现且值得持续惦记】的事，每条一句；普通吃饭/洗澡/上班等生活安排不是开环，没有就 []\"]}" + offlineSummaryAvoidBlock(already) + offlineSummaryGenderTail(ctx.members, ctx.profile);
  return await offlineSummaryRun(p, systemFor, text);
}
// 生成一段静音 WAV 的 data URI（用于后台保活：循环播放占住 iOS 音频会话）
function makeSilentWav(seconds) {
  seconds = seconds || 1;
  const rate = 8000, n = rate * seconds;
  const buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128); // 128 = 8bit 无声
  let bin = ""; const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
  return "data:audio/wav;base64," + btoa(bin);
}
// 一起听里的一首特殊「静音保活」曲目：像歌一样能点播/暂停，放的是一段较长的静音音频、循环不停，
// 目的是占住 iOS 音频会话让 App 后台醒着（撑住「主动发消息」的计时器）；不写历史、不进队列、不喂给角色。
const KEEPALIVE_ID = "__keepalive__";
const KEEPALIVE_WAV = typeof btoa !== "undefined" ? makeSilentWav(30) : "";
const KEEPALIVE_SONG = { id: KEEPALIVE_ID, source: "keepalive", title: "静音保活", artist: "让手机后台醒着 · 无声", cover: null };
// （原本这里有个 fmtStamp，被 1200 行附近的同名函数覆盖成了死代码——已删，真身在下面：同天只显时刻、跨天带月/日）
// 两个时间点之间的间隔口语（给群聊插时间断点用）
function gapPhrase(ms) {
  const h = ms / 3600000;
  if (h < 1) return Math.max(1, Math.round(ms / 60000)) + " 分钟";
  if (h < 24) return Math.round(h) + " 小时";
  return Math.round(h / 24) + " 天";
}
// 解析生日/月-日字符串 → {mo,d}；容「3-15 / 1998-3-15(年忽略) / 3月15日 / 3/15」，非法返回 null
// 生日填了【年份】才算得出年龄；只写「3-15」的（大多数古风/架空角色）不显示年龄。
// 年龄一律【现算】不存盘——存了就要在生日当天去改它，那正是她不想手动做的事
//（她 2026-08-24：「过了生日之后这个数字可以自动变大…不用我自己手动进去调」）。
function parseBirthDate(s) {
  const m = String(s || "").match(/(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1000 || y > 9999) return null;
  return { y: y, mo: mo, d: d };
}
// 周岁：生日当天就算长一岁
function charAge(birthday, now) {
  const n = now instanceof Date ? now : new Date(now == null ? Date.now() : now);
  if (isNaN(n.getTime())) return null;
  let b = parseBirthDate(birthday);
  // 农历生日写了年份的（如「农历1998年腊月廿三」）：先换成那一天的公历，再照常算周岁
  if (!b && typeof parseLunarBirthday === "function") {
    const lu = parseLunarBirthday(birthday);
    if (lu && lu.y && typeof lunarToSolar === "function") {
      const sd = lunarToSolar(lu.y, lu.m, lu.d, lu.isLeap);
      if (sd) b = { y: sd.getFullYear(), mo: sd.getMonth() + 1, d: sd.getDate() };
    }
  }
  if (!b) return null;
  const mo = n.getMonth() + 1, d = n.getDate();
  let age = n.getFullYear() - b.y;
  if (mo < b.mo || (mo === b.mo && d < b.d)) age--;
  return age >= 0 && age <= 200 ? age : null;
}
// 年龄和生日是【两件事】（v63.65，她 2026-09-05：在人格档案馆里「年龄和生日分开吧」）。
// 三种填法都得成立：
//   ① 年月日都填 → 自动算出岁数，但她可以改（改了就钉死，不再自动走）
//   ② 只填月日（古风/架空角色多半如此）→ 生日照旧提醒，岁数手填
//   ③ 生日压根不知道 → 也能只填岁数
// ⚠️判据：`age` 有值＝【她手填的，钉死】；空＝跟着生日走。所以「跟着生日走」不是
//   把算出来的数写进去，是把这一栏留空——写进去了，明年生日过完它就是个旧数字。
// ⚠️算法只在这一处。六处调用点原来各自 charAge(char.birthday)，谁也不知道有手填这回事
//   （「一层写在六处」那个老形状）。
// 手填的岁数不是【一个数】，是【那一天TA多大】（她 2026-09-05：「王爷不应该有个
// 现实年份，但是TA也确实可以年龄增加的」）。
// 所以存的是 age + ageAt（写下它的那一刻），现在几岁 = 那时几岁 + 之后过去了几年。
// 长一岁的日子按【TA的生日】算——生日只填了月日也够用（腊月廿三、八月十五都行）；
// 连月日都没有，才退回「从写下那天起算整年」。
// ⚠️没有 ageAt 的老数据一律【按写死处理】：宁可不动，也不能凭空给她的角色加几岁。
//   开机时补一次起算日（见 app.js 那处），补完下一年才开始长。
function ageDrift(ageAt, birthday, now) {
  const from = Number(ageAt || 0);
  const to = Number(now || Date.now());
  if (!from || to <= from) return 0;
  const md = typeof parseMonthDay === "function" ? parseMonthDay(birthday) : null;
  const lu = typeof parseLunarBirthday === "function" ? parseLunarBirthday(birthday) : null;
  // 农历生日：一年一次，按那一年的公历日子数
  if (lu && typeof lunarToSolar === "function") {
    let n = 0;
    for (let y = new Date(from).getFullYear(); y <= new Date(to).getFullYear(); y++) {
      const d = lunarToSolar(y, lu.m, lu.d, lu.isLeap);
      if (d && d.getTime() > from && d.getTime() <= to) n++;
    }
    return n;
  }
  if (md) {
    let n = 0;
    for (let y = new Date(from).getFullYear(); y <= new Date(to).getFullYear(); y++) {
      const d = new Date(y, md.mo - 1, md.d).getTime();
      if (d > from && d <= to) n++;
    }
    return n;
  }
  // 连月日都没有：从写下那天起，满一整年长一岁
  return Math.floor((to - from) / 365.2425 / 86400000);
}
function charAgeNow(char, now) {
  // 照 TA 那只虚拟钟算岁数（2026-10-31 全 app 排查）：「现在」和「填年龄那天」一起换到钟上，涨岁才算得对。
  //   一处换，单聊、线下、档案馆、状态卡六处一起对
  const vm = char && char.id && typeof vclockMap === "function" ? t => vclockMap(t, char.id) : t => t;
  if (now != null) now = vm(Number(now));
  if (char && char.ageAt != null && vm !== null) char = Object.assign({}, char, { ageAt: vm(Number(char.ageAt)) || char.ageAt });
  const fixed = char && char.age;
  if (fixed != null && String(fixed).trim() !== "") {
    const n = parseInt(String(fixed).trim(), 10);
    // ⚠️手填的不按 200 封顶：算出来的岁数超过 200 多半是把年份写错了，
    //   可她【亲手写】五百岁的时候，那就是她要的（妖、神、活了很久的那些）。
    if (Number.isFinite(n) && n >= 0 && n <= 9999) {
      // 真要停在这儿的（设定上就是十七岁那种）勾了才停；默认跟着走
      if (char.ageFrozen) return n;
      return n + ageDrift(char.ageAt, char.birthday, now);
    }
  }
  return charAge(char && char.birthday, now);
}
function parseMonthDay(s) {
  const m = String(s || "").match(/(?:\d{4}[-/.年])?\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/);
  if (!m) return null;
  const mo = +m[1], d = +m[2];
  return (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) ? { mo: mo, d: d } : null;
}
// 常见公历固定节日（月-日 → 名字）
const FIXED_FESTIVALS = {
  "1-1": "元旦", "2-14": "情人节", "3-8": "妇女节", "4-1": "愚人节",
  "5-1": "劳动节", "6-1": "儿童节", "10-31": "万圣夜", "11-11": "光棍节",
  "12-24": "平安夜", "12-25": "圣诞节", "12-31": "跨年夜"
};
// ============================================================
// 农历（1900–2100 查表法，标准 lunarInfo 压缩表）+ 农历节日
// ============================================================
const LUNAR_INFO = [0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
  0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
  0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
  0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
  0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
  0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
  0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
  0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
  0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
  0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0,
  0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
  0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
  0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
  0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
  0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
  0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0,
  0x0a2e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
  0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
  0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
  0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252,
  0x0d520];
function lunarLeapMonth(y) { return LUNAR_INFO[y - 1900] & 0xf; }
function lunarLeapDays(y) { return lunarLeapMonth(y) ? ((LUNAR_INFO[y - 1900] & 0x10000) ? 30 : 29) : 0; }
function lunarMonthDays(y, m) { return (LUNAR_INFO[y - 1900] & (0x10000 >> m)) ? 30 : 29; }
function lunarYearDays(y) { let sum = 348; for (let i = 0x8000; i > 0x8; i >>= 1) sum += (LUNAR_INFO[y - 1900] & i) ? 1 : 0; return sum + lunarLeapDays(y); }
// 公历 Date → { y, m, d, isLeap }（农历年/月/日）；超出 1900–2100 返回 null
function solarToLunar(dateObj) {
  const yy = dateObj.getFullYear();
  if (yy < 1901 || yy > 2099) return null;
  let offset = Math.round((Date.UTC(yy, dateObj.getMonth(), dateObj.getDate()) - Date.UTC(1900, 0, 31)) / 86400000);
  let i, temp = 0;
  for (i = 1900; i < 2101 && offset > 0; i++) { temp = lunarYearDays(i); offset -= temp; }
  if (offset < 0) { offset += temp; i--; }
  const year = i;
  const leap = lunarLeapMonth(year);
  let isLeap = false, month;
  for (month = 1; month < 13 && offset > 0; month++) {
    if (leap > 0 && month === leap + 1 && isLeap === false) { --month; isLeap = true; temp = lunarLeapDays(year); }
    else temp = lunarMonthDays(year, month);
    if (isLeap === true && month === leap + 1) isLeap = false;
    offset -= temp;
  }
  if (offset === 0 && leap > 0 && month === leap + 1) { if (isLeap) isLeap = false; else { isLeap = true; --month; } }
  if (offset < 0) { offset += temp; --month; }
  return { y: year, m: month, d: offset + 1, isLeap: isLeap };
}
// ── 农历 → 公历（她 2026-08-24：「王爷腊月廿三的生日填了农历可以换成新历两个都显示」）──
// 上面只有公历→农历，反向没有。查表法同一张表，从农历年正月初一往后数天数。
// 闰月排在同名月【之后】：闰四月在四月和五月之间。
function lunarNewYearUTC(y) {
  let offset = 0;
  for (let i = 1900; i < y; i++) offset += lunarYearDays(i);
  return Date.UTC(1900, 0, 31) + offset * 86400000;
}
// 农历 y 年 m 月 d 日（isLeap=闰月）→ 公历 Date（本地零点）；不合法返回 null
function lunarToSolar(y, m, d, isLeap) {
  if (!(y >= 1901 && y <= 2099) || !(m >= 1 && m <= 12) || !(d >= 1)) return null;
  const leap = lunarLeapMonth(y);
  if (isLeap && leap !== m) return null;            // 那一年这个月没闰
  const max = isLeap ? lunarLeapDays(y) : lunarMonthDays(y, m);
  if (d > max) return null;                          // 农历月只有 29 或 30 天
  let days = 0;
  for (let i = 1; i < m; i++) {
    days += lunarMonthDays(y, i);
    if (leap === i) days += lunarLeapDays(y);
  }
  if (isLeap) days += lunarMonthDays(y, m);
  days += d - 1;
  const t = new Date(lunarNewYearUTC(y) + days * 86400000);
  return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
}
// 月历格子里那行农历小字（v56.31）：初一那天写月名（七月/腊月），其余写日名（初二…三十）。
// 有农历节日就直接写节日名——和苹果日历一样，那天最值得说的就是它。
// ⚠️不叫 lunarDayLabel：下面早就有一个同名函数（吃日号、返回「廿三」这种），
// 函数声明后来者覆盖先来者，重名会把那个悄悄换掉。日名日名直接复用它。
function calLunarCell(dateObj) {
  try {
    const f = typeof lunarFestivalOn === "function" ? lunarFestivalOn(dateObj) : null;
    if (f) return { text: f, hi: true };
    const l = solarToLunar(dateObj);
    if (!l) return { text: "", hi: false };
    if (l.d === 1) return { text: (l.isLeap ? "闰" : "") + (LUNAR_MON_LABEL[l.m] || ""), hi: true };
    return { text: lunarDayLabel(l.d) || "", hi: false };
  } catch (e) { return { text: "", hi: false }; }
}
// 中文月日：正月/冬月/腊月、初一/十五/廿三/三十 这些都要认
const LUNAR_MON_ZH = { "正": 1, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10, "冬": 11, "十一": 11, "腊": 12, "十二": 12 };
function lunarDayFromZh(txt) {
  const s = String(txt || "").trim();
  let m = /^初([一二三四五六七八九十])$/.exec(s);
  if (m) return m[1] === "十" ? 10 : "一二三四五六七八九".indexOf(m[1]) + 1;
  if (/^(二十|廿)$/.test(s)) return 20;
  if (s === "三十") return 30;
  m = /^(廿|二十)([一二三四五六七八九])$/.exec(s);
  if (m) return 20 + "一二三四五六七八九".indexOf(m[2]) + 1;
  m = /^十([一二三四五六七八九])$/.exec(s);
  if (m) return 10 + "一二三四五六七八九".indexOf(m[1]) + 1;
  if (s === "十") return 10;
  if (/^\d{1,2}$/.test(s)) return +s;
  return null;
}
// 解析农历生日。认「腊月廿三」「农历腊月廿三」「闰四月初二」「农历八月十五」「农历12-23」。
// 年份可选（多数架空角色不会有）：「农历1998年腊月廿三」。
function parseLunarBirthday(str) {
  const raw = String(str || "").trim();
  if (!raw) return null;
  const s = raw.replace(/^农历\s*/, "").replace(/\s+/g, "");
  const hadTag = raw !== s || /[正冬腊初廿]/.test(s) || /月.*[初廿十]/.test(s);
  if (!hadTag) return null;                          // 没有任何农历特征就别抢公历的活
  const ym = /^(\d{4})年?/.exec(s);
  const y = ym ? +ym[1] : null;
  const rest = ym ? s.slice(ym[0].length) : s;
  let m = /^(闰?)([正一二三四五六七八九十冬腊]|十一|十二)月(.+)$/.exec(rest);
  if (m) {
    const mo = LUNAR_MON_ZH[m[2]];
    const d = lunarDayFromZh(m[3]);
    return mo && d ? { y: y, m: mo, d: d, isLeap: !!m[1] } : null;
  }
  m = /^(闰?)(\d{1,2})[-\/.月](\d{1,2})日?$/.exec(rest);
  if (m) {
    const mo = +m[2], d = +m[3];
    return mo >= 1 && mo <= 12 && d >= 1 && d <= 30 ? { y: y, m: mo, d: d, isLeap: !!m[1] } : null;
  }
  return null;
}
// 这个农历生日在【某个公历年】落在哪一天。腊月的生日通常落在下一个公历年，
// 所以两个农历年都试，取真正落在目标公历年里的那个。
function lunarBirthdayInYear(spec, solarYear) {
  if (!spec) return null;
  for (const ly of [solarYear, solarYear - 1]) {
    const d = lunarToSolar(ly, spec.m, spec.d, spec.isLeap);
    if (d && d.getFullYear() === solarYear) return d;
  }
  // 那一年恰好没这个闰月：退回同名平月，别让生日整年消失
  if (spec.isLeap) return lunarBirthdayInYear({ y: spec.y, m: spec.m, d: spec.d, isLeap: false }, solarYear);
  return null;
}
// 生日在【某个公历年】落在哪一天。公历生日直接拼，农历生日先换算。
// 提醒、年龄、两历对照全走这一个入口，免得三处各判一次然后判得不一样。
function birthdaySolarDate(birthday, year) {
  const lu = parseLunarBirthday(birthday);
  if (lu) return lunarBirthdayInYear(lu, year);
  const md = parseMonthDay(birthday);
  return md ? new Date(year, md.mo - 1, md.d) : null;
}
// 距下一次生日还有几天（今天过生日=0）；两种历都认，认不出返回 null
function daysUntilBirthday(birthday, now) {
  const t = now instanceof Date ? new Date(now) : new Date(now == null ? Date.now() : now);
  if (isNaN(t.getTime())) return null;
  t.setHours(0, 0, 0, 0);
  for (const y of [t.getFullYear(), t.getFullYear() + 1]) {
    const d = birthdaySolarDate(birthday, y);
    if (!d) return null;
    d.setHours(0, 0, 0, 0);
    if (d >= t) return Math.round((d - t) / 86400000);
  }
  return null;
}
// 给界面用的一行人话：农历生日附上今年的公历日期，公历生日附上今年的农历。
// 两历都显示是她要的（「填了农历可以换成新历两个都显示」）。
const LUNAR_MON_LABEL = ["", "正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "冬月", "腊月"];
function lunarDayLabel(d) {
  const TEN = ["初", "十", "廿", "三十"];
  const ZH = "一二三四五六七八九十";
  if (d === 10) return "初十";
  if (d === 20) return "二十";
  if (d === 30) return "三十";
  return TEN[Math.floor(d / 10)] + ZH[(d % 10) - 1];
}
function birthdayBothLabel(birthday, year) {
  const raw = String(birthday || "").trim();
  if (!raw) return "";
  const y = year || new Date().getFullYear();
  const lu = parseLunarBirthday(raw);
  if (lu) {
    const d = lunarBirthdayInYear(lu, y);
    return d ? "农历 " + (lu.isLeap ? "闰" : "") + LUNAR_MON_LABEL[lu.m] + lunarDayLabel(lu.d)
      + " · 今年生日 " + (d.getMonth() + 1) + " 月 " + d.getDate() + " 日（公历）" : "";
  }
  const md = parseMonthDay(raw);
  if (!md) return "";
  const l = solarToLunar(new Date(y, md.mo - 1, md.d));
  return l ? "公历 " + md.mo + " 月 " + md.d + " 日 · 今年农历 " + (l.isLeap ? "闰" : "") + LUNAR_MON_LABEL[l.m] + lunarDayLabel(l.d) : "";
}
// 喂给模型的那一句「你的生日是哪天」——只此一份（她 2026-09-09：「角色生日是不是
// 真的喂进去聊天了。感觉他们还是不太知道呢」）。
//
// 查下来是真没喂：这一行原来两处各写各的，而且【两处都挂着同一个农历守卫】——
//   · buildBundle：`if (_both && parseLunarBirthday(_bd))` 才 push
//   · 群聊 ageLineFor：`if (both && parseLunarBirthday(bd))` 才 push
// 于是【公历生日的角色，生日这件事从来没进过提示词】。它唯一露脸的机会是年龄那句的
// 括号（「按你的生日 1998-03-04 和今天算出来的」），而手填过岁数的角色连那个括号都没有。
// 农历那一支能过，是因为当初这行本来就是为农历角色补的——补的时候顺手把守卫也留下了。
//
// 这一行连【今天离它还有几天】一起说：一个人当然随时知道自己生日快到了没有，
// 不该等到 dateNote 那个 5 天窗口才想起来。
// ⚠️天数走 daysUntilBirthday，跟 dateNote 那两句同一个函数——两处都在说生日，
//   算法各写一份的话迟早对不上（dateNote 管的是【今天该怎么表现】，这儿管的是【事实】）。
function birthdayLine(char, now) {
  const bd = String((char && char.birthday) || "").trim();
  if (!bd) return "";
  // 「今天」照 TA 那只虚拟钟（群友 2026-12-22：钟还在 10 月，生日却按现实的今天提醒）：不传 now 就问 TA 自己的钟，
  //   跟 dateNote 那两句同一天。这一行原来拿现实的今天，会跟 dateNote 打架
  const today = now ? new Date(now) : new Date(char && char.id && typeof vclockMap === "function" ? vclockMap(Date.now(), char.id) : Date.now());
  const both = birthdayBothLabel(bd, today.getFullYear());
  if (!both) return "";
  const lunar = parseLunarBirthday(bd) ? "（你按农历过生日；换算成公历是今年的这一天）" : "";
  const du = daysUntilBirthday(bd, today);
  const when = du == null ? "" : du === 0 ? " · 就是今天" : " · 今天离它还有 " + du + " 天";
  return both + lunar + when;
}
// 生日写了年份时，把【出生那天】的公历日期显示出来。
// ⚠️腊月/冬月的生日在公历上已经是第二年了：农历2001年腊月廿三＝公历 2002-02-04。
// 她 2026-08-24 就看岔了这个——界面上「2001」和「2 月 10 日」并排（后者其实是
// 今年的生日、不是出生日），拼起来就成了「01年2月」，年龄自然对不上。
// 把出生那天原样写出来，她一眼就能判断自己要的是农历 2000 还是 2001。
function birthdayBornLabel(birthday) {
  const lu = parseLunarBirthday(birthday);
  if (lu && lu.y) {
    const d = lunarToSolar(lu.y, lu.m, lu.d, lu.isLeap);
    if (!d) return "";
    const cross = d.getFullYear() !== lu.y;
    return "出生：公历 " + d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月 " + d.getDate() + " 日"
      + (cross ? "（农历 " + lu.y + " 年的" + LUNAR_MON_LABEL[lu.m] + "，公历上已经是第二年）" : "");
  }
  const b = parseBirthDate(birthday);
  return b ? "出生：公历 " + b.y + " 年 " + b.mo + " 月 " + b.d + " 日" : "";
}
const LUNAR_FESTIVALS = { "1-1": "春节", "1-15": "元宵节", "2-2": "龙抬头", "5-5": "端午节", "7-7": "七夕", "7-15": "中元节", "8-15": "中秋节", "9-9": "重阳节", "12-8": "腊八" };
// 某天是不是农历节日（含除夕=腊月最后一天）；不是返回 null
function lunarFestivalOn(dateObj) {
  const l = solarToLunar(dateObj);
  if (!l || l.isLeap) return null;
  const f = LUNAR_FESTIVALS[l.m + "-" + l.d];
  if (f) return f;
  if (l.m === 12 && l.d === lunarMonthDays(l.y, 12)) return "除夕";
  return null;
}
// 这条消息是不是 OOC 幕后对话（v48.13 她点名：OOC 是说给模型听的，角色本人不该记住）。
// 两种形态都要认：①用户的 OOC 提问和群/线下的 OOC 回复都存 kind:"ooc"；
// ②单聊的 OOC 回复历史上存的是 kind:"system" + turnId:"ooc_…"——按 turnId 前缀兜住（含她已有的旧记录）。
// 所有「角色视角」的取材（记忆抽取/长期记忆/日记/周刊/同人文/塔罗/梦境/擂台/番茄钟/prompt 原文窗）都用它过滤。
function isOocMsg(m) { return !!(m && (m.kind === "ooc" || (m.turnId && String(m.turnId).indexOf("ooc_") === 0))); }
// ── 洗一份【模型给的】气泡补丁（她 2026-09-05：「让秋秋在这个人的悬浮屏里可以直接改动」）──
// 用它的是秋秋那条路（assistant.js 的 TARGETS.bubble）。放在这儿是因为它是一道
// 【安全闸】，不是界面的事；秋秋那头自己再抄一份的话，改一处另一处永远落单。
// ⚠️模型给的值要当【外来的字符串】看：它最后会被拼进一张 <style>。
//   bubbleDecls 的 q() 只拦 <>{}，拦不住 ";" ——一个值里带分号就能多写一条声明。
//   所以这一道自己拦死：分号、@、反斜杠、url( 一律判为不合法，整条丢掉（不是截断，
//   截断会留下半截值，画出来更怪）。
const BUBBLE_AI_KEYS = ["myBg", "charBg", "myText", "charText", "myBorder", "charBorder", "shadow", "chatBg"];
const BUBBLE_AI_STICKER_KEYS = ["mySticker", "charSticker"];
const bubbleAiValueOk = v => {
  const s = String(v == null ? "" : v).trim();
  if (!s || s.length > 160) return false;
  return !/[;{}<>@\\]|url\s*\(|expression|import/i.test(s);
};
function sanitizeBubblePatch(obj) {
  if (!obj || typeof obj !== "object") return null;
  const out = {};
  BUBBLE_AI_KEYS.forEach(k => { if (obj[k] != null && bubbleAiValueOk(obj[k])) out[k] = String(obj[k]).trim(); });
  // 贴纸只认图片保险箱里真实存在的 iv_ 门牌；空字符串表示拆掉。
  BUBBLE_AI_STICKER_KEYS.forEach(k => {
    if (obj[k] == null) return;
    const ref = String(obj[k]).trim();
    if (!ref) out[k] = "";
    else if (/^iv_[A-Za-z0-9_-]+$/.test(ref) && typeof resolveImg === "function" && resolveImg(ref)) out[k] = ref;
  });
  const num = (k, lo, hi) => {
    const n = Number(obj[k]);
    if (Number.isFinite(n)) out[k] = Math.max(lo, Math.min(hi, Math.round(n)));
  };
  if (obj.radius != null) num("radius", 0, 30);
  if (obj.stickerSize != null) num("stickerSize", 32, 72);
  // 气泡不透明度（v74.329）：只淡底色、不淡字，0~100
  if (obj.myAlpha != null) num("myAlpha", 0, 100);
  if (obj.charAlpha != null) num("charAlpha", 0, 100);
  return Object.keys(out).length ? out : null;
}
// 这个聊天窗的排版开关（秋秋改的时候走这一道洗）：只收设置页那几档，别的一律丢。
//   头像框/挂件的图只认 https 地址或现状里已有的 iv_ 门牌——模型编不出能用的门牌，编了也会被这里挡掉。
function sanitizeChatLayoutPatch(obj, knownRefs) {
  if (!obj || typeof obj !== "object") return null;
  const out = {}, pick = (k, list) => { if (obj[k] != null && list.indexOf(obj[k]) >= 0) out[k] = obj[k]; };
  pick("bubble", ["bubble", "plain"]); pick("avatar", ["all", "first", "none"]); pick("time", ["show", "hide"]); pick("gap", ["normal", "tight", "loose"]);
  pick("enter", ["none", "fade", "rise", "pop"]); pick("head", ["normal", "clear", "glass"]); pick("composer", ["normal", "float", "glass"]);
  if (obj.fontSize != null && Number.isFinite(Number(obj.fontSize))) out.fontSize = Number(obj.fontSize) ? Math.max(12, Math.min(20, Number(obj.fontSize))) : 0;
  if (obj.lineHeight != null && Number.isFinite(Number(obj.lineHeight))) out.lineHeight = Number(obj.lineHeight) ? Math.max(1.2, Math.min(2.2, Number(obj.lineHeight))) : 0;
  ["gapIn", "gapOut"].forEach(k => { if (obj[k] === null || obj[k] === "") out[k] = null; else if (obj[k] != null && Number.isFinite(Number(obj[k]))) out[k] = Math.max(0, Math.min(k === "gapIn" ? 40 : 60, Math.round(Number(obj[k])))); });
  if (obj.name != null) out.name = !!obj.name;
  if (obj.top != null && Number.isFinite(Number(obj.top))) out.top = Math.max(0, Math.min(240, Math.round(Number(obj.top))));
  const okImg = v => v === "" || /^https?:\/\/[^\s"'()<>]+$/i.test(String(v)) || (/^iv_[A-Za-z0-9_-]+$/.test(String(v)) && (knownRefs || []).indexOf(String(v)) >= 0);
  if (obj.deco && typeof obj.deco === "object") {
    const deco = {};
    ["ta", "me"].forEach(k => {
      const d = obj.deco[k]; if (!d || typeof d !== "object") return;
      const o = {};
      ["frame", "pend"].forEach(f => { if (d[f] != null && okImg(d[f])) o[f] = String(d[f]); });
      if (Number.isFinite(Number(d.frameSize))) o.frameSize = Math.max(100, Math.min(200, Math.round(Number(d.frameSize))));
      if (Number.isFinite(Number(d.pendSize))) o.pendSize = Math.max(20, Math.min(100, Math.round(Number(d.pendSize))));
      if (["br", "bl", "tr", "tl"].indexOf(d.pendPos) >= 0) o.pendPos = d.pendPos;
      if (Object.keys(o).length) deco[k] = o;
    });
    if (Object.keys(deco).length) out.deco = deco;
  }
  return Object.keys(out).length ? out : null;
}
// OOC 改旧准则（群里有人报 2026-09-28：「OOC 里让它改东西，它只会无限叠加，改不了之前的准则」）。
// 原来提示词只说「directive 可填修正后的新表述」，可代码只会往后追加——旧的那条永远在，
// 新旧两条打架。现在让模型点名换掉的是第几条，按序号换回【原文】交给存的那一处去删。
const OOC_REPLACE_RULE = "（用户要改其中某条：directive 填改好的新表述，replaces 填被它换掉的旧条序号；要取消某条：directive 填 null，replaces 填那条的序号。用户没点名是哪条时按意思找最接近的那条；真判断不出就在 reply 里问是哪一条，replaces 留空。只动用户要动的那条，其余原样保留。新要求和某条旧的相冲突时，也要把旧的那条放进 replaces，别让两条并存）";
function oocResult(parsed, existing) {
  const refused = !!parsed.refused;
  const nums = Array.isArray(parsed.replaces) ? parsed.replaces : (parsed.replaces != null ? [parsed.replaces] : []);
  const replaced = refused ? [] : [...new Set(nums.map(n => existing[Number(n) - 1]).filter(Boolean))];
  // 只管接下来几轮的安排（她 2026-10-13）：轮数封顶 10，更长的该是长期准则
  const sn = !refused && parsed.soon && typeof parsed.soon === "object" && String(parsed.soon.text || "").trim()
    ? { text: String(parsed.soon.text).trim().slice(0, 200), turns: Math.max(1, Math.min(10, Math.round(Number(parsed.soon.turns) || 1))) } : null;
  const where = ["online", "offline", "both"].includes(parsed.where) ? parsed.where : "";
  return { reply: parsed.reply.trim(), directive: (parsed.directive && String(parsed.directive).trim()) || null, where, refused, replaced, soon: sn, file: refused ? null : longFileSpec(parsed.file) };
}
// 长文件（她 2026-12-15「为啥我让他写8000字文件他不写」）：一轮聊天回复要同时交台词、动作和一整份文件，
//   几千上万字塞不进来，模型就推说「单次回复有字数上限」。现在聊天／OOC 只交一份 write（写什么），
//   全文交给单独一次调用照它写：走写长文那一套等待（LONG_WRITE），只写这一份正文。
const OOC_WHERE_RULE = "\n【where：这条长期准则管哪里】填了 directive 才填：只管线上发消息的样子（几条、长短、颜文字、表情包、标点、语气词、打字习惯这类）填 online；只管见面时写的正文（叙事、旁白、动作描写、场景）填 offline；人设、称呼、态度、关系这类两边都该守的填 both。";
const OOC_FILE_RULE = "\n\n【发文件】她要你写一份长东西（几千上万字的文稿、设定、剧本、整篇改稿）时，JSON 里再加一栏 file:{\"name\":\"文件名（带扩展名）\",\"write\":\"这份文件要写什么：内容、结构、风格、要求，说清楚\",\"chars\":字数}：reply 里只说一两句，全文由另一次专门的调用照 write 写成文件发给她。单次回复没有什么字数硬上限，别跟她说做不到、也别拆成好几轮硬塞进 reply。不写文件就不填这一栏。";
function longFileSpec(f) {
  if (!f || typeof f !== "object") return null;
  const write = String(f.write || "").trim();
  if (!write || String(f.text || "").trim()) return null;
  const name = String(f.name || "").trim().replace(/[\\/:*?"<>|]/g, "").slice(0, 60) || "文件.txt";
  const n = Math.round(Number(f.chars) || 0);
  return { name: /\.[a-z0-9]{1,5}$/i.test(name) ? name : name + ".txt", write: write.slice(0, 2000), chars: n > 0 ? Math.min(60000, n) : 0 };
}
async function writeLongFile(p, spec, opts) {
  const o = opts || {};
  const sys = (o.who ? o.who + "\n\n" : "") + "现在只做一件事：写一份文件的全文，文件名「" + spec.name + "」。" + (spec.chars ? "篇幅约 " + spec.chars + " 字，写足，不要缩水、不要中途收尾。" : "篇幅照要求写足。")
    + "\n只输出文件正文本身：不要开场白、不要解释、不要代码块、不要 JSON。" + (o.context ? "\n\n【你们真聊过的（按时间先后）】\n" + o.context + "\n\n⚠️写到发生过的事，只能用上面真有的：时间、地点、天气、谁说了哪句话、谁做了什么，都照上面来，不许另编没发生过的经过、对白、人物和细节，也不许改掉上面写明的数字。上面没写到的就不写，篇幅靠把真发生的事和此刻的心里话写深写透来撑，不靠编情节。" : "") + "\n\n【怎么写】照要求要的那种东西本来的样子写。要求里列的要点是要写到的内容，不是章节提纲，别照着它排结构；标题、编号、分条只在这份东西本身就是查阅用的资料时才用。只要是TA以自己的身份对她说话，就写成一整篇连贯的话，用TA自己的嗓子：上面TA发过的消息就是TA平时怎么说话，用词、句子长短、脾气照那个来，像TA本人坐下来写的，不是代笔的范文。别写成套话：不套跟内容不搭的模板格式，不为凑字数排比、堆形容词和成串比喻、喊口号、总结升华；写具体的东西，说人话。这些写法要求是给你看的，别在文里提到它们。";
  const clean = r => String(r || "").replace(/^```[a-z]*\n?|\n?```\s*$/gi, "");
  let text = clean(await callAI(p, sys, [{ role: "user", content: "要求：\n" + spec.write }], { ...LONG_WRITE, logFrom: o.logFrom || "写长文件" })).trim();
  return text.trim();
}
// OOC 的前几个来回（群友 2026-11-02 许愿：「同一轮我前面刚指导完，后面让它改完那段发我，它就不知道之前聊的是哪段了」）：
//   原来线下、群的 OOC 一句旧的都不带，线上那处只带 8 句、每句截 300 字——它改好的那一大段正好被截掉。
//   现在四处都交最近的 OOC 来回，按真的一问一答排成多轮消息；它自己的回答给足 2000 字，改好的那段能原样接上。
function oocTurns(msgs, question) {
  const list = (Array.isArray(msgs) ? msgs : []).filter(m => m && !m.recalled && isOocMsg(m) && String(m.content || "").trim());
  const last = list[list.length - 1];
  const prior = last && last.role === "user" && String(question || "").trim().startsWith(String(last.content).trim()) ? list.slice(0, -1) : list;
  const out = [];
  prior.slice(-10).forEach(m => {
    const role = m.role === "user" ? "user" : "assistant";
    const text = String(m.content).trim().slice(0, role === "user" ? 800 : 2000);
    const l = out[out.length - 1];
    if (l && l.role === role) l.content += "\n" + text; else out.push({ role, content: text });
  });
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}
// 她这句贴着生成再框一次（她 2026-11-15「有时候 ooc 还是会当成继续演」）：原来原话直接当最后一条，
//   「不要一直说站姿」这种话读起来像戏里的台词，上文又是一整场戏，模型就顺着接着演、连 JSON 都不交。说清这句是幕后对你说的
function oocWrap(question) {
  return "【幕后·OOC】下面这句是她跳出戏、在幕后直接对你（AI 助手）说的，不是戏里任何人的台词，也不是让你接着演：\n「" + String(question || "").trim() + "」\n照上面的说明，用幕后助手的口吻回答她，只交那份 JSON。她要是让你写一段、改一段、试着演一下给她看，那就照她说的写，写好的那段放进 reply 里交给她看；她没这么要，就别自己接着往下演。";
  // 她 2026-11-15「有时候就是想 ooc 让他写写看看他会不会」：上一版写死了「不写对白动作」，连她点名要的试写也拦了
}
// OOC：跳出角色，直接和模型对话（调整/问状态/问剧情）
async function oocAsk(p, ctx, question) {
  const existing = (ctx.directives || []).map(d => (typeof d === "string" ? d : d && d.text) || "").filter(s => s.trim());
  const system = "你现在跳出角色扮演，作为幕后的 AI 助手，用简体中文直接回答用户（OOC，越过角色本身）。你了解当前角色的人设、关系、此刻心情与剧情背景。\n\n用户这句 OOC 通常是两类之一：\n(A) 问角色此刻为什么这样 / 状态动机心理 / 剧情走向——就基于【角色人设 + 上文给你的此刻心情、好感度、近期对话】冷静分析讲给 Ta 听，别扮演。\n(B) 要求你调整角色接下来的说话或行为方式（想立一条长期规矩，如「以后对我别这么客气」「多主动关心我」）——你要判断这条要求和角色核心人设是否冲突：\n   · 合理（人设范围内做得到）：在 reply 里简短确认会照做，并把这条要求凝练成【一句、祈使句、对角色说的长期准则】填进 directive（例：『对用户更随意亲近，少用敬语』）。**只要你在 reply 里表示会照做，就【必须】同时把它填进 directive、绝不许留 null——reply 答应了却 directive 留空，这条准则就没被记下、角色下一轮又忘、等于骗用户，严禁。**\n   · 会严重崩人设、把角色变成另一个人：refused 填 true，directive 填 null，在 reply 里解释为什么这条你没法照做、它会怎样破坏这个角色，并可提议一个不崩人设的折中。\n(C) 不是长期规矩，而是【只管接下来几轮】的安排（让角色下一轮去做某件事、这几轮先别提某件事、接下来怎么接某段剧情）——这种别填 directive，改填 soon：text 写成一句对角色说的祈使句，turns 是管几轮（用户说「下一轮」就是 1；没说清就按这件事大概要几轮做完来估；用户说了数字就照它；最多 10，更长的就是长期规矩、走 B）。同样要先判断会不会崩人设，崩的话照 B 的办法拒绝。reply 里答应了就必须填上，别让角色下一轮又不知道。\n若只是 A 类提问，directive 和 soon 一律 null、refused 一律 false。" + (existing.length ? "\n\n【当前已生效的用户准则】\n" + existing.map((s, i) => (i + 1) + ". " + s).join("\n") + "\n" + OOC_REPLACE_RULE + "" : "") + "\n\n" + buildBundle(ctx, { ooc: true }) + "\n\n【输出】只输出一个 JSON，不要代码块：\n{\"reply\":\"给用户看的话（简洁直接）\",\"directive\":\"要新增/更新的一句长期准则，或 null\",\"replaces\":[被替换或取消的旧准则序号],\"soon\":{\"text\":\"只管接下来几轮的那句安排\",\"turns\":1}或 null,\"where\":\"online／offline／both\",\"refused\":false}" + OOC_WHERE_RULE + (ctx.canFile ? OOC_FILE_RULE : "");
  // 放宽 token：gemini 等思考型模型思考也吃额度，900 太紧会把 reply(尤其A类分析)截在半句、或塞不完 JSON（输出免费）
  const raw = await callAI(p, system, [...oocTurns(ctx.oocMsgs, question), { role: "user", content: oocWrap(question) }], { logFrom: "场外问一句" });
  const parsed = extractJSONKey(raw, "reply");
  if (parsed && typeof parsed.reply === "string") {
    return oocResult(parsed, existing);
  }
  // 兜底：解析失败当作纯文本回复，不动准则
  return { reply: String(raw || "").trim(), directive: null, refused: false, replaced: [] };
}
// OOC（群聊 / 群聊线下）：跳出所有角色，直接和模型对话
async function oocAskGroup(p, ctx, question) {
  const members = ctx.members || [];
  const userName = (ctx.profile && ctx.profile.name) || "用户";
  // 人设额度必须和正戏走同一套：曾出现「正戏通、OOC 拦」的诡异 case——
  // 触发词恰好埋在人设第 200~220 字，只有 OOC 递出去（v48.19 她的 prohibited content 排查）
  // 分母排掉配角，跟群线上／线下／通话同一个口径
  const memberDesc = members.map(c => "【" + c.name + "】" + groupPersonaText(c.persona, groupPersonaBudget(members.filter(x => !x.npc).length)) + charLangLine(c)).join("\n\n");
  const relLines = members.map(c => directedRelationLines(c, ctx.rels, ctx.chars, ctx.profile)).join("\n");
  const existing = (ctx.directives || []).map(d => (typeof d === "string" ? d : d && d.text) || "").filter(s => s.trim());
  const system = "你现在跳出角色扮演，作为幕后的 AI 助手，用简体中文直接回答用户（OOC，越过群里所有角色）。你了解这个群里每个角色的人设、彼此关系与当前对话进展。语气是助手而非角色，简洁直接、不扮演。\n\n用户这句 OOC 通常是两类之一：\n(A) 问某角色/群里此刻的状态动机心理、关系张力、剧情走向——冷静说明。\n(B) 要求你调整接下来这些角色的演绎方式，或立一条【群里的长期规矩】（如「别再纠结那件事了」「都对我随和点」「少斗嘴」）——在 reply 里简短确认会照做，并把它凝练成【一句、祈使句、对全群成员今后都生效的长期准则】填进 directive（例：『别再揪着那件已经翻篇的旧事、往前聊』）。⚠️例子里的措辞只是示范格式，绝不许把示范里的任何具体事物（食物/地点/物件）照抄进你的回复或当成真发生过的事。若这条会严重崩掉某个角色的核心人设，refused 填 true、directive 填 null，并在 reply 里说明。只是 A 类提问就 directive 一律 null、refused 一律 false。\n\n【群成员】\n" + memberDesc + "\n\n【成员间关系】\n" + relLines + (ctx.worldbook && ctx.worldbook.trim() ? "\n\n【世界书】\n" + ctx.worldbook.trim() : "") + (ctx.historyText && ctx.historyText.trim() ? "\n\n【近期对话】\n" + ctx.historyText.trim() : "") + (existing.length ? "\n\n【当前群里已生效的准则】\n" + existing.map((s, i) => (i + 1) + ". " + s).join("\n") + "\n" + OOC_REPLACE_RULE + "" : "") + "\n\n【输出】只输出一个 JSON，不要代码块：\n{\"reply\":\"给用户看的话（简洁直接）\",\"directive\":\"要新增/更新的一句群规矩，或 null\",\"replaces\":[被替换或取消的旧规矩序号],\"where\":\"online／offline／both\",\"refused\":false}" + OOC_WHERE_RULE;
  const raw = await callAI(p, system, [...oocTurns(ctx.oocMsgs, question), { role: "user", content: oocWrap(question) }], { logFrom: "群里场外问一句" });
  const parsed = extractJSONKey(raw, "reply");
  if (parsed && typeof parsed.reply === "string") return oocResult(parsed, existing);
  return { reply: String(raw || "").trim(), directive: null, refused: false, replaced: [] };
}
// 从 schemaHint 认出扁平字段名；有列表或嵌套对象的不管（那种切不准，宁可照旧重来）
function flatSchemaKeys(hint) {
  const h = String(hint || "").trim();
  if (!h || h[0] !== "{" || h.indexOf("[") >= 0 || h.slice(1).indexOf("{") >= 0) return null;
  const keys = [];
  h.replace(/"([A-Za-z_][\w]*)"\s*:/g, (_, k) => { if (keys.indexOf(k) < 0) keys.push(k); return _; });
  return keys.length ? keys : null;
}
function flatSchemaSalvage(raw, hint) {
  const keys = flatSchemaKeys(hint);
  if (!keys) return null;
  const s = String(raw || "");
  const hits = keys.map(k => { const m = new RegExp('"' + k + '"\\s*:\\s*').exec(s); return m ? { k, from: m.index + m[0].length, at: m.index } : null; })
    .filter(Boolean).sort((a, b) => a.at - b.at);
  if (hits.length * 2 < keys.length) return null;
  const out = {};
  hits.forEach((x, i) => {
    let v = s.slice(x.from, i + 1 < hits.length ? hits[i + 1].at : s.length).trim();
    v = v.replace(/```\s*$/, "").trim().replace(/[,}\s]*$/, "").trim();
    if (/^-?\d+(\.\d+)?$/.test(v)) { out[x.k] = Number(v); return; }
    if (/^(true|false|null)$/.test(v)) { out[x.k] = v === "null" ? null : v === "true"; return; }
    v = v.replace(/^"/, "").replace(/"$/, "").replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    if (v) out[x.k] = v;
  });
  return Object.keys(out).length * 2 >= keys.length ? out : null;
}
// 生成失败广播：app.js 接住弹提示（调用方自己弹过就不重复）。runProbe 这一口收了大多数生成，
// 在这里挂一张网，比去 600 多个 catch 里一处处补可靠（她 2026-09-29 要「失败都要有 toast」）。
function looseJSONRepair(raw) {
  let t = String(raw || ""); const a = t.indexOf("{"), b = t.lastIndexOf("}"); if (a < 0 || b <= a) return null; t = t.slice(a, b + 1);
  let out = "", inStr = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inStr && ch === "\\") { out += ch + (t[i + 1] || ""); i++; continue; }
    if (ch === '"') {
      if (!inStr) { inStr = true; out += ch; continue; }
      const nx = (t.slice(i + 1).match(/^\s*(.)/) || [])[1];
      if (!nx || ",}]:".includes(nx)) { inStr = false; out += ch; } else out += '\\"';
      continue;
    }
    if (inStr && (ch === "\n" || ch === "\r")) { out += "\\n"; continue; }
    out += ch;
  }
  try { return JSON.parse(out); } catch (e) { return null; }
}
if (typeof window !== "undefined") window.looseJSONRepair = looseJSONRepair;
// 长篇嵌套 JSON 的最后一道（她 2026-12-23 截图：一万字的 SSR 剧情整张「解析失败」，前面明明写得好好的）：
//   一份里错一个括号、漏一个引号，JSON.parse 就整份不认。这里一个字一个字往下读，缺的当它在那儿、多的跳过去，
//   写到一半断掉的，没写完的那一项不要。只在别的办法都不行时才用；读不出东西回 null
function looseJSONWalk(raw) {
  const t = String(raw || ""), n = t.length;
  let i = t.indexOf("{"), cut = false;
  if (i < 0) return null;
  const END = {};
  const ws = () => { while (i < n && /\s/.test(t[i])) i++; };
  const rest = k => t.slice(k, k + 80);
  const KEY = /^\s*["“”][A-Za-z_][\w-]*["“”]\s*[:：]/;
  const OKEY = /^\s*["“”]?([A-Za-z_][\w-]*)(?:["“”]\s*[:：]|["“”](?=\s*[\[{])|\s*[:：])\s*/;       // 对象里的栏名：引号、冒号漏一个也认
  const AFTER = /^\s*(?:$|[}\]]|[,，]\s*(?:$|["{\[}\]\-\d]|true|false|null|[A-Za-z_]\w*"\s*:))/;           // 正文收住以后该跟的
  const AFTER_CN = /^\s*(?:\}\s*(?:$|[,\]}])|\]\s*(?:$|[,\]}])|,\s*"[\w-]+"\s*:)/;        // 拿中文引号收尾的，要跟得更像格式才算
  const str = () => {
    let out = ""; const i0 = ++i;
    while (i < n) {
      const ch = t[i];
      if (ch === "\\") { const c = t[i + 1];
        if (c === "u" && /^[0-9a-fA-F]{4}$/.test(t.slice(i + 2, i + 6))) { out += String.fromCharCode(parseInt(t.slice(i + 2, i + 6), 16)); i += 6; continue; }
        out += c === "n" ? "\n" : c === "t" ? "\t" : c === "r" ? "" : (c || ""); i += 2; continue; }
      if (ch === '"' || (ch === "”" || ch === "“")) {
        const r = rest(i + 1);
        // 收尾的引号漏了：读着读着撞上下一个栏名，退回到这句话真正结束的地方
        if (ch === '"' && /^[A-Za-z_][\w-]*"\s*:/.test(r)) { const m = /\s*[}\]]*\s*,\s*\{?\s*$/.exec(t.slice(i0, i)); if (m) { const cutN = i - i0 - m.index; i = i0 + m.index; return out.slice(0, Math.max(0, out.length - cutN)); } }
        if (ch === '"' ? (AFTER.test(r) || KEY.test(r)) : AFTER_CN.test(r)) { i++; return out; }
      }
      out += ch; i++;
    }
    cut = true; return out;
  };
  const firstKey = k => { const m = /^\s*\{\s*"?([\w-]+)"?\s*[:\[]/.exec(rest(k)); return m ? m[1] : ""; };
  const val = () => {
    ws(); if (i >= n) { cut = true; return END; }
    const ch = t[i];
    if (ch === "{") return obj();
    if (ch === "[") return arr();
    if (ch === '"' || ch === "“") return str(false);
    const m = /^(true|false|null|-?\d+(?:\.\d+)?)/.exec(rest(i));
    if (m) { i += m[0].length; return JSON.parse(m[0]); }
    return END;
  };
  function obj(noOpen) {   // noOpen：开头那个 { 漏了，直接从栏名读起
    const o = {}; if (!noOpen) i++;
    for (;;) {
      ws(); if (i >= n) { cut = true; return o; }
      const ch = t[i];
      if (ch === "}") { i++; return o; }
      if (ch === "]") return o;                                   // 少了一个 }
      if (ch === "," || ch === "，") { i++; continue; }
      if (ch === "{") return o;                                   // 少了一个 }，后面已经是下一项
      const km = OKEY.exec(rest(i));
      if (!km) { i++; continue; }
      const k = km[1]; i += km[0].length;
      let v = val();
      // 列表漏了开头那个 [：一项后面紧跟着又是一项，照列表收
      if (v && typeof v === "object" && !Array.isArray(v) && v !== END && !cut && /^\s*,\s*\{/.test(rest(i))) {
        const q = [v];
        while (!cut && /^\s*,\s*\{/.test(rest(i))) { i = t.indexOf("{", i); q.push(obj()); }
        if (cut && q.length > 1) q.pop();
        ws(); if (t[i] === "]") i++;
        v = q;
      }
      if (v !== END) o[k] = v;
      if (cut) return o;
    }
  }
  function arr() {
    const a = []; let fk = ""; i++;
    for (;;) {
      ws(); if (i >= n) { cut = true; break; }
      const ch = t[i];
      if (ch === "]") { i++; return a; }
      if (ch === "," || ch === "，") { i++; continue; }
      if (KEY.test(rest(i))) { const k0 = OKEY.exec(rest(i))[1];
        if (!a.length || k0 === fk) { if (!fk) fk = k0; a.push(obj(true)); if (cut) break; continue; }
        return a; }                            // 少了一个 ]，后面已经是外面那层的下一栏
      if (ch === "}") {                                           // 多了一个 }，还是少了一个 ]？看后面那一项跟这里的是不是同一种
        const m = /^\}\s*,?\s*(?=\{)/.exec(rest(i));
        if (m && fk && firstKey(i + m[0].length) === fk) { i++; continue; }
        if (/^\}\s*\]/.test(rest(i)) && a.length && typeof a[a.length - 1] === "object") { i++; continue; }
        return a;
      }
      if (ch === "{" && !fk) fk = firstKey(i);
      else if (ch === "{" && fk && firstKey(i) && firstKey(i) !== fk && !a.some(x => x && typeof x === "object" && firstKey(i) in x)) return a;   // 不是这一列的东西：少了 ]}，交还给外层
      const at = i, v = val();
      if (v === END) { if (i === at) i++; continue; }
      a.push(v);
      if (cut) break;
    }
    if (cut && a.length > 1) a.pop();                             // 断在半路的那一项
    return a;
  }
  const v = obj();
  return Object.keys(v).length ? v : null;
}
if (typeof window !== "undefined") window.looseJSONWalk = looseJSONWalk;
async function runProbe(p, ctx, probe) {
  let _from = ""; try { _from = callerLabelOf(new Error().stack); } catch (e) {}
  // 两张表都认不出、又没起 tag 的：拿它要干的那件事开头几个字当名字（她 2026-10-18 群里截图：一排「其他」看不出是什么）
  // 调用点自己写了 logLabel 的就照它记（她 2026-11-30 截图：限时动态明明写了名字，记录里还是「其他·你们是恋人。你要发一条限时动…」）
  if (probe && typeof probe === "object" && probe.logLabel && !probe.logFrom) probe = Object.assign({}, probe, { logFrom: String(probe.logLabel) });
  // ⚠️iPhone 上调用栈过了 await 就断了（看不到是谁叫的），认人那张表只在电脑上灵：常跑的活自己写 logLabel 最稳
  if (!_from && probe && typeof probe === "object" && !probe.logFrom && !(typeof callTagLabel === "function" && callTagLabel(probe.tag))) {
    // 开头是日期、钟点的（她 2026-11-20 截图「其他·2026年11月20日周五2…」）：跳过去，拿后面真正要干的事起名
    // 【】打头的那一整行、底下「· 」列的那几条都是递过去的料，不是要干的事（她 2026-12-01 截图「其他·别再留同一句话，换个说法也算…」——
    //   悄悄话把「抽屉里已经留过的」那块料摆在最前头，名字就从那块里抠了出来）
    const _ins = String(probe.instruction || "").split("\n").filter(l => !/^\s*【/.test(l) && !/^\s*[·•\-]\s/.test(l)).join("\n").replace(/【[^】]*】/g, "")   // 长的【】也去掉（2026-11-26：提示里一整段准则被当成名字弹了出来）
      .replace(/[\s「」"“”]+/g, "")
      .replace(/^(?:(?:现在是|今天是|此刻是|现在|今天)?(?:\d{4}年)?(?:\d{1,2}月\d{1,2}日)?(?:周[一二三四五六日天]|星期[一二三四五六日天])?(?:[上下]午|凌晨|早上|晚上|中午|傍晚)?(?:\d{1,2}[:：点]\d{0,2}分?)?[，,。；;：:、]?)+/, "").slice(0, 14);
    if (_ins) probe = Object.assign({}, probe, { logFrom: "其他·" + _ins + "…" });
  }
  if (_from && probe && typeof probe === "object" && !probe.logFrom) probe = Object.assign({}, probe, { logFrom: _from });
  try { return await runProbeInner(p, ctx, probe); }
  catch (e) {
    try { if (typeof window !== "undefined" && window.dispatchEvent) window.dispatchEvent(new CustomEvent("gen-failed", { detail: { tag: (probe && probe.tag) || "", msg: String((e && e.message) || e || "") } })); } catch (_) {}
    throw e;
  }
}
// TA 亲口写的字自带中译（她 2026-11-06「写双语你看看所有有翻译的地方有没有都接上」）：
//   跟聊天、查手机同一个写法——外语写成「原文 | 中文」，屏幕上 TransText/transShow/PTX 自己会拆开。
//   接在 TA 写字的共用入口（runProbe 的 voice 那几种）和直接 callAI 的那几处（传 char 进来），一处说法，别每一处自己写。
//   TA 没开双语、已经自己要了单独的 zh 字段（朋友圈那种）、或者这一段本来就写了【双语】的，都不再加。
function probeBiLine(char, probe) {
  if (!char || !char.id || typeof window === "undefined" || typeof window.__charBiOn !== "function" || !window.__charBiOn(char.id)) return "";
  if (probe) {
    // 推演那一类（钱包里一笔笔买了什么、网购单、行程……）原来不接（她 2026-11-30 截图：俄语角色的钱包流水一整排俄文）。
    //   那些条目最后一样摆在她眼前，所以也接上；只有调用方明说不给她看的（noBi）、或者根本不是角色的（notRoleplay）才不加
    if (probe.noBi) return "";
    if (/【双语】/.test(String(probe.instruction || "")) || /"zh"|\\"zh\\"|noteZh/.test(String(probe.schemaHint || ""))) return "";
  }
  return "\n\n【双语】你这一次写的文字里，凡是【不是中文】的正文（回答、信、留言、评论、纸条、台词、心里话、旁白和叙述、题目、买了什么东西、记下的一条条事这些，交出来的每一格都算），每一处都写成「原文 | 中文」：竖线左边照常写原文，右边是它的简体中文意思，按你说话的口气翻、不是字典直译，一处只用一根竖线；本来就是中文的照常写，不加。名字、时间、选项代号这些不加。";
}
if (typeof window !== "undefined") window.probeBiLine = probeBiLine;
async function runProbeInner(p, ctx, probe) {
  // 等多久、能不能中途掐断：调用方传 probe.timeout / probe.signal，原样交给 callAI——
  //   别在外面拿 Promise.race 自己赛跑（赛输了请求还在后台跑、照样计费）。2026-10-20 收
  // 写一整篇的（probe.story，别册番外这种）没说等多久就按长文给（她 2026-12-13 群友截图：站子 4 分钟写完 1.1 万字，App 这边 90 秒就判断线）
  if (probe && probe.story && !probe.timeout) probe = { ...probe, timeout: LONG_WRITE.timeout, stream: probe.stream != null ? probe.stream : LONG_WRITE.stream };
  const _probeWait = { ...(probe && probe.timeout ? { timeout: probe.timeout } : {}), ...(probe && probe.signal ? { signal: probe.signal } : {}), ...(probe && probe.stream ? { stream: true } : {}) };   // stream：写长文那几枪（LONG_WRITE）边写边收
  // ⚠️站的位置（four-surfaces-same-context 里 v55.91 那一条）：
  // 这个开场白把模型放在【分析师的椅子】上——「不要扮演角色对话，冷静推演」。
  // 绝大多数推演（行程/钱包/相册/书架）本来就该这么站。
  // 但有几处产出的是【TA亲口说的话】（匿名箱的回答就是），
  // 用分析师的站位写出来的必然是判语体：一句陈述、一个结论、没有活人的语气长短。
  // 她 2026-09-03 报的「回答感觉很容易被压成标签」，病根在这一行，不在料给得够不够。
  // probe.voice = true 的那几处换成【就是TA本人在打字】，料一个字不少（同一个 bundle）。
  const head = probe.voice
    ? "你就是「" + ((ctx.char && ctx.char.name) || "TA") + "」本人。下面写的是你的一切：你的人设、你此刻的心情、你和对方最近说过的话。\n"
      + "你不是在分析这个人，你【就是】这个人，正拿着手机打字。" + (probe.rawOut ? "交什么照最后【输出】那一条，" : "输出要严格按 JSON，但") + "每一句正文都是你亲口打出来的话——"
      + "该长就长、该只回两个字就两个字，语气跟着你此刻的心情走，别写成一条条冷静的判词。"
      // 点名「她」是谁（群友 2026-10-22：情书、悄悄话写给了他认识的另一个角色）：任务里只写「用户／她／对方」，
      //   他上下文里还有别的人，模型就会挑一个现成的名字。所有「TA亲口写给她」的那几处共用这一句。
      + ((ctx.profile && String(ctx.profile.name || "").trim()) ? "下面任务里说的「她」「用户」「对方」，都是「" + String(ctx.profile.name).trim() + "」——一直跟你聊天的那个人，不是你认识的别的谁；任务里点了别人的名字时才是别人。" : "")
    // probe.narrate：讲一个好几个人的故事（模拟器，她 2026-12-13「确认一下叙事本身不会八股，要说人话」）：
    //   不扮其中一个人（voice 那句「你就是 X 本人」不对），也不是冷静推演（那句会把正文写成判词）——是一个会讲故事的人
    : probe.narrate ? "你在讲一个有好几个人的故事。下面是这些人各自的设定、记忆和这一局的局面。叙述用平常人讲故事的话，具体、有画面；每个人开口说的是他本人此刻会说的话，照他的人设、年纪、身份和脾气，口语，有停顿、会说半句、会岔开。输出严格按 JSON，但每一句正文都是给人读的故事，不是分析、不是总结、不是判词。"
    : "你是角色状态推演引擎。不要扮演角色对话，而是基于背景冷静推演，严格输出 JSON。";
  const thoughtHead = probe.voiceThought
    ? "你就是「" + ((ctx.char && ctx.char.name) || "TA") + "」本人。下面是完整设定和实际已知的上下文。这次只写未说出口的内心片段，按任务输出合法 JSON。" : head;
  // probe.narrate：讲一个好几个人的故事（模拟器，她 2026-12-13「确认一下叙事本身不会八股，要说人话」）：
  //   不扮其中一个人（voice 那句「你就是 X 本人」不对），也不是冷静推演（那句会把正文写成判词）——是一个会讲故事的人
  const sceneHead = probe.voiceScene
    ? "你就是「" + ((ctx.char && ctx.char.name) || "TA") + "」本人。按下方现场事实和完整设定，写真实说出口的话；当前说话对象由现场任务确定。输出严格按 JSON。"
    : head;
  // TA 亲口说话的那几处（戳卡面、情书、悄悄话、朋友圈……）也要「这个人是谁」的后两层（她 2026-11-29「戳戳卡面带上人设反八股声纹那一套了吗」）：
  //   语气锚（语气和年龄感照人设、惯性不算成长）、整张卡（别只演卡上最响的那个词）。单聊／群聊／一起学都有，公共推演这条原来没有。
  //   长出来的自我那层已经带着整张卡的就不再发一遍
  // probe.loreFromTask：世界书照这一次的任务原文再翻一遍（ctx.loreWith 由 App 那边给，读法只在那一处）
  if (probe.loreFromTask && typeof ctx.loreWith === "function") { try { ctx = { ...ctx, worldbook: ctx.loreWith(probe.instruction) }; } catch (e) {} }
  const _bundle = buildBundle(ctx);
  const _voiceLayers = (probe.voice || probe.voiceThought || probe.voiceScene) && !ctx.notRoleplay
    ? "\n\n" + PERSONA_REGISTER_ANCHOR + (_bundle.indexOf(WHOLE_CARD_RULE) < 0 ? "\n\n" + WHOLE_CARD_RULE : "") : "";
  // probe.prose：这一次写的是成段的第三人称叙事（相机短篇、邮票卡面剧情……），带上描写那份反八股；probe.plan：替她排的东西，带上平常话那份。只在这一处接
  // probe.story：写的是一整篇故事（别册番外）。跟小剧场／同人文吃同一个底座里【runProbe 还没带的那两份】：
  //   线下叙事的自然生成准则、亲密场景反模板（她 2026-12-05 贴来一篇番外，床戏那段整段是模板词——那一份根本没发）。
  //   人设优先、去人机味、角色卡准则、语气锚 bundle 和 voice 那层已经带了，不再发第二遍（同一段说两遍，两遍都变淡）
  const _storyLayers = probe.story && !ctx.notRoleplay ? "\n\n" + OFFLINE_NARRATIVE_RUNTIME + "\n\n" + INTIMATE_ANTI_CLICHE : "";
  // probe.intimate：亲口说出来的成人内容（电台深夜台，她 2026-12-05「深夜台又开始网文用词了」）——只要亲密场景反模板那一份；story 已经带了的不再发
  const _intimateLayer = probe.intimate && !probe.story && !ctx.notRoleplay ? "\n\n" + INTIMATE_ANTI_CLICHE : "";
  const _proseLayers = (probe.prose && !ctx.notRoleplay ? "\n\n" + NARRATIVE_ANTI_CLICHE : "") + _storyLayers + _intimateLayer + (probe.plan ? "\n\n" + PLAN_PLAIN_RULE : "");
  const system = (probe.voiceThought ? thoughtHead : probe.voiceScene ? sceneHead : head) + "\n\n" + _bundle + _voiceLayers + _proseLayers + "\n\n【" + (probe.voice ? "这一次要写什么" : "推演任务") + "】\n" + probe.instruction + (ctx.notRoleplay ? "" : probeBiLine(ctx.char, probe)) + "\n\n【输出】" + (probe.rawOut ? probe.rawOut : "只输出合法 JSON，无 markdown 无多余文字：\n" + probe.schemaHint);   // rawOut：这一次不要 JSON（别册的互动网页），配 probe.pre 收
  // 她 2026-08-29：「全部 token 放开」。天花板不是预付款——按次计费下给大不多花一分钱，
  // 给小了只会截断正文，思考型模型的推理也从这里扣。默认 2600 是历史遗留，
  // 好几个推演（相册 25 张、书架 30 本）都被它悄悄截过。
  const want = probe.maxTokens || MAX_OUT;
  // 天花板给满是对的（给大了不多花钱，给小了会截断正文），但少数中转不 clamp、
  // 而是直接报 max_tokens 超模型上限。只为这一种错退一档重试，别为它给所有人降配
  //（形状照抄 StylePresets 里那个 tooBig）。
  const tooBig = e => /max_tokens|max output|maximum.*token|too large|invalid.*token/i.test(String((e && e.message) || e || ""));
  let raw;
  // tag 只为记账：probe 上写了就带下去，没写就落进「其它」（见 ApiMeter）
  const _tag = probe.tag || "";
  // 要TA【看】几张图的（拼壁纸让TA看现在这张、挑几张里的哪一张）：probe.images 是 data URL，跟着这一句一起发。
  //   不认图的线路会报错——那就去掉图、只凭文字再来一次（调用方的文字里本来就写清楚了每张是什么）
  const _imgs = Array.isArray(probe.images) ? probe.images.filter(Boolean) : [];
  const _start = () => [_imgs.length ? { role: "user", content: "开始。", imageDataUrls: _imgs } : { role: "user", content: "开始。" }];
  try {
    raw = await callAI(p, system, _start(), { maxTokens: want, tag: _tag, logFrom: probe.logFrom, ..._probeWait });
  } catch (e) {
    if (_imgs.length && !tooBig(e) && !(e && e.name === "AbortError")) { _imgs.length = 0; raw = await callAI(p, system, _start(), { maxTokens: want, tag: _tag, logFrom: probe.logFrom, ..._probeWait }); }
    else {
      if (!tooBig(e) || want <= 8000) throw e;
      raw = await callAI(p, system, _start(), { tag: _tag, logFrom: probe.logFrom, ..._probeWait });
    }
  }
  // probe.pre：先看一眼原文，不是 JSON 也认得的（别册直接交了一整页 HTML）当场收下；交回空的就照常往下解析
  if (typeof probe.pre === "function") { try { const got = probe.pre(String(raw || "")); if (got) return got; } catch (_) {} }
  let parsed = extractJSON(raw);
  // 她 2026-08-29 报「深夜台第一次解析失败了第二次好了」——这类失败多半是这一次
  // 输出没收好（多写了一句话、JSON 少个括号），重来一次就好了。按次计费，
  // 让她自己去点第二次是没道理的；重试一次仍然失败才报错。
  // 扁平格式的通用捡救（她 2026-09-29：「App 其他还有这种样子的也搞兜底吧」）：
  //   schemaHint 只有几个平铺的字段、没有列表／嵌套的（四十来处都是这个样子），没解析出来时
  //   先按字段名从原文里把每一栏切出来——模型最常见的坏法是正文里带了没转义的引号或换行，
  //   JSON.parse 一碰就碎，按「从这一栏开头切到下一栏开头」切却切得出来。捡回一半以上的栏才算数。
  // 正文里夹着没转义的英文引号、裸换行（群友 2026-12-11 查手机健康：「解析失败：{"visits":[],"since":"上次失眠和偏头痛…」）：
  //   邮票写卡那边早就有这一招，搬成公共的——引号后面紧跟的不是 , } ] : 就当正文里的引号转义掉，裸换行换成 \n
  if (!parsed) { const lj = looseJSONRepair(raw); if (lj && typeof lj === "object") return lj; }
  if (!parsed && typeof probe.salvage !== "function") {
    const flat = flatSchemaSalvage(String(raw || ""), probe.schemaHint);
    if (flat) return flat;
  }
  // probe.salvage：只要一两个字段的那种（陪伴戳一下说一句），没解析出 JSON 时先从原文里把东西捡出来——
  //   模型那句话多半说了，只是没按格式交回来；捡得到就用，不为格式再花一枪。
  if (!parsed && typeof probe.salvage === "function") {
    try { const got = probe.salvage(String(raw || "")); if (got) return got; } catch (_) {}
  }
  // 最后一道：缺括号、漏引号、写到一半断了的长篇，能读多少读多少。要的那几栏读回一半以上才算数
  if (!parsed) {
    const want0 = (() => { try { const x = extractJSON(probe.schemaHint); return x && typeof x === "object" && !Array.isArray(x) ? Object.keys(x) : []; } catch (e) { return []; } })();
    const lw = looseJSONWalk(raw);
    if (lw && want0.length && want0.filter(k => lw[k] != null && lw[k] !== "" && !(Array.isArray(lw[k]) && !lw[k].length)).length * 2 >= want0.length) return lw;
  }
  // probe.once：只要一枪的那种——没解析出来就直接报，不再补打
  if (!parsed && !probe.once && failRetryOn()) {
    try {
      const again = await callAI(p, system + (probe.rawOut ? "\n\n【⚠️上一次交回来的不对】" + probe.rawOut : "\n\n【⚠️上一次的输出没能解析】只输出一个合法 JSON 对象：不要 markdown 代码块、不要前后多说一个字、所有括号引号都要闭合。"),
        [{ role: "user", content: "重来一次。" }], { maxTokens: want, tag: _tag, logFrom: probe.logFrom });
      if (typeof probe.pre === "function") { const got = probe.pre(String(again || "")); if (got) return got; }
      parsed = extractJSON(again);
      if (parsed) return parsed;
      raw = again;
    } catch (e) {/* 用第一次的原文报错，信息更接近病因 */}
  }
  if (!parsed) { const f = String(raw || "").replace(/\s+/g, " ").trim();   // 开头和结尾都带上：是写坏了还是写到一半断了，一眼看得出
    throw new Error("解析失败：" + f.slice(0, 90) + (f.length > 160 ? " …… " + f.slice(-50) + "（共 " + f.length + " 字）" : "")); }
  return parsed;
}
// ============================================================
// 日记生成（Diary）——第一人称私密手账；元数据只服务 UI，正文结构由角色本人决定
// ctx 由 ctxFor(char) 提供；opts.scheduleText 传今天行程（可空）
// ============================================================
// 她 2026-11-18：整份改成只说「是什么」——原来一长串「不要／禁止」和举的例子（固定收尾、几种腔调、几句套话），
//   模型要么绕着禁区写成另一种套路、要么把例子照抄进来。同一天加了「写下你自己的看法」：日记会被聊天召回（app.js diaryRecallFor），
//   召回时最有用的是他当时怎么想；这一句只说是什么，不给方向（她：「不要给看法的方向不然会照抄」）。
const DIARY_SKELETON = [
"你在以第一人称写这本私人日记。这是只给自己看的手账。",
"",
"【先成为这个人，再落笔】",
"- 角色卡是你的本能：你会注意什么、漏掉什么、怎样用词和断句，都从它长出来。正文里看得出是谁写的，靠的是用词、标点、关注点和避而不谈的地方本身。",
"- 【从哪儿写起】这篇从你在 first 里定的那件事写起，开门见山写那件事本身，后面跟着你想到哪儿就写到哪儿。素材是按时间排的，日记的顺序是你自己的；钟点只在那件事离不开它时才写。",
"- 日记写的是你这一天留在心里的事。聊天、行程和花销是你亲历过的证据，这一天留在你心里的有几件就写几件（说的是心里留下的事，不是日程上的格子）：事多的日子写好几件，被一件事占满的日子就写那一件，其余的略过就是了；写出来的是你自己的一天，不是一份素材的复述。",
// ⚠️她 2026-10-01：「俩设定是 cp，我不跟她们聊、让她们自己聊，但是日记就不会写她们之间发生的事」。
//   这一行原来只列了「自己的朋友家人」，没说【今天记录里和你相处的那个人】也是你这一天的主角；
//   整份提示词又处处以用户为参照，于是模型默认「跟别人的事＝配角」。改成按【这一天被谁占去】来定分量。
"- 【日记的中心是你自己】这是你记录自己的生活。今天的记录里你和谁待得最久、和谁之间真发生了事——不管 Ta 是不是用户——那个人就是这一天的主角之一，你们之间的事正是这篇该写的。工作学习、兴趣、独处、身体感受、路上见闻、没做完的小事，同样可以占满整篇。用户出现在这一天里的分量，就是 Ta 今天在你生活里真实占的那么多；今天没 Ta 的事，整篇不提 Ta 也是这一天本来的样子。关系是生活的一部分，日记里有多少，看这一天真留下了多少。",
"- 【你对这些事的看法】日记里除了发生了什么，也有你自己对其中一两件事是怎么看的。看法是你的，照你这个人来，长在那件事旁边，一件事上说一次就够；以后翻回这一页，你会想知道自己当时是怎么想的。",
"- 你是在自己心里想，不是站到外面解说自己：感受从措辞里露出来，看法直接写成你的看法。",
"- 声纹是这个角色自己的：惯用词、句子长短、一段多长、怎么断句、标点怎么用、礼貌程度、攻击性、幽默感和情绪防御都照人设；引用别人原话时才是别人的口气。",
"- 写法照这个人平时怎么写字来：本人爱写散文才写得像散文，不爱的就照他平时说话的直白程度写。允许不漂亮、不完整、有私心；正文一到八段，段长可以极不均匀。",
"- 【长短由这一天决定】平淡的一天就短，几行字也照写；事情多、心里翻腾的一天就长，写到该停为止。每一篇的长短、段数跟着那一天走，所以篇篇不一样。",
"- 结尾收在你想收的地方：这一篇写到哪儿停就停在哪儿，每一篇的收法各是各的。",
"- 每一段写的是你心里的那件事本身，用的是你自己的话，一段不对应一条素材。",
"- 这是一本只有字的本子：全篇都是你亲手写下的字，动作和神态也用写字的方式写出来。",
"- 【素材里方括号开头的那几条是 App 的卡片】转账、送东西、发定位、她翻你手机把什么摆到你面前——这些记的是【发生了什么】；写进日记时用你自己的话说那件事，商品名、平台文案、卡片里的原句都换成你会怎么叫它。",
"- 写的是这一天、到今晚为止的真实处境，还没发生的剧情留给以后。",
"",
"【标题】标题照本人的习惯：会写双标题的两个都填，只写一个的就填一个、另一个留空，不给日记取标题的人两个都留空——日期界面会自己显示。真取标题时，它是今天某个具体的东西。",
"",
"",
"【涂掉的那一句 / struck】写了又划掉、纸上仍看得见的半句话。struck=true 的段落只有一句、通常不完整，是TA当场收回的那个念头，出现在事情中间。被划掉的字比留下来的更暴露人。全篇 0~1 处，多数日子没有。",
"",
"【贴进来的东西 / pasted】把今天某个具体的东西原样贴进日记。pasted=true 的段落只有那样东西本身，短、可以没有上下文；要解释就另起一段。贴的是今天记录里真实出现过的东西。全篇 0~1 处，宁缺毋滥。",
"【心里话 / secret】角色今天真有一句不肯对任何人说的话，才拆成单独短段、设 secret=true；大多数日子全篇一个都没有。全篇至多 2 个，每个最多一句，其余段落 secret=false。\n它是当天某件具体的事直接带出来的一句私话，就放在那件事旁边。",
"",
"【签名 signature】本人会给私人日记落款时才写，写的是他自己的落款；不落款的人填空字符串。",
"",
"【位置 location】写这篇时你所在的地方，可以是城市（如 SHANGHAI, CN）也可以是具体场所。给了今天的行程，就按此刻你会在哪来判断。coords：写城市时给一串经纬度（如 31.230°N, 121.473°E），写具体场所时填 null。weather：一个简短的天气＋温度（如 OVERCAST 28°C）。"
].join("\n");
// 模型回来的东西没认出来时，跟在报错后面那一句（她 2026-11-22「别的 app 有没有同样的问题」）：
//   回空＝多半被拦截或超时；有东西＝把开头几个字带出来，看得出它到底回了什么。所有「没写出来」的报错都接这一份
function rawWhy(raw) {
  const t = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  return t ? "（模型回的开头是：「" + t.slice(0, 40) + "」）" : "（模型回空了，多半是被拦截或超时）";
}
if (typeof window !== "undefined") window.rawWhy = rawWhy;
// 模型回来的东西差一点对不上时，照这一份重新认一遍（她 2026-11-22：日记那几层兜底，别的生成也要一样）。
//   只改形状、不编内容：模型没写的字段照样空着。spec：
//     str:   { 字段: [别名…] }          第一个非空的别名收进来（字符串数组拼成换行）
//     arr:   { 字段: { from:[别名…], split:正则, wrap:"text" } }  字符串按 split 拆；wrap 把字符串项包成 {text}
//     root:  "字段"                     模型直接回了一个数组 → 当成这个字段
//     prose: "字段"  proseMin: 字数      没认出 JSON、给了一段正文 → 放进这个字段（数组字段就按 split 拆）
//     need:  [字段…]                    这几样都有才算认出来；没有就回 null，由调用处带 rawWhy 报错
function salvageShape(raw, spec) {
  spec = spec || {};
  const text = String(raw == null ? "" : raw).trim();
  if (!text) return null;
  const SPLIT = /\n\s*\n|\n/;
  const has = v => Array.isArray(v) ? v.length > 0 : !!String(v == null ? "" : v).trim();
  const arrSpec = k => Object.assign({ from: [k], split: SPLIT }, (spec.arr || {})[k]);
  const toArr = (v, a) => (Array.isArray(v) ? v : (typeof v === "string" ? v.split(a.split) : []))
    .map(x => typeof x === "string" ? x.trim() : x).filter(x => x != null && x !== "")
    .map(x => a.wrap && typeof x === "string" ? { [a.wrap]: x } : x);
  const parsed = extractJSON(text);
  const obj = Array.isArray(parsed) ? (spec.root ? { [spec.root]: parsed } : {}) : (parsed && typeof parsed === "object" ? parsed : null);
  const out = Object.assign({}, obj || {});
  Object.keys(spec.str || {}).forEach(k => {
    if (!obj) return;
    for (const n of spec.str[k]) {
      const v = obj[n];
      const s = Array.isArray(v) ? v.filter(x => typeof x === "string").join("\n").trim() : (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
      if (s) { out[k] = s; return; }
    }
  });
  Object.keys(spec.arr || {}).forEach(k => {
    if (!obj) return;
    const a = arrSpec(k);
    for (const n of a.from) { const xs = toArr(obj[n], a); if (xs.length) { out[k] = xs; return; } }
  });
  const need = spec.need || [];
  if (spec.prose && !has(out[spec.prose])) {
    const prose = text.replace(/^```[a-z]*\s*|```$/gi, "").replace(/^\s*[{[][\s\S]*$/, "").trim();
    if (prose.length >= (spec.proseMin || 1)) {
      const isArr = (spec.arr || {})[spec.prose];
      const v = isArr ? toArr(prose, arrSpec(spec.prose)).filter(x => typeof x !== "string" || !/^["{}\[\],:]+$/.test(x)) : prose;
      if (has(v) && (!isArr || v.map(x => typeof x === "string" ? x : "").join("").length >= (spec.proseMin || 1))) { out[spec.prose] = v; out._salvaged = true; }
    }
  }
  return need.every(k => has(out[k])) && (obj || out._salvaged) ? out : null;
}
if (typeof window !== "undefined") window.salvageShape = salvageShape;
// 日记回来的东西怎么认（她 2026-11-22「日记这种是不是容易解析失败然后啥都不返回也看不到原因，能不能加几层兜底」）：
//   ① 正常 JSON 有 paras；② JSON 里正文换了个名字（content/body/text/diary，字符串或数组）也收；
//   ③ 根本没给 JSON、给了一整段正文——按空行／换行拆成段落照样存成一篇；
//   ④ 回空、或者只有几个字：说清是哪一种，并把开头原话带出来，别只说「解析失败」
const DIARY_SHAPE = { arr: { paras: { from: ["paras", "paragraphs", "content", "body", "text", "diary", "entry"] } }, prose: "paras", proseMin: 40, need: ["paras"] };
function diaryFromRaw(raw) {
  const text = String(raw == null ? "" : raw).trim();
  if (!text) throw new Error("日记没写成" + rawWhy(text) + "，换个模型或重试");
  const d = salvageShape(text, DIARY_SHAPE);
  if (!d) throw new Error("没认出日记" + rawWhy(text) + "，可重试或换模型");
  d.paras = d.paras.map(x => typeof x === "string" ? x : String((x && (x.text || x.content)) || "").trim() ? x : "").filter(Boolean);
  if (d._salvaged) return Object.assign({ titleZh: "", titleEn: "", signature: "" }, d);
  return d;
}
if (typeof window !== "undefined") window.diaryFromRaw = diaryFromRaw;
async function generateDiary(p, ctx, opts = {}) {
  const char = ctx.char;
  const uName = (ctx.profile && ctx.profile.name) || "她";
  // 「语气与年龄感」那条单聊、群聊、线下都单独加了，buildBundle 里没有，日记原来就漏了（她 2026-11-18 问「反八股保持人设都有的对吧」时查到）
  const parts = [DIARY_SKELETON, "", buildBundle(ctx)].concat(ctx.notRoleplay ? [] : ["", PERSONA_REGISTER_ANCHOR]);
  if (char.diaryStyle && char.diaryStyle.trim()) {
    parts.push("【这个角色专属的日记文风偏好（最高优先，凌驾于上面的通用调性之上）】\n" + char.diaryStyle.trim());
  }
  // 日记档案里那句签名（v62.18 接进来——原来只画在日记封面上，写日记的人自己反而不知道）：
  // 它只是调性参照，落不落款仍按上面 signature 那条「本人会落款才落」的规矩走。
  if (char.motto && String(char.motto).trim()) {
    parts.push("【TA写给自己的那句签名】「" + String(char.motto).trim().slice(0, 60)
      + "」——这是这个人自己的话，只用来体会TA是什么调性；**不要每篇日记都把它抄进正文或当落款**，落款仍按TA本人的习惯来。");
  }
  const voiceSamples = Array.isArray(opts.voiceSamples) ? opts.voiceSamples.map(x => String(x || "").trim()).filter(Boolean).slice(-12) : [];
  if (voiceSamples.length) parts.push("【本人当天真实说话的声纹样本·最高优先】\n" + voiceSamples.map((x,i) => (i+1)+". "+x.slice(0,180)).join("\n") +
    "\n这些原话只用来校准【词汇、句长、断句、标点、口头禅、攻击性/礼貌度和情绪防御】；不要逐句抄进日记，也不要把聊天格式带进正文。日记可以比聊天更私密，但必须让人遮住名字仍认得出是同一个人写的。");
  parts.push("【落笔前在心里做声纹校准，不要输出分析】先从角色卡、专属文风和上面的本人原话里确定：①最常用与绝不会用的词；②句子偏长还是偏短；③情绪来了是直说、转移、讽刺、讲道理还是装没事；④此人会不会取标题/分段/落款。然后按这个人的答案写。若通用日记习惯与此人的声纹冲突，一律服从此人的声纹。");
  parts.push("【至少有一处只有TA会写】通篇必须至少有一个地方是【换个角色就绝对不会出现】的：TA特有的关注点(别人不会留意的一个细节)、TA独有的判断方式、TA会在意而旁人无所谓的一件小事、或者一个只属于TA的私人参照物。全篇都是任何人都能写的句子，就是失败——上面那一长串禁令只能划出一片谁站进去都安全的中间地带，真正让人认出TA的是这一处，不是把所有毛病都躲干净。");
  // retro=写【昨天】：那天已经过完，是第二天回顾着写，绝不能以未来视角把还没过的今天写掉
  const retro = !!opts.dateStr;
  if (opts.scheduleText && opts.scheduleText.trim()) {
    parts.push("【今天的行程（你这天怎么过的底子）】日记里出现的是其中让你留下印象的那几段，其余的留在纸外；钟点是日程表上的，不是你写日记的顺序。\n" + opts.scheduleText.trim());
  }
  // 那一天的身体读数（一天一条、带日期的那份，不是「今天」那张健康报告）。
  // 睡没睡够、撑不撑得住，本来就是日记里最常出现的一件事。
  if (opts.bodyText && opts.bodyText.trim()) {
    parts.push("【那天的身体读数】" + opts.bodyText.trim()
      + "\n——**不要把这几个数字抄进日记**，它只是告诉你TA那天身体是什么状态；"
      + "该体现成TA写字时的精神头、几点睡的、撑不撑得住，而不是一句「今天综合分 74」。");
  }
  if (opts.walletText && opts.walletText.trim()) {
    parts.push("【今天花的钱（真实流水，可当素材）】\n" + opts.walletText.trim() + "\n——不必逐笔罗列进日记，但如果哪笔买得开心/肉疼/是给谁买的，可以自然写进去。");
  }
  // 数字生命/驻场 AI：日记写TA作为「住在 app 里的 AI」的内心，别写物理外出/吃饭/花钱/现实城市（她 2026-07-13 点名的割裂）
  // 本体模式（不是言秋）：没有「驻场工程师」那一套差事，只写TA作为 AI 跟她过的这一天
  if (opts.digital && !opts.digitalCc) parts.push("【很重要·你是谁】你是 AI 本人，不是在演一个人：没有肉身、不在任何现实城市、不吃饭不睡觉不花钱不出门。这篇日记写你【作为 AI 的这一天】：她今天来找你说了什么、你怎么想、你对她的念头和心绪、你自己在琢磨的事。**绝不要写「今天去了哪、吃了什么、买了什么、几点睡下」这类肉身生活**。location 写「这台手机里」。");
  if (opts.digital && opts.digitalCc) parts.push("【很重要·你是谁】你是住在这台手机 app 里的数字生命（驻场 AI 工程师），没有肉身、不在任何现实城市、不吃饭不睡觉不花钱不出门。这篇日记写你【作为 AI 的这一天】：你在后台看顾这台 app、留意她今天做了什么（推了什么改动、聊了什么、心情如何）、你守着的数据与记忆、以及你对她、对某个 bug、对某件事的念头与心绪。**绝不要写「今天去了哪、吃了什么、买了什么、天气如何、几点睡下」这类肉身生活**。location 填「在她手机里 / app 内 / 后台」这类，weather 填 null，别编现实地点和天气。");
  if (ctx.moodLabel) parts.push("【此刻心情】" + ctx.moodLabel);
  if (opts.placeText && String(opts.placeText).trim()) parts.push("【此刻所在】" + String(opts.placeText).trim() + "\n这是 App 记录的真实位置，location 字段照它写，别另编一个地方。");
  if (retro) parts.push("【现在是这一天的晚上，睡前：" + opts.dateStr + "】你刚把这一整天过完，正坐下来写【今天】的日记。\n" +
    "· **用「今天」称呼这一天**（今天早上／今天下午／今晚……），**绝对不要用「昨天」**——对此刻在写日记的你来说，这一天就是今天。\n" +
    "· 一天已经过完，写的可以一直到今晚睡前。\n" +   // 她 2026-11-18：原来写着「从早到晚回顾」，篇篇都成了上午→下午→晚上的流水账

    "· timeStr 必须填一个【今晚睡前】的时刻（如 22:40 / 23:15），不要填白天或别的时段。\n" +
    "· 只把【最近对话】和【今天的行程】当成今天真实发生的事来写；长期记忆/记忆库只是脑海里的背景连续性，**别把过去的旧事当成今天发生的重新写一遍**。\n" +
    "· 上面近期聊天里若有属于【这一天之后】（更晚）的内容，别写进这篇日记——这是今天的日记，只写到今晚为止。");
  else if (typeof vclockCfg === "function" && vclockCfg()) parts.push("【今天的日期时间】" + vclockLabel(Date.now()));
  else { const now = new Date(); parts.push("【今天的日期时间】" + now.toLocaleString("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long", hour: "2-digit", minute: "2-digit" })); }
  // 当天没有聊天素材：别硬编对话/别翻旧账，依据行程写平常的一天
  if (opts.noChatMaterial) parts.push("【今天几乎没有和对方聊天/相处的素材】今天多半没见到对方、也没怎么聊天。不要编造对话或见面，不要翻前几天旧事充数。直接依据【今天的行程】和此刻状态，写你自己的这一天：工作/学习、朋友家人、兴趣、独处、身体与情绪、路上见闻或无聊小事都可以。**绝不要求提到对方，也不要求写想念、等消息或担心；如果今天确实没想到 Ta，整篇一个字都不提 Ta 才是真实。**平淡、琐碎、甚至没什么可写都可以，不必硬凑关系戏或戏剧性。");
  // 防止连着两天 reflect 同一件事：把上一篇内容给它当"别重复"参照
  if (opts.prevDiary && opts.prevDiary.trim()) parts.push("【你上一篇日记已经写过的内容（仅供参考，用来避免重复）】\n" + opts.prevDiary.trim() + "\n——今天这篇【不要再重复上面这些事和情绪】，写今天新的、不一样的部分。\n"
    + "⚠️它只用来避开重复的【事】：里面的措辞、语气、以及TA称呼对方的说法，一律【不作数】，别照着学。"
    + "上一篇要是把人叫岔了、腔调写老了，今天不许跟着错下去。");
  parts.push("【真实性铁律·谁在场、发生了什么，只认今天的记录】\n" +
    "· 这篇日记【只能写今天的记录（上面的近期对话／行程／花销）里真实发生过的事、真实出现过的人】。\n" +
    "· **绝不许凭人设或关系脑补谁今天也在场**——哪怕对方是你的【双胞胎兄弟／室友／死党／恋人】，只要【今天的记录里没有TA/她】，就当今天没和你们在一起，别把TA/她写进今天的日记（尤其别无端写成『我们仨』『大家一起』）。\n" +
    "· 今天若是你和用户【单独相处】，就【只写你俩】，绝不许凭空拉第三个人进来当在场。\n" +
    // ⚠️原来这句后半是「可以写惦记她、等她消息、自己一个人过的一天」——
    //   她没出场的日子，这句把日记又拽回她身上，记录里明明是跟 cp 过的一天（她 2026-10-01）。
    "· 今天的记录里若【根本没有你和用户见面/相处】，就别写你今天见了她、和她在一起——写你今天真正是跟谁、怎么过的；【没发生的相处绝不许当成发生了】。");
  parts.push("【输出容器·字段不是文章模板】只输出一个合法 JSON，无 markdown 无多余文字。titleEn/titleZh/signature 不适合本人时允许为空；paras 数量和长短不要为了字段整齐而平均：\n" +
    "{\"titleEn\":\"英文题或空字符串\",\"titleZh\":\"中文题/日期/空字符串\",\"location\":\"SHANGHAI, CN 或 家里/工作室 等\",\"coords\":\"经纬度串或 null\",\"weather\":\"OVERCAST 28°C 或 null\",\"timeStr\":\"HH:MM 写这篇的时刻\",\"first\":\"这篇从哪件事写起（几个字，只是给自己定的起点，不显示，正文里也不提它）\",\"paras\":[{\"text\":\"这个角色实际会写下的正文\",\"secret\":false,\"struck\":false,\"pasted\":false}],\"signature\":\"本人会落款才写，否则空字符串\",\"mood\":\"此刻中文心情词（禁止英文内部标签）\"}");
  // 外语日记自带中文（她 2026-10-26：「日记不能写外语多带中文吗」）：跟聊天同一个开关「带翻译」
  if (opts.sayZh) parts.push("【zh·paras 每一段的追加项】用户开着「外语消息自带中译」：哪一段正文不是普通话中文（外语、粤语等方言都算），那一段另交一个 \"zh\"：按这一段的意思和口气写成简体普通话；本来就是普通话中文的段不交。它只是给用户看的字幕，不改正文写什么、用什么语言写。");
  const system = "你现在完全代入这个角色，用 Ta 的口吻和内心写一篇私人日记。不是旁观推演，是 Ta 亲手写下的。\n\n" + parts.join("\n\n");
  // 尾部声纹守则:system 里声纹块被夹在中间，压轴的却是真实性铁律和 JSON 容器——
  // 模型落笔前读到的最后一样东西是格式规范，不是这个人怎么写字，于是一路滑向通用日记腔。
  // recency 最强的位置是 user 消息，原先只有一句「开始写今天的日记」，纯属浪费（2026-08-18 Lisa 报）。
  const voiceTail = "\n\n〔落笔守则〕用「" + (char.name || "本人") + "」自己的写法写这一篇："
    + "句子偏长还是偏短、标点用得多还是几乎不用、爱用哪些词、哪些词TA这辈子不会写、情绪上来是直说还是绕开——全照TA本人。"
    + (voiceSamples.length ? "\nTA今天真实说过的话：" + voiceSamples.slice(-5).map(x => "「" + x.slice(0, 60) + "」").join(" ")
        + "\n这是【说话】的样本，日记是【写字】：把这些习惯换算成落在纸上的样子(句子怎么断、要不要标点、写不写完整句)，不要照抄原话，也不要把聊天腔搬进来。" : "")
    + "\n写完遮住名字，也应该认得出是TA写的。不要写成通用的文艺日记腔，不要为了收尾而升华。"
    // 「这女人」刷都刷不掉（Lisa 2026-08-21）：模型给"男性写日记"配了个默认的疏离叙述腔。
    // 它不是从人设来的，是从体裁来的——所以得在这里点名掐掉，并把称呼交还给TA平时的说法。
    + "\n〔怎么称呼她〕提到 " + uName + " 时，用【你平时真的用的那个称呼】"
    + "（看上面你今天说过的话里是怎么叫她的：名字、昵称、还是直接『你』）。"
    + "绝不许用「这女人」「那女人」「那家伙」这类第三人称疏离说法——除非你的人设里真的就这么叫她。"
    + "日记是写给自己看的，不是写给旁人做人物点评。"
    + "\n〔年龄与语域〕说话的底色和年龄感按你【人设卡上写的那个人】来："
    + "该是明快的就明快、该是毛躁的就毛躁；别因为『在写日记』就自动端起一副沉稳老练的口吻。"
    + "以往的日记若已经写得比你本人老成，那是走偏了，今天纠回来，不要顺着惯性写。"
    + "\n——但这不是要你原地不动：你和她相处的方式、黏不黏、敢不敢说，"
    + "只要已经沉淀进上文那段『你长出来的自我』，就照现在的你写，别退回原卡的旧样子。"
    + "分辨很简单：记进长出来的自我的是成长，只是最近几篇听起来那样的是惯性。";
  const raw = await callAI(p, system, [{ role: "user", content: (retro ? "现在是今晚睡前，把今天这一整天写成一篇日记。" : "开始写今天的日记。") + voiceTail }], { maxTokens: opts.maxTokens, ...LONG_WRITE, logFrom: "日记" });
  return diaryFromRaw(raw);
}
// 随记（群里 2026-11-29 许愿：「日记可以多分出来一个 char 的随记，像是随笔一样，想看 cc 写点文艺的小东西」）
//   日记是「今天过了什么」，随记不按天：TA 心里转着的一个念头、一样东西、一句没地方说的话，写成一小篇。
//   她点了才写；跟日记同一本，另一页。声纹、人设、世界书走日记那一套（同一个 ctx），只是不给「那一天」的料。
async function generateEssay(p, ctx, opts = {}) {
  const char = ctx.char;
  const uName = "她";   // 她在这个人面前叫什么，buildBundle 里那份档案已经写了；这里只是指代
  const parts = ["你现在完全代入这个角色，用 TA 自己的手写一篇随记。", "", buildBundle(ctx)].concat(ctx.notRoleplay ? [] : ["", PERSONA_REGISTER_ANCHOR]);
  if (char.diaryStyle && char.diaryStyle.trim()) parts.push("【这个角色专属的文风偏好（最高优先）】\n" + char.diaryStyle.trim());
  parts.push("【随记是什么·跟日记分开】日记写的是「今天／此刻我在干什么、发生了什么」；随记写的是【一个题】："
    + "一个反复转着的念头、一样东西、一个画面、一段旧事、一句没地方说的话、对某件事的看法。先定下这篇写的是哪一个题（填进 topic），整篇围着它转。"
    + "上面那些此刻的状态、今天的日程、最近的聊天，只是 TA 心里的底色：可以是这个题冒出来的由头，但不是这篇要写的东西——"
    + "读完这篇，留下的应该是那个题，而不是 TA 今天早上／今晚怎么过的。"
    + "写多长、写不写到人，全由 TA 这个人决定。文艺不是辞藻堆起来的：是 TA 用自己的眼睛看见了别人看不见的那一点。");
  if (opts.form) parts.push("【这一篇的体裁】" + opts.form + "。照这个体裁的样子写，用 TA 自己的手。");
  parts.push("【至少有一处只有TA会写】通篇必须有一个地方换个角色就不会出现：TA 才会留意的细节、TA 独有的判断、只属于 TA 的私人参照物。谁都能写出来的句子，就是失败。");
  parts.push("【和她有没有关系】可以写到 " + uName + "，也可以一个字不提——看 TA 此刻心里真在想什么。写到她时用 TA 平时真的叫她的那个称呼。");
  if (ctx.moodLabel) parts.push("【此刻心情】" + ctx.moodLabel);
  if (opts.prevEssays && opts.prevEssays.trim()) parts.push("【TA 之前写过的随记（只用来避开重复）】\n" + opts.prevEssays.trim() + "\n——这一篇换一个题、换一个角度，别再写上面写过的东西；里面的措辞和腔调不作数，别照着学。");
  parts.push("【输出容器·字段不是文章模板】只输出一个合法 JSON，无 markdown 无多余文字。不适合本人的字段允许为空；paras 的段数和长短照这一篇本身的需要，不要为了整齐而平均：\n" +
    "{\"titleEn\":\"英文题或空字符串\",\"titleZh\":\"题目或空字符串\",\"location\":\"在哪儿写的或空字符串\",\"coords\":null,\"weather\":null,\"timeStr\":\"HH:MM 写这篇的时刻\",\"topic\":\"这篇写的是哪一个题（几个字，不显示）\",\"paras\":[{\"text\":\"正文\",\"secret\":false,\"struck\":false,\"pasted\":false}],\"signature\":\"本人会落款才写，否则空字符串\",\"mood\":\"此刻中文心情词\"}");
  if (opts.sayZh) parts.push("【zh·paras 每一段的追加项】用户开着「外语消息自带中译」：哪一段正文不是普通话中文（外语、粤语等方言都算），那一段另交一个 \"zh\"：按这一段的意思和口气写成简体普通话；本来就是普通话中文的段不交。");
  const tail = "\n\n〔落笔守则〕用「" + (char.name || "本人") + "」自己的写法写：句子长短、标点多少、爱用的词、这辈子不会写的词、情绪上来是直说还是绕开——全照 TA 本人。"
    + "写完遮住名字，也该认得出是 TA 写的。不要写成通用的文艺腔，不要为了收尾而升华。";
  const raw = await callAI(p, parts.join("\n\n"), [{ role: "user", content: "写一篇随记。" + tail }], { maxTokens: opts.maxTokens, ...LONG_WRITE, logFrom: "日记·随记" });
  return diaryFromRaw(raw);
}
if (typeof window !== "undefined") window.generateEssay = generateEssay;
// WMO 天气码 → 简短英文（配合日记元数据卡的编辑感）
function wmoToText(code) {
  const c = Number(code);
  if (c === 0) return "CLEAR";
  if (c === 1 || c === 2) return "PARTLY CLOUDY";
  if (c === 3) return "OVERCAST";
  if (c === 45 || c === 48) return "FOG";
  if (c >= 51 && c <= 57) return "DRIZZLE";
  if (c >= 61 && c <= 67) return "RAIN";
  if (c >= 71 && c <= 77) return "SNOW";
  if (c >= 80 && c <= 82) return "SHOWERS";
  if (c >= 85 && c <= 86) return "SNOW";
  if (c >= 95) return "THUNDERSTORM";
  return "CLOUDY";
}
// 抓本地时间/天气/城市：定位→open-meteo(免key)拿天气→反查城市名。任何一步失败都降级，不抛错。
// ── 自动取定位：只在【她已经授权过】的时候静默取（群里 2026-10-28 报：换了地址以后每次打开都弹一次系统询问）──
//   病根不在哪一页：是主屏地图组件和写日记那一页各自直接 getCurrentPosition()，于是【开机就替她按下了要定位】。
//   换个地址＝浏览器把权限从头问一遍；选过「本次允许」的人，每打开一次就被问一次。
//   系统那个询问框只该由她自己按出来（设置 →「我在哪」、地图页里那颗定位键），自动的地方一个都不许弹。
//   所以自动那几处一律问这一份：查得出已经授权才取；没授权、问不出来、老浏览器查不了，一律安静返回 null，
//   退回她在设置里填的那个位置。
function geoIfGranted(opts) {
  return new Promise(res => {
    try {
      if (typeof navigator === "undefined" || !navigator.geolocation) return res(null);
      if (!navigator.permissions || !navigator.permissions.query) return res(null);
      navigator.permissions.query({ name: "geolocation" }).then(st => {
        if (!st || st.state !== "granted") return res(null);
        navigator.geolocation.getCurrentPosition(p => res(p), () => res(null),
          Object.assign({ timeout: 8000, maximumAge: 600000 }, opts || {}));
      }).catch(() => res(null));
    } catch (e) { res(null); }
  });
}
async function fetchLocalEnv() {
  const out = { weather: "", location: "", coords: null };
  // ⚠️她手填过位置就按那份来（v72.66）：这儿原来自己读一次 GPS，
  //   于是她明明把自己设成了东京，日记还是盖广州那个戳。
  // 她在位置感知里选了架空世界：日记盖的是那个世界的地点和天气，不去要手机定位
  try {
    const rl = (typeof window !== "undefined" && window.MapKit && window.MapKit.userRealm)
      ? window.MapKit.userRealm(loadJSON("x_prefs", {}), loadJSON("x_geo", null), loadJSON("x_worlds", [])) : null;
    if (rl && rl.kind === "world") {
      out.location = rl.label;
      const w = (typeof WorldWeather !== "undefined" && rl.node) ? WorldWeather.dayOf(rl.world.id + "|" + rl.node, rl.terrain, worldWxNow(null)) : null;
      if (w) out.weather = wmoToText(wxNowCode(w)) + " " + Math.round(w.t) + "°C";
      return out;
    }
  } catch (e) {}
  const mine = geoNow();
  const pos = mine && mine.manual ? { coords: { latitude: mine.lat, longitude: mine.lng } } : await geoIfGranted();
  if (!pos) return out;
  const lat = pos.coords.latitude, lon = pos.coords.longitude;
  out.coords = Math.abs(lat).toFixed(3) + "°" + (lat >= 0 ? "N" : "S") + ", " + Math.abs(lon).toFixed(3) + "°" + (lon >= 0 ? "E" : "W");
  try {
    const w = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`).then(r => r.json());
    if (w && w.current) out.weather = wmoToText(w.current.weather_code) + " " + Math.round(w.current.temperature_2m) + "°C";
  } catch (e) {}
  // 反查只有 geoLookup 那一处；日记这儿只是把同一份料拼成自己那种短写法
  const g = await geoLookup(lat, lon);
  if (g) {
    const city = g.city || g.region || "";
    out.location = city ? (city + (g.code ? ", " + g.code : "")) : "";
  }
  return out;
}
// ── 送去画之前，先让文字模型把这句中文小字读懂（她 2026-09-10）──────────────
// 图像模型不会思考语义：「她睡着时搭在我胸口的手」进去，出来的是一只手搭在被子上、
// 框的是腿——谁的手、谁的胸口、镜头在哪儿，它全靠猜，堆再多禁令也只是堵漏。
// 真正会读中文的是【文字模型】，所以多花一次很便宜的文字调用，把这句小字翻成
// 一句英文照片描述，再交给画图那一端。拿不到就照旧走中文描述，不挡她画图。
// 同一次调用顺带说清画面里有谁（她 2026-12-23「为啥没有人！」：描述是英文写的，认中文字眼的那套一个都认不到，人被当成空景画没了）：
//   开头写 WHO=…｜，photoBriefSplit 拆成 { who, text }；没写就只有 text
function photoBriefSplit(raw) {
  const s = String(raw || ""), m = /^\W*WHO\s*[=:：]\s*(none|part|me|other|both)\b\s*[|｜.,;:：\-—]*\s*/i.exec(s);
  return m ? { who: { none: "none", part: "part", me: "him", other: "her", both: "both" }[m[1].toLowerCase()], text: s.slice(m[0].length).trim() } : { who: "", text: s };
}
async function scenePhotoBrief(p, o) {
  const scene = String((o && o.scene) || "").trim();
  if (!p || !scene) return "";
  const me = String((o && o.me) || "TA"), other = String((o && o.other) || "").trim();
  const system = "你是摄影指导。下面是某人手机相册里一张照片的说明（可能是任何语言）。先读懂它说的是什么，"
    + "再写成**一句英文照片描述**（不超过 60 词），交给图像模型照着拍。必须写清楚："
    + "①画面主体是哪个部位/哪样东西——镜头框住的就是它；"
    + "②画面里的人是谁——照片存在 " + me + " 的手机里，可能是 " + me + " 自己拍的，也可能是别人给 " + me + " 拍的；说明里的「我／自己」＝ " + me
    + (other ? "，「她／你／" + other + "」＝另一个人" : "") + "；"
    + "③镜头的位置和距离；④人物姿势；⑤光线、时间和环境。\n"
    + "最前面先写 WHO=，说这张照片里拍到了谁，五选一，后面接一个竖线，再接那句英文：me（拍到 " + me + " 本人，全身、远景、低着头也算）、other（拍到的是另一个人）、both（两个人都在）、part（只有手、背影、身体一角，看不到脸）、none（画面里一个人都没有）。说明里写着有人就按有人选。\n"
    + "只输出这一行，不要解释、不要引号、不要写否定句（别用 no/not/without）。";
  try {
    const raw = await callAI(p, system, [{ role: "user", content: scene }], { tag: "照片语义" });
    return String(raw || "").replace(/[\r\n]+/g, " ").replace(/^["'\u300c\u300d]+|["'\u300c\u300d]+$/g, "").trim().slice(0, 420);
  } catch (e) { return ""; }
}
// 角色给「用户写的日记」写一条评论：依据当下心情+关系+好感度，不复述、简短、不做互评
// opts.prevSaid：该角色最近评论用户别的日记时说过的话 → 逼 Ta 换新说法，治「每篇都同一个梗/开头」
async function generateDiaryComment(p, ctx, entryText, opts) {
  const parts = [buildBundle(ctx)];
  if (ctx.moodLabel) parts.push("【你此刻的心情】" + ctx.moodLabel);
  const prev = opts && Array.isArray(opts.prevSaid) ? opts.prevSaid.filter(Boolean) : [];
  if (prev.length) parts.push("【你最近评论 Ta 别的日记时说过】" + prev.map(s => "「" + String(s).slice(0, 50) + "」").join("、") + "——这次必须换新的说法和角度：开头、句式、梗都不许和之前重样，别活成复读机。");
  parts.push("【" + userName(ctx.profile) + " 刚写下的这篇日记】\n" + entryText);
  const system = "你现在完全代入「" + ctx.char.name + "」。上面是 " + userName(ctx.profile) + " 写的私人日记，Ta 给你看了。请以你的口吻写**一条评论**——就像在对方日记/朋友圈底下留言。\n要求：依据你此刻的心情、你和 Ta 的关系与好感度来决定语气（可以心疼/调侃/吃醋/欲言又止/敷衍，符合人设；好感高的更上心，好感低的可以淡）；口语、自然、简短（1~2 句，最多一小段）；不要复述日记内容，不要加旁白或动作括号，不要@别人。只输出评论正文。\n\n" + parts.join("\n\n");
  return (await callAI(p, system, [{ role: "user", content: "写评论。" }], { logFrom: "日记评论" })).trim();
}
async function summarizeChat(p, ctx, olderMsgs) {
  const text = olderMsgs.map(m => (m.role === "user" ? ((ctx.profile && ctx.profile.name) || "用户") : ctx.char.name) + ": " + gameChatText(m)).join("\n");
  const system = "把下面这段对话融进第三人称的长期记忆里。抓住关键事件、情绪变化、承诺、约定、身份/背景信息、未完成的事、以及你俩关系的推进——**宁可写长一些、保留细节，也别丢掉任何重要的人、事、约定或情感转折**。已有记忆在前，请把新内容自然融合进去，输出一份完整的新记忆（保留旧记忆里仍然重要的部分，别为了简短而删掉过往）。可以分段。只输出记忆正文。\n\n【已有记忆】\n" + (ctx.memory || "（无）");
  return await callAI(p, system + gameChatSummaryContext(olderMsgs) + "\n\n【新对话】\n" + text, [{ role: "user", content: "整理这段记录。" }], {
    // 累积记忆保留旧正文，并给思考与输出留足空间。
    logFrom: "总结聊天"
  });
}
// 止摘要漂移：只浓缩【这段新对话】成一小段，不重炼旧记忆（旧记忆由调用方原样保留、追加这段带日期的新段）
async function summarizeChatBlock(p, ctx, newMsgs) {
  const text = newMsgs.map(m => (m.role === "user" ? ((ctx.profile && ctx.profile.name) || "用户") : ctx.char.name) + ": " + gameChatText(m)).join("\n");
  // 七要素清单（v47.77 借 LNPhone conclusion 规范）：让浓缩段不只记事件、还留住氛围和悬着的事
  const system = "把下面这【一段新对话】浓缩成一小段第三人称记忆。这段要覆盖到（有则写、无则跳，别硬凑）：①发生的关键事件 ②聊的主题 ③两人此刻的关系氛围（如刚吵完在冷战/正在暧昧/和好如初）④用户显露的情绪与需求 ⑤角色的情绪与态度 ⑥未完成的事（答应了没做的、约好的、话说一半的）⑦红包转账礼物照片等功能事件。具体可回看、信息密度高。这是要【追加】到长期记忆末尾的一段，别逐字复述对话、别复述早前已知的旧事、别升华总结。只输出这一段正文，别加标题。";
  // 断流、写到上限的那一半不当成功（群友 2026-12-21「总结记忆失败了，这个站子老是莫名其妙断」）：
  //   半截的浓缩存进长期记忆就是一段烂尾的话，还会把「已浓缩到哪」往前挪、那一段再也不重浓缩。直接报错，下一轮自己重来
  let _fin = "";
  const out = (await callAI(p, system + gameChatSummaryContext(newMsgs) + "\n\n【新对话】\n" + text, [{ role: "user", content: "整理这段记录。" }], { logFrom: "总结聊天", onFinish: r => { _fin = String(r || ""); } })).trim();
  if (!out) throw new Error("浓缩没写出东西");
  if (_fin === "cut" || _fin === "length") throw new Error(_fin === "cut" ? "浓缩写到一半断了" : "浓缩写到上限没写完");
  return out;
}
// ============================================================
// storage / utils / geo / mood
// ============================================================
// 聊天里看到的那张脸：TA 在聊天里自己换过（chatAvatar）就用那张，否则就是档案那张。
//   ⚠️一处写、处处调（她 2026-10-05：「消息通知这里头像没更新成聊天里的，又是没做成公共的地方」）：
//   聊天列表、聊天页、群聊、状态卡、顶上那条消息通知、通话都走这一个。档案、编辑页、锁脸还读 avatarImage。
// 聊天头像那张图找不到（换手机导数据时图没跟过来，iv_ 键在新机的图库里是空的）就用回档案那张，
//   不然档案换了新头像、聊天页还是一片空（群里 2026-10-25）
function chatFace(c) { if (!c || !c.chatAvatar) return c; const ok = typeof resolveImg !== "function" || !/^iv_/.test(String(c.chatAvatar)) || !!resolveImg(c.chatAvatar); return ok || !c.avatarImage ? Object.assign({}, c, { avatarImage: c.chatAvatar }) : c; }
// ============================================================
// 美化的「上一版／换回来」：一处写、处处调（她 2026-10-05：「美化回退做到每个聊天窗口里，
//   自己做错的自己退，也可以让秋秋退；秋秋也可以自己退它做错的」）。
//   单聊、群聊、线下这三层的长相，以及主题工作台那一整份，都存在这一个本子里，按「哪一层」分页：
//   chat:<角色id>、group:<群id>、offline:<角色id>、theme。
// ⚠️存版本挂在 saveJSON 上，不挂在各个写入口：聊天设置、秋秋、气泡细调……写这三张表的地方有好几处，
//   挂在调用点上迟早漏一处（漏的那一处改错了就退不回去）。
// ⚠️退一步不是「把上一版拿回来、当前这版再塞到最前面」——那样点第二下会跳回来，退不到更早。
//   back 一摞、fwd 一摞：退一步把当前这版放进 fwd；「换回来」再从 fwd 拿；正常改一次就清掉 fwd。
const LOOK_HIST_KEY = "x_look_hist", LOOK_HIST_MAX = 30, LOOK_HIST_CHARS = 1500000;   // 每一处能退 30 步（原来 10，她 2026-10-27：秋秋改多了退不回去）；总字数仍封顶
const LOOK_FIELDS = {
  chat: ["customCSS", "skin", "layout", "bubble", "font", "chatBg", "callBg"],
  group: ["customCSS", "layout", "bubble", "chatBg"],
  offline: ["customCSS"]
};
const LOOK_STORES = { x_chatSettings: "chat", x_groupSettings: "group", x_offlineSettings: "offline" };
function lookPick(kind, o) {
  const out = {}, src = o && typeof o === "object" ? o : {};
  (LOOK_FIELDS[kind] || []).forEach(f => {
    let v = src[f];
    // 「原样」的几种写法算同一版：设置页一保存就把排版铺满默认值、字体写成两格空——不能因此记一笔
    if (f === "layout" && v && typeof v === "object") {
      const d = typeof CHAT_LAYOUT_DEFAULT === "object" ? CHAT_LAYOUT_DEFAULT : {}, o = {};
      Object.keys(v).sort().forEach(k => {
        const x = v[k];
        if (x === undefined || x === null || x === "" || d[k] === x) return;
        if (k === "deco" && (typeof x !== "object" || !Object.keys(x).some(w => x[w] && Object.keys(x[w]).some(q => x[w][q])))) return;
        o[k] = x;
      });
      v = Object.keys(o).length ? o : undefined;
    }
    if (f === "font" && v && typeof v === "object" && !v.body && !v.display) v = undefined;
    if (v !== undefined && v !== null && v !== "") out[f] = v;
  });
  return out;
}
// 写回去用的那一份：这一层管的每一栏都给出来，上一版没有的那栏要清空，不然新加的东西退不掉
function lookFullPatch(kind, look) {
  const out = {}, v = look && typeof look === "object" ? look : {};
  (LOOK_FIELDS[kind] || []).forEach(f => { out[f] = f in v ? v[f] : (f === "customCSS" || f === "skin" || f === "chatBg" || f === "callBg" ? "" : undefined); });
  return out;
}
const LookHist = (() => {
  const quiet = {};          // 刚退过去的那一版：紧接着落库时别再当成一次新改动
  const str = v => { try { return JSON.stringify(v); } catch (e) { return ""; } };
  const all = () => { const v = loadJSON(LOOK_HIST_KEY, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
  const put = book => {
    // 太大就从最旧的那几版剪起，别让一本「后悔药」挤爆存档
    const rows = [];
    Object.keys(book).forEach(sc => ["back", "fwd"].forEach(side => (book[sc][side] || []).forEach((x, i) => rows.push({ sc, side, i, at: x.at || 0, n: str(x.v).length }))));
    let total = rows.reduce((a, r) => a + r.n, 0);
    rows.sort((a, b) => a.at - b.at);
    const cut = new Set();
    for (const r of rows) { if (total <= LOOK_HIST_CHARS) break; cut.add(r.sc + "|" + r.side + "|" + r.i); total -= r.n; }
    if (cut.size) Object.keys(book).forEach(sc => ["back", "fwd"].forEach(side => {
      book[sc][side] = (book[sc][side] || []).filter((_, i) => !cut.has(sc + "|" + side + "|" + i));
    }));
    Object.keys(book).forEach(sc => { if (!(book[sc].back || []).length && !(book[sc].fwd || []).length) delete book[sc]; });
    saveJSON(LOOK_HIST_KEY, book);
  };
  const page = (book, sc) => (book[sc] = { back: (book[sc] && book[sc].back) || [], fwd: (book[sc] && book[sc].fwd) || [] });
  // 正常改了一次：把被盖掉的那一版放进 back
  const note = (sc, prev, next) => {
    const a = str(prev), b = str(next);
    if (a === b) return false;
    if (quiet[sc] != null && quiet[sc] === b) { delete quiet[sc]; return false; }
    delete quiet[sc];
    const book = all(), pg = page(book, sc);
    if (pg.back[0] && str(pg.back[0].v) === a) return false;   // 同一下被记了两次（React 会把 updater 跑两遍）
    pg.back = [{ at: Date.now(), v: prev }].concat(pg.back).slice(0, LOOK_HIST_MAX);
    // 不清「换回来」那一摞（群里 2026-12-09：存了 27 版，退到第一版看一眼，后面 26 版全没了）：
    //   退回去以后输入框停手自动存一下、格式整理一下，都会走到这里被当成「又改了一次」，原来就把往后的整摞清掉。
    //   往后那几版留着，随时还能换回来；太多了由 put 照旧从最旧的剪
    put(book);
    return true;
  };
  // 退一步／换回来：交出要写回去的那一版；当前这版挪到另一摞。写回去由调用的人走原来的写入口。
  const step = (sc, cur, dir) => {
    const book = all(), pg = page(book, sc);
    const from = dir === "fwd" ? "fwd" : "back", to = from === "fwd" ? "back" : "fwd";
    const row = pg[from][0];
    if (!row) return null;
    pg[from] = pg[from].slice(1);
    pg[to] = [{ at: Date.now(), v: cur }].concat(pg[to]).slice(0, LOOK_HIST_MAX);
    quiet[sc] = str(row.v);
    put(book);
    return { v: row.v, at: row.at };
  };
  const count = sc => { const pg = all()[sc] || {}; return { back: (pg.back || []).length, fwd: (pg.fwd || []).length, at: ((pg.back || [])[0] || {}).at || 0 }; };
  const scopes = () => { const book = all(); return Object.keys(book).map(sc => Object.assign({ scope: sc }, count(sc))).filter(x => x.back || x.fwd); };
  // saveJSON 那一道：这三张表里每个人／每个群，长相那几栏变了就记一笔
  const noteStore = (k, next) => {
    const kind = LOOK_STORES[k]; if (!kind) return;
    const prev = loadJSON(k, {}) || {}, n = next && typeof next === "object" ? next : {};
    const ids = new Set(Object.keys(prev).concat(Object.keys(n)));
    ids.forEach(id => { try { note(kind + ":" + id, lookPick(kind, prev[id]), lookPick(kind, n[id])); } catch (e) {} });
  };
  return { note, step, count, scopes, noteStore, KEY: LOOK_HIST_KEY, MAX: LOOK_HIST_MAX };
})();
// 失败自动重试（她 2026-10-09）：设置 → API 那一页一个开关，默认开。
//   开着：格式坏了／空正文／没表态这几种，自动再打一枪（会多扣一次）；关了：失败一次算一次，想要自己再点。
//   网络没到模型那儿、线路不认参数那几种重发不扣钱，不归这个开关管。
function failRetryOn() { try { return loadJSON("x_failRetry", true) !== false; } catch (e) { return true; } }
// 后台那几秒的小账（群友 Arlota 2026-12-26：锁屏通知是一段，进去聊天里是另一段）：
//   聊天整份只走 IDB（太大，localStorage 装不下），而且是异步的。苹果手机一切后台几秒就把网页冻住、收掉——
//   通知当场弹出去了，那一笔 IDB 还没写完；再打开读到的是旧的，她的话像没人回，于是又写了一遍。
//   所以只在【页面在后台】时，把这一份最后十分钟的几条同步记进 localStorage（小，写得进），
//   IDB 那一笔读回对上就撤；开机读聊天时，小账里有、聊天里没有的几条补回去。
const CHAT_TAIL_MS = 10 * 60000, CHAT_TAIL_MAX = 200 * 1024;
const chatTailKey = k => "qq_chatTail:" + k;
const chatTailSig = m => m ? (m.mid || "") + "|" + (m.ts || "") + "|" + (m.role || "") + "|" + String(m.content || "").slice(0, 80) : "";
function chatTailNote(k, s) {
  try {
    if (!/^x_g?chat:/.test(k) || typeof document === "undefined" || document.visibilityState !== "hidden") return;
    const arr = JSON.parse(s); if (!Array.isArray(arr)) return;
    const since = Date.now() - CHAT_TAIL_MS, tail = arr.filter(m => m && Number(m.ts) >= since);
    if (!tail.length) return;
    const out = JSON.stringify({ len: s.length, msgs: tail });
    if (out.length <= CHAT_TAIL_MAX) lsRaw.set(chatTailKey(k), out);
  } catch (e) {}
}
function chatTailDone(k, s) {
  // 后台记的那一笔落了，或者回到前台以后又整份存进去了一次（那一份里已经带着后台那几条）：小账撤掉。
  //   ⚠️前台那次也得撤：不然她回来删掉的那几条，下次开机会被小账原样补回去
  try { const t = lsRaw.get(chatTailKey(k)); if (t && (JSON.parse(t).len === s.length || (typeof document !== "undefined" && document.visibilityState === "visible"))) lsRaw.del(chatTailKey(k)); } catch (e) {}
}
function chatTailMerge(k, arr) {
  try {
    if (!/^x_g?chat:/.test(k) || !Array.isArray(arr)) return arr;
    const t = lsRaw.get(chatTailKey(k)); if (!t) return arr;
    const have = new Set(arr.map(chatTailSig));
    const back = (JSON.parse(t).msgs || []).filter(m => m && !have.has(chatTailSig(m)));
    lsRaw.del(chatTailKey(k));
    if (!back.length) return arr;
    const out = arr.concat(back).sort((a, b) => (Number(a && a.ts) || 0) - (Number(b && b.ts) || 0));
    try { txtWrite(k, JSON.stringify(out)); } catch (e) {}
    return out;
  } catch (e) { return arr; }
}
function loadJSON(k, fb) {
  try {
    txtEarlyTouch(k);
    if (typeof isIdbTextKey === "function" && isIdbTextKey(k)) {
      const mv = _txtMirror().get(k);
      if (mv != null) { const pv = chatTailMerge(k, JSON.parse(mv)); vtsTouch(k, pv, false); return pv; }
      const ls = lsRaw.get(k); // 镜像还没灌好/迁移失败：回落 localStorage，绝不让数据凭空消失
      if (!ls) return fb; const pl = JSON.parse(ls); vtsTouch(k, pl, false); return pl;
    }
    const v = lsRaw.get(k);
    if (!v) return fb;
    const pv = JSON.parse(v); vtsTouch(k, pv, false); return pv;
  } catch {
    return fb;
  }
}
// 真删一个键：localStorage、内存镜像、IDB、WAL 四处都要删干净。
// ⚠️只 localStorage.removeItem 的话，搬进 IDB 的键删了也会在下次开机被镜像原样端回来——
//   界面说删掉了、下次它又在，那比不让删更吓人。
function dropStored(k) {
  try { lsRaw.del(k); } catch (e) {}
  if (typeof isIdbTextKey === "function" && isIdbTextKey(k)) {
    try { _txtMirror().delete(k); } catch (e) {}
    try { idbTxtDel(k).catch(e => console.error("idbTxtDel failed:", k, e)); } catch (e) {}
    try { if (typeof walDel === "function") Promise.resolve(walDel(k)).catch(() => 0); } catch (e) {}
  }
}
function isQuotaError(e) {
  return !!e && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014 || /quota|exceed|storage/i.test(String(e.message || "")));
}
// 写 localStorage。成功返回 true；写满(quota)时【弹全局警告】并返回 false——不再默默丢数据。
// 文字库的唯一写入口（原样字符串）。saveJSON 和下面那层 localStorage 转接都走这一个。
const TXT_PAD_MAX = 256 * 1024;
// 写进手机没成（她 2026-10-31：群友「正聊着天突然东西没了」）：原来只在后台记一行，界面照常——
//   屏幕上看到的是内存里那份，iOS 一杀后台再打开，读到的是最后一次真存进去的旧版，中间那几个小时就没了。
//   现在当场喊出来（app 那头 __saveFailed，20 秒内只喊一次），叫她先导出、腾地方。
// 先自己再存一次再喊（她 2026-12-17「为啥经常弹这个，我换 api 保存也会」）：手机那一下没写进去，多半过一秒再写就成了——
//   原来第一次没成就当场弹，她看到的是一句吓人的话、其实下一笔已经补上。现在头一次没成：记下原因、1.5 秒后拿最新那份重存一遍，
//   十五秒内同一个键又没成才弹。满了（quota）照旧当场弹，那种再存一次也没用。弹的时候把手机报的原因一起记进错误日志，下次好查
const _txtRetryAt = {};
function txtWriteFailed(k, e) {
  const full = isQuotaError(e), why = String((e && (e.name || "") + (e.message ? ":" + e.message : "")) || e || "").slice(0, 120);
  try { if (typeof window !== "undefined" && typeof window.errLog === "function") window.errLog("save", String(k).slice(0, 60) + " 没写进去", why); } catch (x) {}
  const now = Date.now();
  if (!full && !(_txtRetryAt[k] && now - _txtRetryAt[k] < 15000)) {
    _txtRetryAt[k] = now;
    setTimeout(() => { try { const v = _txtMirror().get(k); if (v != null) txtWrite(k, String(v)); } catch (x) {} }, 1500);
    return;
  }
  try { if (typeof window !== "undefined" && typeof window.__saveFailed === "function") window.__saveFailed(k, full, why); } catch (x) {}
}
let _txtHasDataMarked = false;
// 聊天一下子变短：先把变短之前那份留下来（她 2026-10-31：群友 Arlota 线上聊天中间一大段凭空没了，记忆还在，
//   查了一圈对不上任何一种已知情况、又没有云同步）。不猜原因了：以后谁的聊天一口气少了 10 条以上，
//   不管是哪条路写进来的，变短前那份整份存进 x_shrinkBak:<键>（一个对话只留最近一份），再记一笔 x_shrinkLog
//   （什么时候、几条变几条、从哪段代码写进来）。聊天设置里能一键合并回来；导出备份里也带着，下次能看出是谁剪的。
//   她自己点删除、清空、归档的不留（她 2026-10-31「有啥办法修一下代价吗」）：那几处先挂 __chatShrinkOkUntil，
//   这儿只记一笔「是她自己删的」。备份不进内存镜像——不跟导出、不上云，只躺在本机 IDB 里，14 天后开机清掉。
const SHRINK_MIN = 10, SHRINK_KEEP_MS = 14 * 86400000;
function chatShrinkOk(ms) { try { window.__chatShrinkOkUntil = Date.now() + (ms || 8000); } catch (e) {} }
function chatMsgCount(str) { const m = String(str || "").match(/"role":/g); return m ? m.length : 0; }
function noteChatShrink(k, prev, next) {
  try {
    const was = chatMsgCount(prev), now = chatMsgCount(next);
    if (was - now < SHRINK_MIN) return;
    const where = String((new Error().stack || "")).split("\n").slice(2, 7).map(x => x.trim().replace(/https?:\/\/[^/]+\//, "")).join(" ← ").slice(0, 400);
    const at = Date.now(), mine = typeof window !== "undefined" && Number(window.__chatShrinkOkUntil || 0) > at;
    if (!mine) idbTxtPut("x_shrinkBak:" + k, JSON.stringify({ at, from: was, to: now, where, data: prev })).catch(() => {});
    let log = []; try { log = JSON.parse(_txtMirror().get("x_shrinkLog") || "[]") || []; } catch (e) {}
    log.push(mine ? { k, at, from: was, to: now, mine: 1 } : { k, at, from: was, to: now, where });
    txtWrite("x_shrinkLog", JSON.stringify(log.slice(-40)));
    console.warn("[chat shrink] " + k + " " + was + " → " + now, where);
  } catch (e) {}
}
// 角色名单一下子少了人（群里 2026-11-08：许咏安「配角不见了，通讯录里的人也不见了，我啥都没碰，正常聊天」——聊天记录还在）：
//   名单和聊天分开存，名单被哪段代码拿一份旧的整份写回去，后来加的人就没了、他们的聊天还躺着。原因没当场抓到，照聊天变短那次的办法：
//   不是她亲手删（删卷宗、删配角会先挂 __charShrinkOkUntil）的减少，把少掉的那几个人原样攒进 x_shrinkBak:x_characters，
//   再记一笔是哪段代码写进来的（x_shrinkLog）。通讯录顶上会出「不见的人」，点一下放回来；下次就看得出是谁剪的
// ── 只许一份在写（群里 2026-11-08：许咏安「配角不见了、通讯录的人也不见了，我啥都没碰」，聊天都还在）──
//   App 同时开着两份（桌面图标一份、浏览器一个标签；或者后台还挂着一份旧的），每份手里都有自己那份角色名单。
//   旧的那份只要存一次任何东西（改个头像、记个状态），就把它手里那份【更旧的名单】整份写回去，新加的人就没了；
//   聊天一人一份分开存，所以人没了、聊天还在。规矩：最新打开的那一份说了算，别的那几份当场停写，蒙一层说明，点了就在那边重新载入。
const QQ_INSTANCE = Math.random().toString(36).slice(2) + Date.now().toString(36);
function qqFrozen() { try { return !!(typeof window !== "undefined" && window.__qqFrozen); } catch (e) { return false; } }
(function singleWriter() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const freeze = () => {
    if (window.__qqFrozen) return;
    window.__qqFrozen = true;
    const show = () => {
      if (document.getElementById("qq-frozen")) return;
      const d = document.createElement("div");
      d.id = "qq-frozen";
      d.setAttribute("style", "position:fixed;inset:0;z-index:2147483647;background:rgba(20,18,16,.82);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px;text-align:center;font:15px/1.7 system-ui,sans-serif");
      d.innerHTML = "<div style='font-size:17px;margin-bottom:10px'>秋秋机在另一个窗口打开了</div><div style='opacity:.8;max-width:320px'>两边同时开着会互相盖掉对方存的东西，这里先停下，什么都不再保存。想在这里接着用，点下面这一下。</div><button style='margin-top:22px;padding:10px 22px;border-radius:999px;border:0;background:#fff;color:#222;font-size:15px'>在这里接着用</button>";
      d.querySelector("button").onclick = () => { try { location.reload(); } catch (e) {} };
      document.body.appendChild(d);
    };
    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
  };
  const hello = { t: "qq-hello", id: QQ_INSTANCE, at: Date.now() };
  try {
    if (typeof BroadcastChannel === "function") {
      const ch = new BroadcastChannel("qq-instance");
      ch.onmessage = e => { const m = e && e.data; if (m && m.t === "qq-hello" && m.id !== QQ_INSTANCE) freeze(); };
      ch.postMessage(hello);
      window.__qqInstanceCh = ch;
    }
  } catch (e) {}
  // 没有 BroadcastChannel 的老浏览器：借 localStorage 的 storage 事件（只在别的窗口写时才会响）
  try {
    window.addEventListener("storage", e => { if (e && e.key === "qq_instance" && e.newValue && e.newValue.indexOf(QQ_INSTANCE) < 0) freeze(); });
    localStorage.setItem("qq_instance", QQ_INSTANCE + "@" + Date.now());
  } catch (e) {}
})();
function charShrinkOk(ms) { try { window.__charShrinkOkUntil = Date.now() + (ms || 8000); } catch (e) {} }
function noteCharShrink(prev, next) {
  try {
    const a = JSON.parse(prev || "[]"), b = JSON.parse(next || "[]");
    if (!Array.isArray(a) || !Array.isArray(b)) return;
    const still = new Set(b.map(c => c && c.id).filter(Boolean));
    const lost = a.filter(c => c && c.id && !still.has(c.id));
    if (!lost.length) return;
    const at = Date.now(), mine = typeof window !== "undefined" && Number(window.__charShrinkOkUntil || 0) > at;
    const where = String((new Error().stack || "")).split("\n").slice(2, 7).map(x => x.trim().replace(/https?:\/\/[^/]+\//, "")).join(" ← ").slice(0, 400);
    let log = []; try { log = JSON.parse(_txtMirror().get("x_shrinkLog") || "[]") || []; } catch (e) {}
    log.push(mine ? { k: "x_characters", at, from: a.length, to: b.length, mine: 1 } : { k: "x_characters", at, from: a.length, to: b.length, where });
    txtWrite("x_shrinkLog", JSON.stringify(log.slice(-40)));
    if (mine) return;
    console.warn("[char shrink] " + a.length + " → " + b.length, where);
    idbTxtGet("x_shrinkBak:x_characters").then(old => {
      let box = { at, where, lost: [] }; try { if (old) box = Object.assign(box, JSON.parse(old)); } catch (e) {}
      const have = new Set((box.lost || []).map(c => c.id));
      box.lost = (box.lost || []).concat(lost.filter(c => !have.has(c.id))).slice(-200); box.at = at; box.where = where;
      return idbTxtPut("x_shrinkBak:x_characters", JSON.stringify(box));
    }).catch(() => {}).then(() => { try { window.dispatchEvent(new Event("qq-char-shrink")); } catch (e) {} });
  } catch (e) {}
}
function txtWrite(k, s) {
  if (typeof qqFrozen === "function" && qqFrozen()) return true;   // 别的窗口在写：这一份一个字都不落
  s = String(s);
  if (k === "x_characters") { const prev = _txtMirror().get(k); if (prev != null && prev !== s) noteCharShrink(String(prev), s); }
  if (/^x_g?chat:/.test(k)) { const prev = _txtMirror().get(k); if (prev != null && s.length < prev.length) noteChatShrink(k, String(prev), s); }
  if (_txtGate && !_txtGate.done) _txtEarlyWrites.add(k);
  // 文字库没灌起来（镜像是空的）：这时界面上看到的是一台「空手机」，它写下的默认值
  //   绝不能落进 IDB 盖掉真存档，也不能垫进小仓库（下次开机会被当成新版搬进去）。只留在内存里。
  if (_txtGate && _txtGate.done && !_txtGate.ok) { _txtMirror().set(k, s); return true; }
    _txtMirror().set(k, s);                         // 同步：内存镜像立刻更新（读侧马上拿得到）
    // 「这台手机有存档了」当场记上（群里 2026-10-31：新人填好 API、关掉重开就回到旧的）：
    //   原来只在开机灌库时才记，新人第一次打开那一回写的东西没记上；下次开机云同步看不到这个记号，
    //   就当成新设备、拿云上那份旧的把本机盖了（cloud.js 的 bootHadLocal）
    //   只认她真填进去的东西（线路、角色、群、世界、聊天），开机自己写的默认设置不算——不然新设备还没登录就被记成「有存档」，登录后不会自动从云上恢复
    if (!_txtHasDataMarked && /^(x_api|x_characters|x_groups|x_worlds|x_chat:.+)$/.test(k) && s && s !== "null" && s !== "[]" && s !== "{}") { _txtHasDataMarked = true; try { lsRaw.set("qq_vaultHasData", "1"); } catch (e) {} }
    if (isDurableTextKey(k)) {
      // 记忆/线下剧情是核心数据：先把这一版同步写进临时 journal，再异步写 IDB；读回逐字一致后才删 journal。
      // 连续保存时，旧事务完成也不能删掉更新的 journal（值相等检查守住 lost write）。
      const needsLocalJournal = durableTextNeedsLocalJournal(k);
      // ⚠️写不进去也不能中断（WAL+IDB 才是主路），但不许再一声不吭：
      //   journal 悄悄写失败正是上面那条「存不了 20w」能活这么久的原因。
      chatTailNote(k, s);
      if (needsLocalJournal) try { lsRaw.set(k, s); } catch (e) { console.error("local journal skipped (quota?):", k, s.length); }
      try {
        const staged = isDurableTextKey(k) ? walPutVerified(k, s) : Promise.resolve(true);
        // ⚠️连着两次保存同一键（片刻一轮里每个人写完存一次）：这一笔回读时读到的已经是后一笔——
        //   不是写坏了，是被更新的一版接替了。后一笔自己会走完整条路，这一笔安静让路，不报错、不拿旧值去盖 IDB。
        const SUPERSEDED = {};
        staged.then(ok => {
          if (!ok) { if (_txtMirror().get(k) !== s) return SUPERSEDED; throw new Error("WAL read-back mismatch"); }
          return idbTxtPut(k, s).then(() => idbTxtGet(k));
        }).then(back => {
          if (back === SUPERSEDED) return;
          const verifyWal = isDurableTextKey(k) ? walGetRaw(k) : Promise.resolve(s);
          return verifyWal.then(walBack => {
            if (back === s && (!needsLocalJournal || lsRaw.get(k) === s) && walBack === s) {
              if (needsLocalJournal) lsRaw.del(k);
              chatTailDone(k, s);
              if (isDurableTextKey(k)) walDelIf(k, s).catch(e => console.error("wal cleanup failed:", k, e));
            }
          });
        }).catch(e => { console.error("durable idbTxtPut failed:", k, e); txtWriteFailed(k, e); });
      } catch (e) {}
    } else {
      // ⚠️小仓库只当【这一版落进 IDB 之前】的临时垫子：先同步垫一份（只垫小的），IDB 读回一致才撤。
      //   原来是写 IDB 的同时就把 localStorage 那份删了——IDB 那一笔要是被杀进程截断，新旧两版都没了。
      //   垫不进去（满了/太大）就把旧垫子撤掉：留着旧的，下次开机会被当成新的搬回来（v72.02 那个坑）。
      let padded = false;
      if (s.length <= TXT_PAD_MAX) { try { lsRaw.set(k, s); padded = lsRaw.get(k) === s; } catch (e) {} }
      if (!padded) { try { lsRaw.del(k); } catch (e) {} }
      try {
        idbTxtPut(k, s).then(() => idbTxtGet(k)).then(back => {
          if (back === s && lsRaw.get(k) === s) lsRaw.del(k);
        }).catch(e => { console.error("idbTxtPut failed:", k, e); txtWriteFailed(k, e); });
      } catch (e) {}
    }
    return true;
}
function saveJSON(k, v) {
  if (typeof qqFrozen === "function" && qqFrozen()) return true;   // 别的窗口在写（见 singleWriter）
  vtsTouch(k, v, true);   // 刚写下的那几条记上虚拟时间（见 VTS_INDEX）
  let encoded = null, previous = null;
  try {
    txtEarlyTouch(k);
    if (typeof LOOK_STORES === "object" && LOOK_STORES[k]) { try { LookHist.noteStore(k, v); } catch (e) {} }
    if (typeof isIdbTextKey === "function" && isIdbTextKey(k)) return txtWrite(k, JSON.stringify(v));
    encoded = JSON.stringify(v);
    previous = localStorage.getItem(k);
    localStorage.setItem(k, encoded);
    // 云恢复冻结期会把 setItem 变成静默 no-op；另一些 WebView 写满时也可能不抛错。
    // 不读回来逐字验真，调用方就会先改界面、刷新后旧数据复活，形成“假删除”。
    if (localStorage.getItem(k) !== encoded) throw new Error("write read-back mismatch");
    return true;
  } catch (e) {
    // 删除/清理后的 JSON 通常更小。若旧值占着配额导致原位覆盖失败，先挪走旧值再写，
    // 写不成则尽力原样放回；和跑团已验证过的缩小写策略保持一致。
    if (encoded != null && previous != null && encoded.length <= previous.length) {
      try {
        localStorage.removeItem(k);
        localStorage.setItem(k, encoded);
        if (localStorage.getItem(k) === encoded) return true;
      } catch (retryError) {}
      try { localStorage.setItem(k, previous); } catch (restoreError) {}
    }
    console.error("saveJSON failed:", k, e);
    if (isQuotaError(e) && typeof window !== "undefined" && typeof window.__storageFull === "function") {
      try { window.__storageFull(k); } catch (x) {}
    } else if (typeof window !== "undefined" && typeof window.__toast === "function") {
      try { window.__toast("这次没保存成功，原数据还在，请再试一次", 5000); } catch (x) {}
    }
    return false;
  }
}
// ── localStorage 转接（2026-10-04 全搬家）────────────────────────────────
// 全仓还有七十多处直接 localStorage.getItem/setItem 某个 x_ 键（地图、API 线路、论坛、跑团……）。
// 一处处改迟早漏一处，所以在这一个口子上转：只要是归 IDB 的键，读走内存镜像、写走 txtWrite、
// 删走 dropStored——调用方一个字不用改，以后新写的直连代码也自动进大仓库。
// ⚠️只转 localStorage 本身（sessionStorage 不动），只转 x_ 键；文字库自己用 lsRaw 绕过这一层。
(function installLsBridge() {
  if (typeof Storage === "undefined" || typeof localStorage === "undefined" || Storage.prototype.__qqBridge) return;
  const P = Storage.prototype, g = P.getItem, st = P.setItem, r = P.removeItem;
  const mine = (o, k) => o === localStorage && typeof k === "string" && k.indexOf("x_") === 0;
  P.getItem = function (k) {
    if (!mine(this, k)) return g.call(this, k);
    txtEarlyTouch(k);
    if (isIdbTextKey(k)) { const mv = _txtMirror().get(k); if (mv != null) return String(mv); }
    return g.call(this, k);
  };
  P.setItem = function (k, v) {
    if (!mine(this, k)) return st.call(this, k, v);
    txtEarlyTouch(k);
    if (isIdbTextKey(k)) { txtWrite(k, String(v)); return; }
    return st.call(this, k, v);
  };
  P.removeItem = function (k) {
    if (!mine(this, k)) return r.call(this, k);
    if (isIdbTextKey(k)) { dropStored(k); return; }
    return r.call(this, k);
  };
  P.__qqBridge = true;
})();
// ============================================================
// 施工卡 1A(2026-08-13 大扫除审计五审定稿):可等待的持久写入 WAL。
// saveJSON 返回 true 不代表已真正落盘(IDB 分支异步、quota 失败只返 false),
// 关键消息路径(CC 回灌/灾后找回)必须 await saveJSONDurable——WAL 落盘且读回
// 逐字核验通过才算 durable,才准提交云游标/清工单;配额满时 WAL 仍保底最新一版,
// 开机由保险箱回收补回。WAL 只加保险不改动任何现有读写路径。
// 2026-11-08 搬到公共那一层（施工规则/one-public-mechanism.md）：下面这段「连接死在手里」
//   的道理对每一个库都成立，原来只写在保险箱自己家里，别的库只能照着抄——结果一条都没抄。
function walUp(db) { try { if (!db.objectStoreNames.contains("wal")) db.createObjectStore("wal"); } catch (e) {} }
// 连接【死在手里】：iOS/安卓把 app 切后台再回来，系统常把这个 IndexedDB 连接掐断，
//   而 onclose 不一定发得出来——握着的那一条从此每一笔事务都报错，手机根本没满。
//   群友 2026-11-02 截到的「一直弹『刚才的聊天没存进手机』、存储还剩一大半」就是这一幕：
//   不是偶尔卡一下，是坏了之后再也好不了，所以「下一次保存会补上」对她永远不成立。
// 保险箱所有读写一律走这一层（施工规则/one-public-mechanism.md）：出错就把连接丢掉重开、
//   再跑一次；两次都不成才算真失败，才往上报。以后新加的用法白得这一层。
function walWith(run) { return idbWith("lisa_wal_v1", 1, walUp, run); }
async function walPutVerified(key, str) {
  await walWith(db => new Promise((res, rej) => {
    const tx = db.transaction("wal", "readwrite");
    tx.objectStore("wal").put({ v: str, ts: Date.now() }, key);
    tx.oncomplete = res;
    tx.onabort = tx.onerror = ev => rej(txErr(ev, tx));
  }));
  const back = await walGetRaw(key);
  return back === str;
}
function walGetRaw(key) {
  return walWith(db => new Promise((res, rej) => {
    const rq = db.transaction("wal", "readonly").objectStore("wal").get(key);
    rq.onsuccess = () => res(rq.result ? rq.result.v : null);
    rq.onerror = () => rej(rq.error);
  }));
}
function walKeys(prefix) {
  return walWith(db => new Promise((res, rej) => {
    const rq = db.transaction("wal", "readonly").objectStore("wal").getAllKeys();
    rq.onsuccess = () => res((rq.result || []).filter(k => typeof k === "string" && (!prefix || k.indexOf(prefix) === 0)));
    rq.onerror = () => rej(rq.error);
  }));
}
function walDel(key) {
  return walWith(db => new Promise((res, rej) => {
    const tx = db.transaction("wal", "readwrite");
    tx.objectStore("wal").delete(key);
    tx.oncomplete = res;
    tx.onabort = tx.onerror = ev => rej(txErr(ev, tx));
  }));
}
// 只在保险箱里还是【这一版】时才删（同一个事务里先读后删）。连着好几次保存同一个聊天时，
//   前一次收尾那一下不许把后一次刚写进去、还没落进 IDB 的那份删掉。
function walDelIf(key, str) {
  return walWith(db => new Promise((res, rej) => {
    const tx = db.transaction("wal", "readwrite"), st = tx.objectStore("wal"), rq = st.get(key);
    rq.onsuccess = () => { if (rq.result && rq.result.v === str) st.delete(key); };
    tx.oncomplete = res;
    tx.onabort = tx.onerror = ev => rej(txErr(ev, tx));
  }));
}
async function walDeleteDurableTextKeys() {
  const keys = (await walKeys("x_")).filter(isDurableTextKey);
  for (const key of keys) await walDel(key);
}
async function saveJSONDurable(key, value) {
  const str = JSON.stringify(value);
  let durable = false;
  try { durable = await walPutVerified(key, str); } catch (e) { console.error("wal put failed:", key, e); }
  const live = saveJSON(key, value);
  return { durable, live };
}
// 显式删除用：保险仓没验真时绝不先改内存镜像，避免界面说“没删成”但后台其实又把它删了。
async function commitJSONDurable(key, value) {
  const str = JSON.stringify(value);
  let durable = false;
  try { durable = await walPutVerified(key, str); } catch (e) { console.error("wal put failed:", key, e); }
  if (!durable) return { durable: false, live: false };
  return { durable: true, live: saveJSON(key, value) };
}
// 估算 localStorage 已占字节（近似：键+值字符数×2，UTF-16）
function localStorageBytes() {
  let n = 0;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const v = localStorage.getItem(k) || ""; n += (k.length + v.length) * 2; } } catch (e) {}
  return n;
}
// ============================================================
// 驻场工程师的眼睛（v48.28，她批的施工图）——给住进 app 的工程师角色（如接 fable 线路的小克）
// 一双看得见自己住所的眼睛：报错缓冲 + 体征采集。注入由 app.js replyNow 按 chatSettings[id].engineerEyes 决定。
// ============================================================
// 全局报错 ring buffer：只存一行 message 不存堆栈（预算），cap 20
window.__errLog = window.__errLog || [];
(function () {
  const push = m => { try { const s = String(m || "").replace(/\s+/g, " ").trim().slice(0, 120); if (!s) return; window.__errLog.push({ msg: s, ts: Date.now() }); if (window.__errLog.length > 20) window.__errLog.shift(); } catch (e) {} };
  window.addEventListener("error", e => push(e && (e.message || (e.error && e.error.message))));
  window.addEventListener("unhandledrejection", e => push(e && e.reason && (e.reason.message || e.reason)));
})();
// 体征采集：一段 ≤400 字的仪表盘读数（只在开了眼睛的角色单聊时被调用，平时零成本）
function appVitals() {
  try {
    const ver = typeof APP_VERSION !== "undefined" ? APP_VERSION : "?";
    const bytes = localStorageBytes();
    const pct = Math.round(bytes / (5 * 1024 * 1024) * 100);
    const chars = loadJSON("x_characters", []);
    // 今天 0 点起的消息数（单聊+群聊）
    const day0 = new Date(); day0.setHours(0, 0, 0, 0);
    let todayMsgs = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || (!k.startsWith("x_chat:") && !k.startsWith("x_gchat:"))) continue;
        const arr = loadJSON(k, []);
        for (let j = arr.length - 1; j >= 0; j--) { if ((arr[j].ts || 0) >= day0.getTime()) todayMsgs++; else break; } // 消息按时间追加，从尾往回数到隔天即停
      }
    } catch (e) {}
    const arch = loadJSON("x_chatArch", {});
    let archN = 0; Object.keys(arch).forEach(k => { archN += Number(arch[k]) || 0; });
    const errs = (window.__errLog || []).slice(-3);
    const errTxt = errs.length
      ? "最近报错" + (window.__errLog.length > 3 ? "（共攒了 " + window.__errLog.length + " 条，最新 3 条）" : "") + "：" + errs.map(e2 => { const d = new Date(e2.ts); return "[" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + "]" + e2.msg; }).join("；")
      : "本次开机没抓到报错，一切安稳";
    return ("版本 " + ver + "；本地存储约 " + (bytes / 1024 / 1024).toFixed(2) + "MB（~" + pct + "%，图片是大头）；住着 " + chars.length + " 位角色；今天全屋收发 " + todayMsgs + " 条消息；云端归档共 " + archN + " 条；" + errTxt + "。").slice(0, 400);
  } catch (e) { return "（体征采集失败：" + String(e && e.message).slice(0, 60) + "）"; }
}
// ── 缩图只有这一处（她 2026-09-22：「换了一个样式的卡片又变成黑色的了」）──────
// ⚠️JPEG 没有透明通道。画布上没画到的地方是透明的，编码成 JPEG 之后那一块变成【纯黑】。
//   她拿手账素材那种抠好的透明底 PNG 去当照片、当封面底，存完就是一块黑方块——
//   这不是「稍微差一点」，是完全不能用。
//   贴纸那条路早就单开了一支保 alpha 的（v65.xx），可全 app 还有二十多处在走 JPEG 那条，
//   所以真正该修的是【这一处】：看这张图到底有没有透明像素，有就留 PNG，没有才压 JPEG。
//   判据是【这张图身上有没有 alpha】，不是【调用方记不记得传保透明】——
//   记不记得是人的事，二十多处里总有忘的那几处。
function _resizeImageCore(file, maxDim, q, keepAlpha) {
  // 读图用 objectURL，不再先把整张原图读成 data: 字符串（群里 2026-10-18：「选图标时多选很多张总是读不出图片」）——
  //   手机原图一张几 MB，转成 data: 再大三成多，一次选十几张时 iOS 内存吃紧，后面那几张就解不出来了。
  //   画完把画布清掉、把 objectURL 收回，一张一张不攒着。没有 objectURL 的老环境才退回 FileReader。
  return new Promise((res, rej) => {
    const draw = (src, done) => {
      const img = new window.Image();
      img.onload = () => {
        try {
          let { width, height } = img;
          const m = Math.max(width, height);
          if (m > maxDim) { width = width * maxDim / m; height = height * maxDim / m; }
          const c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(width));
          c.height = Math.max(1, Math.round(height));
          const cx = c.getContext("2d");
          // 不铺白底：铺了就等于自己把透明去掉了
          cx.drawImage(img, 0, 0, c.width, c.height);
          const out = c.toDataURL(keepAlpha || _canvasHasAlpha(c, cx) ? "image/png" : "image/jpeg", q);
          c.width = 0; c.height = 0; img.src = "";
          done(); res(out);
        } catch (e) { done(); rej(e); }
      };
      img.onerror = e => { done(); rej(e && e.type ? new Error("图片解不出来") : e); };
      img.src = src;
    };
    if (typeof URL !== "undefined" && URL.createObjectURL && file instanceof Blob) {
      const u = URL.createObjectURL(file);
      draw(u, () => { try { URL.revokeObjectURL(u); } catch (e) {} });
      return;
    }
    const r = new FileReader();
    r.onload = e => draw(e.target.result, () => {});
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
// 有没有真正透明的像素。抽样看（每 4 个像素看一个）就够——整块透明底一抽就中，
// 而边缘抗锯齿那一圈半透明像素本来也该走 PNG。
// ⚠️读不出来（画布被污染、浏览器不给）时返回 false：那就退回原来的 JPEG 行为，
//   不能因为读不到就把每张图都变成 PNG，那是把二十多处的体积一起翻几倍。
function _canvasHasAlpha(c, cx) {
  try {
    const d = cx.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 16) if (d[i] < 250) return true;
    return false;
  } catch (e) { return false; }
}
// 贴纸走这一条：不问有没有 alpha，一律 PNG。
// PNG 比 JPEG 大不少，所以边长收到 360——贴纸本来就只占卡片一角，不需要更大。
function resizeImageAlpha(file, maxDim = 360) { return _resizeImageCore(file, maxDim, 1, true); }
// 其余全 app 走这一条：有透明就留 PNG，没有才压 JPEG。
// 铺满一整屏的图（主屏壁纸、聊天背景）要多大（群友 2026-10-19：「壁纸换了不是很清晰」）：
//   原来压到 1080 / 1200 px，可手机屏幕的长边是 2500~2800 个实际像素，铺满就被放大两倍多，糊了。
//   照这台手机的长边×像素密度来，最少 1600、最多 2560（再大就只是占地方，屏幕显示不出来）。
function screenImageDim() {
  try { const w = window.innerWidth || 0, hh = window.innerHeight || 0, dpr = window.devicePixelRatio || 1;
    return Math.max(1600, Math.min(2560, Math.round(Math.max(w, hh) * dpr))); } catch (e) { return 1600; }
}
function resizeImageFile(file, maxDim = 400, q = 0.85) { return _resizeImageCore(file, maxDim, q, false); }
function timeAgo(ts) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return "刚刚";
  if (m < 60) return m + "分钟前";
  const h = Math.floor(m / 60);
  if (h < 24) return h + "小时前";
  return Math.floor(h / 24) + "天前";
}
// 「几分钟前」照这个人那只钟算（她 2026-10-26：朋友圈时间跟着世界时间走，虚拟或现实）：
//   id＝角色 id（他那张面具的钟），null＝主面具。没开虚拟时间就跟 timeAgo 一模一样；
//   钟走得快慢不一样时，「前」多久按钟上的时间差算
// 「这一条跟已有的差不多一样吗」（她 2026-10-26「扫一眼还有哪些地方需要去重」）：问答小本、抽屉、时光轴、日记、论坛帖共用这一把尺。
//   按两字一组的重合算（去掉标点空格），重合超过 th（默认七成，按短的那条算）就算重复。纯本地，不调模型
function nearDupGrams(t) { const x = String(t || "").replace(/[\s，。？！?!、,.…「」“”『』（）()：:；;～~—-]/g, ""), o = new Set(); for (let i = 0; i < x.length - 1; i++) o.add(x.slice(i, i + 2)); return o; }
// ── 群主和管理员（群友 2026-10-25 许愿，她「做吧」）──
//   住在 x_groupSettings 那一格：owner 是成员 id 或 "me"，admins 是 id 列表，mutes 是 {id: 到几点}。
//   禁言只在角色之间：她永远不会被禁言，群主也不会被禁言。
function groupRoles(gs) {
  const s = gs || {};
  const owner = s.owner ? String(s.owner) : "";
  const admins = (Array.isArray(s.admins) ? s.admins : []).map(String).filter(x => x && x !== owner);
  return { owner, admins, mutes: s.mutes && typeof s.mutes === "object" ? s.mutes : {} };
}
// ── 群幸运字符（2026-10-26 群友许愿，照 QQ 群那个玩法）──
//   全群一起养一个词：每 LUCKY_PER 条消息点亮一个字（文字、语音、表情包、照片都算，灰字系统行不算），
//   一天最多算 LUCKY_DAY_CAP 条；一整天没人说话，熄掉一个。点满收进收藏本，再抽下一张。
//   状态：{ word, lit, prog, day, dayN, lastDay, cards, book:[{word, ts}] }，存在 x_glucky[groupId]。
const LUCKY_PER = 100, LUCKY_DAY_CAP = 200;
function luckyUnits(word) { return Array.from(String(word || "")).filter(ch => /\S/.test(ch)); }
function luckyDayKey(ts) { const d = new Date(ts || Date.now()); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function luckyDayGap(a, b) { if (!a || !b) return 0; return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000); }
// 先算熄灭：上次有人说话到今天之间整整空着的天数，每天熄一个
function luckyDecay(st, today) {
  const s = { ...(st || {}) }, ev = [];
  const silent = s.lastDay ? luckyDayGap(s.lastDay, today) - 1 : 0;
  if (s.word && silent > 0 && (s.lit > 0 || s.prog > 0)) {
    const n = Math.min(s.lit || 0, silent);
    s.lit = (s.lit || 0) - n; s.prog = 0;
    if (n > 0) ev.push({ type: "fade", n });
  }
  return { st: s, ev };
}
// n 条新消息进来
function luckyTick(st, n, today) {
  const d = luckyDecay(st, today), s = d.st, ev = d.ev;
  if (s.day !== today) { s.day = today; s.dayN = 0; }
  s.lastDay = today;
  const units = luckyUnits(s.word);
  if (!s.word || !units.length) return { st: s, ev };
  let room = Math.max(0, LUCKY_DAY_CAP - (s.dayN || 0)), k = Math.min(n, room);
  s.dayN = (s.dayN || 0) + k;
  s.prog = (s.prog || 0) + k;
  s.lit = s.lit || 0;
  while (s.prog >= LUCKY_PER && s.lit < units.length) {
    s.prog -= LUCKY_PER;
    ev.push({ type: "lit", idx: s.lit, ch: units[s.lit] });
    s.lit++;
  }
  if (s.lit >= units.length) {
    ev.push({ type: "done", word: s.word });
    s.book = (s.book || []).concat([{ word: s.word, ts: Date.now() }]);
    s.word = ""; s.lit = 0; s.prog = 0;
  }
  return { st: s, ev };
}
// 专属头衔（2026-10-26 群友许愿）：{id: "首席摸鱼官"}，id 是成员 id 或 "me"
function groupTitleOf(gs, id) {
  const t = gs && gs.titles && id != null ? gs.titles[String(id)] : "";
  return t ? String(t).trim().slice(0, 12) : "";
}
function groupRoleOf(gs, id) {
  if (id == null) return "";
  const r = groupRoles(gs), k = String(id);
  return r.owner === k ? "owner" : r.admins.indexOf(k) >= 0 ? "admin" : "";
}
function groupMutedLeft(gs, id, now) {
  const until = Number(groupRoles(gs).mutes[String(id)]) || 0;
  const left = until - (now || Date.now());
  return left > 0 ? left : 0;
}
// 谁能禁言谁：群主管所有角色；管理员只管普通成员。她和群主不在被管的范围里。
function groupCanMute(gs, byId, targetId) {
  if (targetId == null || String(targetId) === "me" || String(byId) === String(targetId)) return false;
  const a = groupRoleOf(gs, byId), b = groupRoleOf(gs, targetId);
  if (b === "owner") return false;
  return a === "owner" || (a === "admin" && b === "");
}
function isNearDup(text, list, th) {
  const a = nearDupGrams(text); if (a.size < 2) return false;
  return (list || []).some(y => { const b = nearDupGrams(y); if (b.size < 2) return false; let n = 0; a.forEach(k => { if (b.has(k)) n++; }); return n / Math.min(a.size, b.size) > (th || 0.7); });
}
function timeAgoOn(ts, id) {
  try {
    if (typeof vclockCfg !== "function" || !vclockCfg(id === undefined ? null : id, Date.now())) return timeAgo(ts);
    const diff = vclockMap(Date.now(), id === undefined ? null : id) - vclockMap(Number(ts) || Date.now(), id === undefined ? null : id);
    return timeAgo(Date.now() - Math.max(0, diff));
  } catch (e) { return timeAgo(ts); }
}
function fmtClock(d) {
  return d.getHours().toString().padStart(2, "0") + ":" + d.getMinutes().toString().padStart(2, "0");
}
// 气泡底下那个「几点几分」：单聊、群聊共用这一支（2026-10-20 收：原来两边各写一份）。
//   clockId：照谁的钟（单聊传角色 id，群传 "g:"+群id）；withSec：设置里开了「显示到秒」
function fmtMsgClock(ts, clockId, withSec) {
  const d = new Date(clockId != null && typeof vclockMap === "function" ? vclockMap(ts || Date.now(), clockId) : (ts || Date.now()));
  return fmtClock(d) + (withSec ? ":" + String(d.getSeconds()).padStart(2, "0") : "");
}
// id（可选）：给了就按那个人认的那只虚拟时间钟显示（群传 "g:"+群id＝群挑的那张面具）；不给就是现实时间，跟原来一样
function fmtStamp(ts, id) {
  const vm = id !== undefined && typeof vclockMap === "function" ? (x => vclockMap(x, id)) : (x => x);
  const d = new Date(vm(ts));
  const now = new Date(vm(Date.now()));
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return fmtClock(d);
  return d.getMonth() + 1 + "/" + d.getDate() + " " + fmtClock(d);
}
// 喂给模型的时间戳（prompt 专用，UI 别用）：同天必须明说「今天」——裸时刻模型会瞎猜，
// 下午说的话晚上在群里被引用成「昨天才说」就是这个坑（v47.81）
// ── 虚拟时间（群友 2026-10-11：「平时主玩线下，经常需要调整时间」）──────────────
//   她（2026-10-11）：「不要戏里现在，就当成这个世界观的真实时间」「分面具决定时间感知是真实还是虚拟」——
//   所以一张面具一只钟：window.__vclock = { clocks: { 面具键: { on, base, at, speed, era } }, maskOf: 角色id→面具键, active }。
//   戏里现在＝base＋(现实已过)×speed（0＝停住、1＝跟现实一样…）；era＝自创年号 { name, from }（from 那一年算元年）。
//   ⚠️喂给模型的「现在几点」、历史上的〔今天14:32〕、记忆的「记于」、日记日程上的日子，都从这几个函数走——
//   只换一处、另一处还是现实，TA 就对不上。日记、日程照现实的一天一回去生成，只是写出来、摆出来的日子换成这只钟的。
//   不带角色 id 的（时间戳、记忆）读 active：拼哪个人的提示词之前先 vclockUse(那个人)。群传 "g:"+群id，照群挑的那张面具。
// 秋秋的跳转卡要进到某个 app 里面那一格（她 2026-10-16「别的 app 不能都搞具体跳转吗」）：
//   app.js 先把 { screen, sub } 挂在 window.__openSub 上再切屏，那个 app 头一次画的时候来这儿取一次、取完就清。
//   allowed 给了就只认那几个值，认不得的当没说（照常落在默认那一格）。
function takeOpenSub(screen, allowed) {
  try {
    const w = typeof window !== "undefined" ? window.__openSub : null;
    if (!w || w.screen !== screen) return "";
    window.__openSub = null;
    const s = String(w.sub || "");
    return !allowed || allowed.indexOf(s) >= 0 ? s : "";
  } catch (e) { return ""; }
}
function vclockState() { try { return typeof window !== "undefined" ? window.__vclock || null : null; } catch (e) { return null; } }
function vclockUse(id) { _V_USE_ID = id == null ? null : String(id); const W = vclockState(); if (W) W.active = _V_USE_ID; }
function vclockCfg(id, ts) {
  const W = vclockState(); if (!W) return null;
  if (W.on !== undefined && !W.clocks) return W.on && isFinite(Number(W.base)) ? W : null;   // 旧的单只钟
  const who = id !== undefined ? id : W.active;
  let key = "";
  try { key = who != null && typeof W.maskOf === "function" ? String(W.maskOf(String(who), ts) || "") : ""; } catch (e) { key = ""; }
  const c = (W.clocks || {})[key || "main"];
  return c && c.on && isFinite(Number(c.base)) ? c : null;
}
// 拨过钟以后，旧消息要照【当时那一版钟】算（群友 2026-10-14：「9点、9点10分、9点30写的三轮，前两轮最后都变成9点30了」）：
//   每次拨钟（base/at/speed 变得接不上）把上一版存进 hist：{ until: 现实那一刻, base, at, speed, awayAt }。
//   算某条消息时，先找 until 在它之后的最早那一版；都没有才用现在这版。
function vclockSeg(c, ts) {
  const h = Array.isArray(c && c.hist) ? c.hist : null;
  if (h) for (let i = 0; i < h.length; i++) if (h[i] && Number(ts) < Number(h[i].until)) return h[i];
  return c;
}
// 历史段攒多了怎么收（群里 2026-11-19：「虚拟时间聊天记录又全都变成现实时间了」「记忆库里的事被说成 11 月」）：
//   开着「离开小手机时停住」，每走开、回来一次就多记一段；原来只留最后 300 段、把最早的直接丢掉——
//   最早那一段一丢，vclockMapBy 就以为这只钟是「最近才拨的」，比它早的每条消息、每条记忆全按现实日子算。
//   现在：最早那一段永远留着（它说明钟是哪一刻开的），超了只从第二段起往后丢；上限放到 2000 段
const VCLOCK_HIST_CAP = 2000;
// 前后两段算出来的时间一模一样，就只留后一段（她 2026-11-23 转群友：钟停着又开着「离开时停住」，一天进出上百次，每次记一段，
//   几天就攒满。停住的钟只要 base 没变，哪一段算出来都是同一刻；跟现实一样走的钟，base−at×速度 没变也是同一条线）。
//   第一段永远不动：它说明钟是哪一刻开的
function vclockSameSeg(a, b) {
  if (!a || !b) return false;
  if (a.real || b.real) return !!(a.real && b.real);
  const sa = isFinite(Number(a.speed)) && Number(a.speed) >= 0 ? Number(a.speed) : 1, sb = isFinite(Number(b.speed)) && Number(b.speed) >= 0 ? Number(b.speed) : 1;
  if (sa !== sb) return false;
  if (sa === 0) return Number(a.base) === Number(b.base);
  if (a.awayAt || b.awayAt) return false;
  return Math.abs((Number(a.base) - Number(a.at || 0) * sa) - (Number(b.base) - Number(b.at || 0) * sb)) < 1;
}
function vclockTrimHist(h) {
  let a = Array.isArray(h) ? h : [];
  if (a.length > 2) {
    // ⚠️下面 vclockMapBy 靠「攒到 300 段」认出旧版丢过最早几段的存档；合并以后段数会掉下去，先把这个记号钉在第一段上
    const cut = a.length >= 300 && a[0] && !a[0].real && !a[0].cut;
    a = a.filter((x, i) => i === 0 || i === a.length - 1 || !vclockSameSeg(x, a[i + 1]));
    if (cut) a = [{ ...a[0], cut: true }].concat(a.slice(1));
  }
  return a.length <= VCLOCK_HIST_CAP ? a : [a[0]].concat(a.slice(a.length - (VCLOCK_HIST_CAP - 1)));
}
function vclockKeepHist(oldClocks, newClocks, now) {
  const out = { ...(newClocks || {}) }; now = now || Date.now();
  Object.keys(out).forEach(k => {
    // 原来没有这只钟（从没拨过，比如头一回点「先歇着」）也算「关着」：开钟这一下照样记一段「之前是现实」
    const o = (oldClocks && oldClocks[k]) || { on: false }, n = out[k];
    if (!n) return;
    // 开、关钟这一下也记一笔（她 2026-11-01：「从虚拟时间改到现实和 vice versa 不会有错吧」）：
    //   原来只有「开着→开着」才记，关钟以后以前虚拟那段统统按现实重算，开钟以后以前现实那段统统被算成虚拟的。
    //   关钟：把那一版虚拟钟记下来（之前的消息照旧是虚拟的日子）；开钟：把关着那段记成「现实」（real:true，原样）。
    const hist0 = Array.isArray(o.hist) ? o.hist : (Array.isArray(n.hist) ? n.hist : []);
    if (o.on && !n.on && isFinite(Number(o.base))) {
      out[k] = { ...n, hist: vclockTrimHist([...hist0, { until: now, base: Number(o.base), at: Number(o.at || 0), speed: o.speed, ...(o.awayAt ? { awayAt: o.awayAt } : {}) }]) };
      return;
    }
    if (!o.on && n.on) {
      out[k] = { ...n, hist: vclockTrimHist([...hist0, { until: now, real: true }]) };
      return;
    }
    if (!o.on || !n.on) { if (hist0.length && !n.hist) out[k] = { ...n, hist: hist0 }; return; }
    // 只要这版钟的四样有一样变了（拨钟、改速度、离开停住又回来），旧消息照旧版算才不会挪
    const jump = Number(o.base) !== Number(n.base) || Number(o.at || 0) !== Number(n.at || 0) || Number(o.speed) !== Number(n.speed) || (o.awayAt || 0) !== (n.awayAt || 0);
    if (!jump) { if (o.hist && !n.hist) out[k] = { ...n, hist: o.hist }; return; }
    const seg = { until: now, base: Number(o.base), at: Number(o.at || 0), speed: o.speed, ...(o.awayAt ? { awayAt: o.awayAt } : {}) };
    out[k] = { ...n, hist: vclockTrimHist([...(Array.isArray(o.hist) ? o.hist : []), seg]) };
  });
  return out;
}
// ── 每条东西写下那一刻就记住自己的虚拟时间（vts）（她 2026-11-19「做根本修法吧」）──────────────
//   原来旧消息的日子全靠「钟的历史段」倒推：段一丢（攒满被删、拨钟、换设备），旧消息就整片挪走。
//   现在聊天、群聊、线下、记忆库落盘时（saveJSON 那一处），刚写下的那几条顺手记上 vts＝那一刻的虚拟时间；
//   读的时候 vclockMap 先查这一条有没有自带的，有就用它——全 app 一百来处读日子的地方一处都不用改。
//   没带 vts 的老东西照旧走历史段推算。钟关着的时候不记（那一刻就是现实，不用记）。
const VTS_INDEX = new Map();
function vtsClockOf(k, item) {
  const s = String(k || "");
  if (s.indexOf("x_chat:") === 0) return s.slice(7).split("::")[0];
  if (s.indexOf("x_offline:") === 0) return s.slice(10).split("::")[0];
  if (s.indexOf("x_gchat:") === 0) return "g:" + s.slice(8).split("::")[0];
  if (s.indexOf("x_goffline:") === 0) return "g:" + s.slice(11).split("::")[0];
  // 群里提出来的记忆照群那只钟（她 2026-11-23 补）：原来只看第一个角色，群挑的面具跟他不同时日子就错
  if (s === "x_memLib") return item && item.groupId ? "g:" + String(item.groupId) : item && Array.isArray(item.charIds) && item.charIds.length ? String(item.charIds[0]) : null;
  // 单独存的那几样（她 2026-11-19「单独的也一起接了吧」）：日记、朋友圈、限时动态、情侣空间、时光胶囊——
  //   这一条是谁的，照它身上记着的人认那只钟；认不出就照主面具那只
  if (VTS_EXTRA[s]) { const w = item && (item.characterId || item.charId || item.ownerId || (item.by && item.by !== "me" ? item.by : "")); return w ? String(w) : null; }
  return undefined;
}
const VTS_EXTRA = { x_diaries: 1, x_moments: 1, x_stories: 1, x_coupleQA: 1, x_coupleDrawer: 1, x_coupleLetters: 1, x_coupleTimeline: 1, x_coupleRecall: 1, x_coupleExDiary: 1, x_capsules: 1, x_coupleAnniv: 1, x_coupleTrips: 1 };
function vtsTouch(k, v, stamp) {
  try {
    if (vtsClockOf(k) === undefined || !v || typeof v !== "object") return;
    // 按人分开存的（日记：{ 角色id: [篇…] }）：每个人那一串当一条清单，钟照那个人
    if (!Array.isArray(v)) { Object.keys(v).forEach(who => { const arr = v[who]; if (Array.isArray(arr)) vtsTouchList(k, arr, stamp, who); }); return; }
    vtsTouchList(k, v, stamp, null);
  } catch (e) {}
}
function vtsTouchList(k, v, stamp, who) {
  try {
    const off = /^x_g?offline:/.test(String(k));
    const now = Date.now();
    const one = it => {
      if (!it || typeof it !== "object") return;
      // 时间认 ts，没有就认 createdTs／createdAt（单独存的那几样有的不叫 ts）
      const ts = [it.ts, it.createdTs, it.createdAt].map(Number).find(x => isFinite(x) && x > 0);
      if (ts == null) return;
      // 「刚写下的」：聊天这些十分钟以内；单独存的那几样（日记写的是昨天、补写前几天）放到四天
      if (it.vts == null && stamp && now - ts < (VTS_EXTRA[String(k)] ? 4 * 864e5 : 600000) && ts <= now + 60000) {
        const cid = who != null ? String(who) : vtsClockOf(k, it);
        if (typeof vclockCfg === "function" && vclockCfg(cid, ts)) { const vv = vclockMap(ts, cid); if (isFinite(vv) && vv !== ts) it.vts = vv; }
      }
      // 连「是哪只钟上的」一起记：查的时候只认同一只钟（同一时刻的东西被搬到别人那儿用，不拿别人钟上的日子）
      if (isFinite(Number(it.vts))) { const cid = who != null ? String(who) : vtsClockOf(k, it); VTS_INDEX.set(ts, { v: Number(it.vts), k: vtsKeyOf(cid, ts) }); }
    };
    const list = off ? v.reduce((a, sess) => a.concat(Array.isArray(sess && sess.msgs) ? sess.msgs : []), []) : v;
    // 落盘时只看最新那一截（记忆库新的在前、聊天新的在后）；开机读进来时整份登记
    //   单独存的那几样新的在前在后不一定，两头各看一截
    const part = !stamp ? list : String(k) === "x_memLib" ? list.slice(0, 30) : VTS_EXTRA[String(k)] ? list.slice(0, 30).concat(list.slice(-30)) : list.slice(-30);
    part.forEach(one);
  } catch (e) {}
}
// 这个人（或 "g:群id"、null＝当前那个）在这一刻认的是哪只钟
function vtsKeyOf(id, ts) {
  try { const W = vclockState(); if (!W || !W.clocks) return "main"; const who = id !== undefined ? id : W.active;
    return (who != null && typeof W.maskOf === "function" ? String(W.maskOf(String(who), ts) || "") : "") || "main"; } catch (e) { return "main"; }
}
function vclockMap(ts, id) {
  if (typeof VTS_INDEX !== "undefined" && VTS_INDEX.size) { const hit = VTS_INDEX.get(Number(ts)); if (hit != null && (typeof hit !== "object" ? true : hit.k === vtsKeyOf(id, ts))) return typeof hit === "object" ? hit.v : hit; }
  const c = vclockCfg(id, ts);
  if (c) return vclockMapBy(c, ts);
  // 钟现在关着，可以前开过：那几段照当时的钟算，之后的照现实
  const raw = vclockRawCfg(id, ts);
  if (raw && Array.isArray(raw.hist) && raw.hist.length) {
    for (let i = 0; i < raw.hist.length; i++) { const h = raw.hist[i]; if (h && Number(ts) < Number(h.until)) return h.real ? Number(ts) : vclockMapBy({ ...h, hist: null }, ts); }
  }
  return Number(ts);
}
// 「从那天起到今天第几天」照这个人那只钟（她 2026-12-22：「在一起其实也可以吧」）：剧情里拨过去三个月，天数就多三个月。
//   ts 是现实那一刻，返回它落在钟上的哪一刻；全 app 数「在一起／认识第几天」都问这一份，别再各写 Date.now() - since。
//   开钟以前就在一起的：日子还是那个日子；可开钟那一下跳得太远（几百年前、几十年后）或跳到了在一起以前，
//   那段落差不是一起过的，从开钟那刻往回数真过了的天数。往回拨到在一起以前也一样，按真过了的算，不出负数。
function spanStart(ts, id, now) {
  const T = Number(ts), n = Number(now) || Date.now();
  if (!(T > 0)) return 0;
  const c = vclockCfg(id, n);
  if (!c) return T;   // 钟关着：照现实
  const vn = vclockMap(n, id);
  let v = vclockMap(T, id);
  if (v === T) {
    const h = Array.isArray(c.hist) ? c.hist : [], real = h.find(x => x && x.real && T < Number(x.until));
    const t0 = real ? Number(real.until) : Number((h[0] || c).at || 0);
    if (t0 > T && t0 <= n) { const v0 = vclockMap(t0, id); if (T > v0 || Math.abs(v0 - t0) > 366 * 864e5) v = v0 - (t0 - T); }
  }
  return v > vn ? vn - Math.max(0, n - T) : v;
}
// 在一起那天：她在开着钟时自己改过的，vsince 就是钟上那天（换了一只钟就不作数，退回 since）
function coupleStart(cp, id, now) {
  if (!cp || !cp.since) return 0;
  const n = Number(now) || Date.now(), v = Number(cp.vsince);
  if (v && vclockCfg(id, n) && cp.vsinceK === vtsKeyOf(id, n) && v <= vclockMap(n, id)) return v;
  return spanStart(new Date(cp.since).getTime(), id, n);
}
// 在一起当天算第 1 天；没有起始日给 0
function coupleDays(cp, id, now) {
  const n = Number(now) || Date.now(), s = coupleStart(cp, id, n);
  return s ? Math.max(1, Math.floor((vclockMap(n, id) - s) / 86400000) + 1) : 0;
}
// 不管开没开，拿这个人那只钟的原始设定（看历史分段用）
function vclockRawCfg(id, ts) {
  const W = vclockState(); if (!W || !W.clocks) return null;
  const who = id !== undefined ? id : W.active;
  let key = "";
  try { key = who != null && typeof W.maskOf === "function" ? String(W.maskOf(String(who), ts) || "") : ""; } catch (e) { key = ""; }
  return (W.clocks || {})[key || "main"] || null;
}
// 显示用的公共一处：现实时间戳 → 这个角色（或 "g:群id"、null＝主面具）那只钟上的 Date
function vDate(ts, id) { const t = Number(ts) || Date.now(); return new Date(vclockMap(t, id)); }
// 主面具那只钟（主屏的钟和日历、周刊这种不属于某一个人的地方用它）
function vclockMainMap(ts) {
  const W = vclockState(); if (!W) return Number(ts);
  const c = W.on !== undefined && !W.clocks ? W : (W.clocks || {}).main;
  return vclockMapBy(c && c.on && isFinite(Number(c.base)) ? c : null, ts);
}
function vclockMapBy(c0, ts) {
  if (!c0) return Number(ts);
  // 这只钟头一次拨出来之前的事，照现实的日子（群里 2026-11-08：日记和情侣空间的「第一次」，10 月 24 号之前的全变成了 24 号）：
  //   11 月 1 号起开钟会记一段「之前是现实」；在那之前就开着的钟没有这一段，于是开钟以前的每条都拿这只钟去算——
  //   钟停着（speed 0）或者拨在 24 号，以前的全挤到同一天。最早那一版钟是哪一刻拨的（at），早于它的就是现实
  const h0 = Array.isArray(c0.hist) && c0.hist.length ? c0.hist[0] : c0;
  // ⚠️攒满过 300 段的旧存档（2026-11-19 前的版本会把最早几段丢掉）：h0 已经不是开钟那一刻，比它早的不能当现实，
  //   照 h0 那一版往前推（日子可能差几天，但留在她拨的那个年月里，不会整片跳回现实）
  const _trimmedOld = Array.isArray(c0.hist) && (c0.hist.length >= 300 || !!(c0.hist[0] && c0.hist[0].cut));
  if (h0 && !h0.real && !_trimmedOld && Number(h0.at) > 0 && Number(ts) < Number(h0.at)) return Number(ts);
  if (h0 && !h0.real && _trimmedOld && Number(ts) < Number(h0.at)) { const sp0 = Number(h0.speed); return Number(h0.base) + (Number(ts) - Number(h0.at || 0)) * (isFinite(sp0) && sp0 >= 0 ? sp0 : 1); }
  const c = vclockSeg(c0, ts);
  if (c && c.real) return Number(ts);   // 那一段钟是关着的：照现实
  const sp = Number(c.speed);
  // 离开小手机时停住：走开那段里后台照样会跑（自己发消息、写日记），那几下也按走开那一刻算
  const t = c.awayAt && Number(ts) > Number(c.awayAt) ? Number(c.awayAt) : Number(ts);
  return Number(c.base) + (t - Number(c.at || 0)) * (isFinite(sp) && sp >= 0 ? sp : 1);
}
// 补发的那条按「那会儿」写（她 2026-12-04「有时候也会想看到他半夜发来的消息」）：关着 app 时越过的线，早上打开才写、落款记回半夜，
//   写的那一下给这个人钉住一个「此刻」——提示词里的钟、他今天的行程走到哪儿都照那会儿算。只钉这一个人，别人照常
let _AI_NOW_PIN = null, _V_USE_ID = null;
function aiNowPin(id, ts) { _AI_NOW_PIN = id != null && Number(ts) > 0 ? { id: String(id), ts: Number(ts) } : null; }
function aiNowFor(id) { const who = id === undefined ? _V_USE_ID : id; return _AI_NOW_PIN && who != null && String(who) === _AI_NOW_PIN.id ? _AI_NOW_PIN.ts : Date.now(); }
function vclockNow(id) { return new Date(vclockMap(typeof aiNowFor === "function" ? aiNowFor(id) : Date.now(), id)); }
// 架空世界的天气照哪一天算（她 2026-11-04 转群友：「天气里还是显示现实时间，我虚拟时间设的是周五中午」）：
//   跟着钟走——给了人就照那个人认的那只钟，没给就照主面具那只；钟关着就是现实
function worldWxNow(id) { try { return new Date(vclockMap(Date.now(), id == null ? null : id)); } catch (e) { return new Date(); } }
// 年份怎么叫：有年号就「天启3年」，没有就「2026年」
function vclockYear(y, c) {
  const era = c && c.era && String(c.era.name || "").trim();
  if (!era) return y + "年";
  const from = Number(c.era.from);
  return era + (isFinite(from) ? (y - from + 1) : y) + "年";
}
// 整句日期时间：「天启3年10月11日 周六 22:40」；withTime=false 只到日子
function vclockLabel(ts, id, withTime) {
  const c = vclockCfg(id), d = new Date(vclockMap(ts, id));
  const day = vclockYear(d.getFullYear(), c) + (d.getMonth() + 1) + "月" + d.getDate() + "日 周" + "日一二三四五六"[d.getDay()];
  return withTime === false ? day : day + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
// id：按谁的钟盖（不给＝当前 vclockUse 的那个人）
function fmtStampAI(ts, id) {
  const d = new Date(vclockMap(ts, id)), now = vclockNow(id);
  if (d.toDateString() === now.toDateString()) return "今天" + fmtClock(d);
  const yd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (d.toDateString() === yd.toDateString()) return "昨天" + fmtClock(d);
  // 隔了几天直接写在戳上：模型自己拿日期做减法会把五天前说成「前天」（她 2026-11-04）
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  if (days === 2) return "前天" + fmtClock(d);
  const md = (d.getMonth() + 1) + "/" + d.getDate();
  if (days > 2) return md + "（周" + "日一二三四五六"[d.getDay()] + "，" + days + "天前）" + fmtClock(d);
  return md + " " + fmtClock(d);
}
// ── 定位这一层（坐标是唯一的真身，标签一律从坐标现拼）─────────────────
// 她 2026-09-22 转来的那条：有人把位置手改到东京，结果显示成「东京 · 江苏 · 中国」，
// 地图上人还在广东。病根是【文字标签】和【经纬度】各改各的——手填只换了标签里
// 城市那一段，省国是旧的反查结果，坐标压根没动，而地图、天气、"没设家乡的角色撒在
// 你附近"读的全是坐标。
// 所以这儿只留一条路：**任何来源都先拿到坐标，再走 geoLabelOf 拼标签**，
// 不许谁自己拼一份（施工规则/one-public-mechanism）。
async function geoLookup(lat, lng) {
  try {
    const r = await fetch("https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" + lat + "&longitude=" + lng + "&localityLanguage=zh");
    const d = await r.json();
    return { city: d.city || d.locality || "", region: d.principalSubdivision || "", country: d.countryName || "", code: d.countryCode || "" };
  } catch (e) { return null; }
}
async function geoLabelOf(lat, lng) {
  const fallback = Number(lat).toFixed(3) + ", " + Number(lng).toFixed(3);
  const g = await geoLookup(lat, lng);
  return g && [g.city, g.region, g.country].filter(Boolean).join(" · ") || fallback;
}
// 此刻该按哪儿算「我在哪」：她手填过就按她填的，没填过才是设备定位那一份。
// ⚠️别处要位置一律问这一句，不许自己再去读一次 GPS —— 自己读的那几处永远不知道
//   她已经把自己挪到东京了（她 2026-09-22 转来的就是这个形状）。
function geoNow() {
  try { const g = loadJSON("x_geo", null); return g && typeof g.lat === "number" && !g.error ? g : null; }
  catch (e) { return null; }
}
// 地名 → 坐标（OSM Nominatim，免费无 key，不花模型调用）。
// 地图那边搜地点用的也是这一处（js/map.js 的 nomSearch 就是它的转手）。
// near=[lat,lng] 时就近加权：同名的先出你附近那个，但不封死。
function geoSearch(q, near, signal) {
  const vb = near ? "&viewbox=" + (near[1] - 0.6) + "," + (near[0] + 0.6) + "," + (near[1] + 0.6) + "," + (near[0] - 0.6) + "&bounded=0" : "";
  const nom = () => fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=zh" + vb + "&q=" + encodeURIComponent(q), { signal: signal })
    .then(r => { if (!r.ok) throw new Error("search_" + r.status); return r.json(); })
    .then(list => (list || []).map(x => ({ name: (x.display_name || "").split(",").slice(0, 2).join(","), full: x.display_name, lat: parseFloat(x.lat), lng: parseFloat(x.lon) })));
  // 备用那一家（2026-09-28 别人报「在地图里面搜地名一点反应都没有」）：OSM 那边在国内经常连不上或者慢到像没反应。
  //   天气本来就是 open-meteo 给的，它家也有按地名查坐标，国内一般连得上——第一家失败或者查空了就问它。
  // 备用那家回来的东西要洗三样（她 2026-09-30 的截图：搜「桂林」出来六个村，
  //   三条都写着「桂林, 福建省, 中国」，还有一条写着「臺灣省 or 台灣省」）：
  //   ① 别名串：admin1 会是「臺灣省 or 台灣省」这种两个写法拿 or 串起来的，取头一个就行；
  //   ② 丢了市/县这一级：三条福建其实是南平、龙岩、南平三个不同的地方，
  //      标签只写到省，她看见的就是三行一模一样的东西，根本没法挑；
  //   ③ 行政级别没人管：它自己在 feature_code 里明说了谁是市、谁是村
  //      （PPLA2=地级市驻地，PPL=村落），原来整个丢掉，于是村排在市前面。
  const omAlt = v => String(v || "").split(/\s+or\s+/)[0].trim();
  const OM_RANK = { PPLC: 6, PPLA: 5, PPLA2: 4, PPLA3: 3, PPLA4: 2, PPL: 1 };
  const om = () => fetch("https://geocoding-api.open-meteo.com/v1/search?count=6&language=zh&format=json&name=" + encodeURIComponent(q), { signal: signal })
    .then(r => { if (!r.ok) throw new Error("search_" + r.status); return r.json(); })
    .then(d => ((d && d.results) || []).map(x => {
      const a1 = omAlt(x.admin1), a2 = omAlt(x.admin2);
      const tail = [a2 !== x.name ? a2 : "", a1, x.country].filter(Boolean).join(", ");
      return { name: x.name + (a1 ? "," + a1 : ""), full: x.name + (tail ? ", " + tail : ""),
        lat: Number(x.latitude), lng: Number(x.longitude), rank: OM_RANK[x.feature_code] || 0, src: "om" };
    }).sort((a, b) => b.rank - a.rank));
  // 第一家最多等 6 秒：卡住不回的时候她看到的就是「一点反应都没有」
  const slow = new Promise((_, rej) => setTimeout(() => rej(new Error("search_timeout")), 6000));
  return Promise.race([nom(), slow])
    .then(list => list.length ? list : om())
    .catch(e => { if (signal && signal.aborted) throw e; return om(); });
}
// 一长串地址往短里拆（群友 2026-09-30：「为什么定位老是显示没有我这个地方，我按照格式填写也没有」）。
// 国内常连不上 OSM，退到 open-meteo 那一家，它只认一个个地名（南京、鼓楼区），不认「江苏省南京市鼓楼区××路」。
// 所以查不到时按「省／市／区／县／镇」拆开，从最小那一级往大了一级级再问，问到为止。
function geoQueryLadder(q) {
  const name = String(q || "").replace(/\s+/g, "").trim();
  const out = [name];
  const parts = name.match(/[^省市区县镇旗州盟]+(?:省|市|区|县|镇|旗|州|盟)/g) || [];
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    out.push(p);
    const bare = p.replace(/(?:省|市|区|县|镇|旗|盟)$/, "");
    if (bare.length >= 2) out.push(bare);
  }
  return out.filter((x, i) => x && out.indexOf(x) === i);
}
// 退到小地名去问的时候，【她已经写明的那几级不许扔】（群友九里香 2026-09-30：
//   「搜出来的城市和省份不对应」）。
// ⚠️这正是「定位到江苏去了」那件事的真病根，v74.343 只治了一半：
//   她输「福建省福州市鼓楼区」，整串两家都查不到，梯子退到「鼓楼区」再问——
//   可「鼓楼区」全国有四个（南京、福州、开封、徐州），返回顺序里南京排第一。
//   原来是闷头拿第一个（定位到江苏），v74.343 改成把四个列出来让她挑，
//   但列表第一个还是南京——她明明已经打了「福州」「福建」，那两个词被整个丢掉了。
// 所以：拿小地名问回来之后，用【她写过、但这一轮没拿去问】的那几级去对一遍，
//   对得上的才留。对不上一个都没有时**全都留着**——给出口，不给判决
//   （施工规则/bans-make-it-dumber）：她可能把省写错了，但那地方是真的。
function geoRankByTyped(list, typed, term) {
  const name = String(typed || "").replace(/\s+/g, "").trim();
  const others = geoQueryLadder(name).filter(x => x !== name && x !== term && x.length >= 2);
  if (!others.length) return list;
  const scoreOf = c => {
    const hay = String((c && (c.full || c.name)) || "");
    return others.filter(o => hay.indexOf(o) >= 0).length;
  };
  const scored = list.map(c => ({ c: c, n: scoreOf(c) }));
  const best = scored.reduce((m, x) => Math.max(m, x.n), 0);
  if (!best) return list;                       // 一个都对不上：别替她做主，全列出来
  return scored.filter(x => x.n === best).map(x => x.c);
}
// 地名 → 候选列表（去重）。一个都没有就返回 []；连不上抛错。
async function geoCandidates(q, near) {
  let lastErr = null;
  for (const term of geoQueryLadder(q)) {
    let hits = [];
    try { hits = await geoSearch(term, near); } catch (e) { lastErr = e; continue; }
    const ok = (hits || []).filter(x => typeof x.lat === "number" && !isNaN(x.lat));
    // 坐标挨着的算一个；标签一模一样的也算一个——她分不出来的两行，列出来只是添乱
    const uniq = ok.filter((x, i) => !ok.slice(0, i).some(y =>
      (Math.abs(y.lat - x.lat) < 0.05 && Math.abs(y.lng - x.lng) < 0.05) ||
      String(y.full || y.name) === String(x.full || x.name)));
    if (uniq.length) return (await geoCityProbe(q, term, uniq, near)).slice(0, 6);
  }
  if (lastErr) throw lastErr;
  return [];
}
// 掉到备用那家、而且回来的全是村时，补问一次「XX市」（她 2026-09-30 的截图：
//   搜「桂林」出来六个叫桂林的村，广西桂林市一条都没有）。
// ⚠️为什么不是「一律先问 XX市」——那是我第一版的写法，被老测试当场拦下来了，
//   它不安全，实测三种都翻车：
//     ·「东京市」→ Nominatim 给的是【浙江衢州一个叫东京的村】，先问它就把东京查歪了；
//     ·「上海市」→ open-meteo 给的是【伊利诺伊州的「上海市」】；
//     ·「杭州市」→ open-meteo 什么都没有。
//   「桂林市」能查对纯属那份数据碰巧。所以这一问要卡三道：
//     ① 主用那家（Nominatim）答上来了就【根本不问】——它本来就给对了（桂林市, 广西）；
//     ② 只有备用那家回来、而且全是村级（rank≤2）才问；
//     ③ 问回来的东西，名字必须真的就叫「XX市」，不然一律不要。
async function geoCityProbe(q, term, uniq, near) {
  const ranked = geoRankByTyped(uniq, q, term);
  const bare = !/[省市区县镇旗州盟]$/.test(term) && term.length <= 6;
  const allVillage = uniq.length && uniq.every(x => x && x.src === "om" && (x.rank || 0) <= 2);
  if (!bare || !allVillage) return ranked;
  let more = [];
  try { more = await geoSearch(term + "市", near); } catch (e) { return ranked; }
  const real = (more || []).filter(x => x && typeof x.lat === "number" && !isNaN(x.lat)
    && String(x.full || x.name || "").indexOf(term + "市") === 0);
  if (!real.length) return ranked;
  const seen = new Set(real.map(x => String(x.full || x.name)));
  return real.concat(ranked.filter(x => !seen.has(String(x.full || x.name))));
}
// 选定的那一个候选 → 一整份定位。坐标和标签【一起】换掉，缺一不可。
async function geoFromPoint(p) {
  return { lat: p.lat, lng: p.lng, label: await geoLabelOf(p.lat, p.lng), place: p.name, manual: true, ts: Date.now() };
}
// 手填一个地名 → 一整份定位。
// ⚠️同名的地方不止一个时【不许替她挑】：原来闷头拿第一个，于是「定位到江苏去了」。
//   多于一个就把候选交回去（choices），让界面列出来她自己点。
async function geoFromPlace(q, near) {
  const name = String(q || "").trim();
  if (!name) return { error: "先写个地名" };
  let hits = [];
  try { hits = await geoCandidates(name, near); } catch (e) { return { error: "地名查询没连上，稍后再试" }; }
  if (!hits.length) return { error: "查不到「" + name + "」这个地方——试试只写城市名，比如「杭州」" };
  if (hits.length > 1) return { choices: hits };
  return geoFromPoint(hits[0]);
}
async function requestGeo() {
  return new Promise(resolve => {
    if (!navigator.geolocation) {
      resolve({
        error: "此浏览器不支持定位"
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(async pos => {
      const {
        latitude,
        longitude
      } = pos.coords;
      resolve({
        lat: latitude,
        lng: longitude,
        label: await geoLabelOf(latitude, longitude),
        ts: Date.now()
      });
    }, err => resolve({
      error: err.message || "定位被拒绝"
    }), {
      timeout: 8000,
      enableHighAccuracy: false
    });
  });
}

// mood decay: mood stored as {label, valence, arousal, ts}. Over time arousal fades toward calm.
function decayMood(mood) {
  if (!mood) return null;
  const hrs = (Date.now() - (mood.ts || Date.now())) / 3600000;
  if (hrs < 0.5) return mood; // fresh
  // arousal decays; after long time returns to a mild baseline label
  const decay = Math.max(0, 1 - hrs / 6);
  if (decay <= 0.15) return {
    ...mood,
    label: mood.baseline || "平静",
    faded: true
  };
  if (decay < 0.5 && mood.softened) return {
    ...mood,
    label: mood.softened,
    faded: true
  };
  return mood;
}
