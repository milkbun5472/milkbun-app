// ============================================================
// 造物集（她 2026-12-24：「可以让她们自己搓app」「不一定是和角色一起做啥」）
//   自己搓一个 app：说一句让模型写、贴代码、导入 .html；放上主屏跟普通 app 一样点开。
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
  const LIST = "x_makerApps", HK = id => "x_mkHtml_" + id, PK = id => "x_mkPrev_" + id, DK = id => "x_mkData_" + id;
  const HTML_MAX = 3000000, DATA_MAX = 4000000, CALLS_PER_ASK = 10, CAST_MAX = 8;
  const say = m => { if (g.__toast) g.__toast(m); };

  // ───────── 存取 ─────────
  const listAll = () => { const v = loadJSON(LIST, []); return (Array.isArray(v) ? v : []).filter(x => x && x.id); };
  const appOf = id => listAll().find(x => x.id === id) || null;
  const saveList = l => { saveJSON(LIST, l); try { g.dispatchEvent(new CustomEvent("makerapps")); } catch (e) {} };
  const patchApp = (id, p) => saveList(listAll().map(x => x.id === id ? Object.assign({}, x, p) : x));
  const htmlOf = id => S(loadJSON(HK(id), ""));
  const dataOf = id => { const v = loadJSON(DK(id), {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
  function putData(id, k, v) {
    const d = Object.assign({}, dataOf(id)); if (v === undefined || v === null) delete d[k]; else d[k] = v;
    if (JSON.stringify(d).length > DATA_MAX) throw new Error("这个 app 存的东西太多了，先删掉一些");
    if (saveJSON(DK(id), d) === false) throw new Error("没存进去");
  }
  const drop = k => { try { dropStored(k); } catch (e) {} };
  const hueOf = s => [...S(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;
  function newApp(o) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const app = { id, name: S(o.name).trim().slice(0, 12) || "没起名", desc: S(o.desc).trim().slice(0, 120), icon: o.icon || "", hue: hueOf(o.name || id), home: true, src: o.src || "mine", ts: Date.now() };
    if (saveJSON(HK(id), S(o.html)) === false) throw new Error("没存进去");
    saveList([app].concat(listAll())); return app;
  }
  function setHtml(id, html) { const old = htmlOf(id); if (old && old !== html) saveJSON(PK(id), old); if (saveJSON(HK(id), S(html)) === false) throw new Error("没存进去"); patchApp(id, { ts: Date.now() }); }
  function delApp(id) { const a = appOf(id); saveList(listAll().filter(x => x.id !== id)); [HK(id), PK(id), DK(id)].forEach(drop); if (a && a.desk) drop(TK(a.desk)); }

  // ───────── 和TA一起搓的工作间（她 2026-12-24「可以选和角色一起做边做边聊的那种」） ─────────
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
    if (appId) { const a = appOf(appId); if (a && a.desk) drop(TK(a.desk)); patchApp(appId, { desk: id, mate: charId }); } else saveJSON(DESKS, [id].concat(desksOpen()));
    return id;
  }
  const dropDesk = id => { saveJSON(DESKS, desksOpen().filter(x => x !== id)); drop(TK(id)); pinged(); };
  // 交给写代码那一枪的要求：从上次动手以后聊的那一段里来
  function deskWant(d, me, ta) {
    const cut = d.cut || 0, talk = l => l.filter(r => r.role === "user" || r.role === "assistant"), rows = talk(d.rows.slice(cut)), before = talk(d.rows.slice(0, cut)).slice(-8);
    const line = r => (r.role === "user" ? me : ta) + "：" + S(r.content);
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
      const said = await props.onDesk({ id: d.charId, rows: d.rows.slice(-40), app: a ? { name: a.name, desc: a.desc, words: pageWords(htmlOf(a.id)) } : null, building: BG().state(buildKey((a && a.id) || id)).busy });
      deskSay(id, said.map(t => ({ role: "assistant", content: t }))); return said.length;
    });
  }

  // ───────── 一份 .html ↔ 一个 app ─────────
  const unesc = s => S(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  // 导出时名字、介绍、图标写在文件最前面一行注释里；别处写的 html 没有这一行，就认 <title> 和 description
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
    + "\n【断网】小窗里没有网络：不能引用外部的脚本、样式、字体、图片链接，也不能 fetch。图形用 CSS、SVG、canvas 画；要放图片就转成 data: 写进文件里。不用 emoji。"
    + "\n【能用的能力】都挂在 window.qiu 上，全部返回 Promise，用 await："
    + "\n- qiu.write({ ask, who, chat, json, saveAs, onText })：让模型写一段东西。ask＝把要写什么、写多长、什么口气、现在的情况全说清楚；who＝要带上谁的资料，填 qiu.pick 选回来的 id 的数组，每个人的全套人设、和用户的关系、此刻的心情、在做什么、记忆、最近的聊天都会自动交给模型，不用自己去取，也不用在 ask 里描述这个人；写的东西里有谁、或者是写给谁、关于谁的，就一定要把TA放进 who，只在 ask 里写个名字模型不认识TA；跟谁都无关的内容才不填；chat 填 false＝这一次不带最近的聊天；json＝要结构化结果时写清楚每个键是什么，返回的就是解析好的对象，不填就返回一段文字；onText(到现在为止的全文)＝边写边显示，只给不带 json 的用；saveAs＝写完自动存进这个名字底下，用户中途退出也不会丢。"
    + "\n- qiu.say({ who, ask })：让某一个角色本人说话，who 是一个 id，ask 说清楚眼下发生了什么；同样带着TA的全套人设、心情和记忆，返回TA说的那段话。"
    + "\n- qiu.wait(名字, onText)：刚打开时用，问一下上次 saveAs 这个名字的那份写完没有；还在写就等它写完并返回，没有在写的就返回 null。"
    + "\n- qiu.pick({ max, me, title })：打开秋秋机的选人页，返回 [{ id, name, avatar }]；me 填 true＝可以选用户自己（id 是 \"me\"）；avatar 是图片地址，可能是空的。用户没选就返回空数组。"
    + "\n- qiu.cast()：以前选过的人，同样的格式。qiu.me()：用户的 { name, avatar }。qiu.now()：现在的时间（一个 Date，跟着用户设的钟）。"
    + "\n- qiu.save(名字, 值)、qiu.load(名字, 没存过时给什么)、qiu.remove(名字)、qiu.keys()：存东西，值可以是文字、数字、列表、对象，关掉再开还在。"
    + "\n- qiu.toast(一句话)：弹一句提示。qiu.copy(文字)：复制。qiu.close()：退出这个 app。"
    + "\n【花钱的地方】qiu.write 和 qiu.say 每调一次就花用户一次模型调用：只在用户点了按钮以后才调，不在打开时自动调，不循环调，失败了显示原因和一个「再试一次」让用户自己点。写的过程中按钮变成不能点，界面上看得出正在写。"
    + "\n【好看】先想清楚它在现实里是一样什么东西，整个页面就长成那样东西：底、材质、形状、按钮、字的摆法都从它身上来，用户一打开就认得出。不做成白底上摞圆角卡片、一排药丸按钮、紫蓝渐变那种到处都一样的页面。一屏里有一个主角，它最大、最显眼，别的让着它；字号拉开至少三档，正文 14px 以上；颜色定一个主调、一个跳出来的强调色，不用一堆颜色。深浅、阴影、纹理用 CSS 渐变和 SVG 画出来。中文字体可以用系统自带的：\"Songti SC\" 宋体、\"Kaiti SC\" 楷体、\"PingFang SC\" 黑体，数字可以用等宽体。"
    + "\n【动起来】做了一件事，东西要有相应的动作：放下、翻开、滑出来、盖上去，用 CSS 动画，半秒上下；等模型写的时候画面里有东西在动，让人知道它在干活，不是只把按钮变灰。空着的时候也好看，不留一大片白。"
    + "\n【标题栏】外面那条标题栏会用页面最上边的颜色，看起来跟页面是一整块：在 <meta name=\"theme-color\" content=\"\"> 里写上页面最顶端那一行的颜色（六位色号）；页面顶端从这个颜色起头，不在最上面压一条别的颜色。中途整页换色时把它的 content 一起改掉。"
    + "\n【配色】秋秋机现在的颜色在 CSS 变量里：--qiu-bg 底、--qiu-card 卡片、--qiu-ink 字、--qiu-sub 次要的字、--qiu-line 线、--qiu-accent 强调色；想跟着机子就用它们，想有自己的样子就自己定，字和底要看得清。"
    + "\n【写法】点击用 addEventListener 绑，不写 onclick=\"\"；用户写的、模型写的字放进页面用 textContent，不拼进 innerHTML；按钮高度不小于 44px，输入框字号不小于 16px；没有内容时说一句能做什么；不用 alert、confirm、prompt。"
    + "\n【名字和图标】<title> 里写 app 名，最多 8 个字；<meta name=\"description\" content=\"\"> 里一句话说它是干什么的；图标放在 <script type=\"image/svg+xml\" id=\"appicon\"> 里，一个 viewBox=\"0 0 24 24\" 的 svg，只用线条，fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\"，圆头圆角。";
  const MB = () => g.MakerBuild;
  const buildInstruction = (want, cur) => SPEC
    + (cur ? "\n\n【现在这一份】\n" + cur + "\n\n【用户想改的地方】\n" + want + "\n只改这些，别的保持原样；用户已经存下的东西要还读得出来，save 用过的名字和结构不变。\n\n" + MB().PATCH_RULE
      : "\n\n【用户想要的 app】\n" + want + "\n把它做成一个真能用的 app：想清楚用户打开以后一步一步要做什么，每个按钮点了都有结果。照【好看】【动起来】那两段做到能拿出去给人看的程度，不交草稿。\n\n交出完整的一份 HTML，从 <!doctype html> 写到 </html>，不省略、不解释。");
  function parseBuilt(raw) {
    const html = g.GenFrame.pickHtml(raw);
    if (!html) throw new Error("没写出网页来。模型回的是：" + S(raw).slice(0, 160));
    if (!/<\/html>\s*$/i.test(html)) throw new Error("写到一半断了（写出了 " + html.length + " 个字），再点一次；老是断就把要求说简单点，或者换个写得长的模型");
    return readFileText(html);
  }

  // ───────── 搓：不挂在页面上，走开照样写完 ─────────
  const BG = () => g.BackgroundGeneration;
  const buildKey = id => "maker:build:" + (id || "new");
  // 写一份新的，或者只交改动的那几段贴进去。贴不上、脚本读不通就不存，原来那份不动
  async function writeCode(props, instruction, cur, update) {
    let last = 0; const slow = u => { const n = Date.now(); if (n - last > 400) { last = n; update(u); } };
    const { text } = await MB().writeAll((ins, sofar, onText) => props.onBuild(ins, (d, full) => onText(full), sofar), instruction, cur ? MB().donePatch : MB().doneHtml, slow);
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
    patchDesk(desk, d => ({ appId: a.id, cut: seen, rows: d.rows.concat([{ role: "note", content: "搓出来了：「" + a.name + "」", ts: Date.now() }]) }));
    saveJSON(DESKS, desksOpen().filter(x => x !== desk)); if (props.onMadeWith) props.onMadeWith(mate, { name: a.name, desc: a.desc });
  }
  function startBuild(props, id, want, desk) {
    const seen = desk && deskOf(desk) ? deskOf(desk).rows.length : 0;
    return BG().start(buildKey(id || desk), { label: "在搓" }, async update => {
      const cur = id ? htmlOf(id) : "", r = await writeCode(props, buildInstruction(want, cur), cur, update);
      if (!id) { const a = newApp(Object.assign({ src: "mine" }, r)); patchApp(a.id, { want: want.slice(0, 2000) }); linkDesk(props, desk, a, seen); say("「" + a.name + "」搓好了，主屏最后一页也有它的图标"); return a.id; }
      if (!appOf(id)) throw new Error("这个 app 已经删掉了");
      if (htmlOf(id) !== cur) throw new Error("写的时候这份代码又被改过了，没存。再点一次");
      setHtml(id, r.html); if (r.icon) patchApp(id, { icon: r.icon }); if (desk) patchDesk(desk, d => ({ cut: seen, rows: d.rows.concat([{ role: "note", content: "改好了", ts: Date.now() }]) })); say("「" + appOf(id).name + "」改好了"); return id;
    });
  }

  // ───────── 分几步搓：一份单子一条，写完一块存一块，停在哪儿都能接着写 ─────────
  const PK2 = id => "x_mkPlan_" + id, PLANS = "x_makerPlans";
  const planOf = id => { const p = loadJSON(PK2(id), null); return p && p.want ? p : null; };
  const plansOpen = () => { const l = loadJSON(PLANS, []); return (Array.isArray(l) ? l : []).filter(planOf); };
  const patchPlan = (id, v) => { const p = planOf(id); if (!p) return null; const n = Object.assign({}, p, v); saveJSON(PK2(id), n); pinged(); return n; };
  const dropPlan = id => { saveJSON(PLANS, plansOpen().filter(x => x !== id)); drop(PK2(id)); pinged(); };
  const planKey = id => "maker:plan:" + id;
  function newPlan(want, desk) {
    const id = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    saveJSON(PK2(id), { want, desk: desk || "", seen: desk && deskOf(desk) ? deskOf(desk).rows.length : 0, parts: [], at: 0, appId: "" }); saveJSON(PLANS, [id].concat(plansOpen())); return id;
  }
  const startPlan = (props, id) => BG().start(planKey(id), { label: "在列步骤" }, async () => {
    const p = planOf(id), d = MB().readPlan(await props.onPlan(MB().planInstruction(SPEC, p.want))); patchPlan(id, Object.assign(d, { at: 0 })); return "";
  });
  const startSteps = (props, id) => BG().start(planKey(id), { label: "在分步搓" }, async update => {
    for (;;) {
      const p = planOf(id); if (!p) throw new Error("这份单子已经收掉了"); if (p.at >= p.parts.length) break;
      const a = p.appId ? appOf(p.appId) : null; if (p.appId && !a) throw new Error("做到一半的那个 app 已经删掉了");
      const cur = a ? htmlOf(a.id) : ""; update({ k: p.at, n: 0 });
      const r = await writeCode(props, MB().stepInstruction(SPEC, p, p.at, cur), cur, u => update(Object.assign({ k: p.at }, u)));
      if (!planOf(id)) throw new Error("这份单子已经收掉了");
      if (!a) { const made = newApp(Object.assign({ src: "mine" }, r, { name: p.name || r.name, desc: p.desc || r.desc })); patchApp(made.id, { want: p.want.slice(0, 2000) }); linkDesk(props, p.desk, made, p.seen); patchPlan(id, { appId: made.id, at: p.at + 1 }); }
      else { if (!appOf(a.id)) throw new Error("做到一半的那个 app 已经删掉了"); if (htmlOf(a.id) !== cur) throw new Error("写的时候这份代码又被改过了，这一块没存。点「接着写」"); setHtml(a.id, r.html); if (r.icon) patchApp(a.id, { icon: r.icon }); patchPlan(id, { at: p.at + 1 }); }
    }
    // 单子晚一拍再收：先收的话单子那一页当场就没了，接不住「写完了」这一下，跳不进做好的 app
    const app = planOf(id).appId; setTimeout(() => dropPlan(id), 0); say("「" + appOf(app).name + "」全部搓好了，主屏最后一页也有它的图标"); return app;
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
  function Face({ app, size }) {
    const F = g.PhoneCustom && g.PhoneCustom.IconFace, z = size || 46;
    return h("div", { "data-wk": "makerface", style: { width: z, height: z, borderRadius: Math.round(z * .26), overflow: "hidden", flexShrink: 0 } },
      F ? h(F, { app, size: z, bg: "hsl(" + (app.hue || 0) + ",32%,86%)", ink: "hsl(" + (app.hue || 0) + ",42%,28%)" }) : null);
  }
  // 吊牌：手作摊上挂的那种，上头剪掉两个角、打一个孔，孔里穿一截线
  function Tag({ c, onClick, part, children, dashed }) {
    const clip = "polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%, 0 14px)";
    return h("div", { "data-wk": "makertag", "data-part": part, style: { position: "relative", paddingTop: 13 } },
      h("div", { "aria-hidden": "true", style: { position: "absolute", left: "50%", top: 0, height: 22, borderLeft: "1.5px solid " + c.dye, opacity: .55 } }),
      h("button", { onClick, className: "active:opacity-80", style: { position: "relative", width: "100%", minHeight: 138, padding: "26px 12px 12px", border: "none", background: c.line, clipPath: clip, textAlign: "left", color: c.ink, display: "block" } },
        h("div", { "aria-hidden": "true", style: { position: "absolute", inset: 1, background: dashed ? c.bg : c.card, clipPath: clip } }),
        h("div", { "aria-hidden": "true", style: { position: "absolute", left: "calc(50% - 5px)", top: 8, width: 10, height: 10, borderRadius: 5, background: c.bg, boxShadow: "inset 0 0 0 1.5px " + c.line } }),
        h("div", { style: { position: "relative" } }, children)));
  }

  // ───────── 选人（在 app 上面盖一整页） ─────────
  function PickPage({ c, req, characters, me, onDone }) {
    const [ids, setIds] = useState([]), [open, setOpen] = useState(false);
    const max = Math.max(1, Math.min(CAST_MAX, Number(req.max) || CAST_MAX));
    const all = (req.me ? [{ id: "me", name: me.name, avatarImage: me.avatarImage }] : []).concat(characters);
    const f = g.CameraKit ? g.CameraKit.npcFold(all, p => ids.indexOf(p.id) >= 0, open) : null;
    const list = f ? f.list : open ? all : all.filter(p => !p.npc || ids.indexOf(p.id) >= 0), hid = all.filter(p => p.npc).length;
    const tog = id => setIds(l => l.indexOf(id) >= 0 ? l.filter(x => x !== id) : max === 1 ? [id] : l.length >= max ? l : l.concat([id]));
    return h("div", { "data-wk": "makerpick", className: "flex flex-col", style: { position: "absolute", inset: 0, zIndex: 6, background: c.bg, color: c.ink } },
      h(Head, { zh: S(req.title).slice(0, 14) || "选谁", bg: "transparent", ink: c.ink, onBack: () => onDone([]) }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 16px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, marginBottom: 14, lineHeight: 1.6 } }, (max === 1 ? "选一个。" : "最多选 " + max + " 个。") + (req.note || "这个 app 只看得到选中的人的名字和头像。")),
        h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(68px, 1fr))", gap: "14px 6px" } }, list.map(p => { const on = ids.indexOf(p.id) >= 0;
          return h("button", { key: p.id, "data-wk": "makerpickone", "data-on": on ? "1" : "0", "aria-pressed": on, onClick: () => tog(p.id), style: { background: "transparent", border: "none", padding: 0, textAlign: "center", color: c.ink } },
            h("div", { style: { display: "inline-block", padding: 3, borderRadius: "50%", boxShadow: on ? "0 0 0 2.5px " + c.dye : "none" } }, h(Avatar, { character: p, size: 50 })),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), marginTop: 5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: on ? 600 : 400 } }, p.remark || p.name)); })),
        hid ? h("button", { onClick: () => setOpen(v => !v), style: css.link(c) }, open ? "收起配角" : "看看配角（" + hid + "）") : null),
      h("div", { style: { flexShrink: 0, padding: "10px 16px 12px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")" } },
        h("button", { "data-wk": "makerbtn", "data-part": "pickok", disabled: !ids.length, onClick: () => onDone(ids), style: Object.assign(css.btn(c, true), { width: "100%", opacity: ids.length ? 1 : .45 }) }, ids.length ? "就" + (ids.length === 1 ? "TA" : "这 " + ids.length + " 个") : "先选人")));
  }

  // ───────── 跑一个 app ─────────
  function Runner({ app, props, c, onBack, onFix, inDesk }) {
    const ref = useRef(null), live = useRef(true), count = useRef(0), granted = useRef(app.src === "mine" ? CALLS_PER_ASK : 0), hello = useRef(false), asking = useRef(null);
    const [used, setUsed] = useState(0), [busy, setBusy] = useState(0), [err, setErr] = useState(""), [pick, setPick] = useState(null), [depth, setDepth] = useState(2), [round, setRound] = useState(0);
    const pr = useRef(props); pr.current = props;
    const t = typeof useTheme === "function" ? useTheme() : {};
    const doc = React.useMemo(() => { hello.current = false; return g.GenFrame.appDoc(htmlOf(app.id), { ls: dataOf(app.id).__ls || {}, theme: { bg: t.bg, card: t.bg2, ink: t.ink, sub: t.sub, line: t.line, accent: t.tint || t.accent } }, depth); }, [app.id, depth, round]);
    // 花调用的两样都先过这里：别人做的头一次要点头；谁做的都一样，每 10 次再问一回——写坏了的 app 不会一直扣下去
    const gate = () => { if (count.current < granted.current) { count.current++; setUsed(count.current); return Promise.resolve(); }
      if (!asking.current) asking.current = new Promise((ok, no) => requestAppConfirm(count.current ? "「" + app.name + "」已经用了 " + count.current + " 次" : "「" + app.name + "」要用你的模型写东西",
        (count.current ? "接着用的话再给它 " + CALLS_PER_ASK + " 次。" : "点「可以」就先给它 " + CALLS_PER_ASK + " 次，每次花你一次调用。你选中的人，资料只交给模型写字用，不会给这个 app。") + (app.src === "mine" ? "" : "它是别人做的，不放心就别给。"),
        () => { granted.current = count.current + CALLS_PER_ASK; ok(); }, "可以", () => no(new Error("这次没让它用模型")), { danger: false })).finally(() => { asking.current = null; });
      return asking.current.then(gate); };
    const work = async fn => { await gate(); setBusy(n => n + 1); try { return await fn(); } finally { if (live.current) setBusy(n => Math.max(0, n - 1)); } };
    const people = async ids => { const out = []; for (const id of ids) { const p = id === "me" ? { id: "me", name: pr.current.me.name, avatarImage: pr.current.me.avatarImage } : pr.current.allChars.find(x => x.id === id);
      if (p) out.push({ id, name: p.remark || p.name, avatar: typeof smallAvatarUrl === "function" ? await smallAvatarUrl(p, 120) : "" }); } return out; };
    const grants = () => ((appOf(app.id) || {}).cast || []);
    // 没经过选人页的 id 一律不认：app 猜一个 id 也带不走谁
    const allow = who => { const ok = grants(), l = (Array.isArray(who) ? who : who ? [who] : []).map(S); const bad = l.filter(x => ok.indexOf(x) < 0); if (bad.length) throw new Error("要先选人"); return l.slice(0, CAST_MAX); };
    const taskOf = k => "maker:run:" + app.id + ":" + k;
    const API = {
      write: async ([o], part) => { o = o && typeof o === "object" ? o : { ask: S(o) }; const ask = S(o.ask).trim(); if (!ask) throw new Error("没说要写什么");
        const ids = allow(o.who), name = S(o.saveAs).trim(), json = o.json ? (typeof o.json === "string" ? o.json : JSON.stringify(o.json)) : "";
        return work(async () => { const key = taskOf(name || Math.random().toString(36).slice(2)); let last = 0, off = null;
          if (part) off = BG().subscribe(key, s => { if (s.busy && s.progress) part(s.progress.text); });
          try { return await BG().start(key, { label: "在写" }, async update => {
            const v = await pr.current.onWrite({ app: app.name, ask: ask.slice(0, 20000), ids, chat: o.chat !== false, json: json.slice(0, 4000), onText: (d, full) => { const n = Date.now(); if (n - last > 160) { last = n; update({ text: S(full) }); } } });
            if (name && appOf(app.id)) putData(app.id, name, v); return v; }); } finally { if (off) off(); } }); },
      say: async ([o]) => { const id = allow(o && o.who)[0]; if (!id || id === "me") throw new Error("要先选一个角色"); const ask = S(o.ask).trim(); if (!ask) throw new Error("没说发生了什么"); return work(() => pr.current.onSay({ app: app.name, id, ask: ask.slice(0, 8000) })); },
      wait: async ([k], part) => { const key = taskOf(S(k)), s = BG().state(key); if (!s.busy) return null; const off = part ? BG().subscribe(key, x => { if (x.busy && x.progress) part(x.progress.text); }) : null;
        try { return await new Promise((ok, no) => { const un = BG().subscribe(key, x => { if (x.busy) return; un(); x.status === "done" ? ok(x.result) : no(new Error(x.error || "没写成")); }); }); } finally { if (off) off(); } },
      pick: ([o]) => new Promise(ok => setPick({ req: o || {}, done: async ids => { setPick(null); if (ids.length) patchApp(app.id, { cast: [...new Set(grants().concat(ids))].slice(-60) }); ok(await people(ids)); } })),
      cast: () => people(grants()), me: async () => { const m = (await people(["me"]))[0]; return { name: m.name, avatar: m.avatar }; }, now: async () => pr.current.now(),
      save: async ([k, v]) => { if (!S(k)) throw new Error("save 要有名字"); putData(app.id, S(k).slice(0, 120), v); return true; },
      load: async ([k]) => { const d = dataOf(app.id); k = S(k); return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; },
      remove: async ([k]) => { putData(app.id, S(k)); return true; }, keys: async () => Object.keys(dataOf(app.id)).filter(k => k !== "__ls"),
      toast: async ([s]) => { say(S(s).slice(0, 80)); }, copy: async ([s]) => { await copyText(S(s)); say("复制好了"); }, close: async () => { onBack(); }
    };
    const api = useRef(API); api.current = API;
    useEffect(() => { live.current = true; const inner = () => { const f = ref.current, w = f && f.contentWindow; if (!w) return null; try { return depth === 2 ? w[0] : w; } catch (e) { return null; } };
      const on = e => { const w = inner(), d = e.data; if (!w || e.source !== w || !d || d.__qiu !== 1) return;
        if (d.fn === "__hello") { hello.current = true; return; }
        if (d.fn === "__bar") { const v = (Array.isArray(d.args) ? d.args : []).map(Number), b = v.length === 3 && v.every(n => n >= 0 && n <= 255) ? v.map(Math.round) : null; if (S(b) !== S((appOf(app.id) || {}).bar)) patchApp(app.id, { bar: b }); return; }
        if (d.fn === "__ready") { if (!d.args[0] && !d.args[1]) setErr("页面是空的，什么都没画出来"); return; }
        if (d.fn === "__error") { setErr(S(d.args && d.args[0]).slice(0, 300)); return; }
        const back = m => { if (live.current) try { w.postMessage(Object.assign({ __qiuR: 1, id: d.id }, m), "*"); } catch (x) {} };
        const fn = Object.prototype.hasOwnProperty.call(api.current, d.fn) ? api.current[d.fn] : null;
        Promise.resolve().then(() => { if (!fn) throw new Error("没有这个能力：" + S(d.fn)); return fn(Array.isArray(d.args) ? d.args : [], text => back({ part: text })); })
          .then(v => back({ ok: true, value: v }), x => back({ ok: false, err: S(x && x.message || x).slice(0, 400) })); };
      g.addEventListener("message", on);
      const tm = setTimeout(() => { if (hello.current) return; if (depth === 2) setDepth(1); else setErr("这个 app 打不开"); }, 6000);
      return () => { live.current = false; g.removeEventListener("message", on); clearTimeout(tm); }; }, [doc]);
    // 顶栏用 app 自己最上边的颜色，记在名片上，下次一打开就是对的；字和箭头照深浅挑黑白
    const bar = Array.isArray(app.bar) ? app.bar : null, barBg = bar ? "rgb(" + bar.join(",") + ")" : t.bg || c.bg, barInk = bar ? (bar[0] * .299 + bar[1] * .587 + bar[2] * .114 < 150 ? "#ffffff" : "#1c1c1e") : undefined;
    return h("div", { "data-wk": "makerrun", className: "h-full flex flex-col", style: { position: "relative", background: barBg } },
      inDesk ? null : h(Head, { zh: app.name, sub: busy ? "在写…" : used ? "这次用了 " + used + " 次" : "", bg: barBg, ink: barInk, noLine: !!bar, onBack,
        right: h("button", { "data-wk": "makerbtn", "data-part": "reload", "aria-label": "重新打开这个 app", onClick: () => { setErr(""); setRound(n => n + 1); }, style: { minWidth: 44, minHeight: 44, background: "transparent", border: "none", color: barInk || t.ink || c.ink, display: "flex", alignItems: "center", justifyContent: "center" } },
          h("svg", { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M20 11a8 8 0 10-2.3 6.2M20 5v6h-6" }))) }),
      h("div", { className: "flex-1 min-h-0", style: { position: "relative" } },
        h("iframe", { key: depth + ":" + round, ref, "data-wk": "makerframe", title: app.name, sandbox: g.GenFrame.APP_SANDBOX, referrerPolicy: "no-referrer", srcDoc: doc, style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", background: barBg } })),
      err ? h("div", { "data-wk": "makererr", style: { flexShrink: 0, padding: "10px 14px", paddingBottom: inDesk ? 10 : "calc(10px + " + COMPOSER_PAD_BOTTOM + ")", background: c.card, borderTop: "1px solid " + c.line, color: c.ink, fontFamily: F_BODY, fontSize: fs(13), lineHeight: 1.5 } },
        h("div", { style: { maxHeight: 66, overflowY: "auto", wordBreak: "break-word" } }, "这个 app 出错了：" + err),
        h("div", { style: { display: "flex", gap: 10, marginTop: 8 } }, h("button", { "data-wk": "makerbtn", "data-part": "fix", onClick: () => onFix(err), style: css.btn(c, true) }, "让它修"), h("button", { "data-wk": "makerbtn", "data-part": "errhide", onClick: () => setErr(""), style: css.btn(c) }, "先不管"))) : null,
      pick ? h("div", { style: inDesk ? { position: "fixed", inset: 0, zIndex: 40 } : null }, h(PickPage, { c, req: pick.req, characters: props.allChars, me: props.me, onDone: pick.done })) : null);
  }

  // ───────── 工作间：上面是正在做的 app，下面边做边聊 ─────────
  function Desk({ id, props, c, onBack, onPlan }) {
    const d = deskOf(id) || { charId: "", rows: [], cut: 0 }, app = d.appId ? appOf(d.appId) : null, ta = props.allChars.find(x => x.id === d.charId), taName = ta ? ta.remark || ta.name : "TA";
    const [txt, setTxt] = useState(d.draft || ""), [err, setErr] = useState(""), [berr, setBerr] = useState(""), [peek, setPeek] = useState(true);
    const box = useRef(null), inp = useRef(null), draft = useRef(txt); draft.current = txt;
    const talk = BG().useTask(talkKey(id), () => setErr(""), e => setErr(S(e))), build = BG().useTask(buildKey(d.appId || id), () => { setBerr(""); setPeek(true); }, e => setBerr(S(e)));
    useEffect(() => () => { const x = deskOf(id); if (x && S(x.draft) !== draft.current) saveJSON(TK(id), Object.assign({}, x, { draft: draft.current })); }, []);
    useEffect(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; }, [d.rows.length, talk.busy, build.busy, peek]);
    useEffect(() => { fitTextarea(inp.current, 110); }, [txt]);
    const last = d.rows.filter(r => r.role !== "note").slice(-1)[0], made = d.rows.length && d.rows[d.rows.length - 1].role === "note";
    const ask = () => { setErr(""); startTalk(props, id).catch(() => {}); };
    const send = () => { const t = txt.trim(); if (!t || talk.busy) return; deskSay(id, [{ role: "user", content: t }]); setTxt(""); ask(); };
    // 换一句：把TA刚说的那几条收回去重说一遍
    const again = () => { patchDesk(id, x => { const r = x.rows.slice(); while (r.length && r[r.length - 1].role === "assistant") r.pop(); return { rows: r, cut: Math.min(x.cut || 0, r.length) }; }); ask(); };
    const make = why => { const want = why ? "打开时报错：" + why + "\n把它修好。" : deskWant(d, props.me.name, taName); if (!want) { say(app ? "先聊聊想改哪里" : "先说说想做个什么"); return; } setBerr(""); startBuild(props, d.appId || "", want, id).catch(() => {}); };
    // 跟单聊同一套：两边头像、同一份气泡皮肤、同一颗三个点；连着说的几条只在第一条挂头像
    const skin = typeof BUBBLE_SKIN === "object" ? BUBBLE_SKIN : {}, me = { id: "me", name: props.me.name, avatarImage: props.me.avatarImage };
    const row = (who, key, first, kid, kind) => h("div", { key, "data-wk": "makerdeskrow", "data-who": who, className: "flex items-start", style: { gap: 8, flexDirection: who === "me" ? "row-reverse" : "row", marginTop: first ? 14 : 5 } },
      h("div", { style: { width: 40, flexShrink: 0 } }, first && (who === "me" || ta) ? h(Avatar, { character: who === "me" ? me : ta, size: 40, radius: 10 }) : null),
      h("div", { "data-wk": "makerdeskbub", "data-kind": kind || "text", style: { maxWidth: "72%", minWidth: 0, padding: kind ? "13px 14px" : "9px 13px", fontFamily: F_BODY, fontSize: fs(14.5), lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere", borderRadius: skin.radius == null ? 12 : skin.radius, boxShadow: skin.shadow || "none",
        background: who === "me" ? skin.myBg || c.dye : skin.charBg || c.card, color: who === "me" ? skin.myText || c.onDye : skin.charText || c.ink, border: (who === "me" ? skin.myBorder : skin.charBorder) || "none" } }, kid));
    const bub = (r, i) => r.role === "note" ? h("div", { key: i, "data-wk": "makerdesknote", style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12), color: c.sub, padding: "16px 0 2px" } }, S(r.content))
      : row(r.role === "user" ? "me" : "ta", i, !i || d.rows[i - 1].role !== r.role, r.role === "user" ? S(r.content) : transShow(S(r.content)));
    const showApp = app && peek, clip = "polygon(12px 0, 100% 0, 100% 100%, 0 100%, 0 12px)";
    // 工作台那一条：左边是正在做的那张吊牌（没做出来是张空牌），右边是动手的按钮
    const bench = h("div", { "data-wk": "makerbench", style: { flexShrink: 0, display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: c.card, borderBottom: "1px solid " + c.line } },
      app ? h(Face, { app, size: 42 }) : h("div", { "aria-hidden": "true", style: { position: "relative", width: 36, height: 44, flexShrink: 0, background: c.line, clipPath: clip } }, h("div", { style: { position: "absolute", inset: 1.5, background: c.bg, clipPath: clip } }), h("div", { style: { position: "absolute", left: 14, top: 7, width: 8, height: 8, borderRadius: 4, border: "1.5px solid " + c.dye } })),
      h("div", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, app ? app.name : "一张空吊牌"),
        h("div", { style: { fontSize: fs(12), color: c.sub, marginTop: 2, fontVariantNumeric: "tabular-nums" } }, build.busy ? (app ? "在改" : "在搓") + (build.progress ? "，写了 " + build.progress.n + " 个字" : "，要等几分钟") : app ? "聊到的一次改进去" : h("button", { "data-wk": "makerbtn", "data-part": "deskplan", onClick: () => big(), style: Object.assign(css.link(c), { fontSize: fs(12), padding: 0, margin: "-8px 0" }) }, "功能多？分几步做")),
        build.busy ? h("div", { "aria-hidden": "true", style: { height: 3, marginTop: 6, background: c.line, overflow: "hidden" } }, h("div", { className: "animate-pulse", style: { height: 3, background: c.dye, width: Math.min(94, 8 + 86 * (1 - Math.exp(-((build.progress && build.progress.n) || 0) / 14000))) + "%", transition: "width .6s" } })) : null),
      h("button", { "data-wk": "makerbtn", "data-part": "deskmake", disabled: build.busy, onClick: () => make(""), className: "active:opacity-70", style: Object.assign(css.btn(c, true), { flexShrink: 0, padding: "0 14px", opacity: build.busy ? .45 : 1 }) }, build.busy ? "做着呢" : app ? "照刚才说的改" : "动手"));
    const big = () => { const w = deskWant(d, props.me.name, taName); if (!w) { say("先说说想做个什么"); return; } onPlan(w); };
    return h("div", { "data-wk": "makerdesk", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Head, { zh: taName, sub: talk.busy ? "正在输入" : "一起搓", bg: "transparent", ink: c.ink, onBack,
        right: app ? h("button", { "data-wk": "makerbtn", "data-part": "peek", onClick: () => setPeek(x => !x), style: Object.assign(css.link(c), { minWidth: 44 }) }, peek ? "收起" : "看app") : null }),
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
        berr ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", lineHeight: 1.6, padding: "8px 4px 0", wordBreak: "break-word" } }, (app ? "没改成：" : "没搓成：") + berr) : null),
      h("div", { "data-wk": "makerdeskbar", style: { flexShrink: 0, display: "flex", gap: 8, alignItems: "flex-end", borderTop: "1px solid " + c.line, padding: "9px 12px", paddingBottom: "calc(8px + " + COMPOSER_PAD_BOTTOM + ")", background: c.card } },
        h("textarea", { ref: inp, "data-wk": "input", "aria-label": "说点什么", value: txt, rows: 1, onChange: e => setTxt(e.target.value), placeholder: "边做边聊", style: Object.assign(css.field(c), { flex: 1, minWidth: 0, minHeight: 42, padding: "8px 14px", borderRadius: 21, background: "#fff", lineHeight: 1.5 }) }),
        // 按下去不抢输入框的焦点，键盘留着能接着打
        h("button", { "data-wk": "makerbtn", "data-part": "desksend", "aria-label": "发出去", onMouseDown: e => e.preventDefault(), disabled: talk.busy || !txt.trim(), onClick: send, className: "active:opacity-70 disabled:opacity-30 flex items-center justify-center shrink-0", style: { width: 42, height: 42, borderRadius: 999, border: "none", background: c.dye } }, h(ISend, { size: 16, color: "#fff" }))));
  }

  // ───────── 吊牌背面：改、导出、删 ─────────
  function Detail({ app, props, c, onBack, onRun, onCode, onDesk, fix }) {
    const [name, setName] = useState(app.name), [desc, setDesc] = useState(app.desc || ""), [want, setWant] = useState(fix ? "打开时报错：" + fix + "\n把它修好。" : ""), [err, setErr] = useState("");
    const task = BG().useTask(buildKey(app.id), () => { setWant(""); setErr(""); }, e => setErr(e));
    const mate = app.desk && deskOf(app.desk) ? props.allChars.find(x => x.id === app.mate) : null;
    const keep = () => { const n = name.trim().slice(0, 12); if (n && (n !== app.name || desc !== app.desc)) patchApp(app.id, { name: n, desc: desc.trim().slice(0, 120) }); };
    const go = () => { if (!want.trim()) { say("先写要改哪里"); return; } setErr(""); startBuild(props, app.id, want.trim()).catch(() => {}); };
    const out = async () => { try { await saveFile(new File([packFile(appOf(app.id) || app, htmlOf(app.id))], app.name.replace(/[\\/:*?"<>|]/g, "") + ".html", { type: "text/html" })); } catch (e) { say("没导出来：" + S(e && e.message || e).slice(0, 60)); } };
    const row = (part, zh, fn, hint) => h("button", { key: part, "data-wk": "makerrow", "data-part": part, onClick: fn, className: "active:opacity-70", style: { width: "100%", minHeight: 48, padding: "8px 0", border: "none", borderBottom: "1px solid " + c.line, background: "transparent", textAlign: "left", color: part === "del" ? "#a23b34" : c.ink, fontFamily: F_BODY, fontSize: fs(14.5) } }, zh, hint ? h("div", { style: { fontSize: fs(12), color: c.sub, marginTop: 2, lineHeight: 1.5 } }, hint) : null);
    const lab = x => h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, margin: "18px 0 6px" } }, x);
    return h("div", { "data-wk": "makerdetail", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Head, { zh: app.name, bg: "transparent", ink: c.ink, onBack: () => { keep(); onBack(); } }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 18px 30px" } },
        h("div", { style: { display: "flex", gap: 14, alignItems: "center" } }, h(Face, { app, size: 58 }), h("input", { "data-wk": "input", "aria-label": "名字", value: name, maxLength: 12, onChange: e => setName(e.target.value), onBlur: keep, style: css.field(c) })),
        lab("一句话介绍"), h("input", { "data-wk": "input", value: desc, maxLength: 120, onChange: e => setDesc(e.target.value), onBlur: keep, placeholder: "它是干什么的", style: css.field(c) }),
        h("button", { "data-wk": "makerbtn", "data-part": "open", onClick: () => { keep(); onRun(); }, style: Object.assign(css.btn(c, true), { width: "100%", marginTop: 14 }) }, "打开"),
        lab("改一改"), h("textarea", { "data-wk": "input", value: want, onChange: e => setWant(e.target.value), rows: 4, placeholder: "哪里不对、想加什么，照平常说话写", style: css.field(c) }),
        h("button", { "data-wk": "makerbtn", "data-part": "edit", disabled: task.busy, onClick: go, style: Object.assign(css.btn(c), { width: "100%", marginTop: 8, opacity: task.busy ? .6 : 1 }) }, task.busy ? "在改…" + (task.progress ? " 写了 " + task.progress.n + " 个字" : "") : "照这个改"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, marginTop: 6, lineHeight: 1.6 } }, "改一次花一次调用，只动要改的那几段。改坏了可以退回上一版，存着的东西不动。"),
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", marginTop: 8, lineHeight: 1.6, wordBreak: "break-word" } }, "没改成：" + err) : null,
        h("div", { style: { marginTop: 20, borderTop: "1px solid " + c.line } },
          app.home !== false ? row("where", "去主屏上看看它", () => { keep(); props.onShowHome("mk_" + app.id); }, "新的都放在主屏最后一页。长按图标能拖到前面几页，也能收进文件夹。") : null,
          h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 52, borderBottom: "1px solid " + c.line, fontFamily: F_BODY, fontSize: fs(14.5) } }, "放在主屏上", h(Toggle, { on: app.home !== false, onChange: () => patchApp(app.id, { home: app.home === false }) })),
          row("desk", mate ? "回去和" + (mate.remark || mate.name) + "接着商量" : "拉一个角色一起改", () => { keep(); onDesk(!!mate); }, mate ? null : "你俩边聊边改，聊好了一次改进去。"),
          mate ? row("mate", "换个人一起改", () => requestAppConfirm("换个人一起改？", "和" + (mate.remark || mate.name) + "在这儿聊的话会收掉，app 不动。", () => { keep(); onDesk(false); }, "换人", undefined, { danger: false })) : null,
          row("export", "导出成文件", out, "发给别人，对方在造物集里导入就能用；不带你存的东西和你选过的人。"),
          row("code", "看代码、自己改", onCode),
          loadJSON(PK(app.id), "") ? row("undo", "退回上一版", () => { const p = S(loadJSON(PK(app.id), "")); if (p) { setHtml(app.id, p); say("退回上一版了，再点一次就换回来"); } }) : null,
          row("clear", "清空它存的东西", () => requestAppConfirm("清空「" + app.name + "」存的东西？", "它自己记下的内容都会没有，app 还在。想留就先进 app 里复制出来。", () => { drop(DK(app.id)); patchApp(app.id, { cast: [] }); say("清空了"); }, "清空")),
          row("del", "删掉这个 app", () => requestAppConfirm("删掉「" + app.name + "」？", "代码和它存的东西一起没有，找不回来。想留一份就先点「导出成文件」。", () => { delApp(app.id); onBack(); }, "删掉")))));
  }
  function CodePage({ c, title, init, onBack, onSave, saveZh }) {
    const [v, setV] = useState(init || "");
    return h("div", { "data-wk": "makercode", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Head, { zh: title, bg: "transparent", ink: c.ink, onBack }),
      h("textarea", { "data-wk": "input", "aria-label": "代码", value: v, onChange: e => setV(e.target.value), spellCheck: false, autoCapitalize: "none", autoCorrect: "off", placeholder: "把整份 HTML 贴在这儿", className: "flex-1 min-h-0", style: Object.assign(css.field(c), { margin: "10px 16px", width: "auto", fontFamily: "ui-monospace,Menlo,monospace", fontSize: fs(13), lineHeight: 1.5 }) }),
      h("div", { style: { flexShrink: 0, padding: "0 16px 12px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")" } }, h("button", { "data-wk": "makerbtn", "data-part": "codesave", onClick: () => { try { onSave(v); } catch (e) { say(S(e && e.message || e)); } }, style: Object.assign(css.btn(c, true), { width: "100%" }) }, saveZh)));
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
      h(Head, { zh: cur.name || "分几步搓", sub: cur.parts.length ? (at ? "写好 " + at + " / " + cur.parts.length + " 块" : "一共 " + cur.parts.length + " 块") : "", bg: "transparent", ink: c.ink, onBack: () => { if (!lock) keep(); onBack(); } }),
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
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", lineHeight: 1.6, marginTop: 10, wordBreak: "break-word" } }, "停下来了：" + err + (at ? "。前面写好的都还在。" : "")) : null),
      h("div", { style: { flexShrink: 0, borderTop: "1px solid " + c.line, padding: "10px 18px", paddingBottom: "calc(10px + " + COMPOSER_PAD_BOTTOM + ")", background: c.card } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, lineHeight: 1.6, marginBottom: 8 } }, task.busy ? (cur.parts.length ? "一块要写几分钟，可以去做别的，写好一块存一块。" : "列步骤花一次调用。") : cur.parts.length ? "一块花一次调用，还要 " + left + " 次；哪块太长写断了会自动接上，接一次多花一次。" : "列步骤花一次调用。"),
        h("div", { style: { display: "flex", gap: 10 } },
          app ? h("button", { "data-wk": "makerbtn", "data-part": "planopen", onClick: () => { if (!lock) keep(); onRun(app.id); }, style: css.btn(c) }, "先打开看看") : null,
          h("button", { "data-wk": "makerbtn", "data-part": "plango", disabled: task.busy, onClick: cur.parts.length ? go : plan, style: Object.assign(css.btn(c, true), { flex: 1, minHeight: 48, opacity: task.busy ? .5 : 1 }) }, task.busy ? (cur.parts.length ? "在写第 " + ((now < 0 ? at : now) + 1) + " 块" : "在列步骤") : !cur.parts.length ? "列步骤" : at ? "接着写" : "开工"))));
  }

  // ───────── 摊位 ─────────
  function MakerApp(props) {
    const c = useColors();
    const takeSub = () => { const o = g.__openSub; if (o && o.screen === "maker") { g.__openSub = null; return S(o.sub); } return ""; };
    const [v, setV] = useState(() => { const s = takeSub(); return s && appOf(s) ? { p: "run", id: s, from: "home" } : { p: "list" }; });
    const [, bump] = useState(0), [want, setWant] = useState(() => S(loadJSON("x_makerDraft", ""))), [err, setErr] = useState("");
    const fileRef = useRef(null), scRef = useRef(null), scTop = useRef(0);
    useEffect(() => { const on = () => bump(n => n + 1); g.addEventListener("makerapps", on); return () => g.removeEventListener("makerapps", on); }, []);
    const task = BG().useTask(buildKey(""), id => { setWant(""); saveJSON("x_makerDraft", ""); setErr(""); if (appOf(id)) setV(x => x.p === "list" ? { p: "run", id } : x); }, e => setErr(e));
    useEffect(() => { if (v.p === "list" && scRef.current) scRef.current.scrollTop = scTop.current; }, [v.p]);
    const to = x => { if (scRef.current) scTop.current = scRef.current.scrollTop; setV(x); };
    const apps = listAll(), cur = v.id ? apps.find(x => x.id === v.id) : null, list = () => setV({ p: "list" });
    const toPlan = (w, desk) => { const k = newPlan(w, desk); startPlan(props, k).catch(() => {}); setV({ p: "plan", k }); };
    const add = (text, fileName, src) => { const a = newApp(Object.assign(readFileText(text, fileName), { src })); say("「" + a.name + "」挂上了，主屏最后一页也有它的图标"); setV({ p: "detail", id: a.id }); };
    if (cur && v.p === "run") return h(Runner, { key: cur.id, app: cur, props, c, onBack: () => v.from === "home" ? props.onBack() : v.back ? setV(v.back) : list(), onFix: e => setV({ p: "detail", id: cur.id, fix: e }) });
    if (cur && v.p === "code") return h(CodePage, { c, title: "代码", init: htmlOf(cur.id), saveZh: "存下", onBack: () => setV({ p: "detail", id: cur.id }), onSave: x => { const r = readFileText(x); setHtml(cur.id, r.html); if (r.icon) patchApp(cur.id, { icon: r.icon }); say("存好了"); setV({ p: "detail", id: cur.id }); } });
    if (cur && v.p === "detail") return h(Detail, { key: cur.id, app: cur, props, c, fix: v.fix, onBack: list, onRun: () => setV({ p: "run", id: cur.id }), onDesk: back => setV(back ? { p: "desk", d: cur.desk } : { p: "mate", id: cur.id }), onCode: () => setV({ p: "code", id: cur.id }) });
    if (v.p === "desk" && deskOf(v.d)) return h(Desk, { key: v.d, id: v.d, props, c, onBack: list, onPlan: w => toPlan(w, v.d) });
    if (v.p === "mate") return h("div", { className: "h-full", style: { position: "relative" } }, h(PickPage, { c, req: { max: 1, title: "和谁一起搓", note: "TA 会照自己的性格出主意。你说一轮、TA 回一轮，花一次调用；你点了「动手」才写代码。" }, characters: props.allChars, me: props.me, onDone: ids => { if (!ids.length) { v.id ? setV({ p: "detail", id: v.id }) : list(); return; }
      const d = newDesk(ids[0], v.id); const w = v.id ? "" : want.trim(); if (w) { saveJSON(TK(d), Object.assign(deskOf(d), { draft: w })); setWant(""); saveJSON("x_makerDraft", ""); } setV({ p: "desk", d }); } }));
    if (v.p === "plan" && planOf(v.k)) return h(PlanPage, { key: v.k, id: v.k, props, c, onBack: list, onRun: (id, all) => setV({ p: "run", id, back: all ? null : { p: "plan", k: v.k } }) });
    if (v.p === "paste") return h(CodePage, { c, title: "贴代码", saveZh: "挂上", onBack: list, onSave: x => add(x, "", "other") });
    const head = (zh, sub) => h("div", { style: { margin: "26px 0 4px", display: "flex", alignItems: "baseline", gap: 10 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(18), color: c.ink } }, zh), sub ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub } }, sub) : null);
    const mateOf = a => a.mate ? props.allChars.find(x => x.id === a.mate) : null;
    const face = a => [h("div", { key: "f", style: { display: "flex", alignItems: "center", gap: 10 } }, h(Face, { app: a, size: 40 }), h("div", { style: { minWidth: 0, fontFamily: F_BODY, fontWeight: 600, fontSize: fs(14.5), lineHeight: 1.35, overflowWrap: "anywhere" } }, a.name)),
      h("div", { key: "d", style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, lineHeight: 1.55, marginTop: 8, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } }, a.desc ? transShow(a.desc) : "没写介绍"),
      mateOf(a) ? h("div", { key: "m", "data-wk": "makermate", style: { display: "flex", alignItems: "center", gap: 6, fontFamily: F_BODY, fontSize: fs(11.5), color: c.sub, marginTop: 8 } }, h(Avatar, { character: mateOf(a), size: 18 }), h("span", { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, "和" + (mateOf(a).remark || mateOf(a).name) + "一起做的")) : null];
    const grid = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 12px", borderTop: "1.5px solid " + c.dye, marginTop: 8 };
    return h("div", { "data-wk": "makerpage", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      h(Head, { zh: "造物集", bg: "transparent", ink: c.ink, onBack: props.onBack }),
      h("div", { ref: scRef, "data-wk": "makerbody", className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "10px 16px 40px" } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(22), lineHeight: 1.4, margin: "4px 0 10px" } }, "想要个什么 app？"),
        h("textarea", { "data-wk": "input", "data-part": "makerwant", value: want, rows: 4, onChange: e => setWant(e.target.value), onBlur: () => saveJSON("x_makerDraft", want), placeholder: "它是干什么的，打开以后要能做什么。用不用得上角色都行。", style: css.field(c) }),
        h("button", { "data-wk": "makerbtn", "data-part": "build", disabled: task.busy, onClick: () => { const w = want.trim(); if (!w) { say("先写一句想要什么"); return; } setErr(""); saveJSON("x_makerDraft", w); startBuild(props, "", w).catch(() => {}); }, style: Object.assign(css.btn(c, true), { width: "100%", marginTop: 10, minHeight: 50, fontSize: fs(16), opacity: task.busy ? .65 : 1 }) }, task.busy ? "在搓…" + (task.progress ? " 写了 " + task.progress.n + " 个字" : "") : "搓出来"),
        h("button", { "data-wk": "makerbtn", "data-part": "mate", onClick: () => { saveJSON("x_makerDraft", want); to({ p: "mate" }); }, style: Object.assign(css.btn(c), { width: "100%", marginTop: 8 }) }, "和TA一起搓"),
        h("button", { "data-wk": "makerbtn", "data-part": "plan", disabled: task.busy, onClick: () => { const w = want.trim(); if (!w) { say("先写一句想要什么"); return; } setWant(""); saveJSON("x_makerDraft", ""); toPlan(w, ""); }, style: Object.assign(css.btn(c), { width: "100%", marginTop: 8 }) }, "功能多，分几步搓"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, marginTop: 6, lineHeight: 1.6 } }, task.busy ? "要写好几千字，等几分钟。可以去做别的，写好了会说一声。" : "「搓出来」花一次调用，走主模型；写代码好的模型搓出来的更好用。功能多的分几步：先列出要做哪几块给你看，一块花一次。"),
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", marginTop: 8, lineHeight: 1.6, wordBreak: "break-word" } }, "没搓成：" + err) : null,
        h("div", { style: { display: "flex", flexWrap: "wrap", gap: "0 18px", marginTop: 4 } },
          h("button", { "data-wk": "makerbtn", "data-part": "import", onClick: () => fileRef.current && fileRef.current.click(), style: css.link(c) }, "导入文件"),
          h("button", { "data-wk": "makerbtn", "data-part": "paste", onClick: () => to({ p: "paste" }), style: css.link(c) }, "贴代码"),
          h("button", { "data-wk": "makerbtn", "data-part": "spec", onClick: () => { copyText(SPEC + "\n\n照上面这份说明，写出下面这个 app，交出完整的一份 HTML：\n" + want.trim()); say("说明书复制好了，贴给别的 AI，写完拿回来「贴代码」"); }, style: css.link(c) }, "复制说明书给别的 AI")),
        h("input", { ref: fileRef, type: "file", accept: ANY_FILE, style: { display: "none" }, onChange: async e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; try { if (f.size > HTML_MAX) throw new Error("这份太大了（超过 3 MB）"); add(await f.text(), f.name, "other"); } catch (x) { say(S(x && x.message || x)); } } }),
        plansOpen().length ? [h("div", { key: "ph" }, head("还没搓完的")), h("div", { key: "pl", style: { borderTop: "1.5px solid " + c.dye, marginTop: 8 } }, plansOpen().map(k => { const p = planOf(k), b = BG().state(planKey(k)).busy;
          return h("div", { key: k, "data-wk": "makerplanopen", style: { display: "flex", alignItems: "center", gap: 10, borderBottom: "1px solid " + c.line } },
            h("button", { onClick: () => to({ p: "plan", k }), style: { flex: 1, minWidth: 0, minHeight: 56, border: "none", background: "transparent", textAlign: "left", color: c.ink, padding: 0, fontFamily: F_BODY } }, h("div", { style: { fontSize: fs(14), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.name || p.want),
              h("div", { style: { display: "flex", alignItems: "center", gap: 5, marginTop: 6 } }, p.parts.map((x, i) => h("i", { key: i, className: b && i === p.at ? "animate-pulse" : "", style: { width: 9, height: 9, borderRadius: 5, boxSizing: "border-box", border: "1.5px solid " + c.dye, background: i < p.at || (b && i === p.at) ? c.dye : "transparent" } })), h("span", { style: { fontSize: fs(12), color: c.sub, marginLeft: p.parts.length ? 4 : 0 } }, b ? (p.parts.length ? "在写第 " + (p.at + 1) + " 块" : "在列步骤") : p.at ? "停在第 " + (p.at + 1) + " 块" : "还没开工"))),
            b ? null : h("button", { "data-wk": "makerbtn", "data-part": "plandrop", onClick: () => requestAppConfirm("不接着写了？", p.appId ? "这份单子会收掉，已经写好的 app 还在。" : "这份单子会收掉，找不回来。", () => dropPlan(k), "收掉"), style: css.link(c) }, "收掉")); }))] : null,
        desksOpen().length ? [h("div", { key: "h" }, head("还在商量的")), h("div", { key: "l", style: { borderTop: "1.5px solid " + c.dye, marginTop: 8 } }, desksOpen().map(id => { const d = deskOf(id), p = props.allChars.find(x => x.id === d.charId), l = d.rows[d.rows.length - 1];
          return h("div", { key: id, "data-wk": "makerdeskopen", style: { display: "flex", alignItems: "center", gap: 10, borderBottom: "1px solid " + c.line } },
            h("button", { onClick: () => to({ p: "desk", d: id }), style: { flex: 1, minWidth: 0, minHeight: 56, display: "flex", alignItems: "center", gap: 10, border: "none", background: "transparent", textAlign: "left", color: c.ink, padding: 0 } }, p ? h(Avatar, { character: p, size: 34 }) : null,
              h("div", { style: { minWidth: 0, fontFamily: F_BODY } }, h("div", { style: { fontSize: fs(14) } }, "和" + (p ? p.remark || p.name : "TA")), h("div", { style: { fontSize: fs(12), color: c.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, l ? transShow(S(l.content)) : "还没开始聊"))),
            h("button", { "data-wk": "makerbtn", "data-part": "deskdrop", onClick: () => requestAppConfirm("不做这个了？", "在这儿聊的话会一起收掉，找不回来。", () => dropDesk(id), "收掉"), style: css.link(c) }, "收掉")); }))] : null,
        head("我挂着的", apps.length ? "" : "还没有"),
        apps.length ? h("div", { style: grid }, apps.map(a => h("div", { key: a.id }, h(Tag, { c, part: "app", onClick: () => to({ p: "run", id: a.id }) }, face(a)),
          h("button", { "data-wk": "makerbtn", "data-part": "manage", onClick: () => to({ p: "detail", id: a.id }), style: Object.assign(css.link(c), { width: "100%" }) }, "改一改")))) : null,
        head("样板", "点一下就挂到上面，照着改"),
        h("div", { style: grid }, (g.MakerSamples || []).map(x => { const r = readFileText(x); r.hue = hueOf(r.name); return h(Tag, { key: r.name, c, part: "sample", dashed: true, onClick: () => { const a = newApp(Object.assign({}, r, { src: "mine" })); say("「" + a.name + "」挂上了，主屏最后一页也有它的图标"); to({ p: "run", id: a.id }); } }, face(r)); }))));
  }
  window.MakerApp = MakerApp;
  g.Maker = { listAll, appOf, newApp, htmlOf, dataOf, putData, delApp, packFile, readFileText, parseBuilt, buildInstruction, newDesk, deskOf, desksOpen, deskSay, deskWant, dropDesk, newPlan, planOf, plansOpen, dropPlan, startSteps, startPlan, writeCode, SPEC, CALLS_PER_ASK };
})(window);
