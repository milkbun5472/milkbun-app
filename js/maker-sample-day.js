// 造物集的样板·手撕日历（她 2026-12-23「1-5做一下宝宝」）：把伸手的那几样都用上——贴手机里的照片、TA看着照片写一句、念出来、记提醒、看一眼今天的日子、摆到主屏上。
(function (g) {
  "use strict";
  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>手撕日历</title>
<meta name="description" content="一天一页，贴张照片，让TA在上面写一句">
<meta name="theme-color" content="#5f7a68">
<script type="image/svg+xml" id="appicon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5h14v11l-4 4H5zM19 16h-4v4M5 9h14M9 3v3M15 3v3"/></svg></script>
<style>
:root { --red: #c2372e; --ink: #25211d; --pencil: #2f4a78; --paper: #fbf8f0; }
body { min-height: 100vh; padding: 0 20px 40px; color: var(--ink); font-family: "PingFang SC", system-ui, sans-serif; font-size: 15px;
  background: radial-gradient(120% 60% at 50% 0, rgba(255,255,255,.16), transparent), repeating-linear-gradient(90deg, rgba(0,0,0,.035) 0 2px, transparent 2px 5px), #5f7a68; background-color: #5f7a68; }
button { border: 0; background: none; color: inherit; padding: 0; }
/* 钉子和挂绳 */
.nail { position: relative; height: 62px; }
.nail i { position: absolute; left: 50%; top: 14px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, #9b9b95 45%, #55564f); box-shadow: 0 5px 5px rgba(0,0,0,.35); z-index: 1; }
.nail svg { position: absolute; left: 0; top: 18px; width: 100%; height: 46px; }
/* 一沓日历：底下几层露个边 */
.cal { position: relative; filter: drop-shadow(0 14px 16px rgba(20,34,26,.38)); }
.cal::before, .cal::after { content: ""; position: absolute; left: 5px; right: 5px; bottom: -6px; height: 30px; background: #e8e2d3; }
.cal::after { left: 10px; right: 10px; bottom: -11px; background: #d8d1bf; z-index: -1; }
.bind { position: relative; z-index: 3; height: 34px; border-radius: 4px 4px 0 0; background: linear-gradient(#d94b40, var(--red) 55%, #9a2821); display: flex; align-items: center; justify-content: space-around; padding: 0 12%; }
.bind i { width: 26px; height: 7px; border-radius: 4px; background: linear-gradient(#f5f5f2, #8c8c86); box-shadow: 0 1px 2px rgba(0,0,0,.4); }
.page { position: relative; z-index: 2; min-height: 470px; padding: 14px 20px 22px; background: linear-gradient(rgba(0,0,0,.10), transparent 12px), var(--paper); transform-origin: 20% 0; }
.page.off { animation: tear .75s cubic-bezier(.5,.1,.8,.5) forwards; }
@keyframes tear { 18% { transform: rotate(3deg) translateY(6px); } 40% { transform: rotate(8deg) translateY(30px); } to { transform: rotate(34deg) translate(70px, 105vh); } }
.top { display: flex; justify-content: space-between; align-items: baseline; color: var(--red); font: 600 17px "Songti SC", serif; }
.num { margin: 2px 0 0; text-align: center; color: var(--red); font: 700 150px/1 "Songti SC", "Times New Roman", serif; letter-spacing: -8px; text-indent: -8px; }
.week { display: flex; align-items: center; gap: 12px; margin: 6px 0 14px; font: 600 18px "Songti SC", serif; white-space: nowrap; }
.week::before, .week::after { content: ""; flex: 1; border-top: 3px double var(--red); }
/* 写在格子里的今天 */
.today { min-height: 44px; padding: 2px 0 10px; font-size: 14.5px; line-height: 30px; background: repeating-linear-gradient(transparent 0 29px, #d9d2c0 29px 30px); }
.today div { display: flex; gap: 10px; } .today em { flex: none; width: 46px; font: 14px/30px ui-monospace, Menlo, monospace; color: var(--red); font-style: normal; }
.today button { width: 100%; text-align: left; color: #6d6454; min-height: 30px; line-height: 30px; font-size: 14.5px; }
/* 照片 */
.pic { position: relative; width: 78%; margin: 22px auto 8px; padding: 9px 9px 34px; background: #fff; transform: rotate(-2.2deg); box-shadow: 0 3px 8px rgba(0,0,0,.25); }
.pic.in { animation: stick .45s cubic-bezier(.2,1.4,.5,1); } @keyframes stick { from { transform: rotate(7deg) scale(1.25); opacity: 0; } }
.pic::before { content: ""; position: absolute; left: 50%; top: -12px; width: 82px; height: 24px; margin-left: -41px; background: rgba(226,196,120,.75); transform: rotate(2deg); }
.pic img { display: block; width: 100%; max-height: 300px; object-fit: cover; }
.pic button { position: absolute; right: 6px; bottom: 0; min-width: 60px; min-height: 34px; font-size: 12.5px; color: #7a7264; }
.hole { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; width: 78%; height: 150px; margin: 22px auto 8px; border: 2px dashed #c9bfa8; color: #6d6454; font-size: 14px; }
/* TA写的那句 */
.word { margin-top: 18px; color: var(--pencil); font: 21px/1.75 "Kaiti SC", "STKaiti", serif; overflow-wrap: anywhere; }
.word.in { animation: write 1.1s steps(24); } @keyframes write { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
.sign { display: flex; align-items: center; justify-content: flex-end; gap: 4px; margin: 2px 0 34px; color: var(--pencil); font: 16px "Kaiti SC", serif; }
.sign button { display: flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 8px; font: 14px "PingFang SC", sans-serif; }
.pen { height: 44px; margin-top: 18px; position: relative; border-bottom: 1px solid #d9d2c0; }
.pen i { position: absolute; left: 0; bottom: 3px; width: 6px; height: 40px; background: linear-gradient(var(--pencil) 80%, #e9cf9a 80% 93%, #222 93%); transform-origin: bottom; animation: pen 1.6s ease-in-out infinite alternate; }
@keyframes pen { from { left: 0; transform: rotate(18deg); } 50% { transform: rotate(28deg); } to { left: 94%; transform: rotate(16deg); } }
.err { margin-top: 14px; color: var(--red); font-size: 13.5px; line-height: 1.6; }
.ask { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 52px; margin-top: 18px; padding: 0 4px; border-top: 1px solid var(--pencil); border-bottom: 1px solid var(--pencil); color: var(--pencil); font-size: 15.5px; font-weight: 600; }
.ask img, .ask b { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; } .ask b { display: grid; place-items: center; background: var(--pencil); color: #fff; font-size: 14px; }
.swap { min-height: 44px; font-size: 13px; color: #6d6454; text-decoration: underline; text-underline-offset: 4px; }
/* 撕角 */
.corner { position: absolute; right: 0; bottom: 0; width: 74px; height: 74px; background: linear-gradient(135deg, transparent 50%, #d7cfbb 50%, #f1ebdc 62%, #e2dac7); font-size: 12px; color: var(--red); }
.corner span { position: absolute; right: 7px; bottom: 10px; }
/* 墙上的木托：三样小工具 */
.ledge { display: flex; margin: 34px -20px 0; padding: 0 14px; background: linear-gradient(#b98b57, #8d6237 78%, #5e3f20); box-shadow: 0 8px 12px rgba(0,0,0,.3); }
.ledge button { flex: 1; min-height: 58px; color: #fff; font-size: 14.5px; font-weight: 600; border-left: 1px solid rgba(0,0,0,.22); box-shadow: inset 1px 0 rgba(255,255,255,.16); } .ledge button:first-child { border: 0; box-shadow: none; }
.old { margin-top: 26px; color: #fff; font-size: 13.5px; } .old div { display: flex; gap: 12px; overflow-x: auto; padding: 12px 0 14px; }
.old button { flex: none; width: 62px; height: 74px; background: var(--paper); color: var(--red); font: 700 30px/1 "Songti SC", serif; box-shadow: 0 4px 6px rgba(0,0,0,.3); } .old small { display: block; margin-bottom: 5px; font: 11px "PingFang SC", sans-serif; }
.old button:nth-child(odd) { transform: rotate(-3deg); } .old button:nth-child(even) { transform: rotate(2deg); }
@media (prefers-reduced-motion: reduce) { * { animation-duration: .01s !important; } }
</style>
</head>
<body>
<div class="nail"><i></i><svg viewBox="0 0 350 46" preserveAspectRatio="none"><path d="M70 46 175 3 280 46" fill="none" stroke="#e9dfc6" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg></div>
<div class="cal"><div class="bind"><i></i><i></i><i></i></div><div class="page" id="page"></div></div>
<div class="ledge"><button id="note">记件事</button><button id="plan">写进日历</button><button id="hang">摆到主屏</button></div>
<div class="old" id="old" hidden>撕下来的<div></div></div>
<script>
(async () => {
  const $ = q => document.querySelector(q), pad = n => String(n).padStart(2, "0");
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, fn) => { const b = el("button", cls, text); b.addEventListener("click", fn); return b; };
  const keyOf = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const now = await qiu.now(), today = keyOf(now);
  let day = today, who = await qiu.load("who"), torn = await qiu.load("torn", []), page = await qiu.load("d:" + day, {}), life = null, busy = false, err = "", fresh = "", talking = false;
  const looking = await qiu.load("life", false), keep = () => qiu.save("d:" + day, page), dateOf = k => { const p = k.split("-"); return new Date(+p[0], p[1] - 1, +p[2]); };

  // 今天的天气和安排：只在今天这一页上有，看过的抄在页上，撕下来以后也还在
  async function look() {
    life = await qiu.life({ what: ["calendar", "weather"] });
    if (day !== today) return;
    page.sky = life.weather ? life.weather.text + " " + life.weather.low + "~" + life.weather.high + "°" : "";
    page.todo = (life.calendar || []).filter(x => x.date === today).slice(0, 6).map(x => ({ time: x.time, title: x.title }));
    page.looked = true; await keep(); await qiu.save("life", true); draw(); hang(true);
  }
  async function photo() {
    const got = await qiu.photo({ title: "贴哪张" }); if (!got.length) return;
    page.pic = got[0]; fresh = "pic"; draw(); await keep();
  }
  async function choose() {
    const got = await qiu.pick({ max: 1, title: "谁来写" }); if (!got.length) return false;
    who = got[0]; await qiu.save("who", who); draw(); return true;
  }
  async function write() {
    if (busy || (!who && !(await choose()))) return;
    busy = true; err = ""; draw(); const at = day, on = page;
    try {
      const word = await qiu.say({ who: who.id, images: on.pic ? [on.pic] : [], ask: "桌上有一本手撕日历，这一页是" + at + (on.sky ? "，" + on.sky : "") + "。" + (on.todo && on.todo.length ? "今天的安排：" + on.todo.map(x => x.time + x.title).join("、") + "。" : "") + (on.pic ? "页上贴了一张照片。" : "") + "轮到你拿笔在这一页上写一句留给对方，两句以内，只写要写在纸上的字。" });
      on.word = word; on.by = who; fresh = "word"; await qiu.save("d:" + at, on);
    } catch (e) { err = e.message; }
    busy = false; draw(); if (at === today && !err) hang(true);
  }
  async function read() {
    if (talking) { qiu.hush(); return; }
    talking = true; err = ""; draw();
    try { await qiu.speak({ who: page.by.id, text: page.word }); } catch (e) { err = e.message; }
    talking = false; draw();
  }
  async function tear() {
    qiu.hush(); $("#page").classList.add("off"); await new Promise(ok => setTimeout(ok, 700));
    torn = [day].concat(torn.filter(x => x !== day)).slice(0, 60); await qiu.save("torn", torn); await open(keyOf(new Date(dateOf(day).getTime() + 86400000 * 1.1)));
  }
  async function open(k) { qiu.hush(); day = k; page = await qiu.load("d:" + k, {}); err = ""; $("#page").classList.remove("off"); draw(); scrollTo({ top: 0, behavior: "smooth" }); }

  // 主屏上那一小块：日子和星期用记号写，每天自己会翻
  function hang(quiet) {
    const box = el("div"); box.appendChild(el("p", "", page.word && day === today ? page.word : ""));
    const html = '<style>.c{height:100%;display:flex;flex-direction:column;background:#fbf8f0;color:#c2372e;text-align:center;font-family:"Songti SC",serif}.b{height:15%;min-height:14px;background:linear-gradient(#d94b40,#9a2821)}.m{padding-top:5px;font-size:12px}.n{flex:1;display:grid;place-items:center;min-height:0;font:700 62px/1 "Songti SC",serif;letter-spacing:-2px}p{margin:0;padding:0 9px 8px;color:#2f4a78;font:13px/1.4 "Kaiti SC",serif;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}p:empty{display:none}</style><div class="c"><div class="b"></div><div class="m">{{month}}月 {{weekday}}</div><div class="n">{{day}}</div>' + box.innerHTML + "</div>";
    return qiu.widget({ html, size: "square", update: !!quiet });
  }

  function draw() {
    const p = $("#page"), d = dateOf(day); p.textContent = "";
    const top = el("div", "top"); top.append(el("span", "", d.getFullYear() + "年 " + (d.getMonth() + 1) + "月"), el("span", "", page.sky || "")); p.append(top, el("div", "num", d.getDate()), el("div", "week", "星期" + "日一二三四五六"[d.getDay()]));
    const box = el("div", "today"); p.append(box);
    if (page.todo && page.todo.length) page.todo.forEach(x => { const r = el("div"); r.append(el("em", "", x.time || "全天"), el("span", "", x.title)); box.append(r); });
    else if (day === today && !page.looked) box.append(btn("", "点这里，把今天的天气和安排抄上来", () => look()));
    else box.append(el("span", "", day === today ? "今天没有安排" : " "));
    if (page.pic) { const f = el("div", "pic" + (fresh === "pic" ? " in" : "")), i = el("img"); i.src = page.pic; i.alt = ""; f.append(i, btn("", "换一张", photo)); p.append(f); }
    else p.append(btn("hole", "贴一张今天拍的", photo));
    if (busy) { const w = el("div", "pen"); w.append(el("i")); p.append(w); }
    else if (page.word) {
      p.append(el("div", "word" + (fresh === "word" ? " in" : ""), page.word)); const s = el("div", "sign"); s.append(el("span", "", "—— " + (page.by ? page.by.name : "")), btn("", talking ? "停" : "念给我听", read), btn("", "重写", write)); p.append(s);
    } else {
      const b = btn("ask", "", write), t = who ? "让" + who.name + "在这页写一句" : "找个人在这页写一句"; if (who && who.avatar) { const i = el("img"); i.src = who.avatar; i.alt = ""; b.append(i); } else if (who) b.append(el("b", "", who.name[0])); b.append(el("span", "", t)); p.append(b);
      if (who) p.append(btn("swap", "换个人写", choose));
    }
    if (err) p.append(el("div", "err", err)); const c = btn("corner", "", tear); c.setAttribute("aria-label", "撕掉这一页"); c.append(el("span", "", "撕")); p.append(c); fresh = "";
    const old = $("#old"), row = old.querySelector("div"); row.textContent = ""; old.hidden = !torn.length && day === today;
    if (day !== today) { const b = btn("", "", () => open(today)); b.append(el("small", "", "回今天"), document.createTextNode(now.getDate())); row.append(b); }
    torn.filter(k => k !== day && k !== today).forEach(k => { const b = btn("", "", () => open(k)), x = dateOf(k); b.append(el("small", "", (x.getMonth() + 1) + "月"), document.createTextNode(x.getDate())); row.append(b); });
  }
  $("#note").addEventListener("click", () => qiu.remind({ title: "撕一页日历", date: today, time: "21:00", repeat: "daily", who: who ? [who.id] : [] }));
  $("#plan").addEventListener("click", async () => { if (await qiu.event({ title: "新的安排", date: day }) && day === today && page.looked) look(); });
  $("#hang").addEventListener("click", () => hang(false));
  draw(); if (looking && !page.looked) look();
})();
</script>
</body>
</html>`;
  const l = g.MakerSamples || []; g.MakerSamples = l.slice(0, 1).concat([html], l.slice(1));   // 小旅馆后面
})(typeof window !== "undefined" ? window : globalThis);
