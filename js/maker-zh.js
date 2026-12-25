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
  function text(v, han) {
    const s = S(v); if (!/[|｜│︱┃】]/.test(s)) { heard(s); return s; }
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
  g.MakerZh = { text, deep, note, live, ask, tr };
})(typeof window !== "undefined" ? window : globalThis);
