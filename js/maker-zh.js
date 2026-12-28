// ============================================================
// 造物集里的翻译（她 2026-12-24「咋没翻译」）：角色说外语时，app 里的字跟聊天一样带译文
//   写字那头：模型照双语那条交「原文 | 中文」，这里在门口劈开——app 只拿到原文（存、发、念都是原文），译文进全 app 共用的翻译缓存。
//   出屏那头：小窗（gen-frame.js 的 qiuBoot）自己认出外语字，来问一声有没有译文，挂一颗「译」。app 一行都不用写，早先做好的也有。
// ============================================================
(function (g) {
  const S = v => String(v == null ? "" : v), HAN = /[\u4e00-\u9fff]/;
  const FX = /[\u3040-\u30ffA-Za-z\u00c0-\u024f\u0400-\u04ff\uac00-\ud7af]/;
  const recent = [];   // 刚写出来、app 还没存下来的那些字
  const heard = t => { if (!t) return; recent.push(t); if (recent.length > 200) recent.splice(0, 80); };
  const put = (t, zh) => { const k = S(t).trim(), z = S(zh).trim(); if (k && z && k !== z) transCachePut(k, z, "随内容提供"); };
  // 一行：整行「外语 | 中文」；或者中文旁白里引号中的一句是这样
  function line(x, han) {
    if (!/[|｜│︱┃】]/.test(x)) return { t: x, zh: "" };
    const quoted = [], y = x.replace(/([「『“"])([^「」『』“”"|｜│︱┃]+?)\s*[|｜│︱┃]\s*([^「」『』“”"|｜│︱┃]*?)([」』”"])/g, (m, a, fo, zh, b) => {
      if (!(FX.test(fo) || han) || !HAN.test(zh)) return m; quoted.push(zh.trim()); put(fo, zh); return a + fo.trim() + b; });
    if (quoted.length && !/[|｜│︱┃]/.test(y)) return { t: y, zh: quoted.join(" ") };
    const bi = splitBilingual(x.trim(), han); if (!bi || !bi.text) return { t: x, zh: "" };
    if (bi.zh) put(bi.text, bi.zh); return { t: bi.text, zh: S(bi.zh) };
  }
  // 中文里夹外语词的人（她 2026-12-27 截图：一整句只剩「Hark」）：模型给那个词单独标了翻译，写成「Hark | 听着，又放这首…」，
  //   竖线后面是词的意思连着正话，照整句劈就把正话当译文收走了。一两个词配一大截中文＝正话在里头：摘掉词的意思，正话接回去
  function mixed(x, keep) {
    if (!/[|｜│︱┃]/.test(x)) return null; const segs = x.split(/[|｜│︱┃]+/), W = /[A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f'’-]*/g, han = s => (s.match(/[\u4e00-\u9fff]/g) || []).length; if (segs.length > 9 || !segs[segs.length - 1].trim()) return null;
    const tail = s => { const m = s.match(/(?:^|[^A-Za-z\u00c0-\u024f'’-])([A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f'’ -]*[,.!?…~]*)\s*$/); return m ? m[1].trim() : ""; };
    let out = segs[0].trim(), fo = tail(segs[0]), hit = false;
    for (let i = 1; i < segs.length; i++) {
      const next = i < segs.length - 1 ? tail(segs[i]) : "", z = (next ? segs[i].slice(0, segs[i].lastIndexOf(next)) : segs[i]).trim(), n = (fo.match(W) || []).length; if (!n || n > 4 || !han(z)) return null;
      const own = han(out.slice(0, out.length - fo.length)) > 0, sp = z.match(/^([^，,。.！!？?…、；;：:~～]{1,8})([，,。.！!？?…、；;：:~～]+)\s*([\s\S]*[\u4e00-\u9fff][\s\S]*)$/);
      const long = han(z) > n * 3 + 5 || (own && !!sp), m = long ? sp : null;
      if (long || own) hit = true; if (keep) {} else if (!long) put(fo, z.replace(/[，,、；;。.]+$/, "")); else if (m) put(fo, m[1]);
      const rest = long ? (m ? m[2] + m[3] : (/[,.!?…~]$/.test(out) ? "" : "，") + z) : (z.match(/[，,。！!？?…、；;~～]+$/) || [""])[0]; out += rest;
      if (next) out += (/[\u4e00-\u9fff]$/.test(out) ? " " : "") + next; fo = next;
    }
    return hit ? out.trim() : null;
  }
  function text(v, han) {
    const s = S(v); if (!/[|｜│︱┃】]/.test(s)) { heard(s); return s; }
    if (!han && s.indexOf("\n") < 0 && !/[\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff「『“"]/.test(s)) { const q = mixed(s); if (q) { heard(q); return q; } }
    // 好几段外语写完，末尾才跟一份中文（一整封信常这样）：整段劈，不能一行一行劈，不然后半份中文会留在原文里
    const bars = s.match(/[|｜│︱┃]/g) || [];
    if (bars.length === 1 && s.split(/[|｜│︱┃]/)[0].trim().indexOf("\n") >= 0) { const [a, z] = s.split(/[|｜│︱┃]/).map(x => x.trim());
      if (a && HAN.test(z) && (han || !HAN.test(a) || /[\u3040-\u30ff]/.test(a)) && (FX.test(a) || han)) { put(a, z); const la = a.split(/\n+/), lz = z.split(/\n+/); if (la.length === lz.length) la.forEach((x, i) => put(x, lz[i])); heard(a); return a; } }
    const all = joinBilingualLines(s.split("\n"), han).map(x => line(S(x), han)), t = all.map(x => x.t).join("\n");
    // 几行合在一个格子里摆出来时，整段也认得
    if (all.length > 1 && all.some(x => x.zh)) put(t, all.map(x => x.zh || x.t).join("\n"));
    heard(t); return t;
  }
  function deep(v, han) { return typeof v === "string" ? text(v, han) : Array.isArray(v) ? v.map(x => deep(x, han)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, han)])) : v; }
  // 没开双语的人写的：不劈，只记一笔，外语字照样能点「译」
  const note = v => { if (typeof v === "string") heard(v); else if (v && typeof v === "object") Object.values(v).forEach(note); return v; };
  // 边写边显示的那份：竖线后面还没写完，先只露原文，不进缓存
  const live = s => S(s).split("\n").map(x => { const m = x.match(/^([^|｜│︱┃]*[^\s|｜│︱┃])\s*[|｜│︱┃]/); return m && FX.test(m[1]) && !HAN.test(m[1].replace(/[\u3040-\u30ff].*/, "")) ? m[1] : x; }).join("\n");
  const bare = s => S(s).trim().replace(/^[「『“"]+|[」』”"]+$/g, "").trim();
  // 小窗问：这几段字要不要挂「译」。只认模型写过、或者 app 存着的字；按钮标题这类写死在界面里的外文不挂，人名也不挂
  function ask(list, data, names) {
    const box = S(JSON.stringify(data || {})), no = new Set((names || []).map(x => S(x).trim()));
    return { auto: onlineTranslationAuto(), list: (Array.isArray(list) ? list : []).slice(0, 300).map(x => {
      const s = S(x).trim(), k = bare(s); if (!k || k.length > 6000 || no.has(k)) return null;
      const lang = translatableLangLong(k); try { if (localStorage.getItem("x_noTranslate") === "1") return null; } catch (e) {}
      const c = transCacheGet(s) || transCacheGet(k); if (c) return { zh: c.zh };
      if (!lang || !(box.indexOf(JSON.stringify(k).slice(1, -1)) >= 0 || recent.some(r => r.indexOf(k) >= 0))) return null;
      return { lang }; }) };
  }
  async function tr(s) { const k = bare(s), r = await translateLongToZh(k, translatableLangLong(k)); const z = S(r && r.zh).trim(); if (!z) throw new Error("没翻出来"); return typeof toSimplified === "function" ? toSimplified(z) : z; }
  // 以前被收走过后半截的：正话还躺在译文缓存里，接回去；认不准的原样还回来
  function mend(k) {
    k = S(k); if (!k.trim() || k.length > 300 || HAN.test(k) || !/[A-Za-z]/.test(k)) return k; const c = transCacheGet(k.trim()); if (!c || !c.zh) return k;
    const a = k.trim().split("\n"), z = S(c.zh).split("\n"); if (a.length > 1 && a.length !== z.length) return k;
    return mixed(a.length > 1 ? a.map((x, i) => x + " | " + z[i]).join(" ") : a[0] + " | " + z.join(" "), true) || k;   // 不改译文缓存：同一个词在别处还等着接
  }
  // 还没写完的 JSON：只交已经写完整的（最外层最后那一栏还在写：是列表就去掉末尾那一项，不是就整栏先不给），半句话不拿去记译文
  function whole(v) { if (!v || typeof v !== "object" || Array.isArray(v)) return null; const o = Object.assign({}, v), k = Object.keys(o).pop(); if (!k) return null; if (Array.isArray(o[k])) o[k] = o[k].slice(0, -1); else delete o[k]; return o; }
  g.MakerZh = { whole, mend, text, deep, note, live, ask, tr };
})(typeof window !== "undefined" ? window : globalThis);
