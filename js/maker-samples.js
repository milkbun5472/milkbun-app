// 造物集的样板，小的三个（大的那个在 maker-sample-inn.js）：不用模型的工具／选人写一篇／TA会回应。写法照说明书（maker.js 的 SPEC），别人会照着抄，所以要干净。
// 她 2026-12-24：「你的几个样板也好丑好简陋跟我们app别的地方都不是一个量级的」——每个都长成它本来那样东西：
//   分摊＝吧台上打出来的小票，假如日报＝印刷机里滚出来的一张报纸，门缝纸条＝一扇真的门。
(function (g) {
  "use strict";
  const icon = d => '<script type="image/svg+xml" id="appicon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg><\/script>';
  const page = (title, desc, d, top, css, body, js) => '<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<title>' + title + '</title>\n<meta name="description" content="' + desc + '">\n<meta name="theme-color" content="' + top + '">\n' + icon(d) + '\n<style>\n' + css + '\n@media (prefers-reduced-motion: reduce) { * { animation-duration: .01s !important; transition-duration: .01s !important; } }\n</style>\n</head>\n<body>\n' + body + '\n<script>\n' + js + '\n<\/script>\n</body>\n</html>';

  // ───────── 分摊 ─────────
  const split = page("分摊", "一起花的钱打成一张小票，谁该给谁算好", "M4 5h16v14l-3-2-2.5 2-2.5-2-2.5 2-2.5-2-3 2zM8 9h8M8 13h5", "#1c4742",
`:root { --tile: #21544f; --deep: #163d3a; --num: ui-monospace, Menlo, "Courier New", monospace; }
body { min-height: 100vh; color: #fff; font-family: "PingFang SC", system-ui, sans-serif; padding: 18px 0 50px; font-size: 15px;
  background: linear-gradient(#1c4742, transparent 200px), repeating-linear-gradient(0deg, transparent 0 58px, var(--deep) 58px 60px), repeating-linear-gradient(90deg, transparent 0 58px, var(--deep) 58px 60px), var(--tile); }
button { border: 0; background: none; color: inherit; padding: 0; }
input { border: 0; background: none; color: inherit; outline: none; }
/* 杯垫：一个人一块，点谁就是谁付的 */
.mats { display: flex; gap: 14px; overflow-x: auto; padding: 8px 18px 12px; scrollbar-width: none; }
.mat { flex: none; width: 60px; text-align: center; font-size: 12.5px; }
.disc { display: grid; place-items: center; width: 56px; height: 56px; margin: 0 auto 7px; border-radius: 50%; font: 600 21px "Songti SC", serif; color: #fff; background: var(--c);
  box-shadow: inset 0 0 0 4px rgba(255,255,255,.22), inset 0 0 0 5px rgba(0,0,0,.12), 0 3px 0 rgba(0,0,0,.28); transition: transform .18s, box-shadow .18s; }
.mat[aria-pressed=true] .disc { transform: translateY(-6px); box-shadow: inset 0 0 0 4px #fff, 0 9px 12px rgba(0,0,0,.35); }
.mat span:last-child { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mat.add .disc { background: none; box-shadow: inset 0 0 0 2px rgba(255,255,255,.6); font: 300 30px system-ui; }
#newbox { display: none; margin: 0 18px 8px; gap: 10px; align-items: center; }
#newbox.on { display: flex; }
#newbox input { flex: 1; min-width: 0; height: 46px; font-size: 17px; border-bottom: 1.5px solid #fff; }
#newbox button { min-height: 44px; padding: 0 14px; font-weight: 600; }
::placeholder { color: rgba(255,255,255,.62); }
.till { padding: 6px 18px 0; }
#money { width: 100%; height: 74px; font: 300 58px var(--num); letter-spacing: -3px; }
#what { width: 100%; height: 44px; font-size: 16px; border-bottom: 1px solid rgba(255,255,255,.45); }
.share { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; min-height: 58px; font-size: 13px; }
.dot { position: relative; width: 34px; height: 44px; display: grid; place-items: center; }
.dot i { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: var(--c); font: 600 14px "Songti SC", serif; box-shadow: inset 0 0 0 2px rgba(255,255,255,.35); }
.dot[aria-pressed=false] i { background: none; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.4); color: rgba(255,255,255,.55); }
#put { width: 100%; min-height: 52px; margin-top: 6px; border-radius: 8px; background: #f2c14e; color: #2b2208; font-size: 17px; font-weight: 700; box-shadow: 0 4px 0 #b98a22; }
#put:active { transform: translateY(3px); box-shadow: 0 1px 0 #b98a22; }
/* 小票从出纸口里出来 */
.slot { height: 14px; margin: 30px 14px 0; border-radius: 7px; background: #0d2422; box-shadow: inset 0 3px 5px #000, 0 1px 0 rgba(255,255,255,.18); }
.paper { position: relative; margin: -7px 26px 0; padding: 26px 18px 34px; background: linear-gradient(#cfd3d1, #fbfcfb 16px); color: #23292a; font-family: var(--num); font-size: 14px; filter: drop-shadow(0 8px 10px rgba(0,0,0,.3));
  clip-path: polygon(0 0, 100% 0, 100% calc(100% - 8px), 95% 100%, 90% calc(100% - 8px), 85% 100%, 80% calc(100% - 8px), 75% 100%, 70% calc(100% - 8px), 65% 100%, 60% calc(100% - 8px), 55% 100%, 50% calc(100% - 8px), 45% 100%, 40% calc(100% - 8px), 35% 100%, 30% calc(100% - 8px), 25% 100%, 20% calc(100% - 8px), 15% 100%, 10% calc(100% - 8px), 5% 100%, 0 calc(100% - 8px)); }
.paper.print { animation: print .5s steps(7); }
@keyframes print { from { transform: translateY(-34px); } }
.paper h1 { margin: 0; text-align: center; font: 600 24px "Songti SC", serif; letter-spacing: 12px; text-indent: 12px; }
.sub { text-align: center; font-size: 12px; color: #6a7473; margin-top: 4px; }
.cut { border-top: 1.5px dashed #9aa4a3; margin: 14px 0; }
.item { display: grid; grid-template-columns: 1fr auto 40px; align-items: center; min-height: 48px; }
.item b { font-weight: 600; overflow-wrap: anywhere; } .item small { display: block; color: #6a7473; font-size: 12px; margin-top: 2px; }
.item em { font-style: normal; font-size: 16px; } .item button { min-height: 44px; color: #6a7473; font-size: 20px; text-align: right; }
.sum { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; } .sum b { font-size: 30px; font-weight: 600; letter-spacing: -1px; }
.pay { display: flex; align-items: center; gap: 9px; min-height: 48px; color: #23292a; } .pay .disc { width: 34px; height: 34px; margin: 0; font-size: 14px; box-shadow: none; color: #fff; }
.pay svg { flex: 1; height: 12px; min-width: 20px; } .pay b { font-size: 18px; }
.names { font-size: 12px; color: #6a7473; margin: -4px 0 6px; }
.bars { height: 40px; margin: 20px 10px 4px; background: repeating-linear-gradient(90deg, #23292a 0 2px, transparent 2px 5px, #23292a 5px 6px, transparent 6px 8px, #23292a 8px 12px, transparent 12px 14px); }
.copy { width: 100%; min-height: 44px; text-decoration: underline; text-underline-offset: 4px; font-size: 13.5px; }
.even { width: max-content; margin: 10px auto; padding: 7px 16px; border: 3px solid #b8352b; border-radius: 6px; color: #b8352b; font: 700 20px "Songti SC", serif; letter-spacing: 4px; transform: rotate(-7deg); }
.none { text-align: center; color: #6a7473; line-height: 1.8; font-family: "PingFang SC", system-ui, sans-serif; }`,
`<div class="mats" id="mats"></div>
<div id="newbox"><input id="who" maxlength="8" placeholder="TA叫什么"><button id="addWho">坐下</button></div>
<div class="till">
<input id="money" inputmode="decimal" placeholder="0.00" aria-label="多少钱">
<input id="what" maxlength="16" placeholder="买了什么">
<div class="share" id="share"></div>
<button id="put">打上小票</button>
</div>
<div class="slot"></div>
<div class="paper" id="paper"></div>`,
`const $ = id => document.getElementById(id);
const COLORS = ["#c8553d", "#4f7cac", "#8a6bb1", "#d08c2e", "#3e8e5a", "#b84a7a", "#5b6c7d", "#8f6a45"];
let data = { people: [], pays: [] }, payer = "", share = [];
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
const color = p => COLORS[Math.max(0, data.people.indexOf(p)) % COLORS.length];
const yuan = c => (c / 100).toFixed(2);
const disc = p => { const d = el("span", "disc", p.slice(0, 1)); d.style.setProperty("--c", color(p)); return d; };
const keep = () => { qiu.save("data", data); draw(); };
function tap(node, on, fn) { node.setAttribute("aria-pressed", on); node.addEventListener("click", fn); return node; }
// 按分算，免得小数对不上；除不尽的那几分摊给前面几个人
function settle() {
  const own = Object.fromEntries(data.people.map(p => [p, 0]));
  data.pays.forEach(p => { const n = p.share.length, each = Math.floor(p.cents / n), rest = p.cents - each * n; own[p.who] += p.cents; p.share.forEach((x, k) => { own[x] -= each + (k < rest ? 1 : 0); }); });
  const out = [];
  for (;;) {
    const sorted = data.people.slice().sort((a, b) => own[a] - own[b]), a = sorted[0], b = sorted[sorted.length - 1], m = Math.min(-own[a], own[b]);
    if (!(m > 0)) return out;
    own[a] += m; own[b] -= m; out.push({ from: a, to: b, cents: m });
  }
}
function drawTop() {
  if (!data.people.includes(payer)) payer = data.people[0] || "";
  const add = el("button", "mat add"); add.append(el("span", "disc", "+"), el("span", "", "加人")); add.addEventListener("click", () => { $("newbox").classList.toggle("on"); if ($("newbox").classList.contains("on")) $("who").focus(); });
  $("mats").replaceChildren(...data.people.map(p => { const b = el("button", "mat"); b.append(disc(p), el("span", "", p === payer ? p + " 付" : p)); return tap(b, p === payer, () => { payer = p; drawTop(); }); }), add);
  $("newbox").classList.toggle("on", !data.people.length || $("newbox").classList.contains("on"));
  $("share").replaceChildren(...(data.people.length < 2 ? [el("span", "", "加两个人以上就能分")] : [el("span", "", "谁一起分"), ...data.people.map(p => { const b = el("button", "dot"), i = el("i", "", p.slice(0, 1)); b.style.setProperty("--c", color(p)); b.setAttribute("aria-label", p); b.append(i); return tap(b, share.includes(p), () => { share = share.includes(p) ? share.filter(x => x !== p) : share.concat(p); drawTop(); }); })]));
}
function drawPaper() {
  const box = $("paper"), all = data.pays.reduce((n, p) => n + p.cents, 0), parts = [el("h1", "", "分摊"), el("div", "sub", data.people.length ? data.people.length + " 位" : "还没有人入座"), el("div", "cut")];
  if (!data.pays.length) parts.push(el("div", "none", "点一块杯垫选谁付的，写上金额，小票就从这里打出来。"));
  data.pays.forEach((p, i) => {
    const r = el("div", "item"), l = el("div"), x = el("button", "", "×"); l.append(el("b", "", p.what || "没写买了什么"), el("small", "", p.who + " 付，" + (p.share.length === data.people.length ? "大家分" : p.share.join("、") + " 分")));
    x.setAttribute("aria-label", "划掉这一笔"); x.addEventListener("click", () => { data.pays.splice(i, 1); keep(); }); r.append(l, el("em", "", yuan(p.cents)), x); parts.push(r);
  });
  if (data.pays.length) {
    const sum = el("div", "sum"), list = settle(); sum.append(el("span", "", "一共"), el("b", "", yuan(all))); parts.push(el("div", "cut"), sum, el("div", "cut"));
    if (!list.length) parts.push(el("div", "even", "两清"));
    list.forEach(s => { const r = el("div", "pay"); r.append(disc(s.from)); r.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 100 12" preserveAspectRatio="none"><path d="M0 6H97M90 1l8 5-8 5" fill="none" stroke="#23292a" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>'); r.append(disc(s.to), el("b", "", yuan(s.cents))); parts.push(r, el("div", "names", s.from + " 给 " + s.to)); });
    const c = el("button", "copy", "抄一份发给大家"); c.addEventListener("click", () => qiu.copy(["一共 " + yuan(all), ...data.pays.map(p => (p.what || "一笔") + " " + yuan(p.cents) + "，" + p.who + " 付"), ...(list.length ? list.map(s => s.from + " 给 " + s.to + " " + yuan(s.cents)) : ["两清"])].join("\\n")));
    parts.push(el("div", "bars"), c);
  }
  box.replaceChildren(...parts);
}
function draw() { drawTop(); drawPaper(); }
function addWho() {
  const v = $("who").value.trim(); if (!v) return;
  if (data.people.includes(v)) return qiu.toast("已经有 " + v + " 了");
  data.people.push(v); share.push(v); $("who").value = ""; keep();
}
$("addWho").addEventListener("click", addWho);
$("who").addEventListener("keydown", e => { if (e.key === "Enter") addWho(); });
$("put").addEventListener("click", () => {
  const cents = Math.round(Number($("money").value) * 100);
  if (data.people.length < 2) return qiu.toast("先加两个人以上");
  if (!(cents > 0)) return qiu.toast("金额填个数字");
  if (!share.length) return qiu.toast("选一下谁一起分");
  data.pays.push({ who: payer, cents, what: $("what").value.trim(), share: data.people.filter(p => share.includes(p)) }); $("money").value = $("what").value = ""; $("newbox").classList.remove("on"); keep();
  $("paper").classList.remove("print"); void $("paper").offsetWidth; $("paper").classList.add("print");
});
qiu.load("data", data).then(d => { data = d; share = d.people.slice(); draw(); });`);

  // ───────── 假如日报 ─────────
  const paper = page("假如日报", "选几个人，写一件没发生过的事，印成一张报纸", "M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2M7 9h7M7 12.5h7M7 16h4", "#59626b",
`:root { --ink: #1b1a18; --song: "Songti SC", "Noto Serif SC", "Source Han Serif SC", serif; }
body { min-height: 100vh; color: var(--ink); font-family: var(--song); padding: 18px 14px 60px; font-size: 16px;
  background: linear-gradient(#59626b, transparent 520px), #2c3238; }
button { font-family: inherit; color: inherit; border: 0; background: none; }
/* 选题单：夹在板子上的一张 */
.slip { position: relative; padding: 30px 16px 16px; background: #fff; box-shadow: 0 10px 22px rgba(0,0,0,.35); }
.slip::before { content: ""; position: absolute; left: 50%; top: -9px; width: 92px; height: 26px; margin-left: -46px; border-radius: 5px 5px 3px 3px; background: linear-gradient(#dfe3e6, #8d969d 60%, #6e777e); box-shadow: 0 2px 3px rgba(0,0,0,.35); }
.slip label { display: block; font-size: 25px; font-weight: 900; margin-bottom: 4px; }
textarea { display: block; width: 100%; padding: 0; border: 0; outline: none; resize: none; font: 17px/36px var(--song); color: #2546a0; background: repeating-linear-gradient(transparent 0 35px, #c9d2de 35px 36px); }
.crew { display: flex; align-items: center; gap: 10px; margin-top: 14px; }
#who { flex: 1; min-width: 0; min-height: 54px; display: flex; align-items: center; gap: 8px; text-align: left; font-size: 15px; padding: 0; }
.heads { display: flex; flex: none; } .heads canvas { width: 42px; height: 42px; border: 1px solid var(--ink); background: #fff; margin-right: -9px; }
#who span:last-child { padding-left: 9px; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; text-decoration: underline; text-underline-offset: 4px; }
#go { flex: none; width: 76px; height: 76px; border-radius: 50%; background: radial-gradient(circle at 38% 30%, #e2574a, #b02a20 70%); color: #fff; font-size: 20px; font-weight: 900; letter-spacing: 2px; text-indent: 2px; box-shadow: 0 5px 0 #741a13, 0 9px 12px rgba(0,0,0,.35); }
#go:active { transform: translateY(4px); box-shadow: 0 1px 0 #741a13; } #go:disabled { filter: grayscale(.7); }
/* 滚筒 */
.press { position: relative; height: 52px; margin: 26px -14px 0; z-index: 2; background: linear-gradient(#14181b, #7f8a93 26%, #dfe5e9 38%, #59636b 70%, #14181b); box-shadow: 0 6px 12px rgba(0,0,0,.5); }
.press::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(90deg, rgba(0,0,0,.28) 0 2px, transparent 2px 26px); }
.busy .press::after { animation: roll .5s linear infinite; } @keyframes roll { to { background-position: 26px 0; } }
#msg { color: #fff; text-align: center; line-height: 1.7; padding: 18px 12px 0; font-size: 15px; } #msg:empty { display: none; }
/* 正在印的那张：一点一点往下滚 */
.blank { display: none; height: 190px; margin: 0 8px; padding: 22px 18px; overflow: hidden; background: #ecebe6; animation: feed 5s ease-in-out infinite alternate; transform-origin: top; }
.busy .blank { display: block; } @keyframes feed { from { height: 24px; } }
.blank i { display: block; height: 9px; margin-bottom: 11px; background: #c3c1ba; } .blank i:first-child { height: 26px; width: 72%; background: #8f8d87; }
article { position: relative; margin: 0 8px 20px; padding: 22px 16px 18px; background: linear-gradient(rgba(0,0,0,.09), transparent 1px) 0 50% / 100% 50% repeat-y, linear-gradient(100deg, #f1f0eb, #e4e2db); box-shadow: 0 12px 24px rgba(0,0,0,.4); }
article.fresh { animation: out 1.1s cubic-bezier(.2,.8,.3,1); } @keyframes out { from { transform: translateY(-60%); clip-path: inset(60% 0 0 0); } to { clip-path: inset(0); } }
.mast { text-align: center; border-bottom: 4px double var(--ink); padding-bottom: 7px; } .mast b { display: block; font-size: 42px; line-height: 1.1; font-weight: 900; letter-spacing: 6px; text-indent: 6px; }
.mast div { display: flex; justify-content: space-between; border-top: 1px solid var(--ink); margin-top: 8px; padding-top: 5px; font-size: 12px; }
h1 { font-size: 31px; line-height: 1.22; font-weight: 900; margin: 16px 0 10px; text-align: center; text-wrap: balance; }
.lead { font-size: 16px; font-weight: 700; line-height: 1.65; padding-bottom: 12px; border-bottom: 1px solid var(--ink); }
.pics { display: flex; gap: 8px; margin: 14px 0 4px; } .pics figure { flex: 1 1 0; min-width: 0; max-width: 168px; margin: 0 auto; } .pics canvas { display: block; width: 100%; border: 1px solid var(--ink); }
figcaption { font-size: 12px; text-align: center; padding-top: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.text { columns: 2; column-gap: 17px; column-rule: 1px solid #a5a299; margin-top: 10px; font-size: 14.5px; line-height: 1.72; text-align: justify; } .text p { margin: 0; text-indent: 2em; }
.text p:first-child { text-indent: 0; } .text p:first-child::first-letter { float: left; font-size: 50px; line-height: .98; font-weight: 900; padding-right: 6px; }
.box { margin-top: 16px; padding: 12px 13px; border: 2px solid var(--ink); outline: 1px solid var(--ink); outline-offset: -6px; font-size: 14px; line-height: 1.7; }
.bar { display: flex; justify-content: center; gap: 26px; margin-top: 8px; } .bar button { min-height: 44px; font-size: 14px; text-decoration: underline; text-underline-offset: 4px; }
.old { display: block; width: calc(100% - 16px); margin: 0 8px 8px; min-height: 58px; padding: 10px 16px; text-align: left; background: #dddbd3; border-bottom: 5px solid #b9b6ab; box-shadow: 0 5px 9px rgba(0,0,0,.3); } .old b { display: block; font-size: 17px; line-height: 1.35; } .old small { font-size: 12px; }`,
`<div class="slip"><label for="what">假如</label><textarea id="what" rows="3" placeholder="发生了什么"></textarea>
<div class="crew"><button id="who"></button><button id="go">开印</button></div></div>
<div class="press"></div>
<div class="blank"><i></i><i></i><i></i><i style="width:86%"></i><i></i><i style="width:60%"></i></div>
<p id="msg"></p>
<div id="papers"></div>`,
`const $ = id => document.getElementById(id);
let who = [], known = [], papers = [], open = 0, fresh = false, busy = false;
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
// 报纸上的照片：把头像印成一颗颗网点；没有头像的印名字头一个字
function halftone(p, size) {
  const out = document.createElement("canvas"), n = Math.round(size / 4), src = document.createElement("canvas"); out.width = out.height = size; src.width = src.height = n;
  const a = out.getContext("2d"), b = src.getContext("2d"); a.fillStyle = "#f4f3ee"; a.fillRect(0, 0, size, size);
  const print = () => { const px = b.getImageData(0, 0, n, n).data; a.fillStyle = "#1b1a18"; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, dark = 1 - (px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11) / 255; a.beginPath(); a.arc(x * 4 + 2 + (y % 2), y * 4 + 2, Math.sqrt(dark) * 2.7, 0, 7); a.fill(); } };
  if (p.avatar) { const im = new Image(); im.onload = () => { b.drawImage(im, 0, 0, n, n); print(); }; im.src = p.avatar; }
  else { b.fillStyle = "#b9b9b9"; b.fillRect(0, 0, n, n); b.fillStyle = "#111"; b.font = "900 " + n * .62 + "px serif"; b.textAlign = "center"; b.textBaseline = "middle"; b.fillText(p.name.slice(0, 1), n / 2, n * .54); print(); }
  return out;
}
function drawWho() {
  const heads = el("span", "heads"); who.slice(0, 4).forEach(p => heads.append(halftone(p, 96)));
  $("who").replaceChildren(heads, el("span", "", who.length ? who.map(p => p.name).join("、") : "选上报纸的人"));
}
function sheet(p, i) {
  const a = el("article", fresh ? "fresh" : ""), mast = el("div", "mast"), line = el("div"); line.append(el("span", "", p.date), el("span", "", "第 " + (papers.length - i) + " 号")); mast.append(el("b", "", "假如日报"), line); a.append(mast, el("h1", "", p.title), el("div", "lead", p.lead));
  const faces = (p.who || []).map(id => known.find(k => k.id === id)).filter(Boolean).slice(0, 3);
  if (faces.length) { const pics = el("div", "pics"); faces.forEach(f => { const fig = el("figure"); fig.append(halftone(f, 240), el("figcaption", "", f.name)); pics.append(fig); }); a.append(pics); }
  const text = el("div", "text"); p.text.forEach(x => text.append(el("p", "", x))); a.append(text);
  if (p.side) a.append(el("div", "box", p.side));
  const bar = el("div", "bar"), c = el("button", "", "复制"), d = el("button", "", "撕掉");
  c.addEventListener("click", () => qiu.copy([p.title, p.lead, ...p.text, p.side].filter(Boolean).join("\\n\\n")));
  d.addEventListener("click", () => { if (d.textContent === "撕掉") { d.textContent = "真的撕掉"; return; } papers.splice(i, 1); open = 0; qiu.save("papers", papers); draw(); });
  bar.append(c, d); a.append(bar); return a;
}
function draw() {
  $("papers").replaceChildren(...papers.map((p, i) => { if (i === open) return sheet(p, i); const b = el("button", "old"); b.append(el("b", "", p.title), el("small", "", p.date)); b.addEventListener("click", () => { open = i; draw(); }); return b; }));
  fresh = false;
}
function setBusy(on, text) { busy = on; document.body.classList.toggle("busy", on); $("go").disabled = on; $("go").textContent = on ? "在印" : "开印"; $("msg").textContent = text || ""; }
// 印好的先放在「draft」里（中途退出也在），收进报纸堆以后再清掉
async function take(d) {
  if (!d) return;
  const now = await qiu.now(), ids = await qiu.load("who", []);
  papers.unshift({ date: now.getMonth() + 1 + " 月 " + now.getDate() + " 日", who: ids, title: d.title, lead: d.lead, text: [].concat(d.text || []), side: d.side });
  open = 0; fresh = true; await qiu.save("papers", papers); await qiu.remove("draft"); draw();
}
$("who").addEventListener("click", async () => { const got = await qiu.pick({ max: 5, me: true, title: "谁上报纸" }); if (!got.length) return; who = got; known = await qiu.cast(); await qiu.save("who", who.map(p => p.id)); drawWho(); });
$("go").addEventListener("click", async () => {
  const what = $("what").value.trim();
  if (!what) return qiu.toast("写一句假如发生了什么");
  if (!who.length) return qiu.toast("先选上报纸的人");
  setBusy(true, "");
  try {
    const d = await qiu.write({
      who: who.map(p => p.id), saveAs: "draft",
      ask: "写一张报纸的头版报道。假设这件事真的发生了：" + what + "。报道里的人就是给你资料的这几个人，他们会怎么做、怎么说，照各自的性格来。用报纸记者的口气，一本正经地写。正文四到六段，要有现场细节，也要引用当事人亲口说的话。",
      json: '{"title":"头版大标题","lead":"一两句导语","text":["正文，一段一项"],"side":"版面角落的一小块，跟这件事有关的声明、启事或者读者来信，一两句"}'
    });
    setBusy(false); $("what").value = ""; await take(d);
  } catch (e) { setBusy(false, "没印出来：" + e.message + "。可以再点一次「开印」。"); }
});
(async () => {
  papers = await qiu.load("papers", []); known = await qiu.cast();
  const ids = await qiu.load("who", []); who = known.filter(p => ids.includes(p.id)); drawWho();
  draw(); await take(await qiu.load("draft"));
  let shown = false; const slow = setTimeout(() => { shown = true; setBusy(true, "上次那张还在印"); }, 200);
  try { const d = await qiu.wait("draft"); clearTimeout(slow); if (shown) setBusy(false); await take(d); } catch (e) { clearTimeout(slow); setBusy(false, "上次那张没印出来：" + e.message); }
})();`);

  // ───────── 门缝纸条 ─────────
  const note = page("门缝纸条", "往TA门缝里塞一张纸条，TA捡到会回一张", "M5 3h10l4 4v14H5zM15 3v4h4M8.5 12h7M8.5 16h4.5", "#352f2b",
`:root { --h: 24; --glow: #ffd68a; --kai: "Kaiti SC", STKaiti, KaiTi, serif; }
body { min-height: 100vh; color: #2b2622; font-family: "PingFang SC", system-ui, sans-serif; font-size: 16px; padding-bottom: 60px;
  background: repeating-linear-gradient(92deg, rgba(0,0,0,.16) 0 1px, transparent 1px 74px), linear-gradient(#5d4a3f, #3a2d27 60%); }
button { border: 0; background: none; color: inherit; font: inherit; }
/* 走廊和门 */
.hall { position: relative; height: 318px; overflow: hidden; background: linear-gradient(hsl(var(--h) 10% 19%), transparent 120px), linear-gradient(90deg, rgba(0,0,0,.42), transparent 30% 70%, rgba(0,0,0,.42)), hsl(var(--h) 12% 34%); }
.hall::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 22px; background: linear-gradient(#241a16, #4a3a31); }
.door { position: absolute; left: 50%; bottom: 29px; width: 214px; height: 330px; margin-left: -107px; background: linear-gradient(90deg, rgba(255,255,255,.1), transparent 12% 88%, rgba(0,0,0,.2)), hsl(var(--h) 25% 34%); box-shadow: 0 0 0 10px hsl(var(--h) 24% 24%), 0 0 0 12px rgba(0,0,0,.35); }
.panel { position: absolute; left: 26px; right: 26px; height: 116px; box-shadow: inset 3px 3px 5px rgba(0,0,0,.42), inset -2px -2px 3px rgba(255,255,255,.16); background: hsl(var(--h) 25% 31%); }
.panel.b { bottom: 24px; } .panel.a { bottom: 166px; }
.knob { position: absolute; right: 11px; bottom: 142px; width: 19px; height: 19px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff3cf, #c59a43 55%, #6d4e17); box-shadow: 0 3px 4px rgba(0,0,0,.5); }
#plate { position: absolute; left: 50%; bottom: 186px; transform: translateX(-50%); z-index: 2; max-width: 180px; min-width: 116px; min-height: 60px; padding: 8px 14px; display: flex; align-items: center; justify-content: center; gap: 10px; border-radius: 4px; background: linear-gradient(#f0dfae, #c7a257); color: #40300c; box-shadow: 0 3px 6px rgba(0,0,0,.45), inset 0 0 0 1px rgba(255,255,255,.5); }
#plate img { width: 42px; height: 42px; border-radius: 50%; object-fit: cover; flex: none; } #name { font: 600 18px "Songti SC", serif; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* 门缝漏出来的光，有人走过来会挡住 */
.gap { position: absolute; left: 50%; bottom: 20px; width: 214px; height: 9px; margin-left: -107px; background: var(--glow); box-shadow: 0 0 16px 3px var(--glow), 0 12px 34px 10px color-mix(in srgb, var(--glow) 40%, transparent); overflow: hidden; z-index: 1; }
.gap i { position: absolute; top: 0; width: 34px; height: 9px; background: #1c120d; opacity: 0; filter: blur(1.5px); left: 62px; } .gap i + i { left: 116px; }
.wait .gap i { animation: feet 2.6s ease-in-out infinite; } @keyframes feet { 0% { opacity: 0; transform: translateX(-70px); } 35%, 75% { opacity: .92; transform: none; } 100% { opacity: .92; transform: translateX(3px); } }
#fly { position: absolute; z-index: 3; left: 50%; bottom: -76px; width: 128px; height: 84px; margin-left: -64px; background: #fdf3b4; opacity: 0; clip-path: inset(0 0 0 0); }
#fly.in { animation: slip .8s ease-in forwards; } @keyframes slip { 0% { opacity: 1; transform: translateY(0) rotate(-5deg); clip-path: inset(0); } 45% { transform: translateY(-86px) rotate(0) scale(.94, .5); clip-path: inset(0); } 100% { opacity: 1; transform: translateY(-104px) scale(.94, .5); clip-path: inset(100% 0 0 0); } }
/* 手边这一张 */
.desk { padding: 20px 20px 4px; }
.mine, .theirs { position: relative; padding: 18px 20px 20px; font: 19px/1.75 var(--kai); white-space: pre-wrap; overflow-wrap: anywhere; box-shadow: 0 5px 10px rgba(0,0,0,.32); }
.mine { color: #274690; background: linear-gradient(170deg, transparent 60%, rgba(0,0,0,.05)), #fdf3b4; }
.theirs { color: #2e2a28; background: linear-gradient(#fff, #eef0f0); clip-path: polygon(0 5px, 6% 0, 14% 6px, 23% 1px, 34% 5px, 45% 0, 57% 6px, 69% 1px, 80% 6px, 91% 1px, 100% 5px, 100% 100%, 0 100%); }
textarea { display: block; width: 100%; min-height: 104px; border: 0; padding: 0; background: none; color: inherit; font: inherit; outline: none; resize: none; } ::placeholder { color: #857a3f; }
#go { display: block; min-height: 50px; margin: 12px 0 0 auto; padding: 0 22px; border-radius: 25px; background: var(--glow); color: #40280a; font-weight: 700; font-size: 16px; } #go:disabled { opacity: .5; }
#msg { color: #fff; line-height: 1.7; margin: 8px 0 0; font-size: 15px; } #msg:empty { display: none; }
#slips { padding: 14px 20px 0; } .slip { width: 84%; margin-bottom: 16px; } .slip.mine { margin-left: auto; transform: rotate(1.4deg); } .slip.theirs { transform: rotate(-1.2deg); } .slip:nth-child(3n) { rotate: .8deg; }
.slip.new { animation: come .9s cubic-bezier(.2,.8,.3,1); } @keyframes come { from { transform: translateY(-190px) scale(.8, .3); opacity: .2; } }`,
`<div class="hall" id="hall"><div class="door"><div class="panel a"></div><div class="panel b"></div><div class="knob"></div><button id="plate"><img id="face" alt="" hidden><span id="name">选谁的门</span></button></div><div class="gap"><i></i><i></i></div><div id="fly"></div></div>
<div class="desk"><div class="mine"><textarea id="text" placeholder="写在纸条上"></textarea></div><button id="go">塞进门缝</button><p id="msg"></p></div>
<div id="slips"></div>`,
`const $ = id => document.getElementById(id);
let who = null, slips = [], fresh = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waiting = () => !!slips.length && slips[slips.length - 1].mine;
function draw() {
  $("name").textContent = who ? who.name : "选谁的门";
  $("face").hidden = !(who && who.avatar); if (who && who.avatar) $("face").src = who.avatar;
  // 每个人的门颜色不一样：照 id 算，同一个人永远是同一扇
  const h = who ? [...who.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7) : 24;
  document.documentElement.style.setProperty("--h", h); document.querySelector("meta[name=theme-color]").content = "hsl(" + h + ", 10%, 19%)";
  $("slips").replaceChildren(...slips.slice().reverse().map((s, i) => { const d = document.createElement("div"); d.className = "slip " + (s.mine ? "mine" : "theirs") + (fresh && !i ? " new" : ""); d.textContent = s.text; return d; }));
  $("go").textContent = waiting() ? "再等TA回一次" : "塞进门缝"; fresh = false;
}
// 每个人的门各存各的
async function knock(p) { who = p; slips = await qiu.load("slips_" + p.id, []); await qiu.save("who", p.id); $("msg").textContent = ""; draw(); }
$("plate").addEventListener("click", async () => { if ($("go").disabled) return; const got = await qiu.pick({ max: 1, title: "选谁的门" }); if (got.length) knock(got[0]); });
$("text").addEventListener("input", () => { if (waiting()) $("go").textContent = $("text").value.trim() ? "塞进门缝" : "再等TA回一次"; });
$("go").addEventListener("click", async () => {
  if (!who) return qiu.toast("先点门牌，选谁的门");
  const text = $("text").value.trim(), p = who, list = slips;
  if (!text && !waiting()) return qiu.toast("纸条上还没写字");
  $("go").disabled = true; $("msg").textContent = "";
  if (text) {
    list.push({ mine: true, text }); await qiu.save("slips_" + p.id, list); $("text").value = "";
    window.scrollTo({ top: 0, behavior: "smooth" }); $("fly").className = "in"; await sleep(820); $("fly").className = ""; draw();
  }
  $("hall").classList.add("wait");
  try {
    const reply = await qiu.say({ who: p.id, ask: "有人往你门缝里塞了一张手写的纸条，你捡起来看了，在另一张纸条上写了回话，从门缝塞出去。只写纸条上的字，长短照你的性子。\\n你们之前来回的纸条：\\n" + (list.slice(-11, -1).map(s => (s.mine ? "对方：" : "你：") + s.text).join("\\n") || "还没有") + "\\n刚塞进来的这张：" + list[list.length - 1].text });
    list.push({ mine: false, text: reply }); await qiu.save("slips_" + p.id, list); fresh = true;
  } catch (e) { $("msg").textContent = "TA 没回成：" + e.message; }
  $("hall").classList.remove("wait"); $("go").disabled = false; draw();
});
(async () => {
  const hour = (await qiu.now()).getHours(); if (hour >= 7 && hour < 17) document.documentElement.style.setProperty("--glow", "#e8f1f6");
  const id = await qiu.load("who"), p = (await qiu.cast()).find(x => x.id === id); if (p) knock(p); else draw();
})();`);

  // 复杂的那个单放一个文件（maker-sample-inn.js），排第一个
  g.MakerSamples = [g.MakerSampleInn(page), split, paper, note];
})(typeof window !== "undefined" ? window : globalThis);
