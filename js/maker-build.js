// 造物集·写代码那一头（她 2026-12-24「都做吧」）：只改要改的地方、写断了接着写、分几步造。
//   这里全是不碰界面的函数，页面在 js/maker.js。
(function (g) {
  "use strict";
  const S = v => String(v == null ? "" : v);

  // ───────── 只交改动的那几段 ─────────
  const PATCH_RULE = "【怎么交】只交要改的那几段，不要把整份重写一遍。每一段照这个格式，标记自己占一行：\n@@原文\n从现在这一份里一字不差抄下来的几行\n@@改成\n换上去的几行\n@@完\n"
    + "原文抄到在整份里只有一处能对上为止，连缩进一起抄，不用省略号；一段只管一处，几处不挨着就写几段，几段之间不重叠；要加新东西，原文抄它旁边已有的那几行，改成里写这几行加上新的；要删，改成那里空着。改了结构，样式和脚本里跟着要动的也一起交。\n"
    + "全部写完以后，最后单独一行写 @@全部写完。除了这些不写别的话。";
  function parsePatch(raw) {
    const t = S(raw).replace(/\r\n/g, "\n"), out = [], re = /^@@原文[ \t]*\n([\s\S]*?)\n@@改成[ \t]*\n([\s\S]*?)^@@完[ \t]*$/gm; let m;
    while ((m = re.exec(t))) out.push({ from: m[1], to: m[2].replace(/\n$/, "") });
    return out;
  }
  // 找得到、而且只有一处才换。模型抄的时候最常走样的是行首行尾的空格，所以一字不差对不上时，按「每行去掉两头空格」再找一遍
  function locate(html, from) {
    const a = html.indexOf(from); if (from.trim() && a >= 0) return html.indexOf(from, a + 1) >= 0 ? { err: "many" } : { at: a, len: from.length };
    const want = from.split("\n").map(x => x.trim()); while (want.length && !want[0]) want.shift(); while (want.length && !want[want.length - 1]) want.pop();
    if (!want.length) return { err: "none" };
    const lines = html.split("\n"), hits = [];
    for (let i = 0; i + want.length <= lines.length && hits.length < 2; i++) if (want.every((w, k) => lines[i + k].trim() === w)) hits.push(i);
    if (hits.length !== 1) return { err: hits.length ? "many" : "none" };
    const at = lines.slice(0, hits[0]).reduce((n, l) => n + l.length + 1, 0);
    return { at, len: lines.slice(hits[0], hits[0] + want.length).join("\n").length };
  }
  function applyPatch(html, list) {
    let out = S(html).replace(/\r\n/g, "\n"); const miss = [];
    list.forEach((p, i) => { const f = locate(out, p.from); if (f.err) miss.push({ i, why: f.err, from: p.from }); else out = out.slice(0, f.at) + p.to + out.slice(f.at + f.len); });
    return { html: out, miss };
  }
  // 存之前先看脚本读不读得通：读不通的存进去，一打开就是白的
  function syntaxBad(html) {
    const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi; let m;
    while ((m = re.exec(html))) { const ty = (/type\s*=\s*["']?([^"'\s>]+)/i.exec(m[1]) || [])[1] || ""; if (ty && !/javascript/i.test(ty)) continue;
      // 浏览器自己占着、不许再声明的几个名字：语法上读得通，一打开就报错整段不跑
      const own = /^(?:const|let|class)\s+(top|window|document|location)\b/m.exec(m[2]); if (own) return "最外层不能拿 " + own[1] + " 当名字";
      try { new Function(m[2]); } catch (e) { if (e && e.name === "SyntaxError") return S(e.message); } }
    return "";
  }

  // ───────── 再打磨一遍：只动样子（她 2026-12-24「感觉比我们的app简陋」→「就弄个打磨吧」） ─────────
  const polishInstruction = (spec, cur, hint, shots) => spec + "\n\n【现在这一份】\n" + cur + "\n\n【这一次要做的】功能已经对了，这一遍只管样子：把它从一份能用的草稿，磨成拿得出手的成品。"
    + (shots ? "跟着发来的 " + shots + " 张是它现在在用户手机上的样子，先看清楚哪里空、哪里挤、哪里像随手套的模板，再动手。" : "")
    + (hint ? "\n用户对样子的要求，排在下面所有条之前：" + hint : "")
    + "\n一条一条过，不够好的就重做，不只是换个颜色：\n1. 像不像：不看字，能不能认出这是现实里的哪样东西。认不出就重新定它是什么，整页的底、边、按钮、列表都换成那样东西身上的零件。\n2. 主角：每一页最重要的那一样有没有占到最大最显眼，别的退后；大小、轻重、疏密拉开，不是一排排一样大的方块。\n3. 质感：材质、厚度、光从哪边来、影子落在哪，全页统一，用渐变和 SVG 画细。\n4. 字：标题、正文、小字分得开，对得齐，间距有松有紧。\n5. 动静：点下去、翻页、放进去、拿出来、等着写的时候，都有合它材质的动作，不拖沓。\n6. 边角：空的时候、只有一样的时候、东西很多的时候、名字很长的时候、弹出来的那几层，都跟主页面一样讲究。\n7. 图标是一套的，粗细一样，不用表情符号。\n"
    + "【不许动的】每个功能、每个按钮的作用、每一页都还在；脚本里存取东西的名字和结构、算数和判断、所有 qiu.* 调用和交给它们的要求，原样留着，用户已经存下的要照样读得出来；页面上的字不改意思，不添没有的功能。为了好看可以改 HTML 结构和样式，脚本里找元素的地方跟着改对。\n\n交出完整的一份 HTML，从 <!doctype html> 写到 </html>，不省略、不解释。";
  // 磨完少了什么：用过的能力、存东西的名字。少一样就不存——样子再好看，丢了功能或者读不出旧东西都不行
  function lostParts(a, b) {
    const own = t => { const s = new Set(); let m; const f = /\bqiu\.([a-zA-Z]+)\s*\(/g, k = /\b(?:qiu\.(?:save|load|remove)|localStorage\.(?:setItem|getItem|removeItem))\(\s*(["'`])([^"'`$]+)\1/g;
      while ((m = f.exec(t))) if (m[1] !== "toast") s.add("qiu." + m[1]); while ((m = k.exec(t))) s.add("「" + m[2] + "」"); return s; };
    const n = own(S(b)); return [...own(S(a))].filter(x => !n.has(x));
  }

  // ───────── 写断了接着写 ─────────
  // 接上来的那段常常把断口前几个字又写一遍，对上了就去掉。只有几种字符的（一串收尾标签、空格）是本来就长得一样，不算重复
  function joinCut(a, b) { b = S(b).replace(/^\s*```(?:html)?[ \t]*\n/i, ""); const max = Math.min(600, a.length, b.length); for (let n = max; n >= 12; n--) if (a.slice(-n) === b.slice(0, n) && new Set(b.slice(0, n)).size >= 12) return a + b.slice(n); return a + b; }
  const doneHtml = t => /<\/html>\s*(```\s*)?$/i.test(S(t));
  const donePatch = t => doneHtml(t) || /@@全部写完\s*(```\s*)?$/.test(S(t)) || /^@@完\s*(```\s*)?$/m.test(S(t).trim().split("\n").slice(-1)[0]);
  const MORE_MAX = 4;
  // ask(instruction, sofar, onText)；半路断线但已经写出一大截的，也从那一截接着写
  // from＝上回写到一半留下的，从那儿接；keep(取字的函数, 停了没有)＝边写边留，最后没写成也不白写
  async function writeAll(ask, instruction, isDone, update, from, keep) {
    let all = S(from), calls = 0, fell = 0; const hold = (f, end) => { if (keep) keep(f, end); }, stop = e => { hold(() => all, true); return e; };
    for (;;) {
      let live = "", got = ""; calls++;
      try { got = S(await ask(instruction, all, full => { live = S(full); update({ n: all.length + live.length, calls }); hold(() => all ? joinCut(all, live) : live); })); }
      catch (e) { if (live.length < 800 || fell++ >= 1 || (e && e.name === "AbortError")) { if (live) all = all ? joinCut(all, live) : live; throw stop(e); } got = live; }
      if (!got.trim()) throw stop(new Error("模型回了空的"));
      all = all ? joinCut(all, got) : got;
      if (isDone(all)) return { text: all, calls };
      // 一上来就没写代码（在说话、在拒绝），接着写也没有用
      //   开头没写 <!doctype>/<html>、直接从 <head>、<style>、<div> 写起的也算在写代码（她 2026-12-31 群友截图：年末的信造 app「写到一半断了（写出了 374 个字）」，
      //   原来这种当成「没在写代码」直接交出去，不接着写）
      if (!/<!doctype|<html|<head|<body|<style|<div|<script|<main|<section|@@原文/i.test(all)) return { text: all, calls };
      if (calls > MORE_MAX) throw stop(new Error("接着写了 " + MORE_MAX + " 次还没写完。把要求拆小一点，或者换一个写得长的模型"));
    }
  }

  // ───────── 分几步造 ─────────
  const PLAN_MAX = 8;
  const planInstruction = (spec, want) => spec + "\n\n【用户想要的 app】\n" + want + "\n\n这个 app 比较大，要分几块一块一块写。先不写代码，把它拆成 3 到 6 块，照写的先后排：第一块是整个页面的样子加上最核心的那个功能，写完就能用；后面每一块加上去以后都是一个能用的 app，不留半截。每块的份量差不多。\n"
    + "只交一个 JSON，不解释：{\"name\":\"app 名，最多 8 个字\",\"desc\":\"一句话说它是干什么的\",\"look\":\"它长得像现实里的什么东西，底、颜色、字体、按钮各是什么样，几句话，后面每一块都照这个来\",\"parts\":[{\"title\":\"这一块叫什么，几个字\",\"what\":\"这一块做哪些功能、用户怎么用、要存什么，两三句\"}]}";
  function readPlan(d) {
    const parts = (d && Array.isArray(d.parts) ? d.parts : []).map(p => ({ title: S(p && p.title).trim().slice(0, 30), what: S(p && p.what).trim().slice(0, 1200) })).filter(p => p.title || p.what).slice(0, PLAN_MAX);
    if (!parts.length) throw new Error("没列出步骤来，再点一次");
    return { name: S(d.name).trim().slice(0, 12), desc: S(d.desc).trim().slice(0, 120), look: S(d.look).trim().slice(0, 1200), parts };
  }
  function stepInstruction(spec, plan, k, cur) {
    const p = plan.parts[k], all = plan.parts.map((x, i) => (i + 1) + ". " + x.title + (i < k ? "（已经写好）" : i === k ? "（这一次写）" : "（以后写）") + "：" + x.what).join("\n");
    const head = spec + "\n\n【用户想要的 app】\n" + plan.want + "\n\n【名字】" + plan.name + "。" + plan.desc + "\n【样子】" + plan.look + "\n\n【分成这几块写】\n" + all;
    if (!cur) return head + "\n\n【这一次】写第 1 块「" + p.title + "」。整个页面的样子一次定好，存东西的结构要装得下后面几块；页面、样式、脚本按功能分段，每段开头用一行注释写明是什么，后面好往里加。还没写的那几块不放入口。照【好看】【动起来】那两段做到能拿出去给人看的程度。\n\n交出完整的一份 HTML，从 <!doctype html> 写到 </html>，不省略、不解释。";
    return head + "\n\n【现在这一份】\n" + cur + "\n\n【这一次】写第 " + (k + 1) + " 块「" + p.title + "」：" + p.what + "\n接到现在这一份里，入口放在用户找得到的地方，样子跟前面是一套；前面写好的功能照旧能用，已经存下的东西还读得出来。以后写的那几块先不放入口。\n\n" + PATCH_RULE;
  }

  g.MakerBuild = { polishInstruction, lostParts, PATCH_RULE, PLAN_MAX, parsePatch, applyPatch, syntaxBad, joinCut, doneHtml, donePatch, writeAll, planInstruction, readPlan, stepInstruction };
})(typeof window !== "undefined" ? window : globalThis);
