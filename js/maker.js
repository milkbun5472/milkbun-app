// ============================================================
// 造物集（她 2026-12-24：「可以让她们自己造app」「不一定是和角色一起做啥」）
//   自己造一个 app：说一句让模型写、贴代码、导入 .html；放上主屏跟普通 app 一样点开。
//   app 关在隔离断网的小窗里（gen-frame.js 的 appDoc），只有 window.qiu 那几样能力；
//   人设、记忆由秋秋机自己塞进提示词，app 只拿得到写好的字，拿不到资料。
//   存三样：x_makerApps＝名片清单（主屏开机要读，所以不装代码）；x_mkHtml_<id>＝代码；x_mkData_<id>＝这个 app 自己存的东西。
// ============================================================
(function (g) {
  "use strict";
  const { useState, useEffect, useRef } = React;
  const h = (...a) => React.createElement(...a);
  const S = v => String(v == null ? "" : v);
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const LIST = "x_makerApps", HK = id => "x_mkHtml_" + id, PK = id => "x_mkPrev_" + id, DK = id => "x_mkData_" + id, WK = id => "x_mkWidget_" + id;
  const NAME_MAX = 8, HTML_MAX = 3000000, DATA_MAX = 4000000, CAST_MAX = 500;   // 人数不限（她 2026-12-24「还有啥限制的一起去掉了」），500 只是个兜底
  const say = m => { if (g.__toast) g.__toast(m); };

  // ───────── 存取 ─────────
  // 自带的近在指尖（js/fingertip.js）：名片总在清单里，代码跟着发版走，存的东西一格一格拆开放
  // 页面开着没刷新、造物集却是新下来的时候，指尖那份还是旧的，没有小人这一项：当没有，别让立绘也跟着拿不到（她 2026-12-31 截图）
  const figsIn = id => FT && FT.figsOf ? FT.figsOf(id) : [];
  const FT = g.Fingertip, isFt = id => !!FT && id === FT.ID;
  const listAll = () => { const v = loadJSON(LIST, []), l = (Array.isArray(v) ? v : []).filter(x => x && x.id); return FT ? FT.withCard(l) : l; };
  const putCard = a => saveList(listAll().map(x => x.id === a.id ? a : x));
  const appOf = id => listAll().find(x => x.id === id) || null;
  const saveList = l => { saveJSON(LIST, l); try { g.dispatchEvent(new CustomEvent("makerapps")); } catch (e) {} };
  const patchApp = (id, p) => saveList(listAll().map(x => x.id === id ? Object.assign({}, x, p) : x));
  // 排着的「TA 来找你」（她 2026-12-23）：app 定什么时候、叫谁、为什么；到点由秋秋机那边让TA发消息
  const PINGS = "x_makerPings", PING_MAX = 10;
  const pingsAll = () => (loadJSON(PINGS, []) || []).filter(x => x && x.id && x.appId);
  const pingsOf = id => pingsAll().filter(x => x.appId === id);
  const dropPings = (id, one) => saveJSON(PINGS, pingsAll().filter(x => !(x.appId === id && (!one || x.id === one))));
  const htmlOf = id => isFt(id) ? S(g.FINGERTIP_HTML) : S(loadJSON(HK(id), ""));
  const cellOf = (id, k) => { if (isFt(id)) return FT.get(k); const d = dataOf(id); return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; };
  const dataOf = id => { if (isFt(id)) return FT.all(); const v = loadJSON(DK(id), {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
  // 开了「存到云上」的：动过就记一笔，歇下来再传（js/maker-cloud.js）
  const cloudy = id => { if (g.MakerCloud) g.MakerCloud.touch(id); };
  // 从云上拿回来：id 照旧用原来那个，图的记号、主屏上的位置都还对得上
  function putBack(app, html, data) { if (isFt(app.id)) { const was = FT.all(); FT.clear(); for (const k of Object.keys(data)) if (FT.set(k, data[k]) === false) { FT.clear(); Object.keys(was).forEach(x => FT.set(x, was[x])); throw new Error("没存进去"); } putCard(Object.assign({}, appOf(app.id), app, { moved: app.moved || Date.now(), ts: Date.now() })); return appOf(app.id); } if (saveJSON(HK(app.id), S(html)) === false || saveJSON(DK(app.id), data) === false) throw new Error("没存进去"); const a = Object.assign({}, app, { ts: Date.now(), desk: undefined }), l = listAll(); saveList(l.some(x => x.id === a.id) ? l.map(x => x.id === a.id ? a : x) : [a].concat(l)); return a; }
  function putData(id, k, v) {
    if (isFt(id)) { if (v != null && JSON.stringify(v).length > DATA_MAX) throw new Error("这一格太大了，先删掉一些"); if (FT.set(k, v) === false) throw new Error("没存进去"); cloudy(id); return; }
    const d = Object.assign({}, dataOf(id)); if (v === undefined || v === null) delete d[k]; else d[k] = v;
    if (JSON.stringify(d).length > DATA_MAX) throw new Error("这个 app 存的东西太多了，先删掉一些");
    if (saveJSON(DK(id), d) === false) throw new Error("没存进去"); cloudy(id);
  }
  const drop = k => { try { dropStored(k); } catch (e) {} };
  const hueOf = s => [...S(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;
  function newApp(o) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const app = { id, name: S(o.name).trim().slice(0, NAME_MAX) || "没起名", desc: S(o.desc).trim().slice(0, 120), icon: o.icon || "", hue: hueOf(o.name || id), home: true, src: o.src || "mine", ts: Date.now() };
    if (saveJSON(HK(id), S(o.html)) === false) throw new Error("没存进去");
    saveList([app].concat(listAll())); cloudy(id); return app;
  }
  // ── app 存的图：图本身进图库，它自己那一格里只留一个记号（整张塞进去几张就把存储撑满了）；读的时候再换回图 ──
  // 声音也一样（她 2026-12-25「自己上传背景音」）：记号里写 mk_aud_，好跟图分开
  const IMG_RE = /data:(?:image|audio)\/[\w.+-]+;base64,[A-Za-z0-9+\/=]{3000,}/g, REF_RE = /qiu-img:(mk_(?:img|aud)_\w+)/g;
  // 给她看的那些图：选人时跟着存进来的头像不算（她 2026-12-24「为啥角色头像会在这里」）
  const picsIn = v => [...new Set([...S(JSON.stringify(v)).replace(/\\*"avatar(?:Image)?\\*"\s*:\s*\\*"qiu-img:[^"\\]*/gi, "").matchAll(REF_RE)].map(m => m[1]).filter(k => k.indexOf("mk_img_") === 0))];
  const refsIn = v => [...new Set([...S(JSON.stringify(v)).matchAll(REF_RE)].map(m => m[1]))];
  async function swap(v, re, fn) { if (v === undefined) return v; const t = JSON.stringify(v), hit = [...new Set(t.match(re) || [])]; if (!hit.length) return v; const to = new Map(); for (const x of hit) to.set(x, await fn(x)); return JSON.parse(t.replace(re, x => to.get(x))); }
  // known：这次打开以后见过的图 → 记号，同一张不存两遍
  const stow = (id, v, known) => swap(v, IMG_RE, async u => { const has = known && known.get(u); if (has) return "qiu-img:" + has;
    const k = (u.indexOf("data:audio") === 0 ? "mk_aud_" : "mk_img_") + id + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await idbImgPut(k, await (await fetch(u)).blob()); if (known) known.set(u, k); return "qiu-img:" + k; });
  const unstow = (v, known) => swap(v, REF_RE, async x => { const k = x.slice(8), u = S(await imageRefToDataUrl(k)); if (u && known) known.set(u, k); return u; });
  // 别的 app 还在用的那张不删（指尖搬家以后，新旧两份记的是图库里同一张）
  const dropImgs = (keys, keepCloud) => { if (!keys.length) return; const rest = listAll().map(a => JSON.stringify(dataOf(a.id))).join("\n"); dropPics(keys.filter(k => rest.indexOf(k) < 0), keepCloud); };
  const dropPics = (keys, keepCloud) => keys.forEach(k => { if (typeof idbImgDel === "function") Promise.resolve(idbImgDel(k, keepCloud)).catch(() => {}); });
  // 存一格，顺手把这个 app 再也没人提到的图收掉
  function putKept(id, k, v, known) { const was = refsIn(cellOf(id, k)); putData(id, k, v); if (!was.length) return; const now = refsIn(dataOf(id)), gone = was.filter(x => now.indexOf(x) < 0); if (known) for (const [u, x] of known) if (gone.indexOf(x) >= 0) known.delete(u); dropImgs(gone); }
  const wipeData = (id, keepCloud) => { const l = refsIn(dataOf(id)); if (isFt(id)) FT.clear(); else drop(DK(id)); dropImgs(l, keepCloud); };
  // 以前的版本：每换一次代码，把换下来的那份记在最前面，最多留 VER_MAX 份（以前只留一份，是一个字符串，读的时候照样认）
  const VER_MAX = 5;
  // ⚠️这几份压着存（她 2026-12-28「有啥办法不会那么占位置」）：一个 app 留着最多 5 份完整代码，
  //   加起来常比 app 本身还大，而它们跟角色、聊天挤在同一个仓库里。
  //   只压这几份、【不压正在用的那份 x_mkHtml_】：那一份在画面上是同步读的（二十来处，渲染里也读），
  //   压了就得把整条读取路改成等一等——最关键那条路不冒这个险。
  //   旧条目 {html,ts} 照样认；压不动（老浏览器、压完反而更大、哪一步出错）就照旧存原文。
  const canZip = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";
  const b64 = u8 => { let o = ""; for (let i = 0; i < u8.length; i += 8192) o += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(o); };
  const unb64 = t => { const r = atob(t), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; };
  const zipText = async t => b64(new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()));
  const unzipText = async z => await new Response(new Blob([unb64(z)]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  // 列表上要显示「多少个字」，压过的读不出来，所以存的时候把字数和一个校验数一起记下
  const sumOf = t => { let a = 0; for (let i = 0; i < t.length; i++) a = (a * 31 + t.charCodeAt(i)) | 0; return a; };
  const verLen = x => x && x.z ? (x.n || 0) : S(x && x.html).length;
  const verSame = (x, t) => x && x.z ? (x.n === t.length && x.c === sumOf(t)) : S(x && x.html) === t;
  const verText = async x => x && x.z ? unzipText(x.z) : S(x && x.html);
  const versOf = id => { const v = loadJSON(PK(id), null); return Array.isArray(v) ? v.filter(x => x && (x.html || x.z)) : v ? [{ html: S(v), ts: 0 }] : []; };
  function keepVer(id, old) {
    const put = e => saveJSON(PK(id), [e].concat(versOf(id).filter(x => !verSame(x, old))).slice(0, VER_MAX));
    const plain = () => put({ html: old, ts: Date.now() });
    if (!canZip()) { plain(); return; }
    // 压完自己解回来核对过才算数（施工规则：宁可这一次不压，不许存一份解不开的）
    zipText(old).then(z => unzipText(z).then(back => {
      if (back === old && z.length < old.length) put({ z: z, ts: Date.now(), n: old.length, c: sumOf(old) }); else plain();
    }, plain), plain);
  }
  function setHtml(id, html) { if (isFt(id)) throw new Error("这个是自带的，改不了代码"); const old = htmlOf(id); if (saveJSON(HK(id), S(html)) === false) throw new Error("没存进去"); patchApp(id, { ts: Date.now() }); cloudy(id); if (old && old !== html) keepVer(id, old); }
  // 小窝导进来的一件：认得是以前导过的那件，就只换代码（上一版留着能退），名字和它存的东西不动
  function putNest(text, title, nid) {
    const r = readFileText(text, title), had = nid && listAll().find(a => a.nest === nid);
    if (had) { if (htmlOf(had.id) !== r.html) patchApp(had.id, { callOk: 0, payOk: "" }); setHtml(had.id, r.html); return { app: appOf(had.id), updated: true }; }
    const a = newApp(Object.assign(r, { src: "other", name: r.name || title })); if (nid) patchApp(a.id, { nest: nid });
    return { app: appOf(a.id), updated: false };
  }
  function delApp(id) { if (isFt(id)) return; if (g.MakerFloats) g.MakerFloats.dropApp(id); const a = appOf(id); saveList(listAll().filter(x => x.id !== id)); dropPings(id); wipeData(id, !!(g.MakerCloud && g.MakerCloud.st().apps[id])); [HK(id), PK(id), WK(id), "x_mkPoke_" + id].forEach(drop); if (g.__homeDropMakerWidget) g.__homeDropMakerWidget(id); if (a && a.desk) dropTalk(a.desk); drop("x_mkDaily_" + id); HALF_KINDS.forEach(k => dropHalf(k + id)); if (g.MakerMore) g.MakerMore.dropLog(id); if (g.MakerLink) g.MakerLink.dropFeed(id); if (g.MakerRoom) g.MakerRoom.drop(id); plansOpen().filter(k => planOf(k).appId === id).forEach(dropPlan); }

  // ───────── 和TA一起造的工作间（她 2026-12-24「可以选和角色一起做边做边聊的那种」） ─────────
  //   一张桌子一份：{ charId, appId, cut, rows }。cut＝聊到第几句时已经动过手了，下次「照刚才说的改」只交后面的。
  //   还没动手的桌子记在 x_makerDesks 里，首页能接着聊；做出来以后桌子跟着 app 走（app.desk），桌号不变，路上写回来的话不会落空。
  const TK = id => "x_mkDesk_" + id, DESKS = "x_makerDesks";
  const deskOf = id => { const d = loadJSON(TK(id), null); return d && Array.isArray(d.rows) ? d : null; };
  const desksOpen = () => { const l = loadJSON(DESKS, []); return (Array.isArray(l) ? l : []).filter(deskOf); };
  const pinged = () => { try { g.dispatchEvent(new CustomEvent("makerapps")); } catch (e) {} };
  // 桌子已经收掉的不再写回去：后台写好的那句晚到一步，不能把它又摆出来
  function patchDesk(id, fn) { const d = deskOf(id); if (!d) return null; const n = Object.assign({}, d, fn(d)); saveJSON(TK(id), n); pinged(); return n; }
  const deskSay = (id, list) => patchDesk(id, d => ({ rows: d.rows.concat(list.map(x => Object.assign({ ts: Date.now() }, x))) }));
  function newDesk(charId, appId) {
    const id = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    saveJSON(TK(id), { charId, appId: appId || "", cut: 0, rows: [] });
    if (appId) { const a = appOf(appId); if (a && a.desk) dropTalk(a.desk); patchApp(appId, { desk: id, mate: charId }); } else saveJSON(DESKS, [id].concat(desksOpen()));
    return id;
  }
  // 聊天里发的图（她 2026-12-24「讨论的时候想发新图咋办」）：图进图库，那一句上只留记号；没配字的那句 content 写「（发了图）」、bare 标着，气泡里不画这几个字
  const rowPics = rows => rows.reduce((l, r) => l.concat(r.role === "user" && Array.isArray(r.pics) ? r.pics : []), []);
  const rowSaid = r => S(r.content) + (r.pics && r.pics.length && !r.bare ? "（跟着发了 " + r.pics.length + " 张图）" : "");
  const readPics = async rows => { const l = rowPics(rows).slice(-PIC_MAX); return l.length ? (await unstow(l)).filter(x => /^data:image\//.test(x)) : []; };
  const dropTalk = id => { const d = deskOf(id); if (d) dropImgs(refsIn(d.rows)); drop(TK(id)); };
  const dropDesk = id => { saveJSON(DESKS, desksOpen().filter(x => x !== id)); dropTalk(id); dropHalf("b:" + id); pinged(); };
  // 交给写代码那一枪的要求：从上次动手以后聊的那一段里来
  function deskWant(d, me, ta) {
    const cut = d.cut || 0, talk = l => l.filter(r => r.role === "user" || r.role === "assistant"), rows = talk(d.rows.slice(cut)), before = talk(d.rows.slice(0, cut)).slice(-8);
    const line = r => (r.role === "user" ? me : ta) + "：" + rowSaid(r);
    if (!rows.some(r => r.role === "user")) return "";
    return "下面是" + me + "和" + ta + "一边聊一边商量出来的。" + me + "是拿主意的人：" + me + "自己提的、点头答应的都做进去；" + ta + "提了、" + me + "没接的不做；前后说法不一样时照后面的。聊天里跟这个 app 无关的话不用管。\n"
      + (before.length ? "〔上次动手之前说的，已经做进去了，用来看懂后面的话〕\n" + before.map(line).join("\n") + "\n〔这一次要做的〕\n" : "") + rows.map(line).join("\n").slice(-12000);
  }
  // TA 看不到画面，只告诉TA页面上有哪些字：名字、介绍、按钮、输入框里的提示
  function pageWords(html) {
    try { const doc = new DOMParser().parseFromString(html, "text/html"); doc.querySelectorAll("script,style,svg").forEach(x => x.remove());
      const ph = [...doc.querySelectorAll("[placeholder]")].map(x => x.getAttribute("placeholder"));
      return (S(doc.body && doc.body.textContent).replace(/\s+/g, " ").trim() + (ph.length ? "；输入框里的提示：" + ph.join("、") : "")).slice(0, 1200); } catch (e) { return ""; }
  }
  const talkKey = id => "maker:talk:" + id;
  // 一轮话一次调用；人走开了照样写完、落在桌上
  function startTalk(props, id) {
    return BG().start(talkKey(id), { label: "在想" }, async () => {
      const d = deskOf(id), a = d && d.appId ? appOf(d.appId) : null; if (!d) throw new Error("这张桌子已经收掉了");
      // 只带TA上次开口以后你新发的图；更早的TA已经看过、说过了
      let k = d.rows.length; while (k && d.rows[k - 1].role !== "assistant") k--;
      const said = await props.onDesk({ id: d.charId, images: await readPics(d.rows.slice(k)), rows: d.rows.slice(-40).map(r => Object.assign({}, r, { content: rowSaid(r) })), app: a ? { name: a.name, desc: a.desc, words: pageWords(htmlOf(a.id)) } : null, building: BG().state(buildKey((a && a.id) || id)).busy });
      deskSay(id, said.map(t => ({ role: "assistant", content: t }))); return said.length;
    });
  }

  // ───────── 一份 .html ↔ 一个 app ─────────
  const unesc = s => S(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  // 导出时名字、介绍、图标写在文件最前面一行注释里；别处写的 html 没有这一行，就认 <title> 和 description
  // 传小窝的那一份：小窝不收字体文件，塞在里面的字体先摘掉，打开时用手机自己的字；要圆圆字的写 qiu-font，字由秋秋机装
  const nestFile = (app, html) => packFile(app, S(html).replace(/@font-face\s*\{[^{}]*data:(?:font|application\/(?:x-)?font)[^{}]*\}/gi, ""));
  function packFile(app, html) { return "<!--qiu-app " + JSON.stringify({ name: app.name, desc: app.desc || "", icon: app.icon || "" }).replace(/</g, "\\u003c").replace(/>/g, "\\u003e") + "-->\n" + html; }
  function readFileText(text, fileName) {
    let raw = S(text).replace(/^\uFEFF/, ""), meta = {};
    const m = /^\s*<!--qiu-app (\{[\s\S]*?\})-->\s*/.exec(raw);
    if (m) { try { meta = JSON.parse(m[1]) || {}; } catch (e) {} raw = raw.slice(m[0].length); }
    const fence = /```(?:html)?\s*([\s\S]*?)```/i.exec(raw); if (fence && /<(html|body|div|script)/i.test(fence[1])) raw = fence[1].trim();
    if (!/<(html|body|div|main|section|button|script|canvas|svg)[\s>]/i.test(raw)) throw new Error("这里面没有网页代码，要的是一整份 HTML");
    if (raw.length > HTML_MAX) throw new Error("这份太大了（超过 3 MB），把里面的图压小一点");
    const PC = g.PhoneCustom, ic = PC ? PC.splitIcon(raw) : { html: raw, icon: "" };
    const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(raw) || [])[1], desc = (/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(raw) || [])[1];
    return { html: ic.html, icon: ic.icon || (meta.icon && PC ? PC.cleanIcon(meta.icon) : ""), name: S(meta.name || unesc(title) || S(fileName).replace(/\.[^.]+$/, "")).trim(), desc: S(meta.desc || unesc(desc)).trim() };
  }

  // ───────── 说明书：给机子里的模型用，也给别处的 AI 用（同一份） ─────────
  const SPEC = "【这是什么】一个手机里的小 app，写成一整份 HTML（样式、脚本都在这一个文件里），跑在一个隔离的小窗里。手机竖屏，宽约 390px，不写死宽度，不出现横向滚动；最上面已经有外面那条带返回键的标题栏，页面里不用再写返回键和 app 名。"
    + "\n【断网】小窗里没有网络：不能引用外部的脚本、样式、字体、图片链接，也不能 fetch；天气、地图、放歌、和别人联机用下面 qiu 的那几样。图形用 CSS、SVG、canvas 画；要放图片就转成 data: 写进文件里。不用 emoji。"
    + "\n【能用的能力】都挂在 window.qiu 上，全部返回 Promise，用 await："
    + "\n- qiu.write({ ask, who, chat, json, saveAs, onText })：让模型写一段东西。ask＝把要写什么、写多长、什么口气、现在的情况全说清楚；who＝要带上谁的资料，填 qiu.pick 选回来的 id 的数组，每个人的全套人设、和用户的关系、此刻的心情、在做什么、记忆、最近的聊天都会自动交给模型，不用自己去取，也不用在 ask 里描述这个人；写的东西里有谁、或者是写给谁、关于谁的，就一定要把TA放进 who，只在 ask 里写个名字模型不认识TA；跟谁都无关的内容才不填；chat 填 false＝这一次不带最近的聊天；json＝要结构化结果时写清楚每个键是什么，返回的就是解析好的对象，不填就返回一段文字；onText(到现在为止的全文)＝边写边显示，只给不带 json 的用；onPart(到现在为止写完整的那部分对象)＝带 json 时用：长的内容写成一个列表，写好一项就先给用户看、先让用户用，别让用户干等全部写完，最后以 write 返回的那一整份为准；saveAs＝写完自动存进这个名字底下，用户中途退出也不会丢。"
    + "\n- qiu.say({ who, ask })：让某一个角色本人说话，who 是一个 id，ask 说清楚眼下发生了什么；同样带着TA的全套人设、心情和记忆，返回TA说的那段话。"
    + "\n- qiu.draw({ ask, who, size, saveAs })：画一张图，返回图片地址，直接给 <img> 的 src 或 CSS 背景用。ask＝画面里有什么、什么构图、什么画风或者要像照片，说清楚；who＝画里有谁，填选回来的 id 的数组，长相会照着他们的样子来；size 填 \"tall\" 竖、\"wide\" 横、\"square\" 方；saveAs 同上。quick 填 true＝快画，省时间，脸没那么像，给 Q 版小人、图标、贴纸、小道具这种小图用，立绘和照片不要填。一张要等一两分钟，等的时候给图留好位置、有动静。要留下来就 qiu.save 存那个地址。"
    + "\n- qiu.lore({ max, title })：打开秋秋机的世界书让用户挑几条，返回 [{ id, name }]，内容不给 app 看；把 id 的数组填进 write、say、draw 的 lore 里，写的时候就会照着那几条设定来。选了角色的，角色自己绑的世界书本来就带着，不用再选。"
    + "\n- qiu.send({ title, text, image, to })：把一段内容转发到聊天里，变成用户发出去的一张卡。会先弹一页给用户看，由用户挑发给谁、点了才发；to 填一个 id 就先替用户选上；image 填图片地址，会当照片一起发。返回 true 或 false（用户没发）。"
    + "\n- qiu.remember({ who, text })：让角色记住一件事，记进TA的长期记忆，以后聊天时想得起来。text 用第三人称把谁、什么时候、发生了什么说完整，单独拿出来也看得懂；同样先给用户看、能改，点了才记。返回 true 或 false。这两样不花模型调用，放成按钮让用户自己点，不自动弹。"
    + "\n- qiu.photo({ max, title, ask })：请用户给照片，从手机里选、或者当场让模型画一张都行，返回图片地址的数组，没选就是空数组；ask＝用户要画的话先替TA填好的一句画面，可以不填；直接给 <img> 用，要留下来就 qiu.save。要让模型或者角色看见这张照片，把地址放进 write、say 的 images 里（数组，最多 9 张）；放进 draw 的 images 里就是照着它画。"
    + "\n- qiu.remind({ title, date, time, repeat, note, who })：给用户记一条提醒，到点弹一下；qiu.event({ title, date, time, end, place, note, repeat })：写进用户的日历。date 写成 2027-01-31 这样，time、end 写成 08:30 这样，不填 time 就是一整天；repeat 填 none、daily（只有提醒能用）、weekly、biweekly、monthly、monthlyEnd、yearly；who＝让谁也知道，填 id 的数组。都会先弹一页给用户看、能改，点了才写进去，返回 true 或 false。"
    + "\n- qiu.speak({ who, text })：用这个角色的声音把一段字念出来，who 是一个 id，念完返回 true，被停掉返回 false；没配声音会报错，把原因显示给用户。放成一颗按钮，用户点了才念，一次念一段，不一打开就念；用户自己开了「自动念」的，带上 quiet: true，底下就不弹「在念」那一条。念过的同一段再念不花钱。qiu.voiced(id)：这个角色配没配声音，返回 true / false，不花钱；没配的就别摆念的按钮。想让画面跟着声音动（嘴、波纹），带上 onLevel: v => …，念的时候一秒二十来次给你此刻多响，0 到 1，停了给 0。qiu.hush()：停。"
    + "\n- qiu.life({ what })：看一眼用户最近的日子，只读。what 是数组，用得上哪样填哪样：calendar 这个月的日历，weather 今天的天气，ledger 这个月的账。第一次会问用户给不给看。返回 { calendar: [{ date, time, title, kind }], weather: { text, now, low, high }, ledger: [{ money, out, in, cats: [{ name, amount }] }] }；用户没给、或者没有数据的那一样是 null，页面照样要能用。"
    + "\n- qiu.widget({ html, size, update })：把一小块画面摆到用户的主屏上，不打开也看得见，点它就打开这个 app。html＝那一小块的画面，样式写在里面的 <style> 或 style 里，不能有脚本，铺满整块（宽高都用 100%），图片用 data: 地址；size 填 \"short\" 2×1、\"square\" 2×2、\"wide\" 4×1、\"large\" 4×2，一格大约 85px。第一次摆会给用户看一眼、点了才摆，所以放成按钮；内容变了就带 update: true 再调一次，已经摆着的悄悄换掉，没摆就什么都不做、返回 false。跟着日子走的字用记号写：{{until:2027-01-31}} 还有几天、{{since:2026-01-31}} 过了几天、{{month}} 月、{{day}} 日、{{weekday}} 星期几、{{daily:一句|另一句|再一句}} 每天换一句；每天会自己变，不用打开。要摆一个能在主屏上直接戳的摆件（人物、宠物、小玩意），就不给 html，给 poke: { image 图片的 data: 地址, fit: \"stand\" 透明底的小人站着／\"cover\" 照片铺满, name 名字, focus: [横, 纵] 铺满时别裁掉的那一点, spots: [{ x, y, w, h, lines: [戳这儿时说的话] }]（x、y 是那一块的正中，w、h 是多宽多高，可以不填）, lines: [连着戳时说的话] }，位置都按图片的 0 到 1 算；戳了会晃、会说一句，不花调用，点角上的箭头才打开 app。qiu.pokes()：上次打开以后在主屏上被戳了几下，返回 { total, spots: { 第几个: 几下 } }，读完清零。"
    + "\n- qiu.float({ key, poke, update, off })：放一个小人浮在秋秋机上面，哪一页都看得见，能拖、戳了会说话，不打开这个 app 也在；一个 app 能放好几个，key 各写各的。poke＝{ image 一张图（透明底的小人最好）, fit: \"stand\" 站着的小人 / \"cover\" 圆窗里的脸, name, focus: [脸在图里的横竖位置，0 到 1], lines: [连着戳好多下说的], spots: [{ x, y, lines }] 戳哪儿说什么, times: [{ from, to, lines }] 几点到几点说的, days: [{ m, d, lines }] 哪天说的, idle: [没人戳时自己说的], poses: { sleep, mad, happy, sit, own1 到 own12 } 睡着、生气、开心、坐着和自己加的样子的图（跟站着那张一样高的透明底图，矮的在画布里靠底放）, tm: { sleep: [[几点睡, 几点醒]] 按这个人的钟点（行程写了就照行程）, wake: \"clear\" 戳醒就清醒 / \"doze\" 接着睡 / \"grumpy\" 起床气, mad: 戳几下会烦，0 是不会, madFor: 气几秒, sit: 0 到 1 走完坐下的可能, react: { 碰上什么事: [换成哪几个样子] } 事的名字跟 on 一样，另有 poke 被戳、chat 跟别人聊天、rest 歇着 } 这个人的脾气，不给就不睡也不生气；spots 里 sore: true 是最碰不得的地方, on: { song 开始听歌（话里的 {歌} {人} 会换成正在放的）, back 隔了好久才回来, long 用了很久, low 快没电（苹果手机读不到）, read 在看书, study 在学习, ledger 在记账, forum 在逛论坛, takeout 在点外卖, shop 在逛商店, camera 在照相, wake 睡着被戳醒 } 每样一组话 }，话都由这个 app 先备好，戳的时候不花调用。off: true 收起来。qiu.floats() 看现在浮着哪几个；qiu.pokes() 里的 floats 是每个 key 被戳了几下。qiu.floatChat({ who: [两到四个 key], list: [[{ k: 谁的 key, s: 说什么 }]] })：备好他们之间的对话，这几个浮着的小人凑到一起就放一段，不花调用；每次交整份，空的就是删掉。"
    + "\n- qiu.wait(名字, onText)：刚打开时用，问一下上次 saveAs 这个名字的那份写完没有；还在写就等它写完并返回，没有在写的就返回 null。"
    + "\n- qiu.pick({ max, me, title })：打开秋秋机的选人页，返回 [{ id, name, avatar }]；me 填 true＝可以选用户自己（id 是 \"me\"）；avatar 是图片地址，可能是空的。用户没选就返回空数组。"
    + "\n- qiu.cast()：以前选过的人，同样的格式。qiu.me()：用户的 { name, avatar }；用户自己不用先选，who 里直接填 \"me\" 就算上。qiu.now()：现在的时间，直接返回一个 Date（跟着用户设的钟），不用 await（写了 await 也照样拿到 Date）。"
    + "\n- qiu.save(名字, 值)、qiu.load(名字, 没存过时给什么)、qiu.remove(名字)、qiu.keys()：存东西，值可以是文字、数字、列表、对象，关掉再开还在。"
    + "\n- qiu.saveImage(图片地址, 文件名)：把一张图存到用户手机上，返回 true 或 false。画出来的图旁边都放一个「存到手机」和一个「转发到聊天」（qiu.send 带上 image），让用户自己点。"
    + "\n- qiu.weather({ city, who })：查天气，不花模型调用。city 填一个城市名；who 填选回来的角色 id 就查TA住的地方；都不填就是用户自己所在的城市。返回 { place 地名, temp 现在几度, desc 晴/多云/小雨这样的字, high 今天最高, low 最低, rain 今天下雨的可能（百分数）}。查不到会报错，显示原因就好。"
    + "\n- qiu.where({ city, who })：查一个地方的坐标，返回 { name, lat, lng }，参数跟 weather 一样，可以拿来算两个人隔多远。"
    + "\n- qiu.map({ title, points })：盖一整页地图给用户看，用户关掉才返回。points 是 [{ name, note, city 或 who 或 lat/lng }]，最多 100 个点。小窗里画不了地图，要看地图就用这个。"
    + "\n- qiu.file({ title, note })：让用户从手机里挑一个文件（照片用 qiu.photo），会先盖一页，用户点了按钮才去挑；没挑就返回 null。返回 { name, type, size, text 或 url }：文字类文件（txt、md、csv、json、字幕这些）给 text 原文，别的给 url（data: 地址）。要留下来就 qiu.save；文字要让模型读，就放进 qiu.write 的 ask 里。"
    + "\n- qiu.bond(id 或 id 的数组)：看一眼选回来的角色和用户现在怎么样，不花调用，不填就是选过的所有人。返回 [{ id, name, affinity 好感 0 到 100, relation 关系（可能是空的）, together 在一起第几天（没在一起是 0）, mood 现在的心情（可能是空的）, doing 现在在做什么（可能是空的）}]。拿来做好感面板、状态卡、进度条；只是看，改不了。"
    + "\n- qiu.log(一句话)：用户在这个 app 里做成了一件事，就记一句给角色知道，聊天时TA会顺口提起。第三人称、写具体的那件事、四十字以内，不写「用户」，直接从做了什么写起；做成一件记一句，点来点去不记。不花调用。第一次会问用户让谁知道，用户不要就什么都不记，不用管返回什么。做得成事情的 app 都该记。"
    + "\n- qiu.daily({ title, ask, who, json, weather, saveAs })：让秋秋机每天自己把一份新的备好，用户不用等。第一次会问用户要不要开（一天花一次调用），返回 true 开着、false 没开；放成一颗用户自己点的开关，说清楚一天花一次。参数跟 write 一样，title＝备的是什么（八个字以内），weather 填 true 就把当天天气一起交给模型；从第二天起，每天写好存成 { date: \"2027-01-31\", value } 放在 saveAs 那个名字下，打开时 qiu.load 出来，date 是今天就直接摆上。日期、上一次写的那份会自动带上，不用写进 ask；ask 里提到的东西变了（多了一件、换了人）就再调一次把新的 ask 交上来，开着的时候不会再问。qiu.daily(null)：关掉。"
    + "\n- qiu.closet(id 的数组)：看衣柜，返回 [{ id, sets: [{ name, note, occasion }] }]，只有文字没有照片；用户自己的填 \"me\"，第一次会问给不给看，没给就是空的。穿搭、照相、换装用得上就别让用户重填一遍。"
    + "\n- qiu.looks(id 或 id 的数组)：看选过的角色在「近在指尖」里画好的立绘，返回 [{ id, looks: [{ name 哪一身, now 是不是正穿着, key, at: { chin 下巴, x 和 y 胸口，都是在图里的位置 0 到 1 } 没认过是 null, live: { a 嘴微张 b 嘴张开 e 眼皮合上，各是 { key, r: [左,上,宽,高] 在图里的位置 0 到 1 } }，边上透明的小图，贴在同一张立绘上就能动嘴、眨眼，f 是挂着哪几种表情时眼皮也对得上，没画过是 null, faces: [{ name 表情, key }] }] }]，每个人还带 figs: [{ key, name }]，是抠好底的 Q 版小人；没画过的 looks 是空的；qiu.look(key) 拿到那张图的地址，给 <img> 用，要留就 qiu.save。不花调用。要立绘的 app 先问这个，没有再让用户画。"
    + "\n- qiu.schedule(id 或 id 的数组)：看选过的角色今天的行程，返回 [{ id, name, now: 正在做第几段（从 0 数，没有是 -1）, list: [{ time, title, place }], life: { asleep 行程写着在睡没有（没行程是 null）, hour 那边几点（带小数）, ease 这会儿的耐心，1 是平常 } }]，没排过行程的 list 是空的。不花调用。"
    + "\n- qiu.emotes({ who, max })：TA能用的表情包，返回 [{ name, url }]，url 直接给 <img>，可能是空的。qiu.say 里加 emote: true，TA就可以顺手配一张，这时返回的是 { text, emote: { name, url } 或 null }，不再是一段字。"
    + "\n- qiu.post({ text, image, title, to })：起个稿发朋友圈或论坛，to 填 \"moments\" 或 \"forum\"，发论坛要有 title。先弹一页给用户看、能改能换地方，点了才发，返回 true 或 false。放成按钮。"
    + "\n- qiu.pay({ title, amount, currency, note })：用用户在秋秋机里的钱包付一笔（订房、买东西、充值、门票这类），title＝买的是什么，amount＝数字，currency 不填就是人民币，也可以是 USD、JPY、EUR、KRW 这些，note＝付款页上给用户看的明细（日期、几晚、几个人）。会弹一页付款页，用自己的余额还是亲属卡由用户挑，点了才扣（用户可以设成以后不用问，那就直接扣）；付了返回 { id, amount }（amount 是折成人民币实付的），没付或者钱不够返回 false，这时什么都别给用户，留在原来那一步让用户能再试。把 id 跟订单一起存，退款要用。qiu.refund(id, { amount, title })：取消订单时把那一笔退回去，amount 不填就是全退，用户点了才退，返回 { id, amount } 或 false，返回了才把订单标成取消。qiu.earn({ title, amount })：给用户钱（奖金、卖东西的收入），用户点了才进账，多少都行，currency 同上，返回 { id, amount } 或 false。钱包里有多少不给 app 看。都放在用户自己点的按钮后面，不花调用。游戏里自己的金币、积分用不着这几样，自己存就行；用户没说要真花钱、又看不出该花的，就用自己的金币。"
    + "\n- qiu.record({ max, title, note })：请用户对着手机说一段（max＝最多几秒，不填就是 5 分钟），note＝要用户照着念的字，可以不填。返回 { text 说了什么, seconds 几秒, url 录音 }，没录就是 null；url 给 <audio> 放，要留就 qiu.save；让TA听见就把 text 放进 say 的 ask。"
    + "\n- qiu.status(一句话)：给这个 app 留一句现状，200 字以内：这个 app 现在整体怎么样，比如这周一共记了多少、养的东西长到哪一步。跟 qiu.log 不一样：log 记刚做成的一件事，两天里TA自己会提；status 一直留着、有新的就覆盖，只有用户在聊天里提到这个 app 的名字才翻出来。以后用户在聊天里提到这个 app 的名字，角色会读到这一句；有新进展就更新，空字符串清掉。不花调用。"
    + "\n- qiu.chat({ who, n })：读用户和选回来的一个角色最近 n 句单聊（默认 30，最多 300）。第一次会问用户，同意了才给，不同意返回 null。返回 [{ from: 'me' 或角色名, text, ts }]，按时间先后。不花调用。"
    + "\n- qiu.ping({ who, at, after, ask, invite })：排一次「角色主动来找用户」：到点时角色在单聊里照自己的口气发消息。at＝时间戳，或者 after＝几分钟后；ask＝TA为什么来找、要说的事（比如番茄钟结束了、该来浇花了、想约她玩一局）；invite 默认 true，会跟着一张能直接打开这个 app 的卡片，false 就只发消息。多久一次由 app 自己决定，每次到点前再排下一次；最多同时排 10 条。第一次会问用户。返回这条的 id，qiu.unping(id) 取消，qiu.unping() 全清。每发一次花一次调用。"
    + "\n- qiu.saveFile({ name, text, url, type })：把一份东西存成文件放到用户手机上，会先问用户一句，点了才存，返回 true 或 false。text＝文字内容（导出记录、日记、表格就写成 csv）；url＝data: 地址（图片之类）；name 带上后缀，比如 \"账本.csv\"。放成按钮让用户自己点。"
    + "\n- qiu.share({ title, text, kind, data })：往外放一条刚发生的事，用户的别的 app 能听到。title＝一句话说清发生了什么，text＝要紧的细节，写全人名和东西，别的 app 只看得到这几句；kind＝哪一类（自己定一个短词），data＝要给别的 app 用的小对象，2000 字以内。做成一件值得说的事时放一条（破了案、来了客人、养的东西长大了），不要点一下就放一条。不弹窗、不花调用。"
    + "\n- qiu.hear({ n, kind, since, ask })：听用户别的 app 里刚发生的事，有用户自己造的，也有秋秋机自带的朋友圈、论坛、一起读、小房间（kind 就是「朋友圈」「论坛」「一起读」「小房间」），返回 [{ id, app 哪个 app, title, text, kind, data, ts }]，按时间先后，可能是空的；since＝只要这个时间戳以后的。第一次会请用户勾要听哪几个 app，没同意返回 null，所以第一次放在用户点的按钮里（「接上别的 app」）；打开时悄悄看一眼就填 ask: false，没接上过就返回 null、不弹窗。听来的事可以写进 write、say 的 ask 里，让这里的人知道。不花调用。"
    + "\n- qiu.hand({ title, text, image, data })：带着东西跳进用户的另一个 app。先弹一页让用户挑去哪个，挑了就打开那个，返回 true；没挑返回 false。放成按钮。qiu.given()：刚打开时问一句有没有别处带东西过来（别的 app，或者用户在聊天、相册、朋友圈、论坛里点了「带去造物集」），有就返回 { from 哪个 app, title, text, image, data }，没有是 null；只拿得到一次，拿到就直接摆进该放的地方，要留就 qiu.save。"
    + "\n- qiu.room：和好友在一间房里比战绩、看进度，不用同时在线，不花调用。await qiu.room.make() 开一间、await qiu.room.join(房间码) 进一间，都会先问用户，返回 { code 房间码, id 我的号 }，不同意是 null；放成按钮，code 配一颗复制。await qiu.room.now()：刚打开时问一句在不在房里，不在是 null。await qiu.room.put(对象)：放我自己的最新一条，每人只留一条、后放的盖掉前面的，两万字符以内（头像缩到 80px 的小图），名字、分数、日期都自己写进去；分数变了就放一次，不要定时放。await qiu.room.list()：房里每个人的最新一条 [{ id, me 是不是我, at 时间戳, data }]。qiu.room.on(函数)：谁的变了就带着新的 list 调一次函数，打开时挂一次。await qiu.room.leave() 退出。一间最多 100 人，满了 join 会报错，把原因显示给用户；人多时名次表要能滚、自己那行一眼找得到。没有服务器，不能当聊天用，也防不了作弊；要传话（比如戳一下谁）就写在自己那条里，写上给谁的 id 和时间。拿到的 data 是别人放的，文字用 textContent 画，少了哪样都要照样能用。"
    + "\n- 翻译不用做：角色写的、说的是外语时，秋秋机会自己在页面上那段字后面挂一颗「译」，点开就是中文；拿到手的都是原文，照常显示、照常存。"
    + "\n- 写字和让TA说话时可以加 cheap: true：抽签、起名、打分、分类这种不用写得好的杂活走用户便宜的那条线路，省用户的钱；要写得像样的（信、日记、TA说的话）别加。"
    + "\n- qiu.scores()：年末的信里角色给用户写的歌，返回 [{ id, title, who 谁写的, year, ready 编没编好曲 }]，第一次会问用户给不给，所以放在用户点的按钮里；没有就是空的。qiu.score(id)：拿编好曲的那首，返回 { title, who, url 一段 wav 的 data: 地址, bpm, meter 每小节几拍, start 第一拍在第几秒, beats 一共几拍, lines: [{ t 第几秒, text 哪一句词 }], lyrics }，没编曲会报错说明怎么办。要等几秒，不花调用。适合音游、歌词本、播放器。"
    + "\n- qiu.songs()：用户「一起听」歌库里的歌，[{ id, title, artist }]，可能是空的。qiu.play(id)：放这一首，在秋秋机自己的播放条里放，关掉 app 还在放。不能搜歌、不能放歌库以外的。qiu.lists()：能整张放的歌单，[{ id, name, count, from: \"listen\" 一起听里的／\"netease\" 用户网易云账号里的 }]。qiu.playList({ id 或 link 网易云歌单的分享链接, shuffle })：整张连着放，返回 { name, count }。qiu.pause()：停下正在放的歌。用户自己传的声音走 qiu.file，拿到 data: 地址转成 Blob 再给 <audio>，能直接 qiu.save。"
    + "\n- qiu.toast(一句话)：弹一句提示。qiu.copy(文字)：复制。qiu.close()：退出这个 app。"
    + "\n【花钱的地方】qiu.write、qiu.say、qiu.draw、qiu.speak 每调一次就花用户一次调用：只在用户点了按钮以后才调，不在打开时自动调，不循环调，失败了显示原因和一个「再试一次」让用户自己点。写的过程中按钮变成不能点，界面上看得出正在写。"
    + g.GenFrame.design["好看"]
    // 她 2026-12-24 拿一份造出来的给我看：「不像正经app」（一条长页滑到底、走完就没了）、标题标签价钱挤一行全折成两截。两条她点头加的
    + "\n【像个真 app】打开第一眼就是能动手的地方，介绍的话收进要看才点开的地方。内容不全堆在一条从上滑到下的长页里：几样不同的事分成几页，用底下的栏或者它那样东西自己的翻法（翻页、抽屉、标签）切换，一页只管一件事；一步一步走的，画面上只放现在这一步。用着会攒下东西：做过的自动留一份，能翻回去看，下次打开接着上次的来，而且看得出跟上次不一样了。删掉和重新开始放在不显眼的地方，点了先问一句。用户要的就是一张单页、或者一个只干一件事的小东西，就照用户说的，不硬加页和栏。"
    // 她 2026-12-24：造出来的衣橱里摆着八件编的衣服，连「穿过 2 次」都是编的
    + "\n【不编用户的东西】该由用户自己放进来的（用户的物品、照片、记录、次数、日期、花销、去过的地方），第一次打开就是空的，数字从 0 起：不预先摆几样凑数，不写假记录，不拿示例当成用户真有的，交给模型写内容时也只给用户真放进来的，不让它编出用户没有的。空着的地方画得好看，直接摆一个能放第一样进去的按钮。本来就该由 app 备好的（游戏里的关卡和道具、题目、签文、可选的分类和样式）照常写好。"
    + g.GenFrame.design["窄屏排版"]
    + g.GenFrame.design["动起来"]
    + "\n【标题栏】外面那条标题栏会用页面最上边的颜色，看起来跟页面是一整块：在 <meta name=\"theme-color\" content=\"\"> 里写上页面最顶端那一行的颜色（六位色号）；页面顶端从这个颜色起头，不在最上面压一条别的颜色。中途整页换色时把它的 content 一起改掉。画面本身就是主角、要铺满整个屏幕的（看图、摄影、游戏、立绘），在 <head> 里加 <meta name=\"qiu-full\" content=\"1\">：标题栏撤掉，只在左上右上各浮一颗小圆钮；页面从屏幕最顶端画起，自己的字和按钮放在 var(--qiu-top) 以下。满屏都要按的游戏，开打时调 qiu.quiet(true)，把秋秋机压在页面上的浮球浮窗先藏起来，停下或打完调 qiu.quiet(false) 放回来。"
    + "\n【字体】想要圆圆胖胖、活泼一点的字：<head> 里写 <meta name=\"qiu-font\" content=\"kuaile\">，CSS 里用 font-family: \"qiu-kuaile\", \"PingFang SC\", sans-serif，字由秋秋机装好；它只有一种粗细，别写加粗。不把字体文件塞进代码里。"
    + "\n【配色】秋秋机现在的颜色在 CSS 变量里：--qiu-bg 底、--qiu-card 卡片、--qiu-ink 字、--qiu-sub 次要的字、--qiu-line 线、--qiu-accent 强调色；想跟着机子就用它们，想有自己的样子就自己定，字和底要看得清。"
    + "\n【页面上的字】按钮、标题、提示、说明、预先写好的条目和事件，都照真东西上印的、平常人说的话来写：短、具体，按钮写点了会怎么样，说明写怎么用。不写抒情的副标题、不写口号，不堆形容词和四字词，不用「不是……而是……」「仿佛」「悄悄」「温柔」这类现成的文艺腔。交给 qiu.write、qiu.say、qiu.draw 的 ask 也一样，只把事情说清楚：谁、在哪、发生了什么、要写成什么、多长；不在里面替角色规定性格和口气，不塞现成的句子让模型照抄。角色说的话，上面只标是谁，不给它起一个带性格的标题。"
    + g.GenFrame.design["写法"]
    + "\n【名字和图标】<title> 里写 app 名，最多 8 个字；<meta name=\"description\" content=\"\"> 里一句话说它是干什么的；图标放在 <script type=\"image/svg+xml\" id=\"appicon\"> 里，一个 viewBox=\"0 0 24 24\" 的 svg，只用线条，fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\"，圆头圆角。";
  const MB = () => g.MakerBuild;
  const PIC_LINE = n => n ? "\n\n【用户附的图】跟着的 " + n + " 张图是用户给的参考：截图、照着做的样子、草图都可能。照图里的布局、颜色、内容来理解用户要的，图和文字冲突时以文字为准。" : "";
  const buildInstruction = (want, cur, n) => SPEC + PIC_LINE(n)
    + (cur ? "\n\n【现在这一份】\n" + cur + "\n\n【用户想改的地方】\n" + want + "\n只改这些，别的保持原样；用户已经存下的东西要还读得出来，save 用过的名字和结构不变。\n\n" + MB().PATCH_RULE
      : "\n\n【用户想要的 app】\n" + want + "\n把它做成一个真能用的 app：想清楚用户打开以后一步一步要做什么，每个按钮点了都有结果。照【好看】【动起来】那两段做到能拿出去给人看的程度，不交草稿。\n\n交出完整的一份 HTML，从 <!doctype html> 写到 </html>，不省略、不解释。");
  function parseBuilt(raw) {
    const html = g.GenFrame.pickHtml(raw);
    if (!html) throw new Error("没写出网页来。模型回的是：" + S(raw).slice(0, 160));
    if (!/<\/html>\s*$/i.test(html)) throw new Error("写到一半断了（写出了 " + html.length + " 个字），再点一次；老是断就把要求说简单点，或者换个写得长的模型");
    return readFileText(html);
  }

  // ───────── 造：不挂在页面上，走开照样写完 ─────────
  const BG = () => g.BackgroundGeneration;
  const buildKey = id => "maker:build:" + (id || "new");
  // 写一份新的，或者只交改动的那几段贴进去。贴不上、脚本读不通就不存，原来那份不动
  // 写到一半没写成的留着（她 2026-12-24「加吧」）：b:＝造和改、p:＝打磨、s:＝分步的那一块。连同那次的要求一起存，接的时候要求一个字不变
  //   边写边留（十秒一回），锁屏被系统杀掉、关了页面，回来也接得上
  const HF = k => "x_mkHalf_" + k, HALF_MIN = 800, HALF_KINDS = ["b:", "p:"];
  const halfOf = k => { const x = loadJSON(HF(k), null); return x && x.ins && S(x.text).length >= HALF_MIN ? x : null; };
  const dropHalf = k => drop(HF(k));
  // slot：{ key, resume 接上回的, base 照着哪份代码写的, more 跟着一起存的 }
  // 代码里塞着的图、字体、声音（她 2026-12-26「塞 做吧」：一份字体就近百万字）：发给模型、摆进「看代码」之前换成一个小记号，写完再原样放回去。
  //   box 按出现的先后排，同一坨只占一个号；同一份代码每次换出来都一样，接着写的时候对得上
  const FAT_RE = /data:[\w.+-]+\/[\w.+-]+(?:;[\w=.+-]+)*;base64,[A-Za-z0-9+\/=]{2000,}/g, SLIM_RE = /data:qiu-keep\/(\d+);base64,KEEP/g;
  const slim = (html, box) => S(html).replace(FAT_RE, m => { let i = box.indexOf(m); if (i < 0) i = box.push(m) - 1; return "data:qiu-keep/" + (i + 1) + ";base64,KEEP"; });
  const fatten = (html, box) => S(html).replace(SLIM_RE, (m, i) => box[i - 1] || m);
  async function writeCode(props, instruction, cur, update, images, slot) {
    const box = [], whole = cur || (slot && slot.base) || "", thin = whole ? slim(whole, box) : "";
    if (box.length) { instruction = instruction.split(whole).join(thin) + "\n\n代码里写着 data:qiu-keep/数字;base64,KEEP 的，是放在里面的图和字体，太长先收起来了：原样留着，别删别改。"; if (cur) cur = thin; if (slot && slot.base) slot = Object.assign({}, slot, { base: thin }); }
    const r = await writeThin(props, instruction, cur, update, images, slot);
    return box.length ? Object.assign({}, r, { html: fatten(r.html, box) }) : r;
  }
  async function writeThin(props, instruction, cur, update, images, slot) {
    const half = slot && slot.resume ? halfOf(slot.key) : null, base = cur || (slot && slot.base) || "";
    if (slot && slot.resume && !half) throw new Error("上次写的那半份已经不在了，从头写一遍吧");
    if (half) { instruction = half.ins; if (base && instruction.indexOf(base) < 0) { dropHalf(slot.key); throw new Error("那半份是照改之前的代码写的，接不上了，从头写一遍吧"); } } else if (slot) dropHalf(slot.key);
    let kept = Date.now(); const keep = slot ? (f, end) => { if (!end && Date.now() - kept < 10000) return; kept = Date.now(); const t = f(); if (t.length >= HALF_MIN && /<!doctype|<html|@@原文/i.test(t)) saveJSON(HF(slot.key), Object.assign({}, slot.more, { ins: instruction, text: t })); } : null;
    let last = 0; const slow = u => { const n = Date.now(); if (n - last > 400) { last = n; update(u); } };
    const { text } = await MB().writeAll((ins, sofar, onText) => props.onBuild(ins, (d, full) => onText(full), sofar, images), instruction, cur ? MB().donePatch : MB().doneHtml, slow, half ? half.text : "", keep);
    if (slot) dropHalf(slot.key);
    if (!cur || (MB().doneHtml(text) && !/^@@原文/m.test(text))) { const r = parseBuilt(text), bad = MB().syntaxBad(r.html); if (bad) throw new Error("写出来的代码读不通（" + bad + "），没存。再点一次"); return r; }
    const list = MB().parsePatch(text); if (!list.length) throw new Error("没写出要改哪里。模型回的是：" + text.slice(0, 160));
    const p = MB().applyPatch(cur, list);
    if (p.miss.length) throw new Error("有 " + p.miss.length + " 处跟现在的代码对不上，没存，app 还是原来的样子。再点一次。对不上的开头是：" + p.miss[0].from.trim().slice(0, 60));
    const bad = MB().syntaxBad(p.html); if (bad) throw new Error("改出来的代码读不通（" + bad + "），没存，app 还是原来的样子。再点一次");
    return readFileText(p.html);
  }
  // 第一次做出来：桌子跟着 app 走，角色记一条一起做过
  function linkDesk(props, desk, a, seen) {
    if (!desk || !deskOf(desk)) return;
    const mate = deskOf(desk).charId; patchApp(a.id, { desk, mate });
    patchDesk(desk, d => ({ appId: a.id, cut: seen, rows: d.rows.concat([{ role: "note", content: "造出来了：「" + a.name + "」", ts: Date.now() }]) }));
    saveJSON(DESKS, desksOpen().filter(x => x !== desk)); if (props.onMadeWith) props.onMadeWith(mate, { name: a.name, desc: a.desc });
  }
  // images 不填＝工作间里动手，图从聊的那一段里取
  function startBuild(props, id, want, desk, images, resume) {
    const fromTalk = !images && desk; images = (images || []).slice(0, PIC_MAX);
    const hk = "b:" + (id || desk || "new"), old = resume ? halfOf(hk) : null; if (old) want = S(old.want);
    const seen = old ? old.seen || 0 : desk && deskOf(desk) ? deskOf(desk).rows.length : 0;
    return BG().start(buildKey(id || desk), { label: "在造" }, async update => {
      if (fromTalk && deskOf(desk)) { const d = deskOf(desk); images = await readPics(d.rows.slice(d.cut || 0, seen)); }
      const cur = id ? htmlOf(id) : "", r = await writeCode(props, buildInstruction(want, cur, images.length), cur, update, images.length ? images : undefined, { key: hk, resume, more: { want, seen } });
      if (!id) { const a = newApp(Object.assign({ src: "mine" }, r)); patchApp(a.id, { want: want.slice(0, 2000) }); linkDesk(props, desk, a, seen); say("「" + a.name + "」造好了，主屏最后一页也有它的图标"); if (g.Notify) g.Notify.push({ title: "「" + a.name + "」造好了", body: "在造物集里，主屏最后一页也有图标", tag: "maker-" + a.id, screen: "maker" }); return a.id; }
      if (!appOf(id)) throw new Error("这个 app 已经删掉了");
      if (htmlOf(id) !== cur) throw new Error("写的时候这份代码又被改过了，没存。再点一次");
      setHtml(id, r.html); if (r.icon) patchApp(id, { icon: r.icon }); if (desk) patchDesk(desk, d => ({ cut: seen, rows: d.rows.concat([{ role: "note", content: "改好了", ts: Date.now() }]) })); say("「" + appOf(id).name + "」改好了"); return id;
    });
  }

  // 再打磨一遍：整份重写一遍样子，功能对过数才存；换下来的照样进「以前的版本」
  function startPolish(props, id, hint, images, resume) {
    return BG().start(buildKey(id), { label: "在打磨" }, async update => {
      const cur = htmlOf(id), r = await writeCode(props, MB().polishInstruction(SPEC, cur, hint, images.length), "", update, images, { key: "p:" + id, resume, base: cur }), lost = MB().lostParts(cur, r.html);
      if (!appOf(id)) throw new Error("这个 app 已经删掉了");
      if (htmlOf(id) !== cur) throw new Error("磨的时候这份代码又被改过了，没存。再点一次");
      if (lost.length) throw new Error("磨完少了原来有的东西（" + lost.slice(0, 5).join("、") + "），没存，app 还是原来的样子。再点一次");
      setHtml(id, r.html); if (r.icon) patchApp(id, { icon: r.icon }); say("「" + appOf(id).name + "」打磨好了"); return id;
    });
  }

  // ───────── 分几步造：一份单子一条，写完一块存一块，停在哪儿都能接着写 ─────────
  const PK2 = id => "x_mkPlan_" + id, PLANS = "x_makerPlans";
  const planOf = id => { const p = loadJSON(PK2(id), null); return p && p.want ? p : null; };
  const plansOpen = () => { const l = loadJSON(PLANS, []); return (Array.isArray(l) ? l : []).filter(planOf); };
  const patchPlan = (id, v) => { const p = planOf(id); if (!p) return null; const n = Object.assign({}, p, v); saveJSON(PK2(id), n); pinged(); return n; };
  const dropPlan = id => { saveJSON(PLANS, plansOpen().filter(x => x !== id)); drop(PK2(id)); dropHalf("s:" + id); pinged(); };
  const planKey = id => "maker:plan:" + id;
  function newPlan(want, desk) {
    const id = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    saveJSON(PK2(id), { want, desk: desk || "", seen: desk && deskOf(desk) ? deskOf(desk).rows.length : 0, parts: [], at: 0, appId: "" }); saveJSON(PLANS, [id].concat(plansOpen())); return id;
  }
  // 从工作间过来的单子：聊天里发过的图，列步骤和写第一块的时候带上（整个样子是第一块定的）
  const planPics = async p => p && p.desk && deskOf(p.desk) ? readPics(deskOf(p.desk).rows.slice(0, p.seen)) : [];
  const startPlan = (props, id) => BG().start(planKey(id), { label: "在列步骤" }, async () => {
    const p = planOf(id), pics = await planPics(p), d = MB().readPlan(await props.onPlan(MB().planInstruction(SPEC + PIC_LINE(pics.length), p.want), pics)); patchPlan(id, Object.assign(d, { at: 0 })); return "";
  });
  const startSteps = (props, id) => BG().start(planKey(id), { label: "在分步造" }, async update => {
    for (;;) {
      const p = planOf(id); if (!p) throw new Error("这份单子已经收掉了"); if (p.at >= p.parts.length) break;
      const a = p.appId ? appOf(p.appId) : null; if (p.appId && !a) throw new Error("做到一半的那个 app 已经删掉了");
      const cur = a ? htmlOf(a.id) : ""; update({ k: p.at, n: 0 });
      const pics = p.at ? [] : await planPics(p), ins = MB().stepInstruction(SPEC + PIC_LINE(pics.length), p, p.at, cur), half = halfOf("s:" + id);   // 单子和代码都没动过才接得上，动过就从这一块的头写
      const r = await writeCode(props, ins, cur, u => update(Object.assign({ k: p.at }, u)), pics.length ? pics : undefined, { key: "s:" + id, resume: !!half && half.ins === ins });
      if (!planOf(id)) throw new Error("这份单子已经收掉了");
      if (!a) { const made = newApp(Object.assign({ src: "mine" }, r, { name: p.name || r.name, desc: p.desc || r.desc })); patchApp(made.id, { want: p.want.slice(0, 2000) }); linkDesk(props, p.desk, made, p.seen); patchPlan(id, { appId: made.id, at: p.at + 1 }); }
      else { if (!appOf(a.id)) throw new Error("做到一半的那个 app 已经删掉了"); if (htmlOf(a.id) !== cur) throw new Error("写的时候这份代码又被改过了，这一块没存。点「接着写」"); setHtml(a.id, r.html); if (r.icon) patchApp(a.id, { icon: r.icon }); patchPlan(id, { at: p.at + 1 }); }
    }
    // 单子晚一拍再收：先收的话单子那一页当场就没了，接不住「写完了」这一下，跳不进做好的 app
    const app = planOf(id).appId; setTimeout(() => dropPlan(id), 0); say("「" + appOf(app).name + "」全部造好了，主屏最后一页也有它的图标"); return app;
  });

  // ───────── 小零件 ─────────
  const css = {
    btn: (c, solid) => ({ minHeight: 44, padding: "0 16px", borderRadius: 4, border: "1.5px solid " + c.dye, background: solid ? c.dye : "transparent", color: solid ? c.onDye : c.dye, fontFamily: F_BODY, fontSize: fs(14), whiteSpace: "nowrap" }),
    link: c => ({ minHeight: 44, padding: "0 4px", background: "transparent", border: "none", color: c.dye, fontFamily: F_BODY, fontSize: fs(13), textDecoration: "underline", textUnderlineOffset: 4 }),
    field: c => ({ width: "100%", boxSizing: "border-box", padding: "11px 12px", border: "1px solid " + c.line, borderRadius: 4, background: c.card, color: c.ink, fontFamily: F_BODY, fontSize: fs(16), lineHeight: 1.6, outline: "none", resize: "none" })
  };
  function useColors() {
    const p = (k, v) => typeof pageColor === "function" ? pageColor("maker", k, v) : v;
    return { bg: p("bg", "#dfe5e6"), card: p("bg2", "#f8f9f7"), ink: p("ink", "#22303a"), sub: p("sub", "#5d6c74"), line: p("line", "#bac6c9"), dye: p("tint", "#24516b"), onDye: "#ffffff" };
  }
  function Face({ app, size, bg, ink }) {
    const F = g.PhoneCustom && g.PhoneCustom.IconFace, z = size || 46;
    return h("div", { "data-wk": "makerface", style: { width: z, height: z, borderRadius: Math.round(z * .26), overflow: "hidden", flexShrink: 0 } },
      F ? h(F, { app, size: z, bg: bg || "hsl(" + (app.hue || 0) + ",32%,86%)", ink: ink || "hsl(" + (app.hue || 0) + ",42%,28%)" }) : null);
  }
  // 每样东西挂出来用它自己的颜色：代码里写了主色就用它（不跟着最后停在哪一页变），没写用打开时页面顶上那个色，都没有就按名字给一个
  function toneOf(app, html) {
    let v = null; { const m = /<meta[^>]+name=["']theme-color["'][^>]*content=["']#([0-9a-f]{6})["']/i.exec(html || htmlOf(app.id)); if (m) v = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); }
    if (!v && Array.isArray(app.bar) && app.bar.length === 3) v = app.bar;
    if (!v) return { bg: "hsl(" + (app.hue || 0) + ",30%,38%)", ink: "#ffffff" };
    return { bg: "rgb(" + v.join(",") + ")", ink: v[0] * .299 + v[1] * .587 + v[2] * .114 < 150 ? "#ffffff" : "#22252a" };
  }
  // 牌子上印的：有图标印图标，没图标印名字头一个字
  const Mark = ({ app, tone, size }) => app.icon || !S(app.name) ? h(Face, { app, size, bg: "transparent", ink: tone.ink })
    : h("div", { "data-wk": "makerface", style: { width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", color: tone.ink, fontFamily: F_DISPLAY, fontSize: Math.round(size * .74), lineHeight: 1 } }, [...S(app.name)][0]);
  // 顶上是染成一色的棚布；首页的棚布底下垂着一排花边
  const Top = ({ c, zh, sub, onBack, awning }) => h("div", { "data-wk": "makertop", style: { position: "relative", flexShrink: 0, zIndex: 3 } },
    h(Head, { zh, sub, bg: c.dye, ink: c.onDye, noLine: true, onBack }),
    awning ? h("div", { "aria-hidden": "true", "data-wk": "makerawning", style: { position: "absolute", left: 0, right: 0, top: "calc(100% - 1px)", height: 24, display: "flex", pointerEvents: "none", filter: "drop-shadow(0 4px 3px rgba(0,0,0,.18))" } },
      Array.from({ length: 11 }, (_, i) => h("i", { key: i, style: { flex: 1, borderRadius: "0 0 50% 50% / 0 0 62% 62%", background: i % 2 ? c.card : c.dye } }))) : null);
  // 洞洞板：后面这面墙，东西都挂在上面
  const board = c => ({ backgroundColor: c.bg, backgroundImage: "radial-gradient(circle at 50% 50%, " + c.line + " 0 1.6px, transparent 2.2px)", backgroundSize: "22px 22px", backgroundPosition: "center top" });
  // 吊牌：上半截是它自己的颜色和图标，下半截写名字；一根线挂在钉子上，挂得有点歪
  function Tag({ c, app, tone, onClick, part, i, children, foot }) {
    const clip = "polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 0 100%, 0 16px)";
    return h("div", { "data-wk": "makertag", "data-part": part, style: { position: "relative", minWidth: 0, paddingTop: 26, transform: "rotate(" + [-.9, .7, .5, -.6][i % 4] + "deg)", transformOrigin: "50% 0", filter: "drop-shadow(0 3px 5px rgba(20,30,40,.2))" } },
      h("svg", { "aria-hidden": "true", width: 44, height: 40, viewBox: "0 0 44 40", style: { position: "absolute", left: "calc(50% - 22px)", top: 0, zIndex: 1, pointerEvents: "none" } },
        h("path", { d: "M22 5C13 16 15 28 22 36C29 28 31 16 22 5Z", fill: "none", stroke: c.card, strokeWidth: 1.6 }), h("circle", { cx: 22, cy: 5, r: 4.2, fill: c.ink }), h("circle", { cx: 20.8, cy: 3.8, r: 1.2, fill: "#fff", opacity: .6 })),
      h("div", { style: { clipPath: clip, background: c.card } },
        h("button", { onClick, className: "active:opacity-80", style: { width: "100%", padding: 0, border: "none", background: "transparent", textAlign: "left", color: c.ink, display: "block" } },
          h("div", { style: { position: "relative", height: 88, background: tone.bg, display: "flex", alignItems: "center", justifyContent: "center", paddingTop: 12, boxSizing: "border-box" } },
            h("span", { "aria-hidden": "true", style: { position: "absolute", left: "calc(50% - 5px)", top: 6, width: 10, height: 10, borderRadius: 5, background: c.bg, boxShadow: "0 0 0 2px " + tone.ink } }),
            h(Mark, { app, size: 56, tone })),
          h("div", { style: { padding: "10px 12px 11px", minHeight: 78, boxSizing: "border-box" } }, children)),
        foot || null));
  }
  // 贴在板子上的一截布胶带，写着这一片是什么
  const Label = ({ c, zh, sub }) => h("div", { style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px 10px", margin: "30px 0 12px" } },
    h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17), lineHeight: 1.3, color: c.onDye, background: c.dye, padding: "5px 16px 5px 13px", clipPath: "polygon(0 0,100% 0,calc(100% - 7px) 50%,100% 100%,0 100%)" } }, zh), sub ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, background: c.bg, padding: "2px 6px" } }, sub) : null);
  // 启事：上面写要求，下面一排可以撕下来的条子，撕哪条就用哪种造法
  const WAYS = { build: "M14.5 4.5l5 5L9 20H4v-5zM12 7l5 5", mate: "M8 11.5a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM16.5 12.5a2.6 2.6 0 100-5.2 2.6 2.6 0 000 5.2zM2.5 19c.4-3.2 2.6-5 5.5-5s5.1 1.8 5.5 5M15.5 15.4c3 0 5 1.2 5.6 3.6", plan: "M4 18.5h5v-5h5.5v-5H20V4M4 14v4.5" };
  // 上次写到一半停下的：接着写，或者不要了
  function HalfRow({ c, k, busy, onGo }) {
    const [, bump] = useState(0), x = busy ? null : halfOf(k); if (!x) return null;
    return h("div", { "data-wk": "makerhalf", style: { background: c.card, border: "1px solid " + c.line, padding: "12px 14px", marginTop: 12 } },
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: c.ink, lineHeight: 1.6 } }, "上次写到一半停了，写好的 " + x.text.length + " 个字还留着。接着写花一次调用；重新点上面那颗就是从头写，这半份会扔掉。"),
      h("div", { style: { display: "flex", gap: 10, marginTop: 10 } },
        h("button", { "data-wk": "makerbtn", "data-part": "halfgo", onClick: onGo, style: css.btn(c, true) }, "接着写"),
        h("button", { "data-wk": "makerbtn", "data-part": "halfdrop", onClick: () => { dropHalf(k); bump(n => n + 1); }, style: css.link(c) }, "不要了")));
  }
  // 附图（她 2026-12-23）：造和改的时候贴几张截图、样子、草图给它看
  const PIC_MAX = 9;
  function RefPics({ c, pics, setPics, busy, pad }) {
    const ref = useRef(null);
    const add = async e => { const l = [...(e.target.files || [])].slice(0, PIC_MAX - pics.length), got = []; e.target.value = ""; for (const f of l) try { got.push(await resizeImageFile(f, 1280, .86)); } catch (x) { say("有一张读不出来"); } setPics(o => o.concat(got).slice(0, PIC_MAX)); };
    const box = { width: 56, height: 56, flexShrink: 0, borderRadius: 4, overflow: "hidden", position: "relative" };
    return h("div", { "data-wk": "makerrefpics", style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: pad || 0 } },
      pics.map((u, i) => h("div", { key: i, style: Object.assign({ border: "1px solid " + c.line }, box) }, h("img", { src: u, alt: "第 " + (i + 1) + " 张", style: { display: "block", width: "100%", height: "100%", objectFit: "cover" } }),
        busy ? null : h("button", { "data-wk": "makerbtn", "data-part": "refdrop", "aria-label": "不要这张", onClick: () => setPics(l => l.filter((_, k) => k !== i)), style: { position: "absolute", top: 0, right: 0, width: 22, height: 22, padding: 0, border: "none", borderRadius: "0 0 0 4px", background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 13, lineHeight: "22px" } }, "×"))),
      pics.length < PIC_MAX && !busy ? h("button", { "data-wk": "makerbtn", "data-part": "refadd", onClick: () => ref.current && ref.current.click(), style: Object.assign({ border: "1.5px dashed " + c.line, background: "transparent", color: c.dye, fontFamily: F_BODY, fontSize: fs(11.5), lineHeight: 1.3 }, box) }, "＋", h("br"), "附图") : null,
      !pics.length ? h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: c.sub, lineHeight: 1.5, flex: "1 1 120px" } }, "截图、照着做的样子、草图都行，最多 " + PIC_MAX + " 张，要用能看图的模型") : null,
      h("input", { ref, type: "file", accept: "image/*", multiple: true, style: { display: "none" }, onChange: add }));
  }
  // title / hint / ways / extra：美化那一边（她 2027-01-01）用同一张启事，只换字和条子
  function Notice({ c, value, onChange, onBlur, busy, n, onWay, pics, setPics, title, hint, ways, extra, busyZh }) {
    const ref = useRef(null); useEffect(() => { fitTextarea(ref.current, 260); }, [value]);
    const way = (k, zh, hint) => h("button", { key: k, "data-wk": "makerbtn", "data-part": k, onClick: () => onWay(k), className: "active:opacity-70", style: { flex: 1, minWidth: 0, minHeight: 104, padding: "13px 4px 11px", border: "none", borderLeft: k === (ways ? ways[0][0] : "build") ? "none" : "1.5px dashed " + c.line, background: "transparent", color: c.dye, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, fontFamily: F_BODY } },
      h("svg", { "aria-hidden": "true", width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: WAYS[k] })),
      h("span", { style: { fontSize: fs(14), fontWeight: 600 } }, zh), h("span", { style: { fontSize: fs(11.5), lineHeight: 1.4, color: c.sub, textAlign: "center" } }, hint));
    return h("div", { "data-wk": "makernotice", style: { position: "relative", background: c.card, filter: "drop-shadow(0 4px 8px rgba(20,30,40,.18))" } },
      [0, 1].map(i => h("i", { key: i, "aria-hidden": "true", style: { position: "absolute", top: -9, [i ? "right" : "left"]: 18, width: 46, height: 19, background: c.dye, opacity: .32, transform: "rotate(" + (i ? 4 : -5) + "deg)" } })),
      h("div", { style: { padding: "22px 18px 14px" } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(23), lineHeight: 1.35 } }, title || "想要个什么 app？"),
        extra || null,
        h("textarea", { ref, "data-wk": "input", "data-part": "makerwant", value, rows: 3, onChange, onBlur, placeholder: hint || "它是干什么的，打开以后要能做什么。用不用得上角色都行。", style: { display: "block", width: "100%", boxSizing: "border-box", marginTop: 8, padding: 0, border: "none", outline: "none", resize: "none", borderRadius: 0, color: c.ink, fontFamily: F_BODY, fontSize: fs(16), lineHeight: "32px", minHeight: 96, background: "repeating-linear-gradient(transparent 0 31px, " + c.line + " 31px 32px) local" } }),
        setPics ? h(RefPics, { c, pics, setPics, busy, pad: "10px 0 0" }) : null),
      h("div", { style: { borderTop: "1.5px dashed " + c.line } }, busy ? h("div", { "data-wk": "makerbusy", style: { padding: "20px 18px 22px", fontFamily: F_BODY, color: c.dye } },
        h("div", { style: { fontSize: fs(15), fontWeight: 600, fontVariantNumeric: "tabular-nums" } }, (busyZh || "在造…") + (n ? " 写了 " + n + " 个字" : "")), h("div", { className: "animate-pulse", "aria-hidden": "true", style: { height: 0, borderTop: "3px dashed " + c.dye, margin: "12px 0 10px" } }), h("div", { style: { fontSize: fs(12.5), color: c.sub, lineHeight: 1.6 } }, "要写好几千字，等几分钟。可以去做别的，写好了会说一声。"))
        : h("div", { style: { display: "flex" } }, (ways || [["build", "造出来", "花一次调用"], ["mate", "和TA一起造", "边聊边做"], ["plan", "分几步造", "功能多用这个"]]).map(w => way(w[0], w[1], w[2])))));
  }

  // ───────── 选人（在 app 上面盖一整页） ─────────
  // init＝现在已经挑着的（给了就是「改名单」：能加能减，全去掉也能存）；cap＝这一处最多几个，不写就是一次调用带得下的人数
  function PickPage({ c, req, characters, me, onDone, init, cap, onBack }) {
    const [ids, setIds] = useState(() => { if (init) return init.filter(id => characters.some(x => x.id === id)); const f = S(g.__makerFrom); return f && characters.some(x => x.id === f) ? [f] : []; }), [open, setOpen] = useState(false);
    const max = cap || Math.max(1, Math.min(CAST_MAX, Number(req.max) || CAST_MAX)), had = !!(init && init.length);
    const all = (req.me ? [{ id: "me", name: me.name, avatarImage: me.avatarImage }] : []).concat(characters);
    const f = g.CameraKit ? g.CameraKit.npcFold(all, p => ids.indexOf(p.id) >= 0, open) : null;
    const list = f ? f.list : open ? all : all.filter(p => !p.npc || ids.indexOf(p.id) >= 0), hid = all.filter(p => p.npc).length;
    const tog = id => setIds(l => l.indexOf(id) >= 0 ? l.filter(x => x !== id) : max === 1 ? [id] : l.length >= max ? l : l.concat([id]));
    return h("div", { "data-wk": "makerpick", className: "flex flex-col", style: { position: "absolute", inset: 0, zIndex: 6, background: c.bg, color: c.ink } },
      h(Top, { c, zh: S(req.title).slice(0, 14) || "选谁", onBack: onBack || (() => onDone([])) }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 16px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, marginBottom: 14, lineHeight: 1.6 } }, (max === 1 ? "选一个。" : cap ? "" : !Number(req.max) ? "人数不限，一起写的人越多，一次发出去的资料越长、花得也越多。" : "最多选 " + max + " 个。") + (req.note || "这个 app 只看得到选中的人的名字和头像。")),
        h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(68px, 1fr))", gap: "14px 6px" } }, list.map(p => { const on = ids.indexOf(p.id) >= 0;
          return h("button", { key: p.id, "data-wk": "makerpickone", "data-on": on ? "1" : "0", "aria-pressed": on, onClick: () => tog(p.id), style: { background: "transparent", border: "none", padding: 0, textAlign: "center", color: c.ink } },
            h("div", { style: { display: "inline-block", padding: 3, borderRadius: "50%", boxShadow: on ? "0 0 0 2.5px " + c.dye : "none" } }, h(Avatar, { character: p, size: 50 })),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), marginTop: 5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: on ? 600 : 400 } }, p.remark || p.name)); })),
        hid ? h("button", { onClick: () => setOpen(v => !v), style: css.link(c) }, open ? "收起配角" : "看看配角（" + hid + "）") : null),
      h("div", { style: { flexShrink: 0, padding: "10px 16px 12px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")" } },
        h("button", { "data-wk": "makerbtn", "data-part": "pickok", disabled: !ids.length && !had, onClick: () => onDone(ids), style: Object.assign(css.btn(c, true), { width: "100%", opacity: ids.length || had ? 1 : .45 }) }, !ids.length && had ? "都去掉，以前记的也收掉" : ids.length ? "就" + (ids.length === 1 ? "TA" : "这 " + ids.length + " 个") : "先选人")));
  }

  // ───────── 挑世界书（一样盖一整页）：按文件夹分，关着的也能挑 ─────────
  function LorePage({ c, req, entries, init, onDone }) {
    const live = (entries || []).filter(e => e && e.id && S(e.payload).trim()), [ids, setIds] = useState(() => (init || []).filter(id => live.some(e => e.id === id))), [shut, setShut] = useState({});
    const max = Math.max(1, Math.min(60, Number(req.max) || 60)), fold = e => S(e.folder).trim(), names = [...new Set(live.map(fold))].sort((a, b) => !a - !b || a.localeCompare(b, "zh"));
    const tog = id => setIds(l => l.indexOf(id) >= 0 ? l.filter(x => x !== id) : max === 1 ? [id] : l.length >= max ? l : l.concat([id]));
    const box = on => h("span", { "aria-hidden": "true", style: { width: 20, height: 20, borderRadius: 3, flexShrink: 0, boxSizing: "border-box", border: "1.5px solid " + c.dye, background: on ? c.dye : "transparent", display: "flex", alignItems: "center", justifyContent: "center", color: c.onDye } }, on ? h("svg", { width: 12, height: 12, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 3.4, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M5 12.5l4.5 4.5L19 7.5" })) : null);
    return h("div", { "data-wk": "makerlore", className: "flex flex-col", style: { position: "absolute", inset: 0, zIndex: 6, background: c.bg, color: c.ink } },
      h(Top, { c, zh: S(req.title).slice(0, 14) || "挑世界书", onBack: () => onDone(null) }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "14px 16px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, lineHeight: 1.6, marginBottom: 10 } }, live.length ? req.note || "这个 app 只看得到条目的名字，内容只交给模型。" : "世界书里还没有写了内容的条目。去主屏「角色关系」文件夹里的世界书写一条再来。"),
        names.map(f => { const l = live.filter(e => fold(e) === f), off = !!shut[f || "_"], n = l.filter(e => ids.indexOf(e.id) >= 0).length;
          return h("div", { key: f || "_", style: { background: c.card, border: "1px solid " + c.line, marginBottom: 10 } },
            h("button", { "data-wk": "makerlorefold", onClick: () => setShut(p => Object.assign({}, p, { [f || "_"]: !off })), "aria-expanded": !off, style: { width: "100%", minHeight: 46, padding: "0 13px", display: "flex", alignItems: "center", justifyContent: "space-between", border: "none", background: "transparent", color: c.ink, fontFamily: F_DISPLAY, fontSize: fs(15.5), textAlign: "left" } }, h("span", { style: { minWidth: 0, overflowWrap: "anywhere" } }, f ? transShow(f) : "没放进文件夹的"), h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, flexShrink: 0, marginLeft: 10 } }, n ? "挑了 " + n + " / " + l.length : l.length + " 条")),
            off ? null : l.map(e => { const on = ids.indexOf(e.id) >= 0; return h("button", { key: e.id, "data-wk": "makerloreone", "data-on": on ? "1" : "0", "aria-pressed": on, onClick: () => tog(e.id), style: { width: "100%", minHeight: 46, padding: "8px 13px", display: "flex", alignItems: "center", gap: 11, border: "none", borderTop: "1px solid " + c.line, background: "transparent", color: c.ink, textAlign: "left" } }, box(on),
              h("span", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY } }, h("span", { style: { display: "block", fontSize: fs(14), overflowWrap: "anywhere" } }, transShow(S(e.title) || "没起名的一条")), h("span", { style: { display: "block", fontSize: fs(12), color: c.sub, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, e.enabled === false ? "平时关着 · " : "", transShow(S(e.payload).replace(/\s+/g, " ").slice(0, 60))))); })); })),
      live.length ? h("div", { style: { flexShrink: 0, padding: "10px 16px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")" } }, h("button", { "data-wk": "makerbtn", "data-part": "loreok", disabled: !ids.length && !init, onClick: () => onDone(ids), style: Object.assign(css.btn(c, true), { width: "100%", minHeight: 48, opacity: ids.length || init ? 1 : .45 }) }, ids.length ? "挂上这 " + ids.length + " 条" : init ? "一条都不挂" : "先挑几条")) : null);
  }

  // ───────── 送出去：转发到聊天／让TA记住。给她看清楚是什么、给谁，她点了才算 ─────────
  function OutPage({ c, app, out, props }) {
    const send = out.kind === "send", [ids, setIds] = useState(out.to.slice(0, send ? 1 : CAST_MAX)), [text, setText] = useState(out.text), [busy, setBusy] = useState(false), [open, setOpen] = useState(false), ref = useRef(null);
    useEffect(() => { fitTextarea(ref.current, 420); }, [text]);
    const all = props.allChars.concat(send ? (props.groups || []).map(x => ({ id: "g:" + x.id, name: x.name, group: x })) : []), list = all.filter(p => open || !p.npc || ids.indexOf(p.id) >= 0), hid = props.allChars.some(p => p.npc);
    const go = async () => { if (busy || !ids.length || (!text.trim() && !out.image)) return; setBusy(true); try { await (send ? props.onSend : props.onRemember)({ app: { id: app.id, name: app.name, icon: app.icon || "", tone: toneOf(app) }, ids, title: out.title, text: text.trim(), image: out.image }); out.done(true); } catch (e) { say(S(e && e.message || e).slice(0, 80)); setBusy(false); } };
    return h("div", { "data-wk": "makerout", "data-kind": out.kind, className: "flex flex-col", style: { position: "absolute", inset: 0, zIndex: 6, background: c.bg, color: c.ink } },
      h(Top, { c, zh: send ? "转发到聊天" : "让TA记住", onBack: () => out.done(false) }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "16px" } },
        h("div", { style: { background: c.card, border: "1px solid " + c.line, padding: "14px 16px" } }, out.title ? h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17), marginBottom: 6 } }, transShow(out.title)) : null, out.image ? h("img", { src: out.image, alt: "", style: { display: "block", width: "100%", maxHeight: 260, objectFit: "contain", marginBottom: 10 } }) : null,
          h("textarea", { ref, "data-wk": "input", "aria-label": send ? "要转发的字" : "要记住的事", value: text, rows: 2, onChange: e => setText(e.target.value), style: { display: "block", width: "100%", boxSizing: "border-box", border: "none", outline: "none", resize: "none", padding: 0, background: "transparent", color: c.ink, fontFamily: F_BODY, fontSize: fs(16), lineHeight: 1.7 } })),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, lineHeight: 1.6, margin: "14px 0 12px" } }, send ? "发给谁。发过去以后 TA 不会马上回，去聊天里说两句或者点回复。" : "谁记得这件事。会存进记忆库，以后聊天时 TA 想得起来，也能在记忆库里删。"),
        h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(68px, 1fr))", gap: "14px 6px" } }, list.map(p => { const on = ids.indexOf(p.id) >= 0;
          return h("button", { key: p.id, "data-wk": "makerpickone", "data-on": on ? "1" : "0", "aria-pressed": on, onClick: () => setIds(l => on ? l.filter(x => x !== p.id) : send ? [p.id] : l.concat([p.id]).slice(0, CAST_MAX)), style: { background: "transparent", border: "none", padding: 0, textAlign: "center", color: c.ink } },
            h("div", { style: { display: "inline-block", padding: 3, borderRadius: "50%", boxShadow: on ? "0 0 0 2.5px " + c.dye : "none" } }, p.group && !p.group.avatarImage ? h("div", { style: { width: 50, height: 50, borderRadius: 25, background: c.line, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: fs(20) } }, [...S(p.name || "群")][0]) : h(Avatar, { character: p.group ? { id: p.id, name: p.name, avatarImage: p.group.avatarImage } : p, size: 50 })),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), marginTop: 5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: on ? 600 : 400 } }, p.remark || p.name || "群聊")); })),
        hid ? h("button", { onClick: () => setOpen(v => !v), style: css.link(c) }, open ? "收起配角" : "看看配角") : null),
      h("div", { style: { flexShrink: 0, padding: "10px 16px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")" } },
        h("button", { "data-wk": "makerbtn", "data-part": "outok", disabled: !ids.length || busy, onClick: go, style: Object.assign(css.btn(c, true), { width: "100%", minHeight: 48, opacity: ids.length && !busy ? 1 : .45 }) }, busy ? "在发…" : !ids.length ? "先选人" : send ? "发过去" : "记下来")));
  }

  // 把话摆进秋秋的输入框，她自己看过再发（js/assistant.js 的 AssistantApp 取）
  const askQiu = s => { g.__askQiu = s; g.__goScreen && g.__goScreen("assistant"); };
  const oops = (id, m) => { const l = g.__makerErr || (g.__makerErr = {}); if (m) l[id] = m; else delete l[id]; return m; };

  const TELL_CAP = 200, TELL = { title: "让谁知道", note: "挑中的人聊天时知道你在这个 app 里做了什么：什么时候打开过、做成了什么。TA 看不到里面的画面和你存的东西。不花调用。" };

  // ───────── 跑一个 app ─────────
  function Runner({ app, props, c, onBack, onFix, inDesk, onJump }) {
    const ref = useRef(null), live = useRef(true), count = useRef(0), granted = useRef(app.src === "mine" || !!(appOf(app.id) || app).callOk), hello = useRef(false), asking = useRef(null);
    const [used, setUsed] = useState(0), [busy, setBusy] = useState(0), [err, setErr] = useState(""), [blank, setBlank] = useState(""), [pick, setPick] = useState(null), [depth, setDepth] = useState(2), [round, setRound] = useState(0);
    const pr = useRef(props); pr.current = props;
    const known = useRef(new Map()), line = useRef(Promise.resolve()), [lorePick, setLorePick] = useState(null), [out, setOut] = useState(null), [mapAsk, setMapAsk] = useState(null), [filePick, setFilePick] = useState(null), [hand, setHand] = useState(null), no = useRef({}), MH = g.MakerHands, voice = MH.useVoice();
    // 地点：city 现查；who 是选过的人就用TA住的地方；"me" 或什么都不填就是她自己填的真实位置
    const placeOf = async o => { const who = S(o.who);
      if (typeof o.lat === "number" && typeof o.lng === "number") return { name: S(o.name) || "这里", lat: o.lat, lng: o.lng };
      if (S(o.city).trim()) { const r = await geoSearch(S(o.city).trim().slice(0, 60)); const x = r && r[0]; if (!x) throw new Error("没找到「" + S(o.city).slice(0, 20) + "」这个地方"); return { name: S(o.city).trim(), lat: x.lat, lng: x.lng }; }
      if (who && who !== "me") { allow(who); const c = pr.current.allChars.find(x => x.id === who), hm = c && c.home; if (!hm || typeof hm.lat !== "number") throw new Error((c ? c.remark || c.name : "TA") + "还没设住在哪儿"); return { name: S(hm.name || hm.city) || (c.remark || c.name) + "那儿", lat: hm.lat, lng: hm.lng }; }
      const me = loadJSON("x_geo", null); if (!me || typeof me.lat !== "number") throw new Error("还没设你在哪个城市，去天气或者地图里设一下"); return { name: S(me.name || me.city) || "你这儿", lat: me.lat, lng: me.lng }; };
    const placeWeather = async p => { const w = await weatherFor(p.lat, p.lng); if (!w) throw new Error("天气没查到，可能是网不好，等一下再试"); return { place: p.name, temp: w.t, desc: wmoZh(w.code), high: w.hi, low: w.lo, rain: w.pp, isDay: w.isDay }; };
    // 走哪条线路：她给这个 app 挑过的最大；没挑过、app 说这次是杂活（cheap）就走后台
    const routeOf = o => { const r = S((appOf(app.id) || {}).route); return r || (o && o.cheap ? "bg" : ""); };
    const scoreWav = useRef({}).current;
    const scoreList = () => { const all = loadJSON("x_yearLetters", {}) || {}, out = []; Object.keys(all).forEach(y => { const its = (all[y] || {}).items || {}; Object.keys(its).forEach(id => { const it = its[id]; if (!it || !it.song && !it.score) return; const c = pr.current.allChars.find(p => p.id === id); out.push({ id: y + ":" + id, title: S((it.song || {}).title || (it.score || {}).title) || "没起名字的歌", who: c ? c.remark || c.name : "TA", year: y, it }); }); }); return out; };
    const scoreGate = () => (appOf(app.id) || {}).scoreOk ? Promise.resolve() : new Promise((ok, no) => requestAppConfirm("「" + app.name + "」想拿年末的信里 TA 写的歌", "给它歌名、谁写的、歌词和弹出来的声音。信的正文不给。", () => { if (appOf(app.id)) patchApp(app.id, { scoreOk: 1 }); ok(); }, "可以", () => no(new Error("这次没让它拿")), { danger: false }));
    const songList = () => { const L = loadJSON("x_listen", {}) || {}; const all = (L.songs || []).concat((L.playlists || []).reduce((a, pl) => a.concat(pl.songs || []), [])), seen = new Set();
      return all.filter(x => x && x.id && x.source !== "keepalive" && !seen.has(x.id) && seen.add(x.id)); };
    // 它用 localStorage 存的那一份在打开前就要备好；里面有图的话先把图取回来
    const lsRaw = () => cellOf(app.id, "__ls") || {}, [ls, setLs] = useState(() => { const x = lsRaw(); return refsIn(x).length ? null : x; });
    const boot = async () => { setBlank(""); line.current = Promise.race([line.current, new Promise(ok => setTimeout(ok, 3000))]); await line.current; const x = lsRaw(); if (refsIn(x).length) { setLs(null); setLs(await unstow(x, known.current).catch(() => x)); } else setLs(x); setRound(n => n + 1); };
    useEffect(() => { if (!ls) boot(); patchApp(app.id, { opened: Date.now() }); g.MakerMore.addLog(appOf(app.id) || app, "", true); }, []);
    // 存取排队：带图的那次存得慢，不排队的话后面存的新内容会被它盖回去
    const inLine = fn => { const p = line.current.then(fn); line.current = p.catch(() => {}); return p; };
    const t = typeof useTheme === "function" ? useTheme() : {};
    // 画面要铺满整屏的 app（她 2026-12-25「顶栏也好大一块，能不能让实际画面多一点」）：顶栏撤掉，返回和重开变成两颗浮着的钮
    const wantFull = React.useMemo(() => /<meta[^>]+name=["']?qiu-full/i.test(S(htmlOf(app.id)).slice(0, 6000)), [app.id, round]), full = wantFull && !inDesk;
    // 要了秋秋机自带字体的：先把字体备好再开（最多等四秒，没等到就先用手机的字，下次打开就有了）
    const wantFont = React.useMemo(() => g.GenFrame.fontWant(htmlOf(app.id)), [app.id, round]), [font, setFont] = useState(null);
    useEffect(() => { if (!wantFont) return; let on = true; const done = x => { if (on) { on = false; setFont({ k: wantFont, css: x }); } }; g.GenFrame.fontCss(wantFont).then(done, () => done("")); const w = setTimeout(() => done(""), 4000); return () => { on = false; clearTimeout(w); }; }, [wantFont, round]);
    const fontOk = !wantFont || !!(font && font.k === wantFont);
    const doc = React.useMemo(() => { hello.current = false; return !ls || !fontOk ? "" : g.GenFrame.appDoc(htmlOf(app.id), { ls, full, fontCss: wantFont ? font.css : "", off: (() => { try { return Number(props.now()) - Date.now() || 0; } catch (e) { return 0; } })(), theme: { bg: t.bg, card: t.bg2, ink: t.ink, sub: t.sub, line: t.line, accent: t.tint || t.accent } }, depth); }, [app.id, depth, round, ls, fontOk]);
    // 花调用的两样都先过这里：别人做的头一次要点头，点过就记着，下次打开不再问（她 2026-12-24「每次退出重进都要问」）；
    //   点过以后不限次数、不再中途问（同一天「调用上限去掉吧」），用了几次顶栏一直写着
    const gate = () => { if (granted.current) { count.current++; setUsed(count.current); return Promise.resolve(); }
      if (!asking.current) asking.current = new Promise((ok, no) => requestAppConfirm("「" + app.name + "」要用你的模型",
        "点「可以」以后它就能一直用，不会再问。写一段字、画一张图、念一段话都算一次调用，画图和念话花的是图像、语音那边的钱；这次用了几次，最上面一直写着。你选中的人和世界书只交给模型用，不会给这个 app。它是别人做的，不放心就别给。",
        () => { granted.current = true; if (appOf(app.id)) patchApp(app.id, { callOk: 1 }); ok(); }, "可以", () => no(new Error("这次没让它用模型")), { danger: false })).finally(() => { asking.current = null; });
      return asking.current.then(gate); };
    const work = async fn => { await gate(); setBusy(n => n + 1); try { return await fn(); } finally { if (live.current) setBusy(n => Math.max(0, n - 1)); } };
    const people = async ids => { const out = []; for (const id of ids) { const p = id === "me" ? { id: "me", name: pr.current.me.name, avatarImage: pr.current.me.avatarImage } : pr.current.allChars.find(x => x.id === id);
      if (p) out.push({ id, name: p.remark || p.name, avatar: typeof smallAvatarUrl === "function" ? await smallAvatarUrl(p, 120) : "" }); } return out; };
    const grants = () => ((appOf(app.id) || {}).cast || []);
    // 没经过选人页的 id 一律不认：app 猜一个 id 也带不走谁
    // 用户自己（me）不用先选（她 2026-12-24 截图：合照里勾了「我」，报「要先选人」）：选人这道门拦的是角色的资料
    const allow = who => { const ok = grants().concat("me"), l = (Array.isArray(who) ? who : who ? [who] : []).map(S); const bad = l.filter(x => ok.indexOf(x) < 0); if (bad.length) throw new Error("要先选人"); return l.slice(0, CAST_MAX); };
    // 世界书：在「改一改」里长期挂着的，加上这一次 app 让她挑过的；没挑过的 id 不认
    const loreOf = o => { const me = appOf(app.id) || {}, ok = me.loreOk || [], l = (Array.isArray(o.lore) ? o.lore : []).map(S); if (l.some(x => ok.indexOf(x) < 0)) throw new Error("要先挑世界书"); return [...new Set((me.lore || []).concat(l))]; };
    const taskOf = k => "maker:run:" + app.id + ":" + k;
    // 转发和记住都不是 app 说了算：弹一页给她看，点了才算。一次只弹一页
    const outAsk = (kind, o) => { o = o && typeof o === "object" ? o : {}; const text = S(o.text).trim(), image = /^data:image\//.test(S(o.image)) ? S(o.image) : ""; if (!text && !image) throw new Error("没有要" + (kind === "send" ? "发" : "记") + "的内容"); if (out) throw new Error("上一件还没处理完");
      const ok0 = grants(), to = (Array.isArray(o.who) ? o.who : [o.who || o.to]).map(S).filter(x => x !== "me" && ok0.indexOf(x) >= 0);
      return new Promise(ok => setOut({ kind, title: S(o.title).trim().slice(0, 40), text: text.slice(0, kind === "send" ? 4000 : 600), image, to, done: v => { setOut(null); ok(!!v); } })); };
    // 伸手的那几样（maker-hands.js）：一次只弹一页，她点了才算
    const soon = useRef(null), covered = useRef(false); covered.current = !!(hand || out || pick || lorePick || mapAsk || filePick);
    const handAsk = (P, o) => { if (hand || out || pick || lorePick || mapAsk) return Promise.reject(new Error("上一件还没处理完")); return new Promise(ok => setHand({ P, o, done: v => { setHand(null); ok(v); } })); };
    const onlyChars = v => { const ok = grants(); return (Array.isArray(v) ? v : v ? [v] : []).map(S).filter(x => x !== "me" && ok.indexOf(x) >= 0); };
    const moneyAsk = async (kind, o) => { if (props.__bg || !pr.current.money) throw new Error("现在动不了钱包"); if ((no.current.money || 0) >= 3) throw new Error("刚才关掉了好几次，这回先不问了，重新打开这个 app 再说"); const v = MH.cleanMoney(kind, app.id, o), q = MH.moneyFast(pr.current.money, app, v, (appOf(app.id) || {}).payOk); if (q) return q; const r = await handAsk(MH.MoneyPage, { v }); if (r) { if (r.free) patchApp(app.id, { payOk: r.free }); delete r.free; } no.current.money = r ? 0 : (no.current.money || 0) + 1; return r || false; };
    const planAsk = async (kind, o) => handAsk(MH.PlanPage, { kind, init: MH.cleanPlan(kind, o, new Date()), to: onlyChars(o && o.who) });
    // 要看她自己的东西（日子、衣柜）：第一次问一句，点过头的记在名片上
    const seeOk = async want => { const had = () => ((appOf(app.id) || {}).lifeOk || []), ask = want.filter(k => had().indexOf(k) < 0 && !no.current[k]);
      if (ask.length) await new Promise(ok => requestAppConfirm("让「" + app.name + "」看一眼？", ask.map(k => "· " + MH.LIFE[k][1]).join("\n") + "\n只能看，不能改。它没有网，带不出去；它让模型写东西的时候可能会用上。以后在「改一改」里收回。", () => { patchApp(app.id, { lifeOk: had().concat(ask) }); ok(); }, "给它看", () => { ask.forEach(k => { no.current[k] = 1; }); ok(); }, { danger: false }));
      return had(); };
    const MM = () => g.MakerMore, ML = () => g.MakerLink, others = () => listAll().filter(a => a.id !== app.id);
    const API = {
      photo: async ([o]) => handAsk(MH.PhotoPage, { req: o || {}, early: soon.current, draw: (key, d) => work(() => BG().start(key, { label: "在画" }, () => pr.current.onDraw({ app: app.name, ask: d.ask, ids: d.ids, lore: loreOf({}), images: [], size: d.size }))) }), remind: async ([o]) => planAsk("remind", o), event: async ([o]) => planAsk("event", o),
      // 这个人念不念得出来（她 2026-12-29：「只有连了他声音才给不然根本听不到」）：只看配没配，不花钱
      voiced: async ([w]) => { const id = allow(w && w.who || w)[0], p = id && pr.current.allChars.find(x => x.id === id); return !!(p && ttsReady() && S(p.voiceId).trim()); },
      speak: async ([o], part) => { o = o || {}; const id = allow(o.who)[0], p = id && pr.current.allChars.find(x => x.id === id), text = S(o.text).trim().slice(0, MH.SAY_MAX); if (!p) throw new Error("要先选一个角色"); if (!text) throw new Error("没有要念的字");
        if (!ttsReady()) throw new Error("还没配语音：去 设置 · 语音 TTS 配一家"); if (!S(p.voiceId).trim()) throw new Error((p.remark || p.name) + "还没有声音：去 TA 的角色档案里填声音 ID"); return voice.speak(p, text, S(o.emo), gate, !!o.quiet, o.lips && part); },
      hush: async () => { voice.stop(false); return true; },
      life: async ([o]) => { const want = MH.lifeKinds(o && o.what), ok = await seeOk(want), got = await pr.current.onLife(want.filter(k => ok.indexOf(k) >= 0)), r = {}; want.forEach(k => { r[k] = got[k] || null; }); return r; },
      // 再放开的几样（她 2026-12-24）：做法和那两页在 js/maker-more.js
      log: async ([t]) => { t = S(t).trim(); const a = appOf(app.id); if (!t || !a) return false; if (Array.isArray(a.tell)) return MM().addLog(a, t); if (covered.current || no.current.tell) return false; no.current.tell = 1;
        requestAppConfirm("让谁知道你在「" + app.name + "」里做了什么？", "比如刚才这句：" + t.slice(0, 80) + "\n挑了谁，以后你在里面做成了什么，聊天时TA心里有数。不花调用。以后在「改一改」里换人、关掉。", () => setPick({ req: TELL, cap: TELL_CAP, done: ids => { setPick(null); patchApp(app.id, { tell: ids }); if (ids.length) MM().addLog(appOf(app.id), t); } }), "挑人", () => patchApp(app.id, { tell: [] }), { danger: false }); return false; },
      daily: async ([o]) => { const YK = MM().YK(app.id); if (!o || typeof o !== "object") { drop(YK); patchApp(app.id, { daily: 0 }); return false; }
        const d = MM().cleanDaily(o, allow(o.who), loreOf(o)), put = () => { if (saveJSON(YK, d) === false) throw new Error("没存进去"); };
        if ((appOf(app.id) || {}).daily) { put(); return true; }
        return new Promise(ok => requestAppConfirm("每天给你备一份？", "「" + app.name + "」想从明天起，每天第一次打开秋秋机的时候在后台写好" + d.title + "，一天花一次调用。三天没打开它就自己停，再打开又接着备。随时在「改一改」里关。", () => { try { put(); } catch (e) { say(S(e.message)); ok(false); return; } patchApp(app.id, { daily: 1, opened: Date.now() }); if (g.AutoGate) g.AutoGate.claim("maker|" + app.id, schedDayKey(new Date())); ok(true); }, "开", () => ok(false), { danger: false })); },
      // 近在指尖里画好的立绘（她 2026-12-28）：先给名单，图一张一张拿；拿走的跟指尖用同一张，不存第二份
      looks: async ([w]) => allow(Array.isArray(w) ? w : w ? [w] : grants()).filter(x => x !== "me").map(id => ({ id, figs: figsIn(id).map(f => ({ key: f.img, name: f.name })), looks: FT ? FT.looksOf(id).map(l => ({ name: l.name, now: l.now, key: l.img, at: l.at, live: l.live ? Object.fromEntries(Object.keys(l.live).map(k => [k, k === "f" ? l.live.f : { key: l.live[k].img, r: l.live[k].r }])) : null, faces: l.faces.map(f => ({ name: f.name, key: f.img })) })) : [] })),
      look: async ([k]) => { k = S(k); if (!FT || !grants().some(id => figsIn(id).some(f => f.img === k) || FT.looksOf(id).some(l => l.img === k || l.faces.some(f => f.img === k) || Object.values(l.live || {}).some(x => x.img === k)))) throw new Error("没有这张立绘"); const u = S(await imageRefToDataUrl(k)); if (!u) throw new Error("这张图没取到"); known.current.set(u, k); return u; },
      closet: async ([w]) => { const l = Array.isArray(w) ? w.map(S) : w ? [S(w)] : ["me"]; allow(l.filter(x => x !== "me")); const mine = l.indexOf("me") >= 0 && (await seeOk(["closet"])).indexOf("closet") >= 0; return pr.current.onCloset(l.filter(x => x !== "me" || mine)); },
      schedule: async ([w]) => pr.current.onSchedule(allow(Array.isArray(w) ? w : w ? [w] : grants()).filter(x => x !== "me")),
      emotes: async ([o]) => pr.current.onEmotes(allow(o && o.who).filter(x => x !== "me"), Math.max(1, Math.min(40, Number(o && o.max) || 24))),
      post: async ([o]) => { o = o || {}; const text = S(o.text).trim().slice(0, 4000), image = /^data:image\//.test(S(o.image)) ? S(o.image) : ""; if (!text && !image) throw new Error("没有要发的内容"); return handAsk(MM().PostPage, { init: { to: o.to === "forum" ? "forum" : "moments", text, image, title: S(o.title).trim().slice(0, 40), board: S(o.board) } }).then(Boolean); },
      record: async ([o]) => { voice.stop(false); return handAsk(MM().RecordPage, { req: o || {} }); },
      widget: async ([o]) => { o = o || {}; const poke = o.poke ? MH.cleanPoke(o.poke) : null, html = poke ? "" : MH.cleanWidget(o.html), on = (loadJSON("x_homeDecorations", []) || []).some(x => x && x.id === "d_mkw_" + app.id), put = () => { if (saveJSON(WK(app.id), poke ? { poke } : html) === false) throw new Error("存不下了"); g.dispatchEvent(new Event("makerwidget")); };
        if (on) { put(); if (!o.update) say("主屏上那块换好了"); return true; } if (o.update) return false; if (!g.__homePutMakerWidget) throw new Error("主屏还没打开过：回主屏待一下再来点");
        const size = await handAsk(MH.WidgetPage, { html, poke, size: MH.SIZES.some(x => x[0] === o.size) ? o.size : "square" }); if (!size) return false; put(); g.__homePutMakerWidget(app.id, size); say("摆到主屏最后一页了"); return true; },
      pokes: async () => { const k = "x_mkPoke_" + app.id, v = loadJSON(k, null); drop(k); const fl = g.MakerFloats ? g.MakerFloats.takePokes(app.id) : {}; return Object.assign({}, v && v.total ? v : { total: 0, spots: {} }, { floats: fl }); },
      // 让小人浮在秋秋机上面：一个 app 能放好几个，key 分开；off 收起来，update 只换已经浮着的
      float: async ([o]) => { o = o || {}; const F = g.MakerFloats, key = S(o.key || "main"); if (!F) throw new Error("先把秋秋机更新到最新"); if (o.off) { F.drop(F.idOf(app.id, key)); return true; }
        const poke = MH.cleanPoke(o.poke), had = F.list().some(x => x.id === F.idOf(app.id, key)); if (!had && o.update) return false;
        if (!had && app.src !== "mine" && !(appOf(app.id) || {}).floatOk) { const yes = await new Promise(ok => requestAppConfirm("让「" + (poke.name || app.name) + "」浮在上面？", "「" + app.name + "」想放一个小人，哪一页都看得见，戳了会说话。长按它随时能收起来。", () => ok(true), "可以", () => ok(false), { danger: false })); if (!yes) return false; patchApp(app.id, { floatOk: 1 }); }
        F.put(app.id, key, poke); if (!had) say("放出来了，长按能调大小、收起来"); return true; },
      // 早先存下来、只剩半句的字，能接回来的接回来
      mend: async ([l]) => (Array.isArray(l) ? l : []).slice(0, 3000).map(x => g.MakerZh.mend(x)),
      // 浮着的小人互相聊：who 是二到四个 key，list 是一段一段备好的对话；整份换掉，空的就是删掉
      floatChat: async ([o]) => { o = o || {}; if (!g.MakerFloats) throw new Error("先把秋秋机更新到最新"); return g.MakerFloats.setChats(app.id, Array.isArray(o.who) ? o.who : [], o.list); },
      floats: async () => g.MakerFloats ? g.MakerFloats.list().filter(x => x.app === app.id).map(x => ({ key: x.key, name: x.name })) : [],
      write: async ([o], part) => { o = o && typeof o === "object" ? o : { ask: S(o) }; const ask = S(o.ask).trim(); if (!ask) throw new Error("没说要写什么");
        const ids = allow(o.who), lore = loreOf(o), name = S(o.saveAs).trim(), json = o.json ? (typeof o.json === "string" ? o.json : JSON.stringify(o.json)) : "";
        return work(async () => { const key = taskOf(name || Math.random().toString(36).slice(2)); let last = 0, off = null;
          if (part) off = BG().subscribe(key, s => { if (s.busy && s.progress) part(s.progress.text); });
          try { return await BG().start(key, { label: "在写" }, async update => {
            const v = await pr.current.onWrite({ app: app.name, ask: ask.slice(0, 20000), ids, lore, images: MH.pics(o.images), chat: o.chat !== false, json: json.slice(0, 4000), parts: o.parts === true, route: routeOf(o), onText: (d, full) => { const n = Date.now(); if (o.parts === true || n - last > 160) { last = n; update({ text: S(full) }); } } });
            if (name && appOf(app.id)) putData(app.id, name, v); return v; }); } finally { if (off) off(); } }); },
      say: async ([o]) => { const id = allow(o && o.who)[0]; if (!id || id === "me") throw new Error("要先选一个角色"); const ask = S(o.ask).trim(); if (!ask) throw new Error("没说发生了什么"); const lore = loreOf(o); return work(() => pr.current.onSay({ app: app.name, id, lore, emote: o.emote === true, images: MH.pics(o.images), route: routeOf(o), ask: ask.slice(0, 8000) })); },
      draw: async ([o]) => { o = o && typeof o === "object" ? o : { ask: S(o) }; const ask = S(o.ask).trim(); if (!ask) throw new Error("没说要画什么");
        const ids = allow(o.who), lore = loreOf(o), name = S(o.saveAs).trim();
        return work(async () => BG().start(taskOf(name || Math.random().toString(36).slice(2)), { label: "在画" }, async () => {
          const u = await pr.current.onDraw({ app: app.name, ask: ask.slice(0, 4000), ids, lore, images: MH.pics(o.images), size: S(o.size), quick: o.quick === true });
          if (name && appOf(app.id)) await inLine(async () => putKept(app.id, name, await stow(app.id, u, known.current), known.current)); return u; })); },
      lore: ([o]) => new Promise(ok => setLorePick({ req: o || {}, done: ids => { setLorePick(null); const l = (ids || []).map(S); if (l.length) patchApp(app.id, { loreOk: [...new Set(((appOf(app.id) || {}).loreOk || []).concat(l))].slice(-200) });
        ok(l.map(id => { const e = (pr.current.loreEntries || []).find(x => x.id === id); return { id, name: S(e && e.title) || "没起名的一条" }; })); } })),
      send: async ([o]) => outAsk("send", o), remember: async ([o]) => outAsk("mem", o),
      wait: async ([k], part) => { const key = taskOf(S(k)), s = BG().state(key); if (!s.busy) return null; const off = part ? BG().subscribe(key, x => { if (x.busy && x.progress) part(x.progress.text); }) : null;
        try { return await new Promise((ok, no) => { const un = BG().subscribe(key, x => { if (x.busy) return; un(); x.status === "done" ? ok(x.result) : no(new Error(x.error || "没写成")); }); }); } finally { if (off) off(); } },
      pick: ([o]) => new Promise(ok => setPick({ req: o || {}, done: async ids => { setPick(null); if (ids.length) patchApp(app.id, { cast: [...new Set(grants().concat(ids))].slice(-CAST_MAX) }); ok(await people(ids)); } })),
      cast: () => people(grants()), me: async () => { const m = (await people(["me"]))[0]; return { name: m.name, avatar: m.avatar }; }, now: async () => pr.current.now(),
      save: async ([k, v]) => { if (!S(k)) throw new Error("save 要有名字"); return inLine(async () => { putKept(app.id, S(k).slice(0, 120), await stow(app.id, v, known.current), known.current); return true; }); },
      load: ([k]) => inLine(() => { const v = cellOf(app.id, S(k)); return v === null || v === undefined ? null : unstow(v, known.current); }),
      remove: ([k]) => inLine(() => { putKept(app.id, S(k), null, known.current); return true; }), keys: () => inLine(() => Object.keys(dataOf(app.id)).filter(k => k !== "__ls")),
      saveImage: async ([u, name]) => { u = S(u); if (!/^data:image\//.test(u)) throw new Error("要给一张图片地址"); return saveImg(u, S(name).slice(0, 40) || app.name); },
      // 天气、地点、地图、放歌（她 2026-12-23）：小窗照旧断网，由秋秋机替它去拿，只把结果交回去
      weather: async ([o]) => placeWeather(await placeOf(o || {})),
      where: async ([o]) => { const p = await placeOf(o || {}); return { name: p.name, lat: +p.lat.toFixed(3), lng: +p.lng.toFixed(3) }; },
      map: ([o]) => { o = o && typeof o === "object" ? o : {}; if (mapAsk) throw new Error("上一张地图还开着"); const list = (Array.isArray(o.points) ? o.points : []).slice(0, 100);
        return Promise.all(list.map(x => placeOf(x || {}).then(p => ({ name: S(x.name || p.name).slice(0, 30), note: S(x.note).slice(0, 80), lat: p.lat, lng: p.lng })).catch(() => null)))
          .then(pts => new Promise(ok => setMapAsk({ title: S(o.title).slice(0, 14) || "地图", pts: pts.filter(Boolean), done: () => { setMapAsk(null); ok(true); } }))); },
      // TA 和她现在怎么样：只给选过的人，只给几个数和几个词
      status: async ([t]) => { const v = S(t).replace(/\s+/g, " ").trim().slice(0, 200); patchApp(app.id, { status: v, statusTs: v ? Date.now() : 0 }); return true; },
      chat: async ([o]) => { o = o && typeof o === "object" ? o : { who: o }; const id = allow(o.who)[0]; if (!id || id === "me") throw new Error("要先选一个角色"); if (!pr.current.onChat) throw new Error("这台手机还没准备好");
        const n = Math.max(1, Math.min(300, Number(o.n) || 30)), who = (props.allChars.find(x => x.id === id) || {}), nm = who.remark || who.name || "TA", ok0 = ((appOf(app.id) || {}).chatOk || []).indexOf(id) >= 0;
        if (!ok0) { const yes = await new Promise(ok => requestAppConfirm("让「" + app.name + "」看聊天？", "它想看你和" + nm + "最近的聊天（最多 " + n + " 句）。只能看，带不出去；以后它再要就不问了，在「改一改」里能收回。", () => ok(true), "让它看", () => ok(false))); if (!yes) return null;
          patchApp(app.id, { chatOk: [...new Set(((appOf(app.id) || {}).chatOk || []).concat([id]))] }); }
        return pr.current.onChat({ id, n }); },
      ping: async ([o]) => { o = o && typeof o === "object" ? o : {}; const id = allow(o.who)[0]; if (!id || id === "me") throw new Error("要先选一个角色");
        const ask = S(o.ask).trim().slice(0, 300); if (!ask) throw new Error("没说TA为什么来找"); if (pingsOf(app.id).length >= PING_MAX) throw new Error("排着的已经有 " + PING_MAX + " 条了");
        const at0 = typeof o.at === "number" ? o.at : o.at ? Date.parse(S(o.at)) : Date.now() + Math.max(0, Number(o.after) || 0) * 60000, at = isFinite(at0) ? Math.max(Date.now(), at0) : Date.now();
        if (!(appOf(app.id) || {}).pingOk) { const yes = await new Promise(ok => requestAppConfirm("让TA来找你？", "「" + app.name + "」想让角色到时候主动给你发消息。什么时候、多久一次由这个 app 定；排着的在「改一改」里看得到、能清掉。秋秋机没开着的时候发不出，打开以后补。", () => ok(true), "可以", () => ok(false))); if (!yes) return null; patchApp(app.id, { pingOk: true }); }
        const x = { id: "mp_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), appId: app.id, charId: id, at, ask, invite: o.invite !== false };
        saveJSON(PINGS, pingsAll().concat([x])); return x.id; },
      // app 之间的联动（她 2026-12-24）：做法和那一页在 js/maker-link.js
      share: async ([o]) => { const a = appOf(app.id); return a ? ML().share(a, o) : false; },
      hear: async ([o]) => { const me = () => appOf(app.id) || {}, nameOf = id => (appOf(id) || {}).name || "";
        if (!Array.isArray(me().hearOk)) { if ((o && o.ask === false) || no.current.hear) return null; const l = await handAsk(ML().AppsPage, { init: [], apps: others() }); if (!l) { no.current.hear = 1; return null; } patchApp(app.id, { hearOk: l }); }
        return ML().hear(me().hearOk || [], o, nameOf, { me: pr.current.me.name || "用户", now: Date.now(), nameOf: id => { const p = pr.current.allChars.find(x => x && String(x.id) === String(id)); return p ? p.remark || p.name : ""; } }); },
      hand: async ([o]) => { o = o && typeof o === "object" ? o : { text: o }; const image = /^data:image\//.test(S(o.image)) ? S(o.image) : "", item = Object.assign(ML().cleanItem(image && !o.title && !o.text ? Object.assign({}, o, { title: "一张图" }) : o), { image });
        if (!onJump) throw new Error("先从造物集里打开它，再带过去"); if (!others().length) { say("造物集里还没有别的 app"); return false; }
        const l = await handAsk(ML().AppsPage, { one: true, item, apps: others() }), to = l && l[0]; if (!to || !appOf(to)) return false; ML().give(to, app.name, item); setTimeout(() => onJump(to), 60); return true; },
      given: async () => ML().given(app.id),
      // 房间（她 2026-12-28）：每人留最新一条，谁变了大家看得到（js/maker-room.js）
      room: async ([op, v], part) => g.MakerRoom.run(appOf(app.id) || app, S(op), v, part),
      unping: async ([pid]) => { dropPings(app.id, pid ? S(pid) : ""); return true; },
      bond: async ([w]) => { const l = allow(Array.isArray(w) ? w : w ? [w] : grants()).filter(x => x !== "me"); if (!pr.current.onBond) throw new Error("这台手机还没准备好"); return pr.current.onBond(l); },
      // 存成文件：先问她一句，她点了才存（iPhone 要她亲手点一下才弹得出保存）
      saveFile: ([o]) => { o = o && typeof o === "object" ? o : {}; const name = S(o.name).replace(/[\\/:*?"<>|]/g, "").slice(0, 60) || app.name + ".txt", text = o.text != null ? S(o.text) : "", url = S(o.url);
        if (!text && !/^data:/.test(url)) throw new Error("没有要存的内容"); if ((text.length || url.length) > 20000000) throw new Error("太大了，存不下");
        return new Promise(ok => requestAppConfirm("存成文件？", "「" + app.name + "」想把「" + name + "」存到你手机上。", async () => { try { const blob = text ? new Blob([text], { type: S(o.type) || "text/plain;charset=utf-8" }) : await (await fetch(url)).blob(); await saveFile(new File([blob], name, { type: blob.type || "application/octet-stream" })); ok(true); } catch (e) { say("没存成：" + S(e && e.message || e).slice(0, 60)); ok(false); } }, "存", () => ok(false), { danger: false })); },
      file: ([o]) => { if (filePick) throw new Error("上一次还没挑完"); o = o && typeof o === "object" ? o : {}; return new Promise(ok => setFilePick({ req: o, done: v => { setFilePick(null); ok(v || null); } })); },
      // 年末的信里TA写的歌（她 2027-01-01「那个年末信的歌也可以连上去吧」）：有编曲的渲染成一段声音给出去，速度和每句词落在第几秒也给；第一次会问
      scores: async () => { await scoreGate(); return scoreList().map(x => ({ id: x.id, title: x.title, who: x.who, year: x.year, ready: !!x.it.score })); },
      score: async ([id]) => { await scoreGate(); const x = scoreList().find(y => y.id === S(id)); if (!x) throw new Error("年末的信里没有这首"); const sc = x.it.score; if (!sc) throw new Error("这首还没编曲：去年末的信里这首歌底下点一下编曲，再回来"); if (typeof scoreRender !== "function") throw new Error("编曲那边还没准备好，刷新一下");
        const key = x.id + "|" + JSON.stringify(sc).length, r = scoreWav.key === key ? scoreWav.r : await scoreRender(sc); if (!r) throw new Error("这台手机弹不出来"); if (scoreWav.key !== key) { if (scoreWav.r) try { URL.revokeObjectURL(scoreWav.r.url); } catch (e) {} scoreWav.key = key; scoreWav.r = r; }
        const url = await new Promise((ok, no) => fetch(r.url).then(q => q.blob()).then(b => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => no(new Error("声音没取到")); f.readAsDataURL(b); }, no)), t0 = r.r.t0;
        return { id: x.id, title: x.title, who: x.who, year: x.year, url, bpm: sc.bpm, meter: sc.meter, start: t0, beats: sc.sections.reduce((n, s) => n + s.bars, 0) * sc.meter, lines: r.r.lineMarks.map(m => ({ t: Math.round((t0 + m.t) * 1000) / 1000, text: S(((sc.sections[m.si].lines || [])[m.li] || {}).text) })).filter(l => l.text), lyrics: S(sc.lyrics || (x.it.song || {}).lyrics) }; },
      songs: async () => songList().map(x => ({ id: x.id, title: S(x.title) || "一首歌", artist: S(x.artist) })),
      play: async ([id]) => { const x = songList().find(y => y.id === S(id)); if (!x) throw new Error("一起听里没有这首"); if (typeof g.__listenPlay !== "function") throw new Error("一起听还没准备好"); g.__listenPlay(x); return true; },
      lists: async () => { if (typeof g.__listenLists !== "function") throw new Error("一起听还没准备好"); return g.__listenLists(); },
      playList: async ([o]) => { o = o && typeof o === "object" ? o : { id: o }; if (typeof g.__listenPlayList !== "function") throw new Error("一起听还没准备好"); return g.__listenPlayList(S(o.id || o.link).slice(0, 600), !!o.shuffle); },
      pause: async () => typeof g.__listenPause === "function" ? g.__listenPause() : false,
      __zh: async ([l]) => g.MakerZh.ask(l, dataOf(app.id), (pr.current.allChars || []).reduce((a, x) => a.concat(x.name, x.remark), []).concat(S((pr.current.me || {}).name))), __tr: async ([s]) => g.MakerZh.tr(S(s).slice(0, 6000)),
      // 钱：每一笔都弹页，她点了才算；关了三次就先不再弹
      pay: async ([o]) => moneyAsk("pay", o), refund: async ([o]) => moneyAsk("refund", o), earn: async ([o]) => moneyAsk("earn", o),
      // 正打着的游戏：满屏都是要按的地方，压在上面的浮球、浮窗先藏起来（她 2026-12-31 做音游，秋秋那颗球正压在最右那条道上）
      quiet: ([on]) => { quietAll(!!on); return true; },
      toast: async ([s]) => { say(S(s).slice(0, 80)); }, copy: async ([s]) => { await copyText(S(s)); say("复制好了"); }, close: async () => { onBack(); }
    };
    const api = useRef(API); api.current = API;
    useEffect(() => { live.current = true; const inner = () => { const f = ref.current, w = f && f.contentWindow; if (!w) return null; try { return depth === 2 ? w[0] : w; } catch (e) { return null; } };
      const on = e => { const w = inner(), d = e.data; if (!w || e.source !== w || !d || d.__qiu !== 1) return;
        if (d.fn === "__hello") { hello.current = true; if (g.MakerRoom) g.MakerRoom.mute(app.id); return; }
        if (d.fn === "__bar") { const v = (Array.isArray(d.args) ? d.args : []).map(Number), b = v.length === 3 && v.every(n => n >= 0 && n <= 255) ? v.map(Math.round) : null; if (S(b) !== S((appOf(app.id) || {}).bar)) patchApp(app.id, { bar: b }); return; }
        if (d.fn === "__blank") { if (htmlOf(app.id).trim()) setBlank(d.args && d.args[0] ? "画面还没出来，可能卡在读东西上。" : ""); return; }
        if (d.fn === "__ready") { if (!d.args[0] && !d.args[1] && htmlOf(app.id).trim()) setErr(oops(app.id, "页面是空的，什么都没画出来")); return; }
        if (d.fn === "__error") { setErr(oops(app.id, S(d.args && d.args[0]).slice(0, 300))); return; }
        const back = m => { if (live.current) try { w.postMessage(Object.assign({ __qiuR: 1, id: d.id }, m), "*"); } catch (x) {} };
        const fn = Object.prototype.hasOwnProperty.call(api.current, d.fn) ? api.current[d.fn] : null;
        if (d.fn === "__kb") { kbLater.current(); return; }
        if (d.fn === "photo" || d.fn === "file") soon.current = covered.current ? null : g.MakerHands.pickNow(d.fn === "photo" && Array.isArray(d.args) && d.args[0] && d.args[0].max > 1);
        Promise.resolve().then(() => { if (!fn) throw new Error("没有这个能力：" + S(d.fn)); return fn(Array.isArray(d.args) ? d.args : [], text => back({ part: text })); })
          .then(v => back({ ok: true, value: v }), x => back({ ok: false, err: S(x && x.message || x).slice(0, 400) })); };
      g.addEventListener("message", on);
      if (doc && !htmlOf(app.id).trim()) setBlank("这个 app 的代码没读出来。先划掉秋秋机重新打开；还是这样就去「改一改」里的「以前的版本」退一份，它存的东西不会动。");
      const tm = setTimeout(() => { if (hello.current || !doc) return; if (depth === 2) setDepth(1); else setErr(oops(app.id, "这个 app 打不开")); }, 6000);
      return () => { live.current = false; g.removeEventListener("message", on); clearTimeout(tm); if (g.MakerRoom) g.MakerRoom.rest(app.id); }; }, [doc]);
    // 离开时手上还有排着的活（app 存着 job 那一格，近在指尖就是）：交给后台那一份接着开着画完（她 2026-12-29「指尖离开界面立绘就不画了」→「可以」）。
    //   只在点过「可以用模型」的才交：后台那份开着的时候不能弹窗问她
    useEffect(() => () => { if (!props.__bg) quietAll(false); }, []);
    useEffect(() => () => { if (props.__bg) return; try { if (cellOf(app.id, "job") && (app.src === "mine" || granted.current || (appOf(app.id) || {}).callOk)) { g.__makerBg = { app: appOf(app.id) || app, props: pr.current, c }; g.dispatchEvent(new Event("maker-bg")); } } catch (e) {} }, []);
    // 顶栏用 app 自己最上边的颜色，记在名片上，下次一打开就是对的；字和箭头照深浅挑黑白
    const bar = Array.isArray(app.bar) ? app.bar : null, barBg = bar ? "rgb(" + bar.join(",") + ")" : t.bg || c.bg, barInk = bar ? (bar[0] * .299 + bar[1] * .587 + bar[2] * .114 < 150 ? "#ffffff" : "#1c1c1e") : undefined;
    // 小窗里打字时键盘盖住底下的输入框（她 2026-12-25 截图「说话键盘不会顶出来对话框」）：焦点在小窗里，外面这层不知道有人在打字，
    //   苹果顶上来的那一下还会被 index.html 的 snapBack 按回去。这里自己量：键盘压住多少，这一页底下就垫多少，小窗跟着缩到键盘上面。
    //   第三方输入法报的高度慢半拍，小窗里一点输入框（__kb）就隔几拍再量
    const runRef = useRef(null), kbLater = useRef(() => {});
    useEffect(() => { const vv = g.visualViewport; if (!vv) return; let ts = [];
      const put = () => { const el = runRef.current; if (!el) return; const on = !!ref.current && document.activeElement === ref.current && g.innerHeight - vv.height > 120;
        const over = on ? Math.round(el.getBoundingClientRect().bottom - (parseFloat(vv.offsetTop) || 0) - vv.height) : 0, want = over > 0 ? over + "px" : ""; if (el.style.paddingBottom !== want) el.style.paddingBottom = want; };
      kbLater.current = () => { ts.forEach(clearTimeout); ts = [60, 200, 450, 850, 1400].map(ms => setTimeout(put, ms)); };
      vv.addEventListener("resize", put); vv.addEventListener("scroll", put);
      return () => { ts.forEach(clearTimeout); vv.removeEventListener("resize", put); vv.removeEventListener("scroll", put); kbLater.current = () => {}; }; }, []);
    return h("div", { ref: runRef, "data-wk": "makerrun", className: "h-full flex flex-col", style: { position: "relative", background: barBg } },
      full ? h("div", { "data-wk": "makerfull", style: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 3, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "calc(env(safe-area-inset-top, 0px) + 3px) 10px 0", pointerEvents: "none" } },
        [["back", "返回", onBack, "M19 12H5M11 5.500L4.500 12l6.500 6.500"], ["use"], ["reload", "重新打开这个 app", () => { setErr(oops(app.id, "")); boot(); }, "M20 11a8 8 0 10-2.300 6.200M20 5v6h-6"]].map(x => !x[1]
          ? h("span", { key: x[0], style: { color: "#fff", fontFamily: F_BODY, fontSize: fs(12), textShadow: "0 1px 4px rgba(0,0,0,.75)" } }, busy ? "在忙…" : used ? "这次用了 " + used + " 次" : "")
          : h("button", { key: x[0], "data-wk": "makerbtn", "data-part": x[0], "aria-label": x[1], onClick: x[2], style: { width: 44, height: 44, padding: 0, border: "none", background: "transparent", display: "grid", placeItems: "center", pointerEvents: "auto" } },
            h("svg", { width: 34, height: 34, viewBox: "-5 -5 34 34", fill: "none", stroke: "#fff", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", style: { borderRadius: "50%", background: "rgba(30,20,26,.38)" } }, h("path", { d: x[3] }))))) : null,
      inDesk || full ? null : h(Head, { zh: app.name, sub: busy ? "在忙…" : used ? "这次用了 " + used + " 次" : "", bg: barBg, ink: barInk, noLine: !!bar, onBack,
        right: h("button", { "data-wk": "makerbtn", "data-part": "reload", "aria-label": "重新打开这个 app", onClick: () => { setErr(oops(app.id, "")); boot(); }, style: { minWidth: 44, minHeight: 44, background: "transparent", border: "none", color: barInk || t.ink || c.ink, display: "flex", alignItems: "center", justifyContent: "center" } },
          h("svg", { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M20 11a8 8 0 10-2.3 6.2M20 5v6h-6" }))) }),
      h("div", { className: "flex-1 min-h-0", style: { position: "relative" } },
        !doc ? null : h("iframe", { key: depth + ":" + round, ref, "data-wk": "makerframe", title: app.name, sandbox: g.GenFrame.APP_SANDBOX, referrerPolicy: "no-referrer", srcDoc: doc, style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", background: barBg } })),
      h(MH.VoiceBar, { c, st: voice.st, onStop: () => voice.stop(false), low: !inDesk && !err }),
      blank && !err ? h("div", { "data-wk": "makererr", "data-part": "blank", style: { flexShrink: 0, display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", paddingBottom: inDesk ? 8 : "calc(8px + " + COMPOSER_PAD_BOTTOM + ")", background: c.card, borderTop: "1px solid " + c.line, color: c.ink, fontFamily: F_BODY, fontSize: fs(13), lineHeight: 1.5 } },
        h("div", { style: { flex: 1, minWidth: 0 } }, blank), h("button", { "data-wk": "makerbtn", "data-part": "reopen", onClick: boot, style: Object.assign(css.btn(c, true), { whiteSpace: "nowrap" }) }, "重新打开")) : null,
      err ? h("div", { "data-wk": "makererr", style: { flexShrink: 0, padding: "10px 14px", paddingBottom: inDesk ? 10 : "calc(10px + " + COMPOSER_PAD_BOTTOM + ")", background: c.card, borderTop: "1px solid " + c.line, color: c.ink, fontFamily: F_BODY, fontSize: fs(13), lineHeight: 1.5 } },
        h("div", { style: { maxHeight: 66, overflowY: "auto", wordBreak: "break-word" } }, "这个 app 出错了：" + err),
        h("div", { style: { display: "flex", gap: 10, marginTop: 8 } }, app.builtin ? null : h("button", { "data-wk": "makerbtn", "data-part": "fix", onClick: () => onFix(err), style: css.btn(c, true) }, "让它修"), h("button", { "data-wk": "makerbtn", "data-part": "askqiu", onClick: () => askQiu("造物集里的「" + app.name + "」打开报错，帮我看看坏在哪、怎么改"), style: css.btn(c) }, "问秋秋"), h("button", { "data-wk": "makerbtn", "data-part": "errhide", onClick: () => setErr(""), style: css.btn(c) }, "先不管"))) : null,
      pick ? h("div", { style: inDesk ? { position: "fixed", inset: 0, zIndex: 40 } : null }, h(PickPage, { c, req: pick.req, cap: pick.cap, characters: props.allChars, me: props.me, onDone: pick.done })) : null,
      lorePick ? h("div", { style: inDesk ? { position: "fixed", inset: 0, zIndex: 40 } : null }, h(LorePage, { c, req: lorePick.req, entries: props.loreEntries, onDone: lorePick.done })) : null,
      out ? h("div", { style: inDesk ? { position: "fixed", inset: 0, zIndex: 40 } : null }, h(OutPage, { c, app, out, props })) : null,
      hand ? h("div", { style: inDesk ? { position: "fixed", inset: 0, zIndex: 40 } : null }, h(hand.P, Object.assign({ c, app, props, onDone: hand.done }, hand.o))) : null,
      filePick ? h("div", { style: inDesk ? { position: "fixed", inset: 0, zIndex: 40 } : null }, h(FilePage, { c, req: filePick.req, app, early: soon.current, onDone: filePick.done })) : null,
      mapAsk ? h("div", { style: inDesk ? { position: "fixed", inset: 0, zIndex: 40 } : null }, h(MapPage, { c, req: mapAsk })) : null);
  }
  // 给 app 一个文件（照片走 qiu.photo）：她自己点按钮去挑——小窗里点不出选文件，iPhone 也要她亲手点一下。
  //   文字类给原文；别的给 data: 地址。一个最多 FILE_MAX。
  const FILE_MAX = 8000000;
  function quietAll(on) { const d = g.document, id = "maker-quiet", e = d.getElementById(id); if (!on) { if (e) e.remove(); return; } if (e) return; const s = d.createElement("style"); s.id = id; s.textContent = "[data-assistant-dock],[data-model-float],[data-wk=mkfloat],[data-wk=floatlyric]{visibility:hidden!important;pointer-events:none!important}"; d.head.appendChild(s); }
  const isAudio = f => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(f.name);
  const isText = f => /^text\/|json|xml|csv/i.test(f.type) || /\.(txt|md|csv|json|srt|lrc|ass|log|html?|xml)$/i.test(f.name);
  const asUrl = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(S(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  function FilePage({ c, req, app, early, onDone }) {
    const ref = useRef(null), [busy, setBusy] = useState(false);
    const take = async l => { const f = l[0]; if (!f) return; setBusy(true);
      try { if (f.size > (isAudio(f) ? 20000000 : FILE_MAX)) throw new Error(isAudio(f) ? "这段声音太大了（超过 20 MB）" : "这个文件太大了（超过 8 MB）");
        const out = { name: f.name, type: f.type || "", size: f.size };
        if (isText(f)) out.text = (await f.text()).slice(0, 2000000); else out.url = await asUrl(f);
        onDone(out); } catch (x) { say(S(x && x.message || x).slice(0, 80)); setBusy(false); } };
    g.MakerHands.useEarly(early, take);
    return h("div", { "data-wk": "makerfile", className: "flex flex-col", style: { position: "absolute", inset: 0, zIndex: 6, background: c.bg, color: c.ink } },
      h(Top, { c, zh: S(req.title).slice(0, 14) || "挑一个文件", onBack: () => onDone(null) }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "18px", fontFamily: F_BODY, fontSize: fs(13.5), color: c.sub, lineHeight: 1.7, whiteSpace: "pre-wrap" } },
        (req.note ? S(req.note).slice(0, 120) + "\n\n" : "") + "「" + app.name + "」想要一个文件。挑好以后只交给它，它不联网，发不出去。最多 8 MB，声音最多 20 MB。"),
      h("div", { style: { flexShrink: 0, padding: "10px 16px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")" } },
        h("button", { "data-wk": "makerbtn", "data-part": "filego", disabled: busy, onClick: () => ref.current && ref.current.click(), style: Object.assign(css.btn(c, true), { width: "100%", minHeight: 48, opacity: busy ? .5 : 1 }) }, busy ? "在读…" : "从手机里挑一个"),
        h("input", { ref, type: "file", accept: ANY_FILE, style: { display: "none" }, onChange: e => { const l = [...(e.target.files || [])]; e.target.value = ""; take(l); } })));
  }
  // app 要的地图：秋秋机这边画（小窗里没网，瓦片下不来），一个点一个名字，底下列着
  function MapPage({ c, req }) {
    const MK = g.MapKit, esc = v => S(v).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
    const pins = req.pts.map(p => ({ pos: [p.lat, p.lng], size: 28, tooltip: esc(p.name), html: "<div style='width:28px;height:28px;border-radius:50%;background:" + c.dye + ";border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)'></div>" }));
    return h("div", { "data-wk": "makermap", className: "flex flex-col", style: { position: "absolute", inset: 0, zIndex: 6, background: c.bg, color: c.ink } },
      h(Top, { c, zh: req.title, onBack: req.done }),
      h("div", { style: { flex: "1 1 60%", minHeight: 0, position: "relative" } }, MK && MK.MapCanvas ? h(MK.MapCanvas, { pins, opts: { zoomControl: true, fitOnce: true }, style: { position: "absolute", inset: 0 } }) : h("div", { style: { padding: 20, fontFamily: F_BODY, color: c.sub } }, "地图没加载出来")),
      h("div", { style: { flex: "0 1 40%", minHeight: 0, overflowY: "auto", padding: "6px 16px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")", borderTop: "1px solid " + c.line } },
        req.pts.length ? req.pts.map((p, i) => h("div", { key: i, style: { padding: "10px 0", borderBottom: "1px solid " + c.line, fontFamily: F_BODY } }, h("div", { style: { fontSize: fs(15) } }, transShow(p.name)), p.note ? h("div", { style: { fontSize: fs(12.5), color: c.sub, marginTop: 3 } }, transShow(p.note)) : null))
          : h("div", { style: { padding: "14px 0", fontFamily: F_BODY, fontSize: fs(13), color: c.sub } }, "一个地方都没找到。")));
  }

  // 气泡里的图：点开看大的
  function DeskPics({ refs, onSee, gap }) {
    const [l, setL] = useState([]);
    useEffect(() => { let live = true; unstow(refs).then(x => { if (live) setL(x); }, () => {}); return () => { live = false; }; }, [refs.join()]);
    return h("div", { "data-wk": "makerdeskpics", style: { display: "flex", flexWrap: "wrap", gap: 5, marginBottom: gap ? 7 : 0 } }, refs.map((r, i) => { const u = /^data:/.test(S(l[i])) ? l[i] : ""; return h("button", { key: r, "aria-label": "看大图", disabled: !u, onClick: () => onSee(u), style: { width: refs.length > 1 ? 86 : 150, height: refs.length > 1 ? 86 : 150, padding: 0, border: "none", borderRadius: 6, overflow: "hidden", background: "rgba(127,127,127,.2)" } }, u ? h("img", { src: u, alt: "", style: { display: "block", width: "100%", height: "100%", objectFit: "cover" } }) : null); }));
  }

  // ───────── 工作间：上面是正在做的 app，下面边做边聊 ─────────
  function Desk({ id, props, c, onBack, onPlan }) {
    const d = deskOf(id) || { charId: "", rows: [], cut: 0 }, app = d.appId ? appOf(d.appId) : null, ta = props.allChars.find(x => x.id === d.charId), taName = ta ? ta.remark || ta.name : "TA";
    const [txt, setTxt] = useState(() => { const t = S(d.draft); return d.rows.some(r => r.role === "user" && S(r.content) === t.trim()) ? "" : t; }), [err, setErr] = useState(""), [berr, setBerr] = useState(""), [peek, setPeek] = useState(true);
    const box = useRef(null), inp = useRef(null), draft = useRef(txt); draft.current = txt;
    const [mem, setMem] = useState(null), [memBusy, setMemBusy] = useState(false), talked = d.rows.filter(r => r.role === "user").length > 0 && d.rows.some(r => r.role === "assistant");
    const memAsk = async () => { if (memBusy) return; setMemBusy(true); try { setMem(await props.onDeskMem({ id: d.charId, rows: d.rows.map(r => Object.assign({}, r, { content: rowSaid(r) })), app: app ? app.name : "" })); } catch (e) { say(S(e && e.message || e).slice(0, 80)); } setMemBusy(false); };
    const memKeep = async () => { const t = S(mem).trim(); if (!t) return; try { await props.onRemember({ app: { id: app ? app.id : "", name: app ? app.name : "造物集" }, ids: [d.charId], text: t }); setMem(null); } catch (e) { say(S(e && e.message || e).slice(0, 80)); } };
    const talk = BG().useTask(talkKey(id), () => setErr(""), e => setErr(S(e))), build = BG().useTask(buildKey(d.appId || id), () => { setBerr(""); setPeek(true); }, e => setBerr(S(e)));
    // 没发完的字随手存：原来只在离开这一页时存，发出去以后直接关掉 app，存着的还是老那份，重进又冒出来（她 2026-12-24）
    const keepDraft = () => { const x = deskOf(id); if (x && S(x.draft) !== draft.current) saveJSON(TK(id), Object.assign({}, x, { draft: draft.current })); };
    useEffect(() => { const t = setTimeout(keepDraft, 400); return () => clearTimeout(t); }, [txt]);
    useEffect(() => keepDraft, []);
    useEffect(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; }, [d.rows.length, talk.busy, build.busy, peek]);
    useEffect(() => { fitTextarea(inp.current, 110); }, [txt]);
    const last = d.rows.filter(r => r.role !== "note").slice(-1)[0], made = d.rows.length && d.rows[d.rows.length - 1].role === "note";
    const ask = () => { setErr(""); startTalk(props, id).catch(() => {}); };
    const [pics, setPics] = useState([]), [see, setSee] = useState(null), picIn = useRef(null), sending = useRef(false);
    const addPics = async e => { const l = [...(e.target.files || [])], got = []; e.target.value = ""; if (l.length > PIC_MAX - pics.length) say("一次最多 " + PIC_MAX + " 张"); for (const f of l.slice(0, PIC_MAX - pics.length)) try { got.push(await resizeImageFile(f, 1280, .86)); } catch (x) { say("有一张读不出来"); } setPics(o => o.concat(got).slice(0, PIC_MAX)); };
    const send = async () => { const t = txt.trim(); if ((!t && !pics.length) || talk.busy || sending.current) return; let kept = [];
      if (pics.length) { sending.current = true; try { kept = await stow("desk", pics); } catch (e) { say("图没存进去，再试一次"); return; } finally { sending.current = false; } setPics([]); }
      deskSay(id, [Object.assign({ role: "user", content: t || "（发了图）" }, kept.length ? { pics: kept, bare: !t } : {})]); draft.current = ""; keepDraft(); setTxt(""); ask(); };
    // 换一句：把TA刚说的那几条收回去重说一遍
    const again = () => { patchDesk(id, x => { const r = x.rows.slice(); while (r.length && r[r.length - 1].role === "assistant") r.pop(); return { rows: r, cut: Math.min(x.cut || 0, r.length) }; }); ask(); };
    const make = why => { const want = why ? "打开时报错：" + why + "\n把它修好。" : deskWant(d, props.me.name, taName); if (!want) { say(app ? "先聊聊想改哪里" : "先说说想做个什么"); return; } setBerr(""); startBuild(props, d.appId || "", want, id, why ? [] : null).catch(() => {}); };
    // 跟单聊同一套：两边头像、同一份气泡皮肤、同一颗三个点；连着说的几条只在第一条挂头像
    const skin = typeof BUBBLE_SKIN === "object" ? BUBBLE_SKIN : {}, me = { id: "me", name: props.me.name, avatarImage: props.me.avatarImage };
    const row = (who, key, first, kid, kind) => h("div", { key, "data-wk": "makerdeskrow", "data-who": who, className: "flex items-start", style: { gap: 8, flexDirection: who === "me" ? "row-reverse" : "row", marginTop: first ? 14 : 5 } },
      h("div", { style: { width: 40, flexShrink: 0 } }, first && (who === "me" || ta) ? h(Avatar, { character: who === "me" ? me : ta, size: 40, radius: 10 }) : null),
      h("div", { "data-wk": "makerdeskbub", "data-kind": kind || "text", style: { maxWidth: "72%", minWidth: 0, padding: kind ? "13px 14px" : "9px 13px", fontFamily: F_BODY, fontSize: fs(14.5), lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere", borderRadius: skin.radius == null ? 12 : skin.radius, boxShadow: skin.shadow || "none",
        background: who === "me" ? skin.myBg || c.dye : skin.charBg || c.card, color: who === "me" ? skin.myText || c.onDye : skin.charText || c.ink, border: (who === "me" ? skin.myBorder : skin.charBorder) || "none" } }, kid));
    const bub = (r, i) => r.role === "note" ? h("div", { key: i, "data-wk": "makerdesknote", style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12), color: c.sub, padding: "16px 0 2px" } }, S(r.content))
      : row(r.role === "user" ? "me" : "ta", i, !i || d.rows[i - 1].role !== r.role, r.role === "user" ? [r.pics ? h(DeskPics, { key: "p", refs: r.pics, onSee: setSee, gap: !r.bare }) : null, r.bare ? null : S(r.content)] : transShow(S(r.content)));
    const showApp = app && peek, clip = "polygon(12px 0, 100% 0, 100% 100%, 0 100%, 0 12px)";
    // 工作台那一条：左边是正在做的那张吊牌（没做出来是张空牌），右边是动手的按钮
    const bench = h("div", { "data-wk": "makerbench", style: { flexShrink: 0, display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: c.card, borderBottom: "1px solid " + c.line } },
      app ? h(Face, { app, size: 42 }) : h("div", { "aria-hidden": "true", style: { position: "relative", width: 36, height: 44, flexShrink: 0, background: c.line, clipPath: clip } }, h("div", { style: { position: "absolute", inset: 1.5, background: c.bg, clipPath: clip } }), h("div", { style: { position: "absolute", left: 14, top: 7, width: 8, height: 8, borderRadius: 4, border: "1.5px solid " + c.dye } })),
      h("div", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, app ? app.name : "一张空吊牌"),
        h("div", { style: { fontSize: fs(12), color: c.sub, marginTop: 2, fontVariantNumeric: "tabular-nums" } }, build.busy ? (app ? "在改" : "在造") + (build.progress ? "，写了 " + build.progress.n + " 个字" : "，要等几分钟") : app ? "聊到的一次改进去" : h("button", { "data-wk": "makerbtn", "data-part": "deskplan", onClick: () => big(), style: Object.assign(css.link(c), { fontSize: fs(12), padding: 0, margin: "-8px 0" }) }, "功能多？分几步做")),
        build.busy ? h("div", { "aria-hidden": "true", style: { height: 3, marginTop: 6, background: c.line, overflow: "hidden" } }, h("div", { className: "animate-pulse", style: { height: 3, background: c.dye, width: Math.min(94, 8 + 86 * (1 - Math.exp(-((build.progress && build.progress.n) || 0) / 14000))) + "%", transition: "width .6s" } })) : null),
      h("button", { "data-wk": "makerbtn", "data-part": "deskmake", disabled: build.busy, onClick: () => make(""), className: "active:opacity-70", style: Object.assign(css.btn(c, true), { flexShrink: 0, padding: "0 14px", opacity: build.busy ? .45 : 1 }) }, build.busy ? "做着呢" : app ? "照刚才说的改" : "动手"));
    const big = () => { const w = deskWant(d, props.me.name, taName); if (!w) { say("先说说想做个什么"); return; } onPlan(w); };
    return h("div", { "data-wk": "makerdesk", className: "h-full flex flex-col", style: { position: "relative", background: c.bg, color: c.ink } },
      h(Head, { zh: taName, sub: talk.busy ? "正在输入" : "一起造", bg: "transparent", ink: c.ink, onBack,
        right: h("div", { style: { display: "flex", alignItems: "center" } },
          talked && props.onDeskMem ? h("button", { "data-wk": "makerbtn", "data-part": "deskmem", disabled: memBusy, onClick: memAsk, style: Object.assign(css.link(c), { minWidth: 44, opacity: memBusy ? .5 : 1 }) }, memBusy ? "在记…" : "记进记忆") : null,
          app ? h("button", { "data-wk": "makerbtn", "data-part": "peek", onClick: () => setPeek(x => !x), style: Object.assign(css.link(c), { minWidth: 44 }) }, peek ? "收起" : "看app") : null) }),
      mem != null ? h("div", { "data-wk": "makerdeskmem", onClick: () => setMem(null), style: { position: "absolute", inset: 0, zIndex: 8, background: "rgba(20,30,40,.35)", display: "flex", alignItems: "flex-end" } },
        h("div", { onClick: e => e.stopPropagation(), style: { width: "100%", background: c.card, borderRadius: "12px 12px 0 0", padding: "16px 16px", paddingBottom: "calc(14px + " + COMPOSER_PAD_BOTTOM + ")", fontFamily: F_BODY } },
          h("div", { style: { fontSize: fs(15), fontWeight: 600, color: c.ink } }, taName + "会这样记住这次"),
          h("div", { style: { fontSize: fs(12), color: c.sub, margin: "4px 0 10px", lineHeight: 1.6 } }, "哪里不对直接改，点「记下来」才存进TA的记忆，单聊里TA也会想起来。"),
          h("textarea", { "data-wk": "input", "aria-label": "记忆", value: mem, onChange: e => setMem(e.target.value), rows: 7, style: css.field(c) }),
          h("div", { style: { display: "flex", gap: 8, marginTop: 10 } },
            h("button", { "data-wk": "makerbtn", "data-part": "memno", onClick: () => setMem(null), style: Object.assign(css.btn(c), { flex: 1 }) }, "算了"),
            h("button", { "data-wk": "makerbtn", "data-part": "memok", disabled: !S(mem).trim(), onClick: memKeep, style: Object.assign(css.btn(c, true), { flex: 1 }) }, "记下来")))) : null,
      bench,
      showApp ? h("div", { "data-wk": "makerdeskapp", style: { flex: "1 1 54%", minHeight: 0, borderBottom: "2px solid " + c.dye } }, h(Runner, { key: app.id + ":" + app.ts, app, props, c, inDesk: true, onBack: () => setPeek(false), onFix: make })) : null,
      h("div", { ref: box, "data-wk": "makerdesktalk", style: { flex: "1 1 46%", minHeight: 0, overflowY: "auto", padding: "4px 12px 14px" } },
        d.rows.length ? d.rows.map(bub) : h("div", { style: { textAlign: "center", padding: "34px 20px 10px" } },
          h("div", { style: { display: "inline-flex", alignItems: "center" } }, h(Avatar, { character: me, size: 58, radius: 14 }), h("div", { "aria-hidden": "true", style: { width: 46, borderTop: "2px dashed " + c.dye } }), ta ? h(Avatar, { character: ta, size: 58, radius: 14 }) : null),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(18), marginTop: 18 } }, app ? "「" + app.name + "」想怎么改" : "想做个什么"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: c.sub, lineHeight: 1.7, marginTop: 6 } }, app ? "跟" + taName + "说说，聊好了点「照刚才说的改」。" : "跟" + taName + "说说，聊好了点上面的「动手」，才会去写代码。")),
        talk.busy ? row("ta", "typing", !last || last.role === "user" || made, h(TypingDots, { color: c.sub }), "typing") : null,
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", lineHeight: 1.6, padding: "8px 0 0 48px", wordBreak: "break-word" } }, taName + "没回成：" + err) : null,
        !talk.busy && last ? h("button", { "data-wk": "makerbtn", "data-part": "again", onClick: last.role === "user" || made ? ask : again, style: Object.assign(css.link(c), { fontSize: fs(12), marginLeft: 44 }) }, last.role === "user" ? "让TA回" : made ? "听听TA怎么说" : "换一句") : null,
        h(HalfRow, { c, k: "b:" + (d.appId || id), busy: build.busy, onGo: () => { setBerr(""); startBuild(props, d.appId || "", "", id, null, true).catch(() => {}); } }),
        berr ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", lineHeight: 1.6, padding: "8px 4px 0", wordBreak: "break-word" } }, (app ? "没改成：" : "没造成：") + berr) : null),
      see ? h(ImageViewer, { items: [{ src: see }], zoomable: true, onClose: () => setSee(null) }) : null,
      pics.length ? h("div", { style: { flexShrink: 0, background: c.card, borderTop: "1px solid " + c.line, padding: "9px 12px 0" } }, h(RefPics, { c, pics, setPics })) : null,
      h("div", { "data-wk": "makerdeskbar", style: { flexShrink: 0, display: "flex", gap: 8, alignItems: "flex-end", borderTop: "1px solid " + c.line, padding: "9px 12px", paddingBottom: "calc(8px + " + COMPOSER_PAD_BOTTOM + ")", background: c.card } },
        h("button", { "data-wk": "makerbtn", "data-part": "deskpic", "aria-label": "发图", onClick: () => picIn.current && picIn.current.click(), className: "active:opacity-70 flex items-center justify-center shrink-0", style: { width: 42, height: 42, borderRadius: 999, border: "1px solid " + c.line, background: "transparent", color: c.dye } },
          h("svg", { "aria-hidden": "true", width: 21, height: 21, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.2h.01" }))),
        h("input", { ref: picIn, type: "file", accept: "image/*", multiple: true, style: { display: "none" }, onChange: addPics }),
        h("textarea", { ref: inp, "data-wk": "input", "aria-label": "说点什么", value: txt, rows: 1, onChange: e => setTxt(e.target.value), placeholder: "边做边聊", style: Object.assign(css.field(c), { flex: 1, minWidth: 0, minHeight: 42, padding: "8px 14px", borderRadius: 21, background: "#fff", lineHeight: 1.5 }) }),
        // 按下去不抢输入框的焦点，键盘留着能接着打
        h("button", { "data-wk": "makerbtn", "data-part": "desksend", "aria-label": "发出去", onMouseDown: e => e.preventDefault(), disabled: talk.busy || (!txt.trim() && !pics.length), onClick: send, className: "active:opacity-70 disabled:opacity-30 flex items-center justify-center shrink-0", style: { width: 42, height: 42, borderRadius: 999, border: "none", background: c.dye } }, h(ISend, { size: 16, color: "#fff" }))));
  }

  // ───────── 吊牌背面：改、导出、删 ─────────
  // 复制一份（她 2026-12-23「复制两个一样的」）：代码、图标、介绍、挂的世界书、线路跟过去；存的东西、选过的人、给过的权限不跟，新的那份从空的开始
  function dupApp(id) {
    const a = appOf(id); if (!a) throw new Error("这个 app 不在了");
    const base = S(a.name).slice(0, NAME_MAX - 1), nm = [2, 3, 4, 5, 6, 7, 8, 9].map(n => base + n).find(x => !listAll().some(y => y.name === x)) || base + "+";
    const b = newApp({ name: nm, desc: a.desc, icon: a.icon, html: htmlOf(id), src: "mine" });
    patchApp(b.id, { lore: a.lore || [], route: a.route || "" }); return b;
  }
  function Detail({ app, props, c, onBack, onRun, onCode, onDesk, onVers, onPics, onRoute, onPolish, onDup, fix, init }) {
    // 会听别的 app 的才摆那一行：代码里没写 qiu.hear 的，接上也没用
    const [link, setLink] = useState(false), [, bump] = useState(0), fed = g.MakerLink.feedOf(app.id).length, heard = Array.isArray(app.hearOk) || /qiu\.hear\b/.test(htmlOf(app.id)) ? (app.hearOk || []).map(id => g.MakerLink.ownName(id) ? { name: g.MakerLink.ownName(id) } : appOf(id)).filter(Boolean) : null;
    const [name, setName] = useState(app.name), [desc, setDesc] = useState(app.desc || ""), [want, setWant] = useState(init ? init : fix ? "打开时报错：" + fix + "\n把它修好。" : ""), [err, setErr] = useState(""), [pics, setPics] = useState([]);
    const task = BG().useTask(buildKey(app.id), () => { setWant(""); setErr(""); setPics([]); }, e => setErr(e));
    const mate = app.desk && deskOf(app.desk) ? props.allChars.find(x => x.id === app.mate) : null;
    const keep = () => { const n = name.trim().slice(0, NAME_MAX); if (n && (n !== app.name || desc !== app.desc)) { patchApp(app.id, { name: n, desc: desc.trim().slice(0, 120) }); cloudy(app.id); } };
    const go = () => { if (!want.trim()) { say("先写要改哪里"); return; } setErr(""); startBuild(props, app.id, want.trim(), "", pics).catch(() => {}); };
    const out = async () => { try { await saveFile(new File([packFile(appOf(app.id) || app, htmlOf(app.id))], app.name.replace(/[\\/:*?"<>|]/g, "") + ".html", { type: "text/html" })); } catch (e) { say("没导出来：" + S(e && e.message || e).slice(0, 60)); } };
    const row = (part, zh, fn, hint) => app.builtin && /^(polish|desk|mate|dup|export|nest|code|undo|clear|del)$/.test(part) ? null : h("button", { key: part, "data-wk": "makerrow", "data-part": part, onClick: fn, className: "active:opacity-70", style: { width: "100%", minHeight: 48, padding: "8px 0", border: "none", borderBottom: "1px solid " + c.line, background: "transparent", textAlign: "left", color: part === "del" ? "#a23b34" : c.ink, fontFamily: F_BODY, fontSize: fs(14.5) } }, zh, hint ? h("div", { style: { fontSize: fs(12), color: c.sub, marginTop: 2, lineHeight: 1.5 } }, hint) : null);
    const NW = g.NestWatch, [nestOn, setNestOn] = useState(!!(NW && NW.makerOn && NW.makerOn()));
    useEffect(() => { let live = true; if (!nestOn && NW && NW.makerReady) NW.makerReady().then(ok => { if (live && ok) setNestOn(true); }); return () => { live = false; }; }, []);
    const [who, setWho] = useState(false), tell = (app.tell || []).map(id => props.allChars.find(x => x.id === id)).filter(Boolean), daily = app.daily && g.MakerMore.dailyOf(app.id);
    const [hang, setHang] = useState(false), lore = (app.lore || []).filter(id => (props.loreEntries || []).some(e => e.id === id)), tone = toneOf(app);
    const bareIn = (big, x) => Object.assign({ display: "block", width: "100%", boxSizing: "border-box", minHeight: 40, padding: 0, border: "none", borderBottom: "1px solid " + c.line, borderRadius: 0, background: "transparent", color: big ? c.ink : c.sub, fontFamily: big ? F_DISPLAY : F_BODY, fontSize: fs(big ? 21 : 16), outline: "none" }, x);
    const lab = x => h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, margin: "18px 0 6px" } }, x);
    return h("div", { "data-wk": "makerdetail", className: "h-full flex flex-col", style: { position: "relative", background: c.bg, color: c.ink } },
      h(Top, { c, zh: app.builtin ? app.name : "改一改", onBack: () => { keep(); onBack(); } }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 18px 30px" } },
        h("div", { "data-wk": "makerhero", style: { filter: "drop-shadow(0 4px 8px rgba(20,30,40,.18))" } }, h("div", { style: { background: c.card, clipPath: "polygon(22px 0, 100% 0, 100% 100%, 22px 100%, 0 calc(100% - 22px), 0 22px)", display: "flex" } },
          h("div", { style: { width: 108, flexShrink: 0, background: tone.bg, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" } }, h("span", { "aria-hidden": "true", style: { position: "absolute", left: 9, top: "calc(50% - 6px)", width: 12, height: 12, borderRadius: 6, background: c.bg, boxShadow: "0 0 0 2px " + tone.ink } }), h("div", { style: { marginLeft: 18 } }, h(Mark, { app, size: 62, tone }))),
          h("div", { style: { flex: 1, minWidth: 0, padding: "12px 16px 16px" } }, h("input", { "data-wk": "input", "aria-label": "名字", readOnly: !!app.builtin, value: name, maxLength: NAME_MAX, onChange: e => setName(e.target.value), onBlur: keep, style: bareIn(true) }),
            h("input", { "data-wk": "input", "aria-label": "一句话介绍", readOnly: !!app.builtin, value: desc, maxLength: 120, onChange: e => setDesc(e.target.value), onBlur: keep, placeholder: "一句话说它是干什么的", style: bareIn(false, { marginTop: 4 }) })))),
        h("button", { "data-wk": "makerbtn", "data-part": "open", onClick: () => { keep(); onRun(); }, style: Object.assign(css.btn(c, true), { width: "100%", marginTop: 16, minHeight: 48 }) }, "打开"),
        app.builtin ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, marginTop: 14, lineHeight: 1.6 } }, "秋秋机自带的，跟着秋秋机一起更新。") : [
        lab("改一改"), h("textarea", { "data-wk": "input", value: want, onChange: e => setWant(e.target.value), rows: 4, placeholder: "哪里不对、想加什么，照平常说话写", style: css.field(c) }),
        h(RefPics, { c, pics, setPics, busy: task.busy, pad: "8px 0 0" }),
        h("button", { "data-wk": "makerbtn", "data-part": "edit", disabled: task.busy, onClick: go, style: Object.assign(css.btn(c), { width: "100%", marginTop: 8, opacity: task.busy ? .6 : 1 }) }, task.busy ? "在改…" + (task.progress ? " 写了 " + task.progress.n + " 个字" : "") : "照这个改"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, marginTop: 6, lineHeight: 1.6 } }, "改一次花一次调用，只动要改的那几段。改坏了去「以前的版本」挑一版换回来，存着的东西不动。"),
        h("button", { "data-wk": "makerbtn", "data-part": "askqiu", onClick: () => { keep(); askQiu("造物集里的「" + app.name + "」不太对：" + want.trim()); }, style: Object.assign(css.link(c), { minHeight: 44, padding: 0 }) }, "说不清哪里坏了，让秋秋看看"),
        h(HalfRow, { c, k: "b:" + app.id, busy: task.busy, onGo: () => { setErr(""); startBuild(props, app.id, "", "", pics, true).catch(() => {}); } }),
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", marginTop: 8, lineHeight: 1.6, wordBreak: "break-word" } }, "没改成：" + err) : null],
        h("div", { style: { marginTop: 20, borderTop: "1px solid " + c.line } },
          row("polish", "再打磨一遍", () => { keep(); onPolish(); }, "功能不动，只把样子磨好看。能贴上现在的截图给它看。"),
          app.home !== false ? row("where", "去主屏上看看它", () => { keep(); props.onShowHome("mk_" + app.id); }, "新的都放在主屏最后一页。长按图标能拖到前面几页，也能收进文件夹。") : null,
          h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 52, borderBottom: "1px solid " + c.line, fontFamily: F_BODY, fontSize: fs(14.5) } }, "放在主屏上", h(Toggle, { on: app.home !== false, onChange: () => patchApp(app.id, { home: app.home === false }) })),
          row("tell", tell.length ? "知道你在里面做了什么：" + tell.map(x => x.remark || x.name).join("、") : "让TA知道你在里面做了什么", () => setWho(true), tell.length ? "聊天时TA心里有数，会顺口提起。点一下能加人、去掉人。" : "挑了谁，聊天时TA就知道你什么时候打开过、做成了什么。不花调用。"),
          daily ? row("daily", "每天备一份：" + daily.title, () => requestAppConfirm("不用每天备了？", "已经写好的都还在，以后想要再去 app 里开。", () => { patchApp(app.id, { daily: 0 }); drop(g.MakerMore.YK(app.id)); say("停了"); }, "停掉", undefined, { danger: false }), "每天第一次打开秋秋机时在后台写好，一天花一次调用；三天没打开它就先停着。点一下停掉。") : null,
          row("lore", lore.length ? "挂着 " + lore.length + " 条世界书" : "挂世界书", () => setHang(true), lore.length ? (props.loreEntries || []).filter(e => lore.indexOf(e.id) >= 0).map((e, i) => h("span", { key: e.id }, i ? "、" : "", transShow(S(e.title) || "没起名的一条"))) : "它写东西、画图、让人说话的时候都照着这几条来，不用改代码。"),
          (app.lifeOk || []).length ? row("life", "它能看：" + app.lifeOk.map(k => (g.MakerHands.LIFE[k] || [k])[0]).join("、"), () => requestAppConfirm("不给「" + app.name + "」看了？", "它下次想看的时候会再问你一次。", () => { patchApp(app.id, { lifeOk: [] }); say("收回来了"); }, "收回", undefined, { danger: false }), "只能看，不能改。点一下收回。") : null,
          row("desk", mate ? "回去和" + (mate.remark || mate.name) + "接着商量" : "拉一个角色一起改", () => { keep(); onDesk(!!mate); }, mate ? null : "你俩边聊边改，聊好了一次改进去。"),
          mate ? row("mate", "换个人一起改", () => requestAppConfirm("换个人一起改？", "和" + (mate.remark || mate.name) + "在这儿聊的话会收掉，app 不动。", () => { keep(); onDesk(false); }, "换人", undefined, { danger: false })) : null,
          onDup ? row("dup", "复制一份", () => { keep(); try { const b = dupApp(app.id); say("复制好了，叫「" + b.name + "」，主屏最后一页也有它"); onDup(b.id); } catch (e) { say(S(e && e.message || e)); } }, "代码、图标、挂的世界书和线路一样；里面存的东西不带，新的那份从空的开始。名字在这一页最上面改。") : null,
          row("export", "导出成文件", out, (g.MakerCloud && g.MakerCloud.isOn() ? "存成一个文件拿在自己手上。" : "它只存在这台手机上，云存档不带它：换手机、删 app 之前先导出一份，或者在造物集首页开「存到云上」。") + "也能发给别人，对方在造物集里导入就能用；不带你存的东西和你选过的人。"),
          nestOn ? row("nest", "传到小窝", () => { keep(); const a = appOf(app.id) || app; g.__nestPending = { kind: "maker", title: a.name, intro: a.desc || "", file: { payload: nestFile(a, htmlOf(a.id)), title: a.name, note: "「" + a.name + "」", name: a.name + ".html" } }; g.__goScreen("nest"); }, "大家都能导进去玩、照着改；不带你存的东西和你选过的人。") : null,
          picsIn(dataOf(app.id)).length ? row("pics", "它里面的图（" + picsIn(dataOf(app.id)).length + "）", () => { keep(); onPics(); }, "它画的和你放进去的。一张张存到手机，或者转发到聊天。") : null,
          pingsOf(app.id).length ? row("pings", "排着让TA来找你的（" + pingsOf(app.id).length + "）", () => requestAppConfirm("全清掉？", "排着的 " + pingsOf(app.id).length + " 条都不发了。app 下次打开可能会再排。", () => { dropPings(app.id); patchApp(app.id, { pingOk: false }); say("清掉了"); }, "清掉"), "点一下全清掉，下次它要排会再问你。") : null,
          g.MakerRoom && g.MakerRoom.read(app.id) ? row("room", "在一间房里：" + g.MakerRoom.showCode(g.MakerRoom.read(app.id).code), () => requestAppConfirm("退出房间？", "别人那边就看不到你了。房间码还在的话，以后能再进。", () => { g.MakerRoom.leave(app.id).then(() => { say("退出来了"); bump(n => n + 1); }); }, "退出"), "拿着房间码的人看得到它放进去的东西。点一下退出。") : null,
          app.payOk ? row("payok", "花钱不用问你" + (app.payOk === "me" ? "" : "：刷" + ((p => p ? p.remark || p.name : "TA")(props.allChars.find(x => x.id === app.payOk))) + "的亲属卡"), () => { patchApp(app.id, { payOk: "" }); say("收回了，它下次要动钱会先问你"); }, "它付款、退款、给你钱都直接走。点一下收回。") : null,
          ((app.chatOk || []).length) ? row("chatok", "能看聊天：" + app.chatOk.map(id => { const p = props.allChars.find(x => x.id === id); return p ? p.remark || p.name : ""; }).filter(Boolean).join("、"), () => { patchApp(app.id, { chatOk: [] }); say("收回了，它下次要看会再问你"); }, "点一下收回。") : null,
          heard ? row("hear", heard.length ? "听得到：" + heard.map(a => a.name).join("、") : "接上别的 app", () => setLink(true), heard.length ? "那边刚发生的事它听得到。点一下换。" : "听听朋友圈、论坛和别的 app 里发生了什么。") : null,
          fed ? row("feed", "往外放过的事（" + fed + "）", () => requestAppConfirm("全收回来？", g.MakerLink.feedOf(app.id).slice(-6).map(x => "· " + S(x.title || x.text).slice(0, 40)).join("\n") + "\n收回来以后，别的 app 听不到这几条了。", () => { g.MakerLink.dropFeed(app.id); patchApp(app.id, {}); say("收回来了"); }, "收回来", undefined, { danger: false }), "接上了它的 app 听得到这几句。点一下看看、收回来。") : null,
          row("route", "用哪条线路：" + routeZh(app.route, props.routes), () => { keep(); onRoute(); }, "它写字、让TA说话的时候走哪条。没挑就照它自己的：杂活走后台，别的跟线下。"),
          row("code", "看代码、自己改", onCode),
          versOf(app.id).length ? row("undo", "以前的版本（" + versOf(app.id).length + "）", () => { keep(); onVers(); }, "改坏了从这儿挑一版换回来；换下来的这一版也会留着。最多留 " + VER_MAX + " 版。") : null,
          row("clear", "清空它存的东西", () => requestAppConfirm("清空「" + app.name + "」存的东西？", "它自己记下的内容都会没有，app 还在。想留就先进 app 里复制出来。", () => { wipeData(app.id); g.MakerLink.dropFeed(app.id); patchApp(app.id, { cast: [], loreOk: [], lifeOk: [], hearOk: undefined }); say("清空了"); }, "清空")),
          row("del", "删掉这个 app", () => requestAppConfirm("删掉「" + app.name + "」？", g.MakerCloud && g.MakerCloud.st().apps[app.id] ? "这台手机上的代码和它存的东西一起没有。云上最后存的那份还在，造物集首页「存到云上」里能拿回来。" : "代码和它存的东西一起没有，找不回来。想留一份就先点「导出成文件」。", () => { delApp(app.id); onBack(); }, "删掉")))),
      link ? h(g.MakerLink.AppsPage, { c, app, init: app.hearOk || [], apps: listAll().filter(a => a.id !== app.id), onDone: l => { setLink(false); if (l) { patchApp(app.id, { hearOk: l }); say(l.length ? "接上了" : "都不听了"); } } }) : null,
      who ? h(PickPage, { c, req: TELL, cap: TELL_CAP, init: tell.map(x => x.id), characters: props.allChars, me: props.me, onBack: () => setWho(false),
        onDone: ids => { setWho(false); patchApp(app.id, { tell: ids }); g.MakerMore.keepLog(app.id, ids); say(ids.length ? "记下了" : "收掉了"); } }) : null,
      hang ? h(LorePage, { c, req: { title: "挂世界书", note: "挑中的一直跟着「" + app.name + "」，它每次用模型都会带上。平时关着的也能挂，只在这个 app 里生效。" }, entries: props.loreEntries, init: lore, onDone: ids => { setHang(false); if (ids) { patchApp(app.id, { lore: ids }); say(ids.length ? "挂上了 " + ids.length + " 条" : "都取下来了"); } } }) : null);
  }
  // 以前的版本：一版一行，写着什么时候换下来的、有多长；点了先问一句再换
  // 再打磨一遍（她 2026-12-24）：贴几张现在的截图，它才看得见自己画成什么样
  function PolishPage({ app, props, c, onBack, onRun }) {
    const [hint, setHint] = useState(""), [shots, setShots] = useState([]), [err, setErr] = useState(""), [done, setDone] = useState(false), ref = useRef(null), box = useRef(null);
    const task = BG().useTask(buildKey(app.id), () => { setErr(""); setDone(true); }, e => setErr(S(e)));
    useEffect(() => { fitTextarea(box.current, 200); }, [hint]);
    const add = async e => { const l = [...(e.target.files || [])].slice(0, PIC_MAX - shots.length), got = []; e.target.value = ""; for (const f of l) try { got.push(await resizeImageFile(f, 1280, .86)); } catch (x) { say("有一张读不出来"); } setShots(o => o.concat(got).slice(0, PIC_MAX)); };
    const go = () => { setErr(""); setDone(false); startPolish(props, app.id, hint.trim(), shots).catch(() => {}); };
    const small = (x, mt) => h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, lineHeight: 1.65, margin: (mt || 0) + "px 0 8px" } }, x);
    return h("div", { "data-wk": "makerpolish", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Top, { c, zh: "再打磨一遍", sub: app.name, onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "14px 18px 24px" } },
        small("只改样子，功能和你存的东西都不动。磨完会对一遍，少了功能就不存；不喜欢的话去「以前的版本」换回来。"),
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17), marginTop: 18 } }, "现在的截图"),
        small("它自己看不见画成了什么样，贴上截图磨得准得多。最多 " + PIC_MAX + " 张，要用能看图的模型；不贴也能磨。", 4),
        h("div", { style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 } },
          shots.map((u, i) => h("div", { key: i, style: { position: "relative", aspectRatio: "9 / 16", background: c.card, border: "1px solid " + c.line, overflow: "hidden" } }, h("img", { src: u, alt: "第 " + (i + 1) + " 张截图", style: { display: "block", width: "100%", height: "100%", objectFit: "cover" } }),
            task.busy ? null : h("button", { "data-wk": "makerbtn", "data-part": "shotdrop", "aria-label": "不要这张", onClick: () => setShots(l => l.filter((_, k) => k !== i)), style: { position: "absolute", left: 0, right: 0, bottom: 0, minHeight: 40, border: "none", background: "rgba(0,0,0,.55)", color: "#fff", fontFamily: F_BODY, fontSize: fs(12.5) } }, "不要"))),
          shots.length < 3 && !task.busy ? h("button", { "data-wk": "makerbtn", "data-part": "shotadd", onClick: () => ref.current && ref.current.click(), style: { aspectRatio: "9 / 16", border: "1px solid " + c.line, background: c.card, color: c.dye, fontFamily: F_BODY, fontSize: fs(13.5) } }, "加截图") : null),
        h("input", { ref, type: "file", accept: ANY_FILE, multiple: true, style: { display: "none" }, onChange: add }),
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17), margin: "22px 0 8px" } }, "想要什么样子"),
        h("textarea", { ref: box, "data-wk": "input", "aria-label": "想要什么样子", value: hint, rows: 3, maxLength: 1000, onChange: e => setHint(e.target.value), placeholder: "可以不写。比如它该像哪样东西", style: css.field(c) }),
        h(HalfRow, { c, k: "p:" + app.id, busy: task.busy, onGo: () => { setErr(""); setDone(false); startPolish(props, app.id, "", shots, true).catch(() => {}); } }),
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", marginTop: 12, lineHeight: 1.6, wordBreak: "break-word" } }, "没磨成：" + err) : null),
      h("div", { style: { flexShrink: 0, padding: "10px 18px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")", borderTop: "1px solid " + c.line } },
        done && !task.busy ? h("button", { "data-wk": "makerbtn", "data-part": "polishopen", onClick: onRun, style: Object.assign(css.btn(c, true), { width: "100%", minHeight: 48, marginBottom: 8 }) }, "去看看") : null,
        h("button", { "data-wk": "makerbtn", "data-part": "polishgo", disabled: task.busy, onClick: go, className: task.busy ? "animate-pulse" : "", style: Object.assign(css.btn(c, !done || task.busy), { width: "100%", minHeight: 48 }) }, task.busy ? "在磨…" + (task.progress ? " 写了 " + task.progress.n + " 个字" : "") : done ? "再磨一遍" : "开始打磨"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, marginTop: 6, textAlign: "center" } }, "花一次调用，整份重写样子，要等几分钟，走开也会写完。")));
  }
  function VersPage({ app, c, onBack }) {
    const l = versOf(app.id);
    const when = ts => { if (!ts) return "更早的"; const d = new Date(ts), p = n => String(n).padStart(2, "0"); return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + p(d.getHours()) + ":" + p(d.getMinutes()) + " 换下来的"; };
    // 压过的那几份要解开才拿得到原文；解不开就什么都不动，别把现在这份换成空的
    const pick = x => requestAppConfirm("换回这一版？", "现在这一版会留在「以前的版本」里，随时能换回来。它存的东西不动。", () => {
      verText(x).then(t => { if (!S(t).trim()) { say("这一版读不出来，没有换"); return; } setHtml(app.id, t); say("换回来了"); onBack(); }, () => say("这一版读不出来，没有换"));
    }, "换回这一版", undefined, { danger: false });
    return h("div", { "data-wk": "makervers", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Top, { c, zh: "以前的版本", onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 18px 30px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, lineHeight: 1.6, marginBottom: 10 } }, "每改一次、换一次、从小窝更新一次，换下来的那份都记在这儿，最多留 " + VER_MAX + " 版，新的在上面。"),
        l.map((x, i) => h("button", { key: i, "data-wk": "makerrow", "data-part": "ver", onClick: () => pick(x), className: "active:opacity-70", style: { width: "100%", minHeight: 56, padding: "8px 0", border: "none", borderBottom: "1px solid " + c.line, background: "transparent", textAlign: "left", color: c.ink, fontFamily: F_BODY, fontSize: fs(14.5) } },
          h("div", null, i ? "再往前第 " + i + " 版" : "上一版"), h("div", { style: { fontSize: fs(12), color: c.sub, marginTop: 3 } }, when(x.ts) + " · " + verLen(x) + " 个字" + (x.z ? "（压着存）" : ""))))));
  }
  // 它画过的图：app 存下来的每一张，点开能存到手机、转发到聊天（她 2026-12-23）
  const saveImg = (u, name) => g.saveImgOriginal ? g.saveImgOriginal(u, name).then(ok => { say(ok ? "存下来了" : "这张没存成，再试一次"); return ok; }) : (say("这台设备存不了图"), Promise.resolve(false));
  // 换了个名字存的头像也不摆出来：递给 app 的头像很小，画的和放进去的都比它大
  const notTiny = u => new Promise(ok => { if (!u) { ok(""); return; } const im = new Image(); im.onload = () => ok(Math.max(im.naturalWidth, im.naturalHeight) > 240 ? u : ""); im.onerror = () => ok(u); im.src = u; });
  function GalleryPage({ app, props, c, onBack }) {
    const [l, setL] = useState(null), [at, setAt] = useState(-1), [out, setOut] = useState(null);
    useEffect(() => { let live = true; Promise.all(picsIn(dataOf(app.id)).map(k => Promise.resolve(imageRefToDataUrl(k)).then(S).then(notTiny).catch(() => ""))).then(x => { if (live) setL(x.filter(Boolean)); }); return () => { live = false; }; }, [app.id]);
    const send = u => { setAt(-1); setOut({ kind: "send", title: app.name, text: "", image: u, to: [], done: () => setOut(null) }); };
    return h("div", { "data-wk": "makergallery", className: "h-full flex flex-col", style: { position: "relative", background: c.bg, color: c.ink } },
      h(Top, { c, zh: "它里面的图", sub: l && l.length ? l.length + " 张" : "", onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 16px 30px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, lineHeight: 1.6, marginBottom: 12 } }, l == null ? "在翻……" : l.length ? "点一张能存到手机，或者转发到聊天。这些图只在这台手机上，换手机前存下来或者导出全部数据。" : "它还没存过图。app 里画的、你放进去的，存下来以后会出现在这儿。"),
        l && l.length ? h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 } }, l.map((u, i) => h("button", { key: i, "data-wk": "makergalleryone", onClick: () => setAt(i), style: { padding: 0, border: "none", background: c.card, aspectRatio: "1 / 1", overflow: "hidden" } }, h("img", { src: u, alt: "第 " + (i + 1) + " 张", loading: "lazy", style: { width: "100%", height: "100%", objectFit: "cover", display: "block" } })))) : null),
      at >= 0 && l ? h(ImageViewer, { at, onClose: () => setAt(-1), items: l.map(src => ({ src })), actions: cur => [{ label: "存到手机", wk: "makerimgsave", onClick: () => saveImg(cur.src, app.name) }, { label: "转发到聊天", wk: "makerimgsend", onClick: () => send(cur.src) }] }) : null,
      out ? h(OutPage, { c, app, out, props }) : null);
  }
  // 线路：跟设置里那三档同一套说法，外加她配过的每一条
  const ROUTE_ZH = { "": "照它自己的", online: "跟线上", offline: "跟线下", bg: "后台" };
  const routeZh = (r, list) => ROUTE_ZH[S(r)] || ((list || []).find(x => x.id === r) || {}).name || "照它自己的";
  function RoutePage({ app, c, routes, onBack }) {
    const cur = S(app.route), opt = (k, zh, hint) => h("button", { key: k || "_", "data-wk": "makerrow", "data-part": "routeone", "data-on": cur === k ? "1" : "0", onClick: () => { patchApp(app.id, { route: k }); say("「" + app.name + "」改走" + (k ? zh : "它自己的") + "了"); onBack(); }, className: "active:opacity-70", style: { width: "100%", minHeight: 54, padding: "8px 0", display: "flex", alignItems: "center", gap: 12, border: "none", borderBottom: "1px solid " + c.line, background: "transparent", textAlign: "left", color: c.ink, fontFamily: F_BODY } },
      h("span", { "aria-hidden": "true", style: { width: 18, height: 18, borderRadius: 9, flexShrink: 0, boxSizing: "border-box", border: "1.5px solid " + c.dye, background: cur === k ? c.dye : "transparent", boxShadow: cur === k ? "inset 0 0 0 3px " + c.card : "none" } }),
      h("span", { style: { flex: 1, minWidth: 0 } }, h("span", { style: { display: "block", fontSize: fs(14.5) } }, zh), hint ? h("span", { style: { display: "block", fontSize: fs(12), color: c.sub, marginTop: 2, lineHeight: 1.5 } }, hint) : null));
    return h("div", { "data-wk": "makerroute", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Top, { c, zh: "用哪条线路", onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "8px 18px 30px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, lineHeight: 1.6, margin: "6px 0 8px" } }, "「" + app.name + "」写字、让TA说话的时候走哪条。写代码、改代码还是走线上那条。"),
        opt("", "照它自己的", "带了角色走TA的线下线路，没带走线下；app 说是杂活的那几次走后台。"),
        opt("online", "跟线上", "带了角色就走TA单聊那条。"), opt("offline", "跟线下", "带了角色就走TA的线下线路。"), opt("bg", "后台", "便宜的那条，适合抽签、起名、打分这种杂活。"),
        routes.length ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, margin: "18px 0 4px" } }, "或者只走这一条") : null,
        routes.map(r => opt(r.id, r.name, ""))));
  }
  function CodePage({ c, title, init, onBack, onSave, saveZh }) {
    // 塞着的图和字体收成记号再摆出来：一百万字的框手机会卡住，「复制给 AI」也不该带着它们
    const boxR = useRef([]), [v, setV] = useState(() => slim(init || "", boxR.current)), fr = useRef(null);
    const pull = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; try { if (f.size > HTML_MAX) throw new Error("这份太大了（超过 3 MB）"); setV(slim(await f.text(), boxR.current)); say("读进来了，看一眼再点「" + saveZh + "」"); } catch (x) { say(S(x && x.message || x)); } };
    const give = () => { copyText(SPEC + "\n\n照上面这份说明，改下面这个 app，改完交回完整的一份 HTML：\n（要改什么写在这里）\n\n" + v); say("连说明书一起复制好了，贴给别的 AI，把要改的写上"); };
    const none = !v.trim(), lines = v ? v.split("\n").length : 0;
    const tool = (part, zh, fn, off) => h("button", { "data-wk": "makerbtn", "data-part": part, disabled: off, onClick: fn, className: "active:opacity-60", style: { minHeight: 40, padding: "0 10px", border: "none", background: "transparent", color: off ? c.sub : c.dye, opacity: off ? .45 : 1, fontFamily: F_BODY, fontSize: fs(13.5), fontWeight: 600, whiteSpace: "nowrap" } }, zh);
    const bar = () => h("i", { "aria-hidden": "true", style: { width: 1, height: 14, background: c.line, flexShrink: 0 } });
    return h("div", { "data-wk": "makercode", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Top, { c, zh: title, onBack }),
      h("div", { className: "flex-1 min-h-0 flex flex-col", style: { margin: "12px 16px 10px", background: c.card, border: "1px solid " + c.line, borderRadius: 6, boxShadow: "0 2px 6px rgba(20,30,40,.08)", overflow: "hidden" } },
        h("div", { style: { flexShrink: 0, display: "flex", alignItems: "center", padding: "2px 4px 2px 14px", borderBottom: "1.5px dashed " + c.line } },
          h("div", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: fs(12), color: c.sub, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, none ? "还是空的" : lines + " 行 · " + v.length + " 字"),
          tool("codefile", "读文件", () => fr.current && fr.current.click(), false), bar(),
          tool("codegive", "复制给 AI", give, none), bar(),
          tool("codeclear", "清空", () => { setV(""); say("清空了，没点「" + saveZh + "」之前原来那份都还在"); }, none),
          h("input", { ref: fr, type: "file", accept: ANY_FILE, style: { display: "none" }, onChange: pull })),
        h("textarea", { "data-wk": "input", "aria-label": "代码", value: v, onChange: e => setV(e.target.value), spellCheck: false, autoCapitalize: "none", autoCorrect: "off", placeholder: "把整份 HTML 贴在这儿，或者点右上角「读文件」", className: "flex-1 min-h-0", style: { width: "100%", boxSizing: "border-box", padding: "12px 14px", border: "none", background: "transparent", color: c.ink, outline: "none", resize: "none", fontFamily: "ui-monospace,Menlo,monospace", fontSize: fs(12.5), lineHeight: 1.55 } })),
      h("div", { style: { flexShrink: 0, padding: "0 16px 12px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")" } }, h("button", { "data-wk": "makerbtn", "data-part": "codesave", onClick: () => { try { onSave(fatten(v, boxR.current)); } catch (e) { say(S(e && e.message || e)); } }, style: Object.assign(css.btn(c, true), { width: "100%" }) }, saveZh)));
  }

  // ───────── 单子：一根线上串着几块牌，写好一块系一个结 ─────────
  function PlanPage({ id, props, c, onBack, onRun }) {
    const [p, setP] = useState(() => planOf(id)), [err, setErr] = useState("");
    const live = planOf(id), pr = useRef(p); pr.current = p;
    const task = BG().useTask(planKey(id), app => { setErr(""); if (app) onRun(app, true); else setP(planOf(id)); }, e => { setErr(S(e)); setP(planOf(id)); });
    // 写着的时候以存下来的那份为准；没在写的时候，页面上改的字离开输入框才存
    const cur = task.busy ? live || p : p; if (!cur) return null;
    const put = v => { const n = Object.assign({}, pr.current, v); pr.current = n; setP(n); return n; };
    const keep = () => { const n = pr.current; patchPlan(id, { name: n.name, desc: n.desc, look: n.look, parts: n.parts }); };
    const part = (i, v) => put({ parts: pr.current.parts.map((x, k) => k === i ? Object.assign({}, x, v) : x) });
    const go = () => { const n = put({ parts: pr.current.parts.filter((x, i) => i < pr.current.at || x.title.trim() || x.what.trim()) }); if (n.parts.length <= n.at) { say("还没有要写的"); return; } keep(); setErr(""); startSteps(props, id).catch(() => {}); };
    const plan = () => { setErr(""); startPlan(props, id).catch(() => {}); };
    const at = cur.at || 0, left = cur.parts.length - at, now = task.busy && task.progress ? task.progress.k : -1, app = cur.appId ? appOf(cur.appId) : null, lock = task.busy;
    const bare = (o, x) => Object.assign({}, css.field(c), { border: "none", borderRadius: 0, background: "transparent", padding: 0 }, o, x);
    const grow = el => { if (el) fitTextarea(el, 400); };
    return h("div", { "data-wk": "makerplan", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Top, { c, zh: cur.name || "分几步造", sub: cur.parts.length ? (at ? "写好 " + at + " / " + cur.parts.length + " 块" : "一共 " + cur.parts.length + " 块") : "", onBack: () => { if (!lock) keep(); onBack(); } }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 18px 26px" } },
        !cur.parts.length ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(14), lineHeight: 1.8, color: c.sub, whiteSpace: "pre-wrap", padding: "8px 0" } }, task.busy ? "在想要分成哪几块，一会儿列出来给你看。" : "还没列出步骤。") : [
          h("textarea", { key: "look", ref: grow, "data-wk": "input", "aria-label": "样子", value: cur.look || "", readOnly: lock || at > 0, rows: 1, onChange: e => { put({ look: e.target.value }); grow(e.target); }, onBlur: keep, style: bare({ fontSize: fs(14), color: c.sub, marginBottom: 18 }) }),
          h("div", { key: "parts" }, cur.parts.map((x, i) => { const done = i < at, on = i === now;
            return h("div", { key: i, "data-wk": "makerpart", "data-state": done ? "done" : on ? "now" : "wait", style: { position: "relative", display: "flex", gap: 14, paddingBottom: 16 } },
              h("div", { "aria-hidden": "true", style: { position: "relative", width: 20, flexShrink: 0 } },
                h("div", { style: { position: "absolute", left: 9.25, top: i ? 0 : 16, bottom: i === cur.parts.length - 1 ? "calc(100% - 26px)" : -16, borderLeft: (done ? "1.5px solid " : "1.5px dashed ") + c.dye } }),
                h("div", { className: on ? "animate-pulse" : "", style: { position: "absolute", left: 2, top: 15, width: 16, height: 16, borderRadius: 8, boxSizing: "border-box", border: "1.5px solid " + c.dye, background: done || on ? c.dye : c.bg } })),
              h("div", { style: { flex: 1, minWidth: 0, background: done ? "transparent" : c.card, border: "1px solid " + (on ? c.dye : c.line), padding: "11px 13px" } },
                h("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
                  h("input", { "data-wk": "input", "aria-label": "第 " + (i + 1) + " 块的名字", value: x.title, readOnly: lock || done, onChange: e => part(i, { title: e.target.value }), onBlur: keep, placeholder: "这一块叫什么", style: bare({ flex: 1, minWidth: 0, fontFamily: F_DISPLAY, fontSize: fs(17) }) }),
                  done ? h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub } }, "写好了") : on ? h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.dye, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" } }, (task.progress.calls > 1 ? "接着写，" : "") + task.progress.n + " 个字")
                    : !lock && cur.parts.length - at > 1 ? h("button", { "data-wk": "makerbtn", "data-part": "partdel", "aria-label": "不要这一块", onClick: () => { put({ parts: pr.current.parts.filter((y, k) => k !== i) }); keep(); }, style: Object.assign(css.link(c), { margin: "-10px -4px -10px 0", fontSize: fs(12) }) }, "不要") : null),
                done ? null : h("textarea", { ref: grow, "data-wk": "input", "aria-label": "这一块做什么", value: x.what, readOnly: lock, rows: 1, onChange: e => { part(i, { what: e.target.value }); grow(e.target); }, onBlur: keep, placeholder: "做哪些功能，怎么用", style: bare({ fontSize: fs(14), lineHeight: 1.6, color: c.sub, marginTop: 4 }) }))); })),
          !lock && cur.parts.length < MB().PLAN_MAX ? h("button", { key: "add", "data-wk": "makerbtn", "data-part": "partadd", onClick: () => { put({ parts: pr.current.parts.concat([{ title: "", what: "" }]) }); }, style: Object.assign(css.link(c), { marginLeft: 34 }) }, "再加一块") : null],
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", lineHeight: 1.6, marginTop: 10, wordBreak: "break-word" } }, "停下来了：" + err + (halfOf("s:" + id) ? "。这一块写了一半也留着，点「接着写」从那儿接。" : at ? "。前面写好的都还在。" : "")) : null),
      h("div", { style: { flexShrink: 0, borderTop: "1px solid " + c.line, padding: "10px 18px", paddingBottom: "calc(10px + " + COMPOSER_PAD_BOTTOM + ")", background: c.card } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, lineHeight: 1.6, marginBottom: 8 } }, task.busy ? (cur.parts.length ? "一块要写几分钟，可以去做别的，写好一块存一块。" : "列步骤花一次调用。") : cur.parts.length ? "一块花一次调用，还要 " + left + " 次；哪块太长写断了会自动接上，接一次多花一次。" : "列步骤花一次调用。"),
        h("div", { style: { display: "flex", gap: 10 } },
          app ? h("button", { "data-wk": "makerbtn", "data-part": "planopen", onClick: () => { if (!lock) keep(); onRun(app.id); }, style: css.btn(c) }, "先打开看看") : null,
          h("button", { "data-wk": "makerbtn", "data-part": "plango", disabled: task.busy, onClick: cur.parts.length ? go : plan, style: Object.assign(css.btn(c, true), { flex: 1, minHeight: 48, opacity: task.busy ? .5 : 1 }) }, task.busy ? (cur.parts.length ? "在写第 " + ((now < 0 ? at : now) + 1) + " 块" : "在列步骤") : !cur.parts.length ? "列步骤" : at ? "接着写" : "开工"))));
  }

  // ───────── 整理 ─────────
  // 挂着的多了怎么找（她 2026-12-26「挂着的多了有没有办法排序分类一下」）：分类名记在 app 自己身上（cat）、钉住（pin）也是；
  //   有哪几类、照什么排、最近用的时刻另放一格。「自己排」就是名单本身的先后，新挂的照旧在最前面
  // 一个 app 占多少（她 2026-12-28）：代码、它自己存的、预览图、小组件四块加起来。
  //   ⚠️不走 loadJSON：代码顶格 3MB，整理页每行每次重画都 parse 一遍会卡。
  //   直接问金库的内存镜像要原文长度，拿不到才退回 localStorage。只读，不写。
  const rawLen = k => { try { const m = g.__txtMirror; if (m && typeof m.get === "function") { const v = m.get(k); if (v != null) return String(v).length; } const u = localStorage.getItem(k); return u ? u.length : 0; } catch (e) { return 0; } };
  const bytesOf = id => isFt(id) ? FT.keys().reduce((n, k) => n + rawLen("x_mkFt_" + k), 0) * 2 : (rawLen(HK(id)) + rawLen(DK(id)) + rawLen(PK(id)) + rawLen(WK(id))) * 2;
  const sizeTxt = n => n >= 1048576 ? (n / 1048576).toFixed(1) + "MB" : Math.max(1, Math.round(n / 1024)) + "KB";
  const SHELF = "x_makerShelf", BYS = [["use", "最近用的"], ["new", "新挂上的"], ["name", "名字"], ["own", "自己排"]];
  const shelfOf = () => { const v = loadJSON(SHELF, null) || {}; return { cats: (Array.isArray(v.cats) ? v.cats : []).map(S).filter(Boolean), by: BYS.some(x => x[0] === v.by) ? v.by : "new", used: v.used && typeof v.used === "object" ? v.used : {} }; };
  const saveShelf = p => { saveJSON(SHELF, Object.assign(shelfOf(), p)); try { g.dispatchEvent(new CustomEvent("makerapps")); } catch (e) {} };
  const usedNow = id => { const s = shelfOf(), ids = listAll().map(a => a.id), used = {}; ids.forEach(k => { if (s.used[k]) used[k] = s.used[k]; }); used[id] = Date.now(); saveJSON(SHELF, Object.assign(s, { used })); };
  const catOf = (a, s) => s.cats.indexOf(S(a.cat)) >= 0 ? S(a.cat) : "";
  // cat：null＝全部，""＝没分的；钉住的不管怎么排都在最前面
  function arrange(apps, s, cat) {
    const l = apps.map((a, i) => ({ a, i })).filter(x => cat == null || catOf(x.a, s) === cat), born = a => parseInt(S(a.id).slice(0, -4), 36) || 0;
    const cmp = { use: (x, y) => (s.used[y.a.id] || 0) - (s.used[x.a.id] || 0) || x.i - y.i, new: (x, y) => born(y.a) - born(x.a) || x.i - y.i, name: (x, y) => S(x.a.name).localeCompare(S(y.a.name), "zh") || x.i - y.i, own: (x, y) => x.i - y.i }[s.by];
    return l.sort((x, y) => (y.a.pin ? 1 : 0) - (x.a.pin ? 1 : 0) || cmp(x, y)).map(x => x.a);
  }
  const putCat = (ids, cat) => saveList(listAll().map(a => ids.indexOf(a.id) >= 0 ? Object.assign({}, a, { cat }) : a));
  // 自己排：在眼前这一串里跟上一个（下一个）换位置，别的类里的先后不动
  function moveApp(id, dir, shown) { const i = shown.indexOf(id), to = shown[i + dir]; if (i < 0 || !to) return; const l = listAll(), a = l.findIndex(x => x.id === id), b = l.findIndex(x => x.id === to); if (a < 0 || b < 0) return; const [x] = l.splice(a, 1); l.splice(b, 0, x); saveList(l); }
  const askCat = done => requestAppPrompt("新的一类叫什么？", "八个字以内", "", v => { const n = S(v).trim().slice(0, 8), s = shelfOf(); if (!n) return; if (s.cats.indexOf(n) < 0) saveShelf({ cats: s.cats.concat([n]) }); if (done) done(n); }, "好");
  const chip = (c, on, part) => ({ "data-wk": "makershelfbtn", "data-part": part, "data-on": on ? "1" : "0", "aria-pressed": !!on, className: "active:opacity-70 shrink-0", style: { minHeight: 36, padding: "0 13px", border: "1px solid " + (on ? c.dye : c.line), background: on ? c.dye : c.card, color: on ? c.onDye : c.ink, fontFamily: F_BODY, fontSize: fs(13), whiteSpace: "nowrap" } });
  const ByRow = ({ c, s }) => h("div", { "data-wk": "makershelfby", className: "flex flex-wrap", style: { gap: "0 14px" } }, BYS.map(([k, zh]) => h("button", { key: k, "data-wk": "makershelfbtn", "data-part": "by", "data-on": s.by === k ? "1" : "0", "aria-pressed": s.by === k, onClick: () => saveShelf({ by: k }), className: "active:opacity-60",
    style: { minHeight: 40, padding: "0 1px", border: "none", background: "transparent", color: s.by === k ? c.dye : c.sub, fontFamily: F_BODY, fontSize: fs(13), textDecoration: s.by === k ? "underline" : "none", textUnderlineOffset: 5 } }, zh)));
  function ShelfPage({ c, onBack }) {
    const [on, setOn] = useState([]), [cat, setCat] = useState(null);
    const s = shelfOf(), at = cat && s.cats.indexOf(cat) < 0 ? null : cat, l = arrange(listAll(), s, at), ids = l.map(a => a.id), sel = on.filter(id => ids.indexOf(id) >= 0), own = s.by === "own";
    const into = n => { putCat(sel, n); say(n ? "放进「" + n + "」了" : "拿出来了"); setOn([]); };
    const rename = () => requestAppPrompt("「" + at + "」改叫什么？", "八个字以内", at, v => { const n = S(v).trim().slice(0, 8), z = shelfOf(); if (!n || n === at) return; if (z.cats.indexOf(n) >= 0) { say("已经有「" + n + "」了"); return; } saveList(listAll().map(a => S(a.cat) === at ? Object.assign({}, a, { cat: n }) : a)); saveShelf({ cats: z.cats.map(x => x === at ? n : x) }); setCat(n); }, "改好");
    const kill = () => requestAppConfirm("不要「" + at + "」这一类了？", "只是不分这一类，里面的 app 都还在。", () => { putCat(listAll().filter(a => S(a.cat) === at).map(a => a.id), ""); saveShelf({ cats: shelfOf().cats.filter(x => x !== at) }); setCat(null); }, "不要了");
    const arrow = (a, dir, zh, off) => h("button", { "data-wk": "makershelfbtn", "data-part": dir < 0 ? "up" : "down", "aria-label": zh, disabled: off, onClick: () => moveApp(a.id, dir, ids), className: "active:opacity-60 shrink-0", style: { width: 40, height: 44, border: "none", background: "transparent", color: c.dye, opacity: off ? .25 : 1 } },
      h("svg", { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", style: { display: "block", margin: "auto" } }, h("path", { d: dir < 0 ? "M5 15l7-7 7 7" : "M5 9l7 7 7-7" })));
    return h("div", { "data-wk": "makershelf", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Top, { c, zh: "整理", onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "14px 16px 24px" } },
        h("div", { className: "flex flex-wrap", style: { gap: 7 } }, h("button", Object.assign({ key: "_all", onClick: () => setCat(null) }, chip(c, at == null, "cat")), "全部"), s.cats.map(n => h("button", Object.assign({ key: n, onClick: () => setCat(n) }, chip(c, at === n, "cat")), n)), h("button", Object.assign({ key: "_add", onClick: () => askCat(setCat) }, chip(c, false, "catadd")), "加一类")),
        at ? h("div", { className: "flex", style: { gap: 16 } }, h("button", { "data-wk": "makerbtn", "data-part": "catname", onClick: rename, style: css.link(c) }, "改名"), h("button", { "data-wk": "makerbtn", "data-part": "catdel", onClick: kill, style: css.link(c) }, "不要这一类")) : null,
        h(ByRow, { c, s }),
        // 一共占多少（她 2026-12-28）：这些跟角色、聊天住同一个仓库，仓库一大就容易被手机整个清掉，
        //   所以要让人看得见、好决定删谁。20MB 以上说一句，别等出事了才知道。
        (tot => tot ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: tot >= 20971520 ? "#c25a4a" : c.sub, margin: "2px 0 8px", lineHeight: 1.7 } },
          "这些 app 一共占 " + sizeTxt(tot) + (tot >= 20971520 ? "。它们跟角色、聊天挤在同一个仓库里，占得多手机越容易把整个仓库清掉——不玩的删掉，或者常去导出一份。" : "")) : null)(listAll().reduce((n, a) => n + bytesOf(a.id), 0)),
        own ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, margin: "2px 0 8px" } }, "点箭头挪先后") : null,
        l.length ? l.map((a, i) => { const y = sel.indexOf(a.id) >= 0; return h("div", { key: a.id, "data-wk": "makershelfrow", "data-on": y ? "1" : "0", className: "flex items-center", style: { background: c.card, borderBottom: "1px solid " + c.line, paddingRight: 4 } },
          h("button", { onClick: () => setOn(y ? on.filter(k => k !== a.id) : on.concat([a.id])), "aria-pressed": y, className: "flex items-center flex-1 min-w-0 active:opacity-70", style: { gap: 11, minHeight: 62, padding: "7px 10px", border: "none", background: "transparent", color: c.ink, textAlign: "left" } },
            h("span", { "aria-hidden": "true", style: { width: 18, height: 18, flexShrink: 0, boxSizing: "border-box", borderRadius: 4, border: "1.5px solid " + c.dye, background: y ? c.dye : "transparent", boxShadow: y ? "inset 0 0 0 3px " + c.card : "none" } }),
            h("span", { "aria-hidden": "true", className: "shrink-0 flex items-center justify-center", style: { width: 44, height: 44, background: toneOf(a).bg } }, h(Mark, { app: a, size: 30, tone: toneOf(a) })),
            h("span", { className: "min-w-0 flex-1" }, h("span", { style: { display: "block", fontFamily: F_DISPLAY, fontSize: fs(15.5), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, a.name), h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(12), color: c.sub } }, (catOf(a, s) || "没分类") + " · " + sizeTxt(bytesOf(a.id))))),
          h("button", { "data-wk": "makershelfbtn", "data-part": "pin", "data-on": a.pin ? "1" : "0", "aria-pressed": !!a.pin, onClick: () => patchApp(a.id, { pin: !a.pin }), className: "active:opacity-60 shrink-0", style: { minWidth: 48, height: 44, border: "none", background: "transparent", color: a.pin ? c.dye : c.sub, fontFamily: F_BODY, fontSize: fs(12.5) } }, a.pin ? "钉着" : "钉住"),
          own ? [h(React.Fragment, { key: "u" }, arrow(a, -1, "往前挪", !i || !!l[i - 1].pin !== !!a.pin)), h(React.Fragment, { key: "d" }, arrow(a, 1, "往后挪", i === l.length - 1 || !!l[i + 1].pin !== !!a.pin))] : null); })
          : h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: c.sub, padding: "26px 0", lineHeight: 1.7 } }, "这一类还是空的。回「全部」里勾几个，放进来。")),
      sel.length ? h("div", { "data-wk": "makershelfbar", style: { flexShrink: 0, borderTop: "1px solid " + c.line, background: c.card, padding: "10px 16px", paddingBottom: "calc(10px + " + COMPOSER_PAD_BOTTOM + ")" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, marginBottom: 8 } }, "勾了 " + sel.length + " 个，放进"),
        h("div", { className: "flex flex-wrap", style: { gap: 7, maxHeight: 130, overflowY: "auto" } }, s.cats.map(n => h("button", Object.assign({ key: n, onClick: () => into(n) }, chip(c, false, "into")), n)), h("button", Object.assign({ key: "_new", onClick: () => askCat(into) }, chip(c, false, "intonew")), "新的一类"),
          l.some(a => sel.indexOf(a.id) >= 0 && catOf(a, s)) ? h("button", Object.assign({ key: "_out", onClick: () => into("") }, chip(c, false, "out")), "拿出来") : null)) : null);
  }

  // ───────── 摊位 ─────────
  function MakerApp(props) {
    const c = useColors();
    const takeSub = () => { const o = g.__openSub; if (o && o.screen === "maker") { g.__openSub = null; return o; } return null; };
    // 秋秋那边写好的要求：新做的填进启事，改哪个就开它的「改一改」、填在框里；都等她自己点
    const landed = o => appOf(o.fix) ? { p: "detail", id: o.fix, want: S(o.want), n: Date.now() } : { p: "list" };
    const [v, setV] = useState(() => { const o = takeSub(), s = o ? S(o.sub) : ""; if (s.indexOf("__style") === 0 || (!s && !(o && (o.want || o.carry)) && loadJSON("x_makerTab", "") === "style")) return { p: "style", open: s.slice(8) }; if (o && o.want) return landed(o); if (o && o.carry) return { p: "carry", item: o.carry, from: "home" }; return s && appOf(s) ? { p: "run", id: s, from: "home" } : { p: "list" }; });
    const [, bump] = useState(0), [want, setWant] = useState(() => S(loadJSON("x_makerDraft", ""))), [err, setErr] = useState(""), [pics, setPics] = useState([]);
    const fileRef = useRef(null), scRef = useRef(null), scTop = useRef(0), moving = useRef(false);   // moving：搬完那一页留着给她看数，点了「进去看看」才走
    const [cat, setCat] = useState(null), nApps = useRef(-1);
    // 开过哪个记一下，「最近用的」照它排；新挂了一个就回到「全部」，不然它藏在别的类后面看不见
    useEffect(() => { if (v.p === "run" && v.id) usedNow(v.id); }, [v.p, v.id]);
    useEffect(() => { const n = listAll().length; if (nApps.current >= 0 && n > nApps.current) setCat(null); nApps.current = n; });
    useEffect(() => { const on = () => bump(n => n + 1); g.addEventListener("makerapps", on); return () => g.removeEventListener("makerapps", on); }, []);
    useEffect(() => { const on = () => { const o = takeSub(); if (o && o.carry) { setV(x => ({ p: "carry", item: o.carry, back: x })); return; } if (!o || !o.want) return; setV(landed(o)); if (!o.fix) setWant(S(o.want)); }; g.addEventListener("makergo", on); return () => g.removeEventListener("makergo", on); }, []);
    useEffect(() => { g.__makerOpen = v.id || ""; return () => { g.__makerOpen = ""; }; }, [v.id]);
    const task = BG().useTask(buildKey(""), id => { setWant(""); saveJSON("x_makerDraft", ""); setErr(""); if (appOf(id)) setV(x => x.p === "list" ? { p: "run", id } : x); }, e => setErr(e));
    useEffect(() => { if (v.p === "list" && scRef.current) scRef.current.scrollTop = scTop.current; }, [v.p]);
    const to = x => { if (scRef.current) scTop.current = scRef.current.scrollTop; setV(x); };
    const apps = listAll(), cur = v.id ? apps.find(x => x.id === v.id) : null, list = () => setV({ p: "list" });
    const toPlan = (w, desk) => { const k = newPlan(w, desk); startPlan(props, k).catch(() => {}); setV({ p: "plan", k }); };
    const add = (text, fileName, src) => { const a = newApp(Object.assign(readFileText(text, fileName), { src })); say("「" + a.name + "」挂上了，主屏最后一页也有它的图标"); setV({ p: "detail", id: a.id }); };
    // 从聊天、相册、朋友圈、论坛带东西进来：先挑给哪个 app，挑完就开它；没挑就回原来那儿
    if (v.p === "carry") return h("div", { className: "h-full", style: { position: "relative" } }, h(g.MakerLink.AppsPage, { c, one: true, item: v.item, apps, onDone: l => { const id = l && l[0]; if (!id || !appOf(id)) { v.back ? setV(v.back) : props.onBack(); return; } g.MakerLink.give(id, v.item.from || "秋秋机", v.item); setV({ p: "run", id, from: v.from, back: v.back }); } }));
    if (cur && cur.builtin && /^(code|polish|vers)$/.test(v.p)) { setTimeout(() => setV({ p: "detail", id: cur.id }), 0); return null; }
    if (cur && cur.id === "ft" && v.p === "run" && g.FingertipMove && (moving.current = moving.current || g.FingertipMove.need())) return h(g.FingertipMove.Page, { c, onBack: () => { moving.current = false; v.from === "home" ? props.onBack() : list(); }, onGo: () => { moving.current = false; setV(x => Object.assign({}, x, { n: Date.now() })); } });
    if (cur && v.p === "run") return h(Runner, { key: cur.id + ":" + cur.ts, app: cur, props, c, onBack: () => v.from === "home" ? props.onBack() : v.back ? setV(v.back) : list(), onJump: id => setV({ p: "run", id, back: v }), onFix: e => setV({ p: "detail", id: cur.id, fix: e }) });
    if (cur && v.p === "code") return h(CodePage, { c, title: "代码", init: htmlOf(cur.id), saveZh: "存下", onBack: () => setV({ p: "detail", id: cur.id }), onSave: x => { const r = readFileText(x); setHtml(cur.id, r.html); if (r.icon) patchApp(cur.id, { icon: r.icon }); say("存好了"); setV({ p: "detail", id: cur.id }); } });
    if (cur && v.p === "detail") return h(Detail, { key: cur.id + ":" + (v.n || ""), app: cur, props, c, fix: v.fix, init: v.want, onBack: list, onRun: () => setV({ p: "run", id: cur.id }), onDesk: back => setV(back ? { p: "desk", d: cur.desk } : { p: "mate", id: cur.id }), onCode: () => setV({ p: "code", id: cur.id }), onVers: () => setV({ p: "vers", id: cur.id }), onPics: () => setV({ p: "pics", id: cur.id }), onRoute: () => setV({ p: "route", id: cur.id }), onPolish: () => setV({ p: "polish", id: cur.id }), onDup: nid => setV({ p: "detail", id: nid }) });
    if (cur && v.p === "polish") return h(PolishPage, { key: cur.id, app: cur, props, c, onBack: () => setV({ p: "detail", id: cur.id }), onRun: () => setV({ p: "run", id: cur.id }) });
    if (cur && v.p === "route") return h(RoutePage, { key: cur.id, app: cur, c, routes: props.routes || [], onBack: () => setV({ p: "detail", id: cur.id }) });
    if (cur && v.p === "pics") return h(GalleryPage, { key: cur.id, app: cur, props, c, onBack: () => setV({ p: "detail", id: cur.id }) });
    if (cur && v.p === "vers") return h(VersPage, { key: cur.id, app: cur, c, onBack: () => setV({ p: "detail", id: cur.id }) });
    if (v.p === "desk" && deskOf(v.d)) return h(Desk, { key: v.d, id: v.d, props, c, onBack: list, onPlan: w => toPlan(w, v.d) });
    if (v.p === "mate") return h("div", { className: "h-full", style: { position: "relative" } }, h(PickPage, { c, req: { max: 1, title: "和谁一起造", note: "TA 会照自己的性格出主意。你说一轮、TA 回一轮，花一次调用；你点了「动手」才写代码。" }, characters: props.allChars, me: props.me, onDone: ids => { if (!ids.length) { v.id ? setV({ p: "detail", id: v.id }) : list(); return; }
      const d = newDesk(ids[0], v.id); const w = v.id ? "" : want.trim(); if (w) { saveJSON(TK(d), Object.assign(deskOf(d), { draft: w })); setWant(""); saveJSON("x_makerDraft", ""); } setV({ p: "desk", d }); } }));
    if (v.p === "plan" && planOf(v.k)) return h(PlanPage, { key: v.k, id: v.k, props, c, onBack: list, onRun: (id, all) => setV({ p: "run", id, back: all ? null : { p: "plan", k: v.k } }) });
    const tabBar = on => h("div", { "data-wk": "makertabs", style: { display: "flex", gap: 0, margin: "0 0 16px", background: c.card, boxShadow: "0 2px 5px rgba(20,30,40,.12)" } },
      [["app", "造 app"], ["style", "美化"]].map(([k, zh]) => h("button", { key: k, "data-wk": "makerbtn", "data-part": "tab" + k, "data-on": on === k ? "1" : "0", onClick: () => { if (on === k) return; saveJSON("x_makerTab", k); setV(k === "style" ? { p: "style" } : { p: "list" }); },
        style: { flex: 1, minHeight: 44, border: "none", borderBottom: "3px solid " + (on === k ? c.dye : "transparent"), background: "transparent", color: on === k ? c.dye : c.sub, fontFamily: F_DISPLAY, fontSize: fs(16), fontWeight: on === k ? 600 : 400 } }, zh)));
    // 美化那一边（她 2027-01-01「跟造物集一模一样、另一个 tab、可以自由切换」）：首页顶上两个标签，切过去整页换成美化的那面墙
    if (v.p === "style" && g.MakerStyle) return h(g.MakerStyle.Studio, { c, props, openId: v.open || "", onBack: props.onBack, tabs: tabBar("style") });
    if (v.p === "shelf") return h(ShelfPage, { c, onBack: list });
    if (v.p === "cloud" && g.MakerCloud) return h(g.MakerCloud.CloudPage, { c, onBack: list });
    if (v.p === "paste") return h(CodePage, { c, title: "贴代码", saveZh: "挂上", onBack: list, onSave: x => add(x, "", "other") });
    const shelf = shelfOf(), catNow = cat && shelf.cats.indexOf(cat) < 0 ? null : cat, hung = arrange(apps, shelf, catNow);
    const mateOf = a => a.mate ? props.allChars.find(x => x.id === a.mate) : null;
    const words = a => [h("div", { key: "n", style: { fontFamily: F_DISPLAY, fontSize: fs(16.5), lineHeight: 1.3, overflowWrap: "anywhere" } }, a.name),
      h("div", { key: "d", style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, lineHeight: 1.5, marginTop: 4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } }, a.desc ? transShow(a.desc) : "没写介绍"),
      mateOf(a) ? h("div", { key: "m", "data-wk": "makermate", style: { display: "flex", alignItems: "center", gap: 6, fontFamily: F_BODY, fontSize: fs(11.5), color: c.sub, marginTop: 7 } }, h(Avatar, { character: mateOf(a), size: 18 }), h("span", { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, "和" + (mateOf(a).remark || mateOf(a).name) + "一起做的")) : null];
    const grid = { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "10px 16px", alignItems: "start" };
    const slip = { display: "flex", alignItems: "center", gap: 10, background: c.card, borderLeft: "4px solid " + c.dye, padding: "0 12px", marginBottom: 8, boxShadow: "0 2px 5px rgba(20,30,40,.12)" };
    const onWay = k => { const w = want.trim(); if (k === "mate") { saveJSON("x_makerDraft", want); to({ p: "mate" }); return; } if (!w) { say("先写一句想要什么"); return; } setErr("");
      if (k === "plan") { setWant(""); saveJSON("x_makerDraft", ""); toPlan(w, ""); } else { saveJSON("x_makerDraft", w); startBuild(props, "", w, "", pics).then(() => setPics([]), () => {}); } };
    const sideBtn = (part, zh, fn) => h("button", { key: part, "data-wk": "makerbtn", "data-part": part, onClick: fn, className: "active:opacity-70", style: { flex: 1, minWidth: 0, minHeight: 52, padding: "6px 8px", border: "1px solid " + c.line, background: c.card, color: c.dye, fontFamily: F_BODY, fontSize: fs(13), lineHeight: 1.35 } }, zh);
    return h("div", { "data-wk": "makerpage", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Top, { c, zh: "造物集", onBack: props.onBack, awning: true }),
      h("div", { ref: scRef, "data-wk": "makerbody", className: "flex-1 min-h-0 overflow-y-auto", style: Object.assign(board(c), { padding: "50px 16px", paddingBottom: "calc(30px + " + COMPOSER_PAD_BOTTOM + ")" }) },
        g.MakerStyle ? tabBar("app") : null,
        h(Notice, { c, value: want, onChange: e => setWant(e.target.value), onBlur: () => saveJSON("x_makerDraft", want), busy: task.busy, n: task.progress && task.progress.n, onWay, pics, setPics }),
        task.busy ? null : h("button", { "data-wk": "makerbtn", "data-part": "askqiu", onClick: () => { saveJSON("x_makerDraft", want); askQiu(want.trim() ? "我想在造物集造一个 app，帮我把要求写清楚：" + want.trim() : "我想在造物集造一个 app，还没想清楚，你问我几句"); }, className: "active:opacity-70", style: { display: "block", width: "100%", minHeight: 48, marginTop: 12, padding: "8px 14px", border: "none", background: c.card, color: c.dye, fontFamily: F_BODY, fontSize: fs(13.5), boxShadow: "0 2px 5px rgba(20,30,40,.12)" } }, "不知道怎么写，让秋秋帮我写"),
        h(HalfRow, { c, k: "b:new", busy: task.busy, onGo: () => { setErr(""); startBuild(props, "", "", "", pics, true).then(() => setPics([]), () => {}); } }),
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", background: c.card, padding: "10px 14px", marginTop: 10, lineHeight: 1.6, wordBreak: "break-word" } }, "没造成：" + err) : null,
        plansOpen().length || desksOpen().length ? h("div", { key: "wip" }, h(Label, { c, zh: "还没做完的" }),
          plansOpen().map(k => { const p = planOf(k), b = BG().state(planKey(k)).busy; return h("div", { key: k, "data-wk": "makerplanopen", style: slip },
            h("button", { onClick: () => to({ p: "plan", k }), style: { flex: 1, minWidth: 0, minHeight: 60, border: "none", background: "transparent", textAlign: "left", color: c.ink, padding: 0, fontFamily: F_BODY } }, h("div", { style: { fontSize: fs(14.5), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.name || p.want),
              h("div", { style: { display: "flex", alignItems: "center", gap: 5, marginTop: 6 } }, p.parts.map((x, i) => h("i", { key: i, className: b && i === p.at ? "animate-pulse" : "", style: { width: 9, height: 9, borderRadius: 5, boxSizing: "border-box", border: "1.5px solid " + c.dye, background: i < p.at || (b && i === p.at) ? c.dye : "transparent" } })), h("span", { style: { fontSize: fs(12), color: c.sub, marginLeft: p.parts.length ? 4 : 0 } }, b ? (p.parts.length ? "在写第 " + (p.at + 1) + " 块" : "在列步骤") : p.at ? "停在第 " + (p.at + 1) + " 块" : "还没开工"))),
            b ? null : h("button", { "data-wk": "makerbtn", "data-part": "plandrop", onClick: () => requestAppConfirm("不接着写了？", p.appId ? "这份单子会收掉，已经写好的 app 还在。" : "这份单子会收掉，找不回来。", () => dropPlan(k), "收掉"), style: css.link(c) }, "收掉")); }),
          desksOpen().map(id => { const d = deskOf(id), p = props.allChars.find(x => x.id === d.charId), l = d.rows[d.rows.length - 1]; return h("div", { key: id, "data-wk": "makerdeskopen", style: slip },
            h("button", { onClick: () => to({ p: "desk", d: id }), style: { flex: 1, minWidth: 0, minHeight: 60, display: "flex", alignItems: "center", gap: 10, border: "none", background: "transparent", textAlign: "left", color: c.ink, padding: 0 } }, p ? h(Avatar, { character: p, size: 36 }) : null,
              h("div", { style: { minWidth: 0, fontFamily: F_BODY } }, h("div", { style: { fontSize: fs(14.5) } }, "和" + (p ? p.remark || p.name : "TA") + "在商量"), h("div", { style: { fontSize: fs(12), color: c.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, l ? transShow(S(l.content)) : "还没开始聊"))),
            h("button", { "data-wk": "makerbtn", "data-part": "deskdrop", onClick: () => requestAppConfirm("不做这个了？", "在这儿聊的话会一起收掉，找不回来。", () => dropDesk(id), "收掉"), style: css.link(c) }, "收掉")); })) : null,
        apps.length ? [h(Label, { key: "l", c, zh: "我挂着的", sub: g.MakerCloud && g.MakerCloud.isOn() ? "改了会自己存到云上，换手机登录以后能拿回来" : "只存在这台手机上，不跟云存档走；换手机前在「改一改」里导出，或者开「存到云上」" }),
          apps.length > 1 ? h("div", { key: "s", "data-wk": "makershelfhead", style: { background: c.bg, margin: "-4px 0 10px", padding: "2px 0" } },
            shelf.cats.length ? h("div", { className: "flex overflow-x-auto", style: { gap: 7, paddingBottom: 4 } }, h("button", Object.assign({ key: "_all", onClick: () => setCat(null) }, chip(c, catNow == null, "cat")), "全部 " + apps.length), shelf.cats.map(n => h("button", Object.assign({ key: n, onClick: () => setCat(n) }, chip(c, catNow === n, "cat")), n + " " + apps.filter(a => catOf(a, shelf) === n).length)),
              apps.some(a => !catOf(a, shelf)) ? h("button", Object.assign({ key: "_no", onClick: () => setCat("") }, chip(c, catNow === "", "cat")), "没分的") : null) : null,
            h("div", { className: "flex items-center justify-between", style: { gap: 10 } }, h(ByRow, { c, s: shelf }), h("button", { "data-wk": "makerbtn", "data-part": "shelf", onClick: () => to({ p: "shelf" }), className: "shrink-0", style: css.link(c) }, shelf.cats.length ? "整理" : "分类、整理"))) : null,
          hung.length ? null : h("div", { key: "e", style: { fontFamily: F_BODY, fontSize: fs(13.5), color: c.sub, background: c.bg, padding: "14px 0", lineHeight: 1.7 } }, "这一类还是空的，点「整理」往里放。"),
          h("div", { key: "g", style: grid }, hung.map((a, i) => h(Tag, { key: a.id, c, app: a, i, tone: toneOf(a), part: "app", onClick: () => to({ p: "run", id: a.id }),
          foot: h("button", { "data-wk": "makerbtn", "data-part": "manage", onClick: () => to({ p: "detail", id: a.id }), style: { width: "100%", minHeight: 44, border: "none", borderTop: "1.5px dashed " + c.line, background: "transparent", color: c.dye, fontFamily: F_BODY, fontSize: fs(13) } }, a.builtin ? "设置" : "改一改") }, [a.pin ? h("div", { key: "p", style: { fontFamily: F_BODY, fontSize: fs(11), color: c.dye, marginBottom: 2 } }, "钉着") : null].concat(words(a)))))] : null,
        h(Label, { c, zh: "样板", sub: "点一下就挂到你这边，照着改" }),
        h("div", { style: grid }, (g.MakerSamples || []).map((x, i) => { const r = readFileText(x); r.hue = hueOf(r.name); return h(Tag, { key: r.name, c, app: r, i: i + 1, tone: toneOf(r, x), part: "sample", onClick: () => { const a = newApp(Object.assign({}, r, { src: "mine" })); say("「" + a.name + "」挂上了，主屏最后一页也有它的图标"); to({ p: "run", id: a.id }); } }, words(r)); })),
        g.MakerCloud ? h("button", { "data-wk": "makerbtn", "data-part": "cloud", onClick: () => to({ p: "cloud" }), className: "active:opacity-70", style: { display: "block", width: "100%", minHeight: 52, marginTop: 18, padding: "8px 14px", border: "none", background: c.card, color: c.dye, fontFamily: F_BODY, fontSize: fs(14), boxShadow: "0 2px 5px rgba(20,30,40,.12)" } }, g.MakerCloud.isOn() ? "存到云上：开着" : "存到云上，换手机能拿回来") : null,
        h(Label, { c, zh: "从别处拿来" }),
        h("div", { style: { display: "flex", gap: 8 } }, sideBtn("import", "导入文件", () => fileRef.current && fileRef.current.click()), sideBtn("paste", "贴代码", () => to({ p: "paste" })), sideBtn("spec", "复制说明书给别的 AI", () => { copyText(SPEC + "\n\n照上面这份说明，写出下面这个 app，交出完整的一份 HTML：\n" + want.trim()); say("说明书复制好了，贴给别的 AI，写完拿回来「贴代码」"); })),
        h("input", { ref: fileRef, type: "file", accept: ANY_FILE, style: { display: "none" }, onChange: async e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; try { if (f.size > HTML_MAX) throw new Error("这份太大了（超过 3 MB）"); add(await f.text(), f.name, "other"); } catch (x) { say(S(x && x.message || x)); } } })));
  }
  g.MakerBits = { Top, css, Face, board, Tag, Label, Notice, PickPage, useColors };
  window.MakerApp = MakerApp;
  // 后台接着画的那一份：屏幕外开着同一个 app，它自己接上存着的活、一串画完；画完（job 那格空了）或者她回到造物集就收掉
  function MakerBgKeeper({ screen }) {
    const [bg, setBg] = useState(null);
    useEffect(() => { const on = () => setBg(g.__makerBg || null); g.addEventListener("maker-bg", on); return () => g.removeEventListener("maker-bg", on); }, []);
    useEffect(() => { if (!bg) return; const iv = setInterval(() => { if (!appOf(bg.app.id) || !cellOf(bg.app.id, "job")) { g.__makerBg = null; setBg(null); } }, 4000); return () => clearInterval(iv); }, [bg]);
    useEffect(() => { if (screen === "maker" && bg) { g.__makerBg = null; setBg(null); } }, [screen]);
    if (!bg || screen === "maker" || typeof ReactDOM === "undefined") return null;
    return ReactDOM.createPortal(h("div", { "aria-hidden": "true", style: { position: "fixed", left: -10000, top: 0, width: 390, height: 760, opacity: 0, pointerEvents: "none", overflow: "hidden" } },
      h(Runner, { key: bg.app.id, app: bg.app, props: Object.assign({}, bg.props, { __bg: true }), c: bg.c, onBack: () => {}, onFix: () => {}, onJump: () => {} })), document.body);
  }
  window.MakerBgKeeper = MakerBgKeeper;
  g.Maker = { putBack, putCard, nestFile, slim, fatten, arrange, shelfOf, moveApp, putCat, patchApp, dupApp, pingsAll, dropPings, setHtml, putNest, listAll, appOf, newApp, htmlOf, dataOf, putData, delApp, packFile, readFileText, parseBuilt, buildInstruction, newDesk, deskOf, desksOpen, deskSay, deskWant, dropDesk, newPlan, planOf, plansOpen, dropPlan, stow, unstow, putKept, refsIn, picsIn, startSteps, startPlan, startPolish, startBuild, startTalk, halfOf, writeCode, SPEC };
})(window);
