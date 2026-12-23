// 造物集的三个样板：不用模型的工具／选人写一篇／TA会回应。写法照说明书（maker.js 的 SPEC），别人会照着抄，所以要干净。
(function (g) {
  "use strict";
  const icon = d => '<script type="image/svg+xml" id="appicon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg><\/script>';
  const page = (title, desc, d, css, body, js) => '<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<title>' + title + '</title>\n<meta name="description" content="' + desc + '">\n' + icon(d) + '\n<style>\n' + css + '\n</style>\n</head>\n<body>\n' + body + '\n<script>\n' + js + '\n<\/script>\n</body>\n</html>';

  const split = page("分摊", "一起花的钱，算清楚谁该给谁多少", "M4 5h16v14l-3-2-2.5 2-2.5-2-2.5 2-2.5-2-3 2zM8 9h8M8 13h5",
`body { background: #eef1e6; color: #26301f; font-family: system-ui, sans-serif; padding: 18px 16px 40px; font-size: 16px; }
h2 { font-size: 17px; margin: 24px 0 8px; }
.line { display: flex; gap: 8px; margin-bottom: 8px; }
input, select { min-width: 0; flex: 1; height: 46px; padding: 0 10px; border: 1px solid #aab59b; border-radius: 6px; background: #fff; color: inherit; font-size: 16px; }
button { min-height: 46px; padding: 0 16px; border: 0; border-radius: 6px; background: #3f5b2c; color: #fff; }
button.quiet { background: none; color: #3f5b2c; padding: 0 8px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 48px; border-bottom: 1px solid #c8d0bb; overflow-wrap: anywhere; }
.none { color: #5f6b54; line-height: 1.7; }
#out .row { font-weight: 600; }`,
`<h2>有谁</h2>
<div class="line"><input id="who" maxlength="12" placeholder="名字"><button id="addWho">加上</button></div>
<div id="people"></div>
<h2>谁付了什么</h2>
<div class="line"><select id="payer" aria-label="谁付的"></select><input id="money" inputmode="decimal" placeholder="多少钱"></div>
<div class="line"><input id="what" maxlength="20" placeholder="买了什么"><button id="addPay">记上</button></div>
<div id="pays"></div>
<h2>算下来</h2>
<div id="out"></div>`,
`const $ = id => document.getElementById(id);
let data = { people: [], pays: [] };
const keep = () => { qiu.save("data", data); draw(); };
function row(text, onDel) {
  const r = document.createElement("div"); r.className = "row";
  const s = document.createElement("span"); s.textContent = text; r.append(s);
  if (onDel) { const b = document.createElement("button"); b.className = "quiet"; b.textContent = "去掉"; b.addEventListener("click", onDel); r.append(b); }
  return r;
}
function none(text) { const p = document.createElement("p"); p.className = "none"; p.textContent = text; return p; }
// 按分算，免得小数对不上；除不尽的那几分摊给前面几个人
function settle() {
  const n = data.people.length, own = data.people.map(() => 0);
  data.pays.forEach(p => { const i = data.people.indexOf(p.who); if (i < 0) return; own[i] += p.cents; const each = Math.floor(p.cents / n), rest = p.cents - each * n; own.forEach((v, k) => { own[k] -= each + (k < rest ? 1 : 0); }); });
  const out = [];
  for (;;) {
    const a = own.indexOf(Math.min(...own)), b = own.indexOf(Math.max(...own)), m = Math.min(-own[a], own[b]);
    if (!(m > 0)) return out;
    own[a] += m; own[b] -= m; out.push(data.people[a] + " 给 " + data.people[b] + " " + (m / 100).toFixed(2));
  }
}
function draw() {
  $("people").replaceChildren(...(data.people.length ? data.people.map(p => row(p, () => {
    if (data.pays.some(x => x.who === p)) return qiu.toast("先去掉 " + p + " 付的那几笔");
    data.people = data.people.filter(x => x !== p); keep();
  })) : [none("先把一起花钱的人加上")]));
  const was = $("payer").value;
  $("payer").replaceChildren(...data.people.map(p => { const o = document.createElement("option"); o.textContent = p; return o; }));
  if (data.people.includes(was)) $("payer").value = was;
  $("pays").replaceChildren(...data.pays.map((p, i) => row(p.who + " 付了 " + (p.cents / 100).toFixed(2) + (p.what ? "，" + p.what : ""), () => { data.pays.splice(i, 1); keep(); })));
  const list = data.people.length > 1 && data.pays.length ? settle() : null;
  $("out").replaceChildren(...(!list ? [none("加两个人以上，再记一笔，就能算了")] : list.length ? list.map(x => row(x)) : [none("正好，谁也不用给谁")]));
}
$("addWho").addEventListener("click", () => {
  const v = $("who").value.trim(); if (!v) return;
  if (data.people.includes(v)) return qiu.toast("已经有 " + v + " 了");
  data.people.push(v); $("who").value = ""; keep();
});
$("addPay").addEventListener("click", () => {
  const cents = Math.round(Number($("money").value) * 100);
  if (!data.people.length) return qiu.toast("先加人");
  if (!(cents > 0)) return qiu.toast("金额填个数字");
  data.pays.push({ who: $("payer").value, cents, what: $("what").value.trim() }); $("money").value = $("what").value = ""; keep();
});
qiu.load("data", data).then(d => { data = d; draw(); });`);

  const paper = page("假如日报", "选几个人，写一件没发生过的事，印成一张报纸", "M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2M7 9h7M7 12.5h7M7 16h4",
`body { background: #4a4e52; color: #1d1d1b; font-family: "Songti SC", "Noto Serif SC", serif; padding: 16px 14px 44px; font-size: 16px; }
textarea { width: 100%; padding: 12px; border: 0; border-radius: 2px; background: #fff; color: inherit; font-size: 16px; line-height: 1.6; resize: none; }
button { min-height: 46px; padding: 0 18px; border: 1px solid #fff; border-radius: 2px; background: none; color: #fff; }
button.go { background: #fff; color: #1d1d1b; font-weight: 700; }
button:disabled { opacity: .55; }
.bar { display: flex; gap: 10px; margin-top: 10px; }
.bar button { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#msg { color: #fff; line-height: 1.7; margin: 16px 2px; }
article { background: #f3f2ec; margin-top: 18px; padding: 16px 16px 22px; }
.mast { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 3px double #1d1d1b; padding-bottom: 8px; font-size: 13px; }
.mast b { font-size: 26px; }
h1 { font-size: 25px; line-height: 1.35; margin: 16px 0 8px; }
.lead { font-weight: 700; line-height: 1.7; border-bottom: 1px solid #1d1d1b; padding-bottom: 12px; }
.text p { line-height: 1.9; margin: 12px 0 0; text-align: justify; }
.box { border: 1px solid #1d1d1b; padding: 10px 12px; margin-top: 18px; line-height: 1.7; font-size: 15px; }`,
`<textarea id="what" rows="3" placeholder="假如发生了什么？"></textarea>
<div class="bar"><button id="who">选上报纸的人</button><button id="go" class="go">开印</button></div>
<p id="msg"></p>
<div id="papers"></div>`,
`const $ = id => document.getElementById(id);
let who = [], papers = [], busy = false;
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
function showWho() { $("who").textContent = who.length ? who.map(p => p.name).join("、") : "选上报纸的人"; }
function draw() {
  $("papers").replaceChildren(...papers.map((p, i) => {
    const a = el("article"), mast = el("div", "mast"); mast.append(el("b", "", "假如日报"), el("span", "", p.date)); a.append(mast, el("h1", "", p.title), el("div", "lead", p.lead));
    const text = el("div", "text"); (p.text || []).forEach(x => text.append(el("p", "", x))); a.append(text);
    if (p.side) a.append(el("div", "box", p.side));
    const bar = el("div", "bar"), c = el("button", "", "复制"), d = el("button", "", "撕掉"); [c, d].forEach(b => { b.style.color = b.style.borderColor = "#1d1d1b"; });
    c.addEventListener("click", () => qiu.copy([p.title, p.lead, ...(p.text || []), p.side].filter(Boolean).join("\\n\\n")));
    d.addEventListener("click", () => { papers.splice(i, 1); qiu.save("papers", papers); draw(); });
    bar.append(c, d); a.append(bar); return a;
  }));
  if (!busy) $("msg").textContent = papers.length ? "" : "选好人，写一件没发生过的事，点「开印」。";
}
function setBusy(on, text) { busy = on; $("go").disabled = on; $("go").textContent = on ? "在印…" : "开印"; $("msg").textContent = text || ""; }
// 印好的先放在「draft」里（中途退出也在），收进报纸堆以后再清掉
async function take(d) {
  if (!d) return;
  const now = await qiu.now();
  papers.unshift({ date: now.getMonth() + 1 + " 月 " + now.getDate() + " 日", title: d.title, lead: d.lead, text: [].concat(d.text || []), side: d.side });
  await qiu.save("papers", papers); await qiu.remove("draft"); draw();
}
$("who").addEventListener("click", async () => { const got = await qiu.pick({ max: 5, me: true, title: "谁上报纸" }); if (got.length) { who = got; qiu.save("who", who.map(p => p.id)); showWho(); } });
$("go").addEventListener("click", async () => {
  const what = $("what").value.trim();
  if (!who.length) return qiu.toast("先选上报纸的人");
  if (!what) return qiu.toast("写一句假如发生了什么");
  setBusy(true, "记者在写，要等一会儿");
  try {
    const d = await qiu.write({
      who: who.map(p => p.id), saveAs: "draft",
      ask: "写一张报纸的头版报道。假设这件事真的发生了：" + what + "。报道里的人就是给你资料的这几个人，他们会怎么做、怎么说，照各自的性格来。用报纸记者的口气，一本正经地写。正文四到六段，要有现场细节，也要引用当事人亲口说的话。",
      json: '{"title":"头版大标题","lead":"一两句导语","text":["正文，一段一项"],"side":"版面角落的一小块，跟这件事有关的声明、启事或者读者来信，一两句"}'
    });
    setBusy(false); await take(d); $("what").value = "";
  } catch (e) { setBusy(false, "没印出来：" + e.message + "。可以再点一次「开印」。"); }
});
(async () => {
  papers = await qiu.load("papers", []);
  const ids = await qiu.load("who", []); who = (await qiu.cast()).filter(p => ids.includes(p.id)); showWho();
  draw(); await take(await qiu.load("draft"));
  setBusy(true, "看看上次那张印好没有");
  try { const d = await qiu.wait("draft"); setBusy(false); draw(); await take(d); } catch (e) { setBusy(false, "上次那张没印出来：" + e.message); }
})();`);

  const note = page("门缝纸条", "往TA门缝里塞一张纸条，TA捡到会回一张", "M5 3h10l4 4v14H5zM15 3v4h4M8.5 12h7M8.5 16h4.5",
`body { min-height: 100vh; background: #6d4a3a; color: #2b2622; font-family: "Kaiti SC", KaiTi, serif; padding: 16px 16px 44px; font-size: 17px; }
button { min-height: 46px; padding: 0 16px; border: 1px solid #f0dfd2; border-radius: 3px; background: none; color: #fff; }
button.go { background: #f0dfd2; color: #3b241a; font-weight: 700; }
button:disabled { opacity: .55; }
.bar { display: flex; gap: 10px; align-items: center; }
.bar img { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; }
#name { flex: 1; min-width: 0; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
textarea { width: 100%; margin: 14px 0 10px; padding: 14px; border: 0; background: #fffbe8; color: inherit; font-size: 17px; line-height: 1.8; resize: none; }
#msg { color: #fff; line-height: 1.7; }
.slip { padding: 14px 16px; margin-top: 14px; line-height: 1.85; white-space: pre-wrap; overflow-wrap: anywhere; box-shadow: 0 3px 8px rgba(0,0,0,.25); }
.mine { background: #fffbe8; margin-right: 34px; }
.theirs { background: #dfe9ee; margin-left: 34px; }`,
`<div class="bar"><img id="face" alt="" hidden><div id="name">还没选门</div><button id="who">选谁的门</button></div>
<textarea id="text" rows="4" placeholder="写在纸条上"></textarea>
<button id="go" class="go">塞进门缝</button>
<p id="msg"></p>
<div id="slips"></div>`,
`const $ = id => document.getElementById(id);
let who = null, slips = [];
const box = () => "slips_" + who.id;   // 每个人的门各存各的
function draw() {
  $("name").textContent = who ? who.name + " 的门口" : "还没选门";
  $("face").hidden = !(who && who.avatar); if (who && who.avatar) $("face").src = who.avatar;
  $("slips").replaceChildren(...slips.slice().reverse().map(s => { const d = document.createElement("div"); d.className = "slip " + (s.mine ? "mine" : "theirs"); d.textContent = s.text; return d; }));
}
async function knock(p) { who = p; slips = await qiu.load(box(), []); await qiu.save("who", p.id); draw(); $("go").textContent = slips.length && slips[slips.length - 1].mine ? "再等TA回一次" : "塞进门缝"; }
$("who").addEventListener("click", async () => { const got = await qiu.pick({ max: 1, title: "选谁的门" }); if (got.length) knock(got[0]); });
$("go").addEventListener("click", async () => {
  if (!who) return qiu.toast("先选谁的门");
  const text = $("text").value.trim(), waiting = slips.length && slips[slips.length - 1].mine;
  if (!text && !waiting) return qiu.toast("纸条上还没写字");
  if (text) { slips.push({ mine: true, text }); await qiu.save(box(), slips); $("text").value = ""; draw(); }
  const p = who, list = slips;
  $("go").disabled = $("who").disabled = true; $("msg").textContent = "TA 捡起来了";
  try {
    const reply = await qiu.say({ who: p.id, ask: "有人往你门缝里塞了一张手写的纸条，你捡起来看了，在另一张纸条上写了回话，从门缝塞出去。只写纸条上的字，长短照你的性子。\\n你们之前来回的纸条：\\n" + (list.slice(-11, -1).map(s => (s.mine ? "对方：" : "你：") + s.text).join("\\n") || "还没有") + "\\n刚塞进来的这张：" + list[list.length - 1].text });
    list.push({ mine: false, text: reply }); await qiu.save("slips_" + p.id, list); $("msg").textContent = ""; $("go").textContent = "塞进门缝";
  } catch (e) { $("msg").textContent = "TA 没回成：" + e.message; $("go").textContent = "再等TA回一次"; }
  $("go").disabled = $("who").disabled = false; draw();
});
(async () => { const id = await qiu.load("who"), p = (await qiu.cast()).find(x => x.id === id); if (p) knock(p); else draw(); })();`);

  g.MakerSamples = [split, paper, note];
})(typeof window !== "undefined" ? window : globalThis);
