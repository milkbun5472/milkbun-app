// 造物集的复杂样板（她 2026-12-24「其中一个样板要不要做一个很复杂的大概展示一下能做到什么程度」）：一栋剖开来看的小旅馆。
//   好几个页面、存很多东西、天气和昼夜、买家具、记账；说明书里的能力每一样都用到：
//   pick 请人入住，write 一次写完整栋楼的一夜，say 敲门说话，draw 画明信片，lore 按世界书来，send 转发，remember 记住，wait 关掉再开接着等。
(function (g) {
  "use strict";
  const CSS = String.raw`
:root { --wood: #3a2820; --wood2: #54392b; --brass: #c99a4b; --cream: #f5ead6; --ink: #2f2520; --sky1: #7fb0cf; --sky2: #dcebee; --hill: #5f8a86; --hill2: #3f6a69; --lit: 0;
  --song: "Songti SC", "Noto Serif SC", STSong, serif; --kai: "Kaiti SC", STKaiti, KaiTi, serif; }
html, body { height: 100%; }
body { background: var(--sky1); color: var(--ink); font: 15px/1.6 "PingFang SC", system-ui, sans-serif; display: flex; flex-direction: column; overflow: hidden; transition: background 1.2s; }
button { border: 0; background: none; color: inherit; padding: 0; } button:disabled { opacity: .5; }
input, textarea { border: 0; background: none; color: inherit; outline: none; padding: 0; font-size: 17px; }
[hidden] { display: none !important; }
main { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; position: relative; }
/* ── 外面：天、山、招牌 ── */
#out { min-height: 100%; position: relative; background: linear-gradient(var(--sky1), var(--sky2) 420px, var(--hill2) 640px); padding-bottom: 24px; overflow: hidden; }
#fx { position: absolute; inset: 0; width: 100%; height: 520px; pointer-events: none; }
#orb { position: absolute; right: 34px; top: 16px; width: 46px; height: 46px; border-radius: 50%; background: #fff3cf; box-shadow: 0 0 30px 8px rgba(255,240,200,.55); }
.night #orb { background: #f4f1df; box-shadow: inset -11px 5px 0 1px #c9c7b8, 0 0 34px 6px rgba(230,232,255,.35); }
.hills { position: absolute; left: 0; right: 0; top: 190px; width: 100%; height: 340px; }
.hud { position: relative; display: flex; justify-content: space-between; align-items: flex-start; padding: 10px 18px 0; color: #fff; text-shadow: 0 1px 5px rgba(0,0,0,.45); }
.hud b { display: block; font: 600 25px/1.2 var(--song); } .hud span { font-size: 13px; }
.coin { display: inline-flex; align-items: center; gap: 6px; font: 600 18px ui-monospace, Menlo, monospace !important; margin-right: 66px; }
.coin::before { content: ""; width: 15px; height: 15px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffe9a8, #cf9a35); box-shadow: 0 0 0 1.5px #9b6f22; }
/* ── 房子 ── */
.house { position: relative; margin: 6px 16px 0; }
.roof { display: block; width: calc(100% + 20px); margin-left: -10px; }
.smoke { position: absolute; left: 78.5%; top: -6px; width: 12px; height: 12px; border-radius: 50%; background: rgba(255,255,255,.7); animation: smoke 5s linear infinite; opacity: 0; } .smoke + .smoke { animation-delay: 1.7s; } .smoke + .smoke + .smoke { animation-delay: 3.4s; }
@keyframes smoke { 0% { transform: translate(0,14px) scale(.5); opacity: .75; } 100% { transform: translate(26px,-54px) scale(2.6); opacity: 0; } }
.attic { position: absolute; left: 27%; width: 46%; bottom: 7px; height: 82px; clip-path: polygon(50% 0, 100% 52%, 100% 100%, 0 100%, 0 52%); background: var(--wood); padding: 0; }
.attic svg { position: absolute; left: 4px; right: 4px; top: 4px; width: calc(100% - 8px); height: calc(100% - 8px); }
.sign { position: relative; z-index: 2; margin: -4px auto -2px; width: max-content; max-width: 84%; padding: 5px 24px 6px; background: linear-gradient(#7c5232, #653f25); color: #ffe9bd; font: 600 20px/1.4 var(--song); letter-spacing: 4px; text-indent: 4px; box-shadow: 0 3px 0 #3f2616, 0 6px 9px rgba(0,0,0,.35); border-radius: 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.floors { background: var(--wood); padding: 7px 7px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 7px; box-shadow: 0 0 0 3px #2a1c16, 0 14px 22px rgba(0,0,0,.35); }
.cell { position: relative; display: block; width: 100%; overflow: hidden; border-radius: 2px; background: #241914; } .cell svg, .attic svg { display: block; width: 100%; }
.cell:active, .attic:active { filter: brightness(1.12); }
.no { position: absolute; left: 5px; bottom: 4px; min-width: 32px; padding: 0 5px; font: 600 11.5px/18px ui-monospace, Menlo, monospace; text-align: center; color: #3b2706; background: linear-gradient(#e5bd72, #bf8c3b); border-radius: 2px; box-shadow: 0 1px 2px rgba(0,0,0,.5); }
.tagm { position: absolute; right: 5px; bottom: 4px; max-width: 62%; padding: 0 6px; font-size: 11.5px; line-height: 18px; color: #fff; background: rgba(28,18,12,.72); border-radius: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ground { height: 13px; margin: 0 -8px; background: linear-gradient(#8d8a7d, #6f6d62); border-radius: 2px; position: relative; }
.night .cell svg, .night .attic svg { filter: brightness(.86); }
/* 过夜：灯一盏一盏灭，剩一点月光 */
.sleeping .cell svg, .sleeping .attic svg { animation: off .9s forwards; animation-delay: var(--w, 0s); } @keyframes off { to { filter: brightness(.3) saturate(.55) hue-rotate(12deg); } }
.act { padding: 20px 20px 0; position: relative; }
.big { display: block; width: 100%; min-height: 54px; border-radius: 4px; background: linear-gradient(#e2b05a, #c78c34); color: #35220a; font: 700 18px var(--song); letter-spacing: 2px; box-shadow: 0 4px 0 #8a5d1c, 0 9px 14px rgba(0,0,0,.28); } .big:active { transform: translateY(3px); box-shadow: 0 1px 0 #8a5d1c; }
.plain { display: block; width: 100%; min-height: 44px; color: #fff; text-shadow: 0 1px 4px rgba(0,0,0,.6); font-size: 14px; text-decoration: underline; text-underline-offset: 4px; }
.tip { color: #fff; text-shadow: 0 1px 4px rgba(0,0,0,.65); font-size: 14px; text-align: center; margin: 0 0 10px; } .tip:empty { display: none; }
/* ── 底下三块钥匙牌 ── */
nav { flex: none; display: flex; background: #2b1d17; padding: 0 10px; } nav button { flex: 1; min-height: 54px; color: #cbb49a; font: 600 15px var(--song); letter-spacing: 2px; position: relative; }
nav button::before { content: ""; position: absolute; left: 50%; top: 0; width: 34px; height: 4px; margin-left: -17px; background: var(--brass); transform: scaleX(0); transition: transform .25s; } nav button[aria-selected=true] { color: #ffe2ac; } nav button[aria-selected=true]::before { transform: none; }
/* ── 盖上来的一页：房间、前台 ── */
.page { position: fixed; inset: 0; z-index: 5; background: var(--wood); overflow-y: auto; animation: open .36s cubic-bezier(.2,.8,.2,1); } @keyframes open { from { transform: scale(.5); opacity: 0; } }
.page > .view { position: relative; } .page > .view svg { display: block; width: 100%; }
.back { position: absolute; left: 12px; top: 12px; z-index: 2; min-width: 44px; min-height: 44px; padding: 0 14px; background: rgba(28,18,12,.72); color: #ffe9c8; border-radius: 3px; font-size: 15px; }
.paper { position: relative; margin: -8px 12px 26px; padding: 20px 18px 24px; background: var(--cream); box-shadow: 0 6px 16px rgba(0,0,0,.4); }
.paper h2 { margin: 0; font: 600 24px/1.35 var(--song); } .paper h3 { margin: 24px 0 8px; font: 600 17px var(--song); display: flex; justify-content: space-between; align-items: baseline; } .paper h3 small { font: 13px system-ui; color: #7d6a58; }
.sub { color: #75614f; font-size: 13.5px; }
.stay { height: 8px; margin: 12px 0 4px; background: #dccbb0; } .stay i { display: block; height: 100%; background: #a8482f; transition: width .5s; }
.shop { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; } .shop button { min-height: 84px; padding: 6px 2px; background: #ece0c8; font-size: 12.5px; line-height: 1.35; color: #4b3a2d; } .shop button.has { background: #d9c6a2; box-shadow: inset 0 0 0 1.5px #a07c42; } .shop svg { display: block; width: 44px; height: 38px; margin: 0 auto 3px; }
.walls { display: flex; gap: 8px; } .walls button { flex: 1; height: 44px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.18); } .walls button[aria-pressed=true] { box-shadow: inset 0 0 0 3px var(--ink), inset 0 0 0 5px #fff; }
.talk p { margin: 0 0 10px; max-width: 86%; width: fit-content; padding: 8px 13px; background: #fff; font: 17px/1.65 var(--kai); white-space: pre-wrap; overflow-wrap: anywhere; } .talk p.me { margin-left: auto; background: #dfcfae; }
.dots { display: inline-flex; gap: 5px; padding: 9px 2px; } .dots i { width: 7px; height: 7px; border-radius: 50%; background: #8d7460; animation: dot 1.1s infinite; } .dots i:nth-child(2) { animation-delay: .16s; } .dots i:nth-child(3) { animation-delay: .32s; } @keyframes dot { 40% { transform: translateY(-5px); } 80% { transform: none; } }
.say { display: flex; gap: 10px; align-items: flex-end; margin-top: 12px; border-bottom: 1.5px solid #8d7460; } .say textarea { flex: 1; min-width: 0; resize: none; height: 44px; line-height: 26px; padding: 9px 0; }
.btn { min-height: 44px; padding: 0 16px; background: #5b3b28; color: #ffeccb; border-radius: 3px; font-size: 15px; } .line { background: none; color: #7c3a22; box-shadow: inset 0 0 0 1.5px #a8755a; }
.row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-top: 16px; } .step { display: flex; align-items: center; } .step button { width: 44px; height: 44px; font-size: 24px; background: #e4d5b8; } .step b { min-width: 66px; text-align: center; font: 600 17px var(--song); }
label { display: block; margin-top: 18px; color: #75614f; font-size: 13.5px; } label input { display: block; width: 100%; height: 44px; border-bottom: 1.5px solid #8d7460; color: var(--ink); font: 21px var(--song); }
::placeholder { color: #8a7867; }
.err { color: #a02f1c; margin: 10px 0 0; } .err:empty { display: none; }
/* ── 留言簿 ── */
#bookp { min-height: 100%; background: #6d2f2a; padding: 16px 12px 30px; } .cover { text-align: center; color: #f0d9a6; font: 600 24px var(--song); letter-spacing: 8px; text-indent: 8px; padding: 6px 0 16px; }
.leaf { position: relative; margin: 0 0 14px; padding: 16px 18px 12px 38px; background: linear-gradient(90deg, transparent 27px, #d8a5a0 27px 28px, transparent 28px), #fbf5e6; box-shadow: 0 4px 9px rgba(0,0,0,.35); }
.leaf::before { content: ""; position: absolute; left: 9px; top: 18px; bottom: 18px; width: 9px; background: radial-gradient(circle, #6d2f2a 4px, transparent 4.6px) 0 0 / 9px 32px repeat-y; }
.head { display: flex; gap: 10px; align-items: center; } .av { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; flex: none; background: #b98d62; color: #fff; display: grid; place-items: center; font: 600 17px var(--song); } .head b { display: block; font: 600 17px/1.35 var(--song); } .head span { font-size: 12.5px; color: #75614f; }
.leaf .txt { margin: 10px 0 0; font-size: 15.5px; line-height: 1.8; white-space: pre-wrap; overflow-wrap: anywhere; } .leaf .bye { margin: 12px 0 0; padding-top: 10px; border-top: 1px dashed #cbb491; font: 18.5px/1.75 var(--kai); color: #2c4a7c; white-space: pre-wrap; overflow-wrap: anywhere; }
.mood { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #75614f; margin-top: 10px; } .mood u { flex: 1; height: 5px; background: #e3d6bc; text-decoration: none; } .mood u i { display: block; height: 100%; background: #6f9a6a; }
.card { margin: 14px 0 2px; padding: 9px; background: #fff; box-shadow: 0 3px 8px rgba(0,0,0,.28); transform: rotate(-1.2deg); position: relative; } .card img { display: block; width: 100%; } .card::after { content: attr(data-day); position: absolute; right: 16px; top: 16px; width: 54px; height: 54px; border-radius: 50%; border: 2px solid rgba(160,47,28,.75); outline: 1px solid rgba(160,47,28,.6); outline-offset: -6px; color: rgba(160,47,28,.9); font: 600 11.5px/52px system-ui; text-align: center; transform: rotate(-14deg); }
.acts { display: flex; margin: 10px 0 0 -4px; gap: 2px; flex-wrap: wrap; } .acts button { min-height: 44px; padding: 0 8px; color: #8b3322; font-size: 14px; text-decoration: underline; text-underline-offset: 4px; }
.none { color: #f0d9a6; text-align: center; padding: 60px 30px; line-height: 1.9; }
/* ── 账本 ── */
#cashp { min-height: 100%; background: #e8ecdf; padding: 18px 18px 34px; background-image: repeating-linear-gradient(transparent 0 35px, #c3cfb9 35px 36px); } #cashp h2 { margin: 0; font: 600 24px/36px var(--song); } .sum { font: 300 46px/72px ui-monospace, Menlo, monospace; letter-spacing: -2px; }
#cashp svg { display: block; width: 100%; height: 108px; } .led { font: 14.5px/36px ui-monospace, Menlo, monospace; } .led div { display: grid; grid-template-columns: 52px 1fr auto; gap: 8px; } .led div span:nth-child(2) { font-family: var(--song); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .in { color: #2d6a42; } .outc { color: #a02f1c; }
/* ── 早上 ── */
.morn { background: linear-gradient(#f3b88a, #f8dcb4 240px, #f5ead6 520px); } .morn .top { padding: 34px 22px 14px; color: #55301d; } .morn .top b { display: block; font: 600 32px/1.3 var(--song); } .slip { margin: 0 16px 14px; padding: 16px 18px; background: #fffaf0; box-shadow: 0 4px 10px rgba(120,70,30,.25); animation: up .6s backwards; animation-delay: var(--w); } @keyframes up { from { transform: translateY(40px); opacity: 0; } } .slip p { margin: 8px 0 0; line-height: 1.8; white-space: pre-wrap; overflow-wrap: anywhere; } .slip .get { color: #2d6a42; font: 600 14px ui-monospace, Menlo, monospace; margin-left: auto; }
.first { background: linear-gradient(#45617a, #a9b6ae 60%, #54705f); display: flex; flex-direction: column; justify-content: center; } .board { margin: 20px 24px; padding: 30px 24px 26px; background: linear-gradient(#7c5232, #603a22); color: #ffe9bd; box-shadow: 0 5px 0 #3f2616, 0 18px 30px rgba(0,0,0,.4); border-radius: 4px; position: relative; } .board::before, .board::after { content: ""; position: absolute; bottom: 100%; width: 2px; height: 60vh; background: #2c2019; left: 26px; } .board::after { left: auto; right: 26px; } .board h1 { margin: 0 0 4px; font: 600 28px var(--song); } .board label { color: #e8c997; } .board label input { color: #fff5df; border-color: #c99a4b; } .board ::placeholder { color: #cfae84; } .board .btn { background: none; color: #ffe2ac; box-shadow: inset 0 0 0 1.5px #c99a4b; margin-top: 18px; }
`;
  const BODY = `<main id="main">
<section id="out"><canvas id="fx"></canvas><div id="orb"></div>
<svg class="hills" viewBox="0 0 390 340" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--hill)" d="M0 90C40 40 80 60 120 88S200 20 250 60S340 96 390 50V340H0Z"/><path fill="var(--hill2)" d="M0 160C60 110 110 150 170 142S290 100 390 150V340H0Z"/></svg>
<div class="hud"><div><b id="day"></b><span id="sky"></span></div><span class="coin" id="coins"></span></div>
<div class="house"><div style="position:relative"><i class="smoke"></i><i class="smoke"></i><i class="smoke"></i>
<svg class="roof" viewBox="0 0 380 118" aria-hidden="true"><path fill="#6b4632" d="M286 8h30v54h-30z"/><path fill="#4b2f21" d="M282 4h38v9h-38z"/><path fill="#a14b38" d="M190 6L376 112H4Z"/><path fill="none" stroke="#7f3527" stroke-width="2.4" d="M152 28h76M124 44h132M96 60h188M68 76h244M40 92h300M18 104h344"/><path fill="#5a2a20" d="M0 110h380v8H0z"/></svg><button class="attic" data-no="401"></button></div>
<div class="sign" id="sign"></div><div class="floors" id="floors"></div><div class="ground"></div></div>
<div class="act"><p class="tip" id="tip"></p><button class="big" id="sleep"></button><button class="plain" id="skip">不写故事，直接到明天（不花调用）</button></div></section>
<section id="bookp" hidden></section><section id="cashp" hidden></section></main>
<nav id="nav"><button data-tab="out">旅馆</button><button data-tab="bookp">留言簿</button><button data-tab="cashp">账本</button></nav>
<div id="over"></div>`;
  const JS = String.raw`
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
const btn = (cls, text, fn) => { const b = el("button", cls, text); b.addEventListener("click", fn); return b; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const num = (v, lo, hi, d) => { const n = Math.round(Number(v)); return n >= lo && n <= hi ? n : n > hi ? hi : n < lo ? lo : d; };

/* ───── 旅馆里有什么 ───── */
const NOS = [101, 201, 202, 301, 302, 401], PRICE = { 101: 0, 201: 0, 202: 120, 301: 200, 302: 260, 401: 360 };
const WALLS = [["#8fa9a0", "#7b968d", "#56433a", "#b0523c"], ["#d8b98a", "#c9a673", "#6a4a33", "#3f6a75"], ["#6f7f9c", "#62718e", "#43342d", "#d2a347"], ["#c98f86", "#ba7e75", "#5b3f35", "#567a5b"], ["#e2dccb", "#d3cbb6", "#7a5a42", "#7a4a6b"], ["#4f6b5b", "#456051", "#3b2c25", "#c46a3d"]];
const ITEMS = { lamp: ["台灯", 40], frame: ["挂画", 50], plant: ["绿植", 50], rug: ["地毯", 60], string: ["串灯", 70], radio: ["收音机", 90], tub: ["浴缸", 180], cat: ["猫", 260] };
const SKIES = ["晴", "多云", "雨", "晴", "雾", "风大", "雨", "晴", "雪", "多云"];
let s = null, people = new Map(), me = { name: "", avatar: "" }, tab = "out", busy = false, hour = 12;
const fresh = () => ({ name: "", place: "", lore: [], day: 1, coins: 160, rooms: NOS.map((no, i) => ({ no, open: !PRICE[no], paper: i % WALLS.length, items: no === 101 ? ["lamp"] : [], guest: "", left: 0, stayed: 0, mood: 60, talk: [] })), book: [], cash: [], hall: "" });
const keep = () => qiu.save("inn", s);
const roomOf = no => s.rooms.find(r => r.no === no);
const guest = r => r.guest ? people.get(r.guest) || { id: r.guest, name: "客人", avatar: "" } : null;
const weather = (d = s.day) => SKIES[(d * 7 + s.name.length) % SKIES.length];
const rate = r => 30 + r.items.reduce((n, k) => n + Math.round(ITEMS[k][1] / 9), 0);
function money(n, why) { s.coins += n; s.cash.push({ day: s.day, n, why }); if (s.cash.length > 300) s.cash.shift(); }
function ding() { try { const A = new (window.AudioContext || window.webkitAudioContext)(), t = A.currentTime; [1760, 2637].forEach((f, i) => { const o = A.createOscillator(), v = A.createGain(); o.frequency.value = f; v.gain.setValueAtTime(.09 / (i + 1), t); v.gain.exponentialRampToValueAtTime(.0001, t + 1.1); o.connect(v).connect(A.destination); o.start(t); o.stop(t + 1.1); }); setTimeout(() => A.close(), 1500); } catch (e) {} }

/* ───── 画一间房：同一份，楼上小的和点进去大的都用它 ───── */
const ART = {
  lamp: '<path fill="#6a4a33" d="M78 86h20v16h-20z"/><path fill="#4d3526" d="M78 86h20v3h-20z"/><path stroke="#7a5b33" stroke-width="2" d="M88 86v-9"/><path fill="#ffe3a0" d="M80 77l4-11h8l4 11z"/>',
  frame: '<path fill="#6f4a2a" d="M34 14h32v24H34z"/><path fill="#e9dfc6" d="M37 17h26v18H37z"/><path fill="#7d9fa8" d="M37 17h26v9H37z"/><path fill="#55795c" d="M37 35v-6l8-6 7 6 5-4 6 5v5z"/><circle cx="57" cy="21.500" r="2.200" fill="#f3c65b"/>',
  plant: '<path fill="#a9583a" d="M178 92h16l-2.500 14h-11z"/><g fill="none" stroke="#3f7a4c" stroke-width="3.400" stroke-linecap="round"><path d="M186 92c0-12-1-20-9-27M186 90c1-13 4-19 9-23M186 91c-3-9-9-13-14-13M186 92v-31"/></g>',
  rug: '<ellipse cx="116" cy="111" rx="46" ry="8.500" fill="#a8482f"/><ellipse cx="116" cy="111" rx="37" ry="6" fill="none" stroke="#f0cf90" stroke-width="1.600"/><ellipse cx="116" cy="111" rx="20" ry="3" fill="#d9a35c"/>',
  string: '<path fill="none" stroke="#3b2c25" stroke-width="1" d="M0 5q25 13 50 1q25 13 50 1q25 13 50 0q25 12 50-2"/><g class="bulbs" fill="#ffd977"><circle cx="13" cy="10" r="2.600"/><circle cx="37" cy="11" r="2.600"/><circle cx="62" cy="11" r="2.600"/><circle cx="87" cy="11" r="2.600"/><circle cx="112" cy="12" r="2.600"/><circle cx="138" cy="11" r="2.600"/><circle cx="163" cy="10" r="2.600"/><circle cx="187" cy="9" r="2.600"/></g>',
  radio: '<path fill="#5a3b28" d="M74 47h38v3H74z"/><path fill="#a8623c" d="M79 32h27v15H79z"/><circle cx="87" cy="40" r="4.500" fill="#3c2519"/><path stroke="#f0d6a0" stroke-width="1.500" d="M95 37h8M95 41h8"/><path stroke="#3c2519" stroke-width="1.200" d="M103 32l7-10"/>',
  tub: '<path fill="#f3f1ea" d="M124 80h50v7c0 9-5 14-13 14h-24c-8 0-13-5-13-14z"/><path fill="#cfe3e4" d="M126 80h46v3h-46z"/><path stroke="#b9862f" stroke-width="2.200" fill="none" d="M168 80v-9h-6"/><path fill="#b9862f" d="M133 100h4v5h-4zM161 100h4v5h-4z"/><g fill="#fff"><circle cx="136" cy="78" r="3.600"/><circle cx="142" cy="76.500" r="4.400"/><circle cx="149" cy="78" r="3.400"/></g>',
  cat: '<g fill="#3a3231"><path d="M96 111c0-9 5-14 12-14s12 5 12 14z"/><circle cx="101" cy="98" r="6.500"/><path d="M95.500 96l.5-8 5 4zM106.500 96l-.5-8-5 4z"/><path d="M118 108c9 2 11-3 8-8" fill="none" stroke="#3a3231" stroke-width="3.200" stroke-linecap="round"/></g><circle cx="98.800" cy="97.500" r="1" fill="#f3c65b"/><circle cx="103.400" cy="97.500" r="1" fill="#f3c65b"/>'
};
let uid = 0;
function roomArt(r) {
  const w = WALLS[r.paper] || WALLS[0], g = !!r.guest, id = "k" + (++uid), night = hour < 6 || hour >= 18, has = k => r.items.includes(k) ? ART[k] : "";
  const pat = [0, 1, 2, 3, 4, 5].map(i => '<path d="M' + (i * 36 + 9) + ' 0v90" stroke="' + w[1] + '" stroke-width="' + (r.paper % 2 ? 14 : 4) + '"/>').join("");
  const head = '<svg viewBox="0 0 200 118" preserveAspectRatio="xMidYMax slice" aria-hidden="true">';
  if (!r.open) return head + '<path fill="#33261f" d="M0 0h200v118H0z"/><g fill="#6b4c37" stroke="#2a1d17" stroke-width="1.500"><path d="M-6 24l212-10v19L-6 43zM-6 60l212 9v19L-6 79zM36-4h17l64 126H98z"/></g><g fill="#2a1d17"><circle cx="14" cy="33" r="2"/><circle cx="186" cy="24" r="2"/><circle cx="14" cy="70" r="2"/><circle cx="186" cy="78" r="2"/></g></svg>';
  return head + '<defs><radialGradient id="' + id + 'g" cx=".42" cy=".5" r=".75"><stop offset="0" stop-color="#ffd98a" stop-opacity=".5"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient><clipPath id="' + id + 'c"><circle cx="38" cy="64" r="13.500"/></clipPath></defs>'
    + '<path fill="' + w[0] + '" d="M0 0h200v92H0z"/>' + pat + '<path fill="#f0e3c8" d="M0 86h200v4H0z"/><path fill="' + w[2] + '" d="M0 90h200v28H0z"/><path stroke="rgba(0,0,0,.18)" stroke-width="1.200" d="M0 99h200M0 109h200"/>'
    + '<path fill="#6b4a34" d="M124 16h50v48h-50z"/><path fill="' + (night ? "#26365a" : "#bfe0e8") + '" d="M128 20h42v40h-42z"/>' + (night ? '<path fill="#f4f1df" d="M158 27a6 6 0 100 11 7.500 7.500 0 010-11z"/>' : '<path fill="#8fb79a" d="M128 60v-12q12-9 22-2t20-3v17z"/>') + '<path stroke="#6b4a34" stroke-width="2.400" d="M149 20v40M128 40h42"/><path fill="' + w[3] + '" d="M120 13h58v4h-58zM121 17h11q1 26-7 50h-4zM177 17h-11q-1 26 7 50h4z"/>'
    + has("string") + has("frame") + has("radio") + has("rug") + has("tub") + has("plant") + has("lamp")
    + '<path fill="#5b3a26" d="M6 56h7v48H6zM70 82h6v22h-6z"/><path fill="#f6efe0" d="M12 80h60v13H12z"/><path fill="#fff" d="M14 71h22q4 0 4 5v6H14z"/>'
    + (g ? '<circle cx="38" cy="64" r="15" fill="#fff8ea"/><circle cx="38" cy="64" r="13.500" fill="#b98d62"/><image class="face" x="24.500" y="50.500" width="27" height="27" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + id + 'c)"/><text class="ini" x="38" y="70" text-anchor="middle" font-size="16" fill="#fff" font-family="Songti SC,serif"></text>' : "")
    + '<path fill="' + w[3] + '" d="' + (g ? "M27 84q4-9 14-8h30q5 0 5 6v18H20q0-10 7-16z" : "M30 80h41q5 0 5 5v15H26V85q0-5 4-5z") + '"/><path fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.600" d="M' + (g ? "26 88h49M24 94h51" : "27 87h48M27 94h48") + '"/>' + has("cat")
    + (g ? '<path fill="url(#' + id + 'g)" d="M0 0h200v118H0z"/>' : '<path fill="rgba(18,14,24,.34)" d="M0 0h200v118H0z"/>') + '</svg>';
}
// 名字和头像由用户那边来，只走属性和文字，不拼进上面那串里
function putRoom(box, r) {
  box.innerHTML = roomArt(r); const p = guest(r); if (!p) return;
  const i = box.querySelector(".face"), t = box.querySelector(".ini"); if (p.avatar) i.setAttribute("href", p.avatar); else { i.remove(); t.textContent = [...p.name][0] || ""; }
}
function deskArt() {
  const keys = NOS.map((no, i) => { const r = roomOf(no), x = 96 + i % 3 * 17, y = 26 + Math.floor(i / 3) * 20; return '<circle cx="' + x + '" cy="' + y + '" r="1.800" fill="#d8b36a"/>' + (r.open && !r.guest ? '<path fill="none" stroke="#e8c983" stroke-width="1.800" d="M' + x + ' ' + (y + 1) + 'v9m0-3h3"/><circle cx="' + x + '" cy="' + (y + 3) + '" r="2.400" fill="none" stroke="#e8c983" stroke-width="1.500"/>' : ""); }).join("");
  return '<svg viewBox="0 0 200 118" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="#8a4f3a" d="M0 0h200v94H0z"/><path fill="#7a4331" d="M0 0h200v9H0z"/><path fill="#4a3127" d="M0 94h200v24H0z"/><path fill="#6b4630" d="M10 14h50v80H10z"/><path fill="#8fc0c4" d="M15 19h40v32H15z"/><path stroke="#6b4630" stroke-width="2.400" d="M35 19v32"/><path fill="#7f5539" d="M15 56h40v34H15z"/><circle cx="51" cy="60" r="2.400" fill="#e0b25c"/><path fill="#5a3524" d="M86 17h50v46H86z"/>' + keys
    + '<circle cx="166" cy="50" r="15" fill="#fff8ea"/><clipPath id="mec"><circle cx="166" cy="50" r="13.500"/></clipPath><circle cx="166" cy="50" r="13.500" fill="#7a8f86"/><image class="face" x="152.500" y="36.500" width="27" height="27" preserveAspectRatio="xMidYMid slice" clip-path="url(#mec)"/><text class="ini" x="166" y="56" text-anchor="middle" font-size="16" fill="#fff" font-family="Songti SC,serif"></text><path fill="#38505a" d="M148 78q0-13 18-13t18 13z"/>'
    + '<path fill="#9c6a42" d="M78 74h122v7H78z"/><path fill="#7d5030" d="M84 81h116v37H84z"/><path stroke="#5f3b22" stroke-width="1.600" d="M112 84v32M142 84v32M172 84v32"/><path fill="#e0b25c" d="M96 73q0-8 8-8t8 8z"/><path fill="#e0b25c" d="M103 62h2v4h-2z"/><path fill="#f5ead6" d="M122 71h18v3h-18z"/><path fill="#ffd98a" opacity=".16" d="M0 0h200v118H0z"/></svg>';
}

/* ───── 天：真的时间，加上这一天的天气 ───── */
const SKY = { dawn: ["#6c7fa6", "#f3c6a5", "#7d7f97", "#4d5a72"], day: ["#5f9fc6", "#d5e9ec", "#6b9a8c", "#467265"], dusk: ["#5b4f86", "#eea07a", "#6b557c", "#453d5e"], night: ["#17213f", "#3f4f78", "#263556", "#1a2540"] };
const tint = c => { document.querySelector("meta[name=theme-color]").content = c; };
function sky(dark) {
  const k = dark || hour < 5 || hour >= 20 ? "night" : hour < 8 ? "dawn" : hour < 17 ? "day" : "dusk", c = SKY[k], b = document.documentElement.style, w = s && s.name ? weather() : "晴", dull = k === "day" && w !== "晴" && w !== "风大";
  ["--sky1", "--sky2", "--hill", "--hill2"].forEach((v, i) => b.setProperty(v, dull ? ["#7d929e", "#cdd5d5", "#7a928c", "#56716b"][i] : c[i]));
  tint(dull ? "#7d929e" : c[0]); $("out").classList.toggle("night", k === "night"); $("orb").style.opacity = w === "晴" || w === "风大" ? 1 : .25;
}
let drops = [];
function rain() {
  const c = $("fx"), w = s && s.name ? weather() : "", x = c.getContext("2d"), W = c.width = c.clientWidth || 390, H = c.height = 520; x.clearRect(0, 0, W, H);
  if (tab === "out" && !$("over").firstChild) {
    if (w === "雨" || w === "雪") { while (drops.length < (w === "雨" ? 90 : 60)) drops.push([Math.random() * W, Math.random() * H, .6 + Math.random()]);
      x.strokeStyle = "rgba(230,240,250,.55)"; x.fillStyle = "rgba(255,255,255,.9)";
      for (const d of drops) { if (w === "雨") { x.beginPath(); x.moveTo(d[0], d[1]); x.lineTo(d[0] - 3, d[1] + 13 * d[2]); x.stroke(); d[1] += 11 * d[2]; } else { x.beginPath(); x.arc(d[0], d[1], 1.7 * d[2], 0, 7); x.fill(); d[1] += .9 * d[2]; d[0] += Math.sin(d[1] / 30) * .5; } if (d[1] > H) { d[1] = -14; d[0] = Math.random() * W; } } }
    if (w === "雾") for (let i = 0; i < 4; i++) { const y = 120 + i * 90, g = x.createLinearGradient(0, y - 40, 0, y + 40); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.5, "rgba(255,255,255,.3)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, y - 40, W, 80); }
  }
  setTimeout(() => requestAnimationFrame(rain), w === "雨" || w === "雪" ? 33 : 900);
}

/* ───── 旅馆外面看过去 ───── */
function show() {
  const full = s.rooms.filter(r => r.guest); sky(busy);
  $("day").textContent = "第 " + s.day + " 天"; $("sky").textContent = (s.place ? s.place + " · " : "") + weather(); $("coins").textContent = s.coins; $("sign").textContent = s.name || "还没挂牌";
  const box = $("floors"); box.replaceChildren(...[301, 302, 201, 202, 0, 101].map((no, i) => { const b = el("button", "cell"); b.style.setProperty("--w", i * .28 + "s");
    if (!no) { b.innerHTML = deskArt(); const f = b.querySelector(".face"), t = b.querySelector(".ini"); if (me.avatar) f.setAttribute("href", me.avatar); else { f.remove(); t.textContent = [...me.name][0] || ""; } b.append(el("span", "no", "前台")); b.addEventListener("click", () => busy || deskPage()); return b; }
    const r = roomOf(no); putRoom(b, r); b.dataset.no = no; b.append(el("span", "no", no)); b.append(el("span", "tagm", r.open ? r.guest ? guest(r).name + " · 还住 " + r.left + " 晚" : "空房" : PRICE[no] + " 收拾出来")); b.addEventListener("click", () => busy || roomPage(no)); return b; }));
  const a = document.querySelector(".attic"); putRoom(a, roomOf(401)); a.style.setProperty("--w", "1.7s"); a.append(el("span", "no", "401"));
  $("out").classList.toggle("sleeping", busy); $("sleep").disabled = $("skip").disabled = busy;
  $("sleep").textContent = busy ? "夜深了，楼里还有动静…" : full.length ? "关灯，过一夜" : "先请人住进来"; $("skip").hidden = busy || !full.length;
  if (busy) $("tip").textContent = "这一夜在写，要一会儿。可以去翻留言簿，关掉也没事，回来接着。"; else if (!$("tip").dataset.err) $("tip").textContent = full.length ? "" : "点一间亮着门牌的空房，请个人来住。"; 
}
function go(t) { tab = t; for (const x of ["out", "bookp", "cashp"]) $(x).hidden = x !== t; document.querySelectorAll("#nav button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t)); $("main").scrollTop = 0; if (t === "bookp") { tint("#6d2f2a"); book(); } else if (t === "cashp") { tint("#e8ecdf"); cash(); } else show(); }
document.querySelectorAll("#nav button").forEach(b => b.addEventListener("click", () => go(b.dataset.tab)));
document.querySelector(".attic").addEventListener("click", () => busy || roomPage(401));
const close = () => { $("over").replaceChildren(); go(tab); };
function page(cls) { const p = el("div", "page" + (cls ? " " + cls : "")); $("over").replaceChildren(p); tint({ first: "#45617a", morn: "#f3b88a" }[cls] || "#3a2820"); return p; }

/* ───── 一间房 ───── */
function roomPage(no) {
  const r = roomOf(no), p = page(), view = el("div", "view"), pic = el("div"), pad = el("div", "paper"), g = guest(r); p.append(view, pad); view.append(pic, btn("back", "出去", close)); putRoom(pic, r);
  const again = () => { const y = p.scrollTop; roomPage(no); $("over").firstChild.style.animation = "none"; $("over").firstChild.scrollTop = y; };
  if (!r.open) { pad.append(el("h2", "", no + " 还钉着木板"), el("p", "sub", "收拾出来要 " + PRICE[no] + "，手上有 " + s.coins + "。"), btn("btn", "拆木板", async () => { if (s.coins < PRICE[no]) return qiu.toast("钱还不够，多住几晚"); money(-PRICE[no], no + " 收拾出来"); r.open = true; await keep(); again(); })); return; }
  if (g) {
    pad.append(el("h2", "", g.name), el("div", "sub", no + " 号房 · 住了 " + r.stayed + " 晚，还住 " + r.left + " 晚 · 一晚 " + rate(r)));
    const bar = el("div", "stay"), fill = el("i"); fill.style.width = r.mood + "%"; bar.append(fill); pad.append(bar, el("div", "sub", "住得" + (r.mood > 80 ? "很舒服" : r.mood > 55 ? "还不错" : r.mood > 30 ? "一般" : "不太高兴")));
    const talk = el("div", "talk"), h = el("h3", "", "敲敲门"); h.append(el("small", "", "TA 回一次花一次调用")); pad.append(h, talk);
    const lines = () => talk.replaceChildren(...r.talk.map(x => el("p", x.me ? "me" : "", x.text))); lines();
    const row = el("div", "say"), inp = el("textarea"), err = el("p", "err"), knock = btn("btn", "说", async () => {
      const text = inp.value.trim(), wait = r.talk.length && r.talk[r.talk.length - 1].me; if (!text && !wait) return qiu.toast("先写一句"); if (text) { r.talk.push({ me: true, text }); r.talk = r.talk.slice(-24); inp.value = ""; await keep(); }
      lines(); err.textContent = ""; knock.disabled = true; const d = el("div", "dots"); d.append(el("i"), el("i"), el("i")); talk.append(d);
      try { const reply = await qiu.say({ who: g.id, lore: s.lore, ask: "你正住在" + where() + " " + no + " 号房，住了 " + r.stayed + " 晚。房间里" + inside(r) + "。" + me.name + "是这家旅馆的老板，来敲你的门，站在门口跟你说话。" + (last(g.id) ? "\n昨晚的事：" + last(g.id) : "") + "\n你们在门口说过的：\n" + r.talk.slice(-13, -1).map(x => (x.me ? me.name + "：" : "你：") + x.text).join("\n") + "\n" + me.name + "刚说：" + r.talk[r.talk.length - 1].text + "\n只写你说出口的话。" });
        r.talk.push({ text: reply }); await keep(); lines(); } catch (e) { d.remove(); err.textContent = "TA 没应门：" + e.message + "。再点一次「说」。"; }
      knock.disabled = false; });
    inp.placeholder = "站在门口说一句"; row.append(inp, knock); pad.append(row, err);
  } else {
    pad.append(el("h2", "", no + " 空着"), el("div", "sub", "一晚 " + rate(r) + "。东西越齐，住得越舒服。")); let who = null, n = 2;
    const row = el("div", "row"), step = el("div", "step"), b = el("b", "", "住 2 晚"), set = d => { n = Math.max(1, Math.min(7, n + d)); b.textContent = "住 " + n + " 晚"; }; step.append(btn("", "−", () => set(-1)), b, btn("", "+", () => set(1)));
    row.append(step, btn("btn", "请人入住", async () => { const got = (await qiu.pick({ max: 1, title: "谁来住 " + no }))[0]; if (!got) return; if (s.rooms.some(x => x.guest === got.id)) return qiu.toast(got.name + "已经住在楼里了"); people.set(got.id, got); Object.assign(r, { guest: got.id, left: n, stayed: 0, mood: 60, talk: [] }); await keep(); ding(); again(); })); pad.append(row);
  }
  const h2 = el("h3", "", "墙纸"), walls = el("div", "walls"); walls.append(...WALLS.map((w, i) => { const b = btn("", "", async () => { r.paper = i; await keep(); again(); }); b.style.background = "linear-gradient(" + w[0] + " 62%, " + w[2] + " 62%)"; b.setAttribute("aria-label", "第 " + (i + 1) + " 种墙纸"); b.setAttribute("aria-pressed", r.paper === i); return b; }));
  const h3 = el("h3", "", "添置"), shop = el("div", "shop"); h3.append(el("small", "", "手上有 " + s.coins));
  const VB = { lamp: "72 62 32 44", frame: "30 10 40 32", plant: "166 58 34 50", rug: "66 98 100 26", string: "0 0 76 20", radio: "70 20 46 34", tub: "120 66 58 42", cat: "90 84 42 30" };
  shop.append(...Object.keys(ITEMS).map(k => { const has = r.items.includes(k), b = btn(has ? "has" : "", "", async () => { if (has) return qiu.toast("这间已经有了"); if (s.coins < ITEMS[k][1]) return qiu.toast("钱还不够"); money(-ITEMS[k][1], no + " 添了" + ITEMS[k][0]); r.items.push(k); r.mood = Math.min(100, r.mood + 6); await keep(); ding(); again(); }); b.innerHTML = '<svg viewBox="' + VB[k] + '" aria-hidden="true">' + ART[k] + "</svg>"; b.append(ITEMS[k][0], el("br"), has ? "有了" : String(ITEMS[k][1])); return b; })); pad.append(h2, walls, h3, shop);
  if (g) { const row = el("div", "row"); row.append(btn("btn line", "提前退房", async () => { Object.assign(r, { guest: "", left: 0, stayed: 0, talk: [] }); await keep(); close(); })); pad.append(row); }
}
const where = () => "「" + s.name + "」这家小旅馆" + (s.place ? "（开在" + s.place + "）" : "") + "的";
const inside = r => r.items.length ? "有" + r.items.map(k => ITEMS[k][0]).join("、") : "只有一张床和一扇窗";
const last = id => { const b = s.book.filter(x => x.who === id).slice(-1)[0]; return b ? b.title + "。" + b.text : ""; };

/* ───── 前台：招牌、地方、世界书 ───── */
function deskPage(first) {
  const p = page(first ? "first" : ""), pad = el("div", first ? "board" : "paper"); if (!first) { const v = el("div", "view"), d = el("div"); d.innerHTML = deskArt(); d.querySelector(".face").remove(); d.querySelector(".ini").textContent = [...me.name][0] || ""; v.append(d, btn("back", "出去", () => { save(); close(); })); p.append(v); } p.append(pad);
  const field = (zh, v, hint) => { const l = el("label", "", zh), i = el("input"); i.value = v; i.placeholder = hint; i.maxLength = 20; l.append(i); pad.append(l); return i; };
  pad.append(el(first ? "h1" : "h2", "", first ? "盘下一栋楼" : "前台"), el("div", "sub", first ? "" : "招牌和地方随时能改。")); const n = field("招牌上写什么", s.name, "旅馆的名字"), w = field("开在哪儿", s.place, "一个地方，真的假的都行"), lore = el("div", "sub");
  const save = () => { s.name = n.value.trim() || s.name; s.place = w.value.trim(); return keep(); };
  const lb = btn("btn line", s.lore.length ? "世界书挂了 " + s.lore.length + " 条" : "照世界书来（可以不选）", async () => { const got = await qiu.lore({ title: "这一带的设定" }); if (got.length) { s.lore = got.map(x => x.id); lb.textContent = "世界书挂了 " + got.length + " 条"; await keep(); } }); const row = el("div", "row"); row.append(lb); pad.append(row);
  if (first) { const b = btn("big", "挂牌开业", async () => { if (!n.value.trim()) return qiu.toast("招牌还空着"); await save(); ding(); close(); }); b.style.marginTop = "26px"; pad.append(b); }
  else if (s.hall) { pad.append(el("h3", "", "昨夜大堂里"), el("div", "", s.hall)); }
}

/* ───── 过一夜：整栋楼一次写完 ───── */
const JSON_KEYS = '{"rooms":[{"room":房号,"title":"给这一晚起个名，几个字","text":"这一晚这间房里发生了什么，第三人称，80 到 160 字","mood":0 到 100 的整数，这一晚住得多舒服,"tip":0 到 50 的整数，留下的小费,"bye":"明早退房的人在留言簿上亲手写的话，第一人称；不退房的留空"}],"hall":"夜里公共地方发生的一件小事，两三句；住客之间碰上了就写他们"}';
async function night(story) {
  const full = s.rooms.filter(r => r.guest); if (busy) return; if (!full.length) { const e = s.rooms.find(r => r.open); return roomPage(e.no); }
  delete $("tip").dataset.err; if (!story) return morning({ rooms: [], hall: "" }, true);
  busy = true; show(); $("main").scrollTo({ top: 0, behavior: "smooth" });
  try { settle(await qiu.write({ saveAs: "night", who: full.map(r => r.guest), lore: s.lore, json: JSON_KEYS, ask: "写" + where() + "一夜。老板是" + me.name + "。今天是开业第 " + s.day + " 天，天气：" + weather() + "。\n住着的人：\n" + full.map(r => r.no + " 号房：" + guest(r).name + "，住了 " + r.stayed + " 晚，" + (r.left <= 1 ? "明早退房" : "还住 " + r.left + " 晚") + "，房里" + inside(r) + "，到现在住得舒服程度 " + r.mood + "/100" + (last(r.guest) ? "；上一晚：" + last(r.guest) : "") + (r.talk.length ? "；白天在门口跟老板说过：" + r.talk.slice(-4).map(x => (x.me ? "老板：" : "TA：") + x.text).join(" / ") : "")).join("\n") + "\n每间都写到，房号照上面的。各人照各人的性子过这一夜，房里有的东西可以用上；住客之间要不要碰面，看他们会不会。接着前面的事往下走，不重复。" })); }
  catch (e) { busy = false; $("tip").dataset.err = 1; show(); $("tip").textContent = "这一夜没写成：" + e.message + "。再点一次关灯。"; }
}
async function settle(d) { busy = false; await morning(d && typeof d === "object" ? d : {}, false); }
async function morning(d, quick) {
  const list = Array.isArray(d.rooms) ? d.rooms : [], done = [];
  for (const r of s.rooms.filter(x => x.guest)) {
    const g = guest(r), x = list.find(y => y && Number(y.room) === r.no) || {}, tip = quick ? 0 : num(x.tip, 0, 50, 0), out = r.left <= 1, soft = Math.min(100, 45 + r.items.length * 8);
    r.mood = Math.round(r.mood * .4 + num(x.mood, 0, 100, soft) * .6); r.left--; r.stayed++; const got = rate(r) + tip; money(got, r.no + " " + g.name + (tip ? "，小费 " + tip : ""));
    const e = { id: "b" + s.day + "_" + r.no, day: s.day, no: r.no, who: r.guest, name: g.name, title: String(x.title || "").slice(0, 30), text: String(x.text || ""), bye: out ? String(x.bye || "") : "", mood: r.mood, img: "" };
    if (e.text || e.bye) s.book.push(e); done.push({ e, got, out }); if (out) Object.assign(r, { guest: "", left: 0, stayed: 0, talk: [] }); else r.talk = [];
  }
  s.book = s.book.slice(-200); s.hall = String(d.hall || ""); s.day++; await keep(); await qiu.remove("night"); drops = [];
  if ($("over").firstChild && !quick) { qiu.toast("天亮了"); }
  const p = page("morn"), hi = el("div", "top"); hi.append(el("b", "", "第 " + s.day + " 天，早"), el("span", "", weather() + (quick ? "。昨晚安安静静过去了。" : "。昨晚楼里是这样的。"))); p.append(hi);
  if (s.hall) { const c = el("div", "slip"); c.style.setProperty("--w", ".1s"); c.append(el("b", "", "大堂"), el("p", "", s.hall)); p.append(c); }
  done.forEach((x, i) => { const c = el("div", "slip"), h = el("div", "head"), n = el("div"); c.style.setProperty("--w", .2 + i * .14 + "s"); n.append(el("b", "", x.e.title || x.e.name), el("span", "", x.e.no + " " + x.e.name + (x.out ? " · 退房走了" : ""))); h.append(face(x.e), n, el("span", "get", "+" + x.got)); c.append(h); if (x.e.text) c.append(el("p", "", x.e.text)); p.append(c); });
  const b = btn("big", "开门", () => { tab = "out"; close(); }); b.style.cssText = "width:calc(100% - 32px);margin:10px 16px 30px"; p.append(b); ding();
}
$("sleep").addEventListener("click", () => night(true)); $("skip").addEventListener("click", () => night(false));

/* ───── 留言簿：每一晚一页，能画、能转发、能让TA记住 ───── */
function face(e) { const p = people.get(e.who); if (p && p.avatar) { const i = el("img", "av"); i.src = p.avatar; i.alt = ""; return i; } return el("div", "av", [...e.name][0] || ""); }
const drawing = new Set(), words = e => e.text + (e.bye ? "\n\n" + e.name + "在留言簿上写：" + e.bye : "");
function book() {
  const box = $("bookp"); box.replaceChildren(el("div", "cover", "留言簿")); if (!s.book.length) { box.append(el("div", "none", "还是一本新的。有人住过一夜，这里就多一页。")); return; }
  s.book.slice().reverse().slice(0, 60).forEach(e => {
    const l = el("div", "leaf"), h = el("div", "head"), n = el("div"), m = el("div", "mood"), u = el("u"), f = el("i"), acts = el("div", "acts"); f.style.width = e.mood + "%"; u.append(f); m.append("住得舒服", u); n.append(el("b", "", e.title || "这一晚"), el("span", "", "第 " + e.day + " 天 · " + e.no + " " + e.name)); h.append(face(e), n); l.append(h);
    if (e.text) l.append(el("div", "txt", e.text)); if (e.bye) l.append(el("div", "bye", e.bye)); if (e.img) { const c = el("div", "card"), i = el("img"); i.src = e.img; i.alt = e.title; c.dataset.day = "第" + e.day + "天"; c.append(i); l.append(c); } l.append(m);
    const d = drawing.has(e.id); if (d) { const w = el("div", "dots"); w.append(el("i"), el("i"), el("i")); acts.append(w, el("span", "sub", " 在画明信片，要一两分钟")); }
    else acts.append(btn("", e.img ? "重画明信片" : "画成明信片", () => paint(e)), btn("", "转发到聊天", () => qiu.send({ to: e.who, title: s.name + " · " + (e.title || "第 " + e.day + " 晚"), text: words(e), image: e.img })), btn("", "让TA记住", () => qiu.remember({ who: [e.who], text: e.name + "在" + me.name + "开的小旅馆「" + s.name + "」住过，第 " + e.day + " 天那晚：" + (e.text || e.bye).slice(0, 400) })));
    l.append(acts); box.append(l);
  });
}
async function paint(e) {
  drawing.add(e.id); book();
  try { const u = await qiu.draw({ who: [e.who], lore: s.lore, size: "wide", ask: "一张旅馆的明信片插画：" + e.name + "在" + (s.place || "") + "的小旅馆「" + s.name + "」" + e.no + " 号房里的一晚，天气" + weather(e.day) + "。画的是这件事里最有意思的那一刻：" + e.text.slice(0, 300) + "。水粉和丝网印刷的质感，几块大色面，窗里暖光、窗外冷色，像老旅行海报。" }); const x = s.book.find(y => y.id === e.id); if (x) { x.img = u; await keep(); } }
  catch (x) { qiu.toast("没画成：" + x.message); }
  drawing.delete(e.id); if (tab === "bookp") { const y = $("main").scrollTop; book(); $("main").scrollTop = y; }
}

/* ───── 账本 ───── */
function cash() {
  const box = $("cashp"); box.replaceChildren(el("h2", "", "账本"), el("div", "sum", String(s.coins))); const from = Math.max(1, s.day - 13), days = Array.from({ length: s.day - from + 1 }, (_, i) => from + i), of = (d, k) => s.cash.filter(x => x.day === d && (k ? x.n > 0 : x.n < 0)).reduce((n, x) => n + Math.abs(x.n), 0), most = Math.max(60, ...days.map(d => Math.max(of(d, 1), of(d, 0))));
  const c = el("div"); c.innerHTML = '<svg viewBox="0 0 340 108" preserveAspectRatio="none" aria-label="每天的进出">' + days.map((d, i) => { const w = 340 / 14, a = of(d, 1) / most * 60, b = of(d, 0) / most * 30; return '<path fill="#5f9270" d="M' + (i * w + 4) + " " + (72 - a) + "h" + (w - 8) + "v" + a + "h-" + (w - 8) + 'z"/><path fill="#c4654f" d="M' + (i * w + 4) + " 73h" + (w - 8) + "v" + b + "h-" + (w - 8) + 'z"/>'; }).join("") + '<path stroke="#6d7a63" d="M0 72.500h340"/></svg>'; box.append(c);
  const l = el("div", "led"); s.cash.slice().reverse().slice(0, 80).forEach(x => { const r = el("div"); r.append(el("span", "", "第" + x.day + "天"), el("span", "", x.why), el("span", x.n > 0 ? "in" : "outc", (x.n > 0 ? "+" : "−") + Math.abs(x.n))); l.append(r); }); if (!s.cash.length) l.append(el("div", "", "还没开张")); box.append(l);
}

/* ───── 开门 ───── */
(async () => {
  s = Object.assign(fresh(), await qiu.load("inn", {})); me = await qiu.me(); hour = (await qiu.now()).getHours(); for (const p of await qiu.cast()) people.set(p.id, p);
  go("out"); rain(); if (!s.name) return deskPage(true);
  // 上次关掉时那一夜：写完了就接着天亮，还在写就接着等
  const d = await qiu.load("night"); if (d) return settle(d);
  try { const w = qiu.wait("night"); let over = false; w.then(() => { over = true; }, () => { over = true; }); await sleep(250); if (!over) { busy = true; show(); } const r = await w; if (r) await settle(r); } catch (e) { busy = false; $("tip").dataset.err = 1; show(); $("tip").textContent = "上次那一夜没写成：" + e.message + "。再点一次关灯。"; }
})();`;
  g.MakerSampleInn = page => page("小旅馆", "剖开来看的一栋楼，请人来住，每一夜都有事", "M4 20V10l8-6 8 6v10zM4 20h16M9.500 20v-5h5v5M8.500 11.500h2M13.500 11.500h2", "#5f9fc6", CSS, BODY, JS);
})(typeof window !== "undefined" ? window : globalThis);
