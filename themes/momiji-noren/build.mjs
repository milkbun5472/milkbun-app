// 紅葉暖簾（给木津灯做的，她 2026-12-08 选的 A）：和纸底、散落红叶；顶栏是一块分三片的藏青暖帘，下摆三片垂下来；
// 头像是白线圆家纹框；她的话是毛边和纸片（border-image 九宫格，不用 clip-path，免得裁掉影子），一串第一条角上盖朱印「灯」；
// 我的是朱红；按键是白线圆纹，里面是红叶、狐面、毛笔。用法：node themes/momiji-noren/build.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const svg = s => "url(\"data:image/svg+xml;base64," + Buffer.from(s.replace(/>\s+</g, "><")).toString("base64") + "\")";
const NAME = "紅葉暖簾";
const C = { paper: "#EFE6D4", sheet: "#FBF7EE", ai: "#1D2238", ai2: "#272D48", shu: "#A8322A", shu2: "#C0392B", ink: "#2A1F18", fog: "#8A7560", line: "#D8CCB4", gold: "#B8923F" };
const MIN = `font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Songti SC",serif !important`;

const LEAF = (c) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M10.68 8.77 L10.39 7.52 L9.76 6.25 L10.42 5.03 L10.15 3.73 L11.05 2.86 L11.04 1.72 L12.00 1.40 L12.50 2.02 L13.45 2.64 L13.32 3.88 L14.12 4.95 L13.69 6.26 L14.16 7.60 L13.32 8.77 L13.89 7.74 L14.23 6.45 L15.49 6.04 L16.12 4.94 L17.32 4.93 L18.04 4.09 L18.94 4.50 L18.89 5.26 L19.20 6.32 L18.30 7.11 L18.22 8.38 L17.07 9.02 L16.59 10.28 L15.27 10.53 L16.05 10.30 L16.90 9.65 L17.82 10.24 L18.83 9.85 L19.55 10.62 L20.51 10.43 L20.81 11.27 L20.35 11.73 L19.99 12.65 L18.95 12.57 L18.27 13.41 L17.23 13.08 L16.36 13.69 L15.58 13.03 L15.53 13.06 L16.09 12.96 L15.79 13.52 L16.49 13.59 L16.25 14.28 L16.96 14.47 L16.58 15.06 L16.18 15.11 L15.68 15.66 L15.15 15.08 L14.54 15.59 L13.97 15.01 L13.43 15.58 L12.83 15.11 L12.45 15.60 L12.55 21.80 L11.50 21.80 L11.55 15.60 L11.17 15.11 L10.61 15.03 L10.03 15.56 L9.43 15.04 L8.88 15.63 L8.30 15.11 L7.79 15.66 L7.42 15.06 L7.55 14.69 L7.27 14.02 L7.98 13.88 L7.75 13.22 L8.39 13.23 L7.93 12.93 L8.42 13.03 L7.63 13.14 L6.68 13.63 L5.89 12.88 L4.83 13.07 L4.29 12.18 L3.31 12.16 L3.19 11.27 L3.74 10.92 L4.27 10.10 L5.28 10.39 L6.12 9.69 L7.09 10.20 L8.06 9.76 L8.73 10.53 L7.76 9.86 L6.51 9.38 L6.24 8.09 L5.21 7.35 L5.32 6.15 L4.56 5.34 L5.06 4.50 L5.82 4.62 L6.90 4.42 L7.60 5.41 L8.85 5.61 L9.37 6.83 L10.57 7.43 L10.68 8.77Z' fill='${c}' stroke='${c}' stroke-width='.25' stroke-linejoin='round'/><path d='M12 18.6 V4 M12 12.2 L6.6 6.2 M12 12.2 L17.4 6.2 M12 12.2 L4.6 11.2 M12 12.2 L19.4 11.2' stroke='rgba(0,0,0,.18)' stroke-width='.4' fill='none'/></svg>`;
// 和纸底：极淡的纤维 + 稀疏几片红叶（底色另给，她配了背景图就听她的）
const PAPER = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='300' viewBox='0 0 240 300'><g transform='translate(190 70) rotate(25) scale(.75)' opacity='.55'>${LEAF(C.shu).replace(/<svg[^>]*>|<\/svg>/g, "")}</g><g transform='translate(40 150) rotate(-20) scale(.6)' opacity='.4'>${LEAF("#C8622A").replace(/<svg[^>]*>|<\/svg>/g, "")}</g><g transform='translate(130 230) rotate(60) scale(.5)' opacity='.45'>${LEAF(C.shu).replace(/<svg[^>]*>|<\/svg>/g, "")}</g></svg>`;
// 毛边和纸片（九宫格：边上一圈不规则毛边）
const SHEET = (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><path d='M2 3 L7 1.6 L12 2.8 L18 1.2 L24 2.6 L30 1.4 L36 2.8 L41 1.5 L46 2.6 L46.6 8 L45.4 14 L46.8 20 L45.6 26 L46.9 32 L45.5 38 L46.6 46 L40 46.6 L34 45.4 L28 46.8 L22 45.5 L16 46.7 L10 45.4 L3 46.5 L1.5 40 L2.6 34 L1.3 28 L2.7 22 L1.4 16 L2.6 10 Z' fill='${c}'/></svg>`;
// 暖帘下摆：三片垂下来，片与片之间一道缝
const FLAP = `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='14' viewBox='0 0 300 14' preserveAspectRatio='none'><path d='M0 0 H98 V14 H0Z M101 0 H199 V14 H101Z M202 0 H300 V14 H202Z' fill='${C.ai}'/></svg>`;
const SEAL = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'><rect x='1' y='1' width='18' height='18' rx='2' fill='${C.shu2}'/><rect x='2.6' y='2.6' width='14.8' height='14.8' rx='1' fill='none' stroke='#FBE9DF' stroke-width='.7'/><text x='10' y='14.2' text-anchor='middle' font-size='11' font-family='serif' fill='#FBE9DF'>灯</text></svg>`;
const CIRC = (inner) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><circle cx='17' cy='17' r='15.5' fill='none' stroke='${C.paper}' stroke-width='1.4'/>${inner}</svg>`;
const I_PLUS = CIRC(`<g transform='translate(8 8) scale(.75)'>${LEAF(C.paper).replace(/<svg[^>]*>|<\/svg>/g, "")}</g>`);
const I_FOX = CIRC(`<g transform='translate(17 17.2) scale(.9) translate(-17 -17)' stroke-linejoin='round'>
<path d='M7.4 2.8 L13 10.2 Q17 9.4 21 10.2 L26.6 2.8 Q28.2 8.6 27.4 13.2 Q29 15.8 28.2 18.6 Q26 19.6 24.6 21.4 Q21.6 24.6 18.4 26.2 L17 27.6 L15.6 26.2 Q12.4 24.6 9.4 21.4 Q8 19.6 5.8 18.6 Q5 15.8 6.6 13.2 Q5.8 8.6 7.4 2.8Z' fill='${C.sheet}' stroke='#6E1712' stroke-width='.7'/>
<path d='M8.3 5.2 L12.3 10.6 Q10.4 11.6 9 13 Q7.9 9.2 8.3 5.2Z M25.7 5.2 L21.7 10.6 Q23.6 11.6 25 13 Q26.1 9.2 25.7 5.2Z' fill='#A3241B' stroke='#6E1712' stroke-width='.4'/>
<path d='M17 10.4 C15.2 12 15.6 14 17 15 C16.4 13.6 17.4 12.6 17 10.4Z M17 15.4 C16.4 16.4 16.6 17.4 17 18 C17.4 17.4 17.6 16.4 17 15.4Z' fill='#A3241B'/>
<path d='M15.4 12.4 C13 11.6 10.6 12.6 9.2 14.8 C11 13.6 13.2 13.2 15.4 12.4Z M18.6 12.4 C21 11.6 23.4 12.6 24.8 14.8 C23 13.6 20.8 13.2 18.6 12.4Z' fill='#A3241B'/>
<path d='M8.6 18 C10.6 15.4 13.4 15 15.6 17.2 C13.4 18.8 10.8 19 8.6 18Z M25.4 18 C23.4 15.4 20.6 15 18.4 17.2 C20.6 18.8 23.2 19 25.4 18Z' fill='#A3241B'/>
<path d='M9.8 17.6 C11.4 16.2 13.2 16.2 14.6 17.4 C13 18.2 11.4 18.3 9.8 17.6Z M24.2 17.6 C22.6 16.2 20.8 16.2 19.4 17.4 C21 18.2 22.6 18.3 24.2 17.6Z' fill='#E9AE3E' stroke='#3E9C94' stroke-width='.45'/>
<path d='M12.2 16.5 Q11.8 17.25 12.2 18 Q12.6 17.25 12.2 16.5Z M21.8 16.5 Q21.4 17.25 21.8 18 Q22.2 17.25 21.8 16.5Z' fill='#2A1F18'/>
<path d='M9.6 20.4 C11 21.8 12.8 22.2 14.2 21.6 C12.6 21.4 11 21 9.6 20.4Z M24.4 20.4 C23 21.8 21.2 22.2 19.8 21.6 C21.4 21.4 23 21 24.4 20.4Z' fill='#A3241B'/>
<path d='M15.4 23.8 H18.6 L17 25.8 Z' fill='#6E1712'/>
</g>`);
const I_BRUSH = CIRC(`<g transform='rotate(40 17 17)'><rect x='15.2' y='5' width='3.6' height='13' rx='1' fill='${C.paper}'/><path d='M15.2 9.2 H18.8 M15.2 13.4 H18.8' stroke='${C.ai}' stroke-width='.7'/><rect x='14.8' y='17.6' width='4.4' height='1.8' rx='.4' fill='${C.gold}'/><path d='M14.9 19.4 C14.9 22.6 16 25.6 17 28.4 C18 25.6 19.1 22.6 19.1 19.4 Z' fill='${C.paper}'/><path d='M16.4 22 C16.6 24.2 16.9 26 17 28.4 C17.4 26 17.6 24.2 17.6 22 Z' fill='${C.ink}' opacity='.85'/></g>`);
const I_DOOR = CIRC(`<path d='M10 25 V13 H24 V25 M10 13 L17 9 L24 13' fill='none' stroke='${C.paper}' stroke-width='1.4' stroke-linejoin='round'/><path d='M17 13 V25' stroke='${C.paper}' stroke-width='1.2'/>`);
const I_MORE = CIRC(`<circle cx='11' cy='17' r='1.6' fill='${C.paper}'/><circle cx='17' cy='17' r='1.6' fill='${C.paper}'/><circle cx='23' cy='17' r='1.6' fill='${C.paper}'/>`);
const I_PIC = CIRC(`<rect x='9.5' y='11' width='15' height='12' rx='1' fill='none' stroke='${C.paper}' stroke-width='1.3'/><path d='M10 21.5 L14.5 17 L18 20 L20.5 18 L24 21' fill='none' stroke='${C.paper}' stroke-width='1.2'/>`);
const I_HINT = CIRC(`<g transform='translate(9 9) scale(.67)'>${LEAF(C.paper).replace(/<svg[^>]*>|<\/svg>/g, "")}</g>`);

const bubble = { myBg: C.shu, myText: "#FBF2E4", myBorder: "none", charBg: C.sheet, charText: C.ink, charBorder: "none", radius: 2, shadow: "none", myAlpha: 100, charAlpha: 100 };
const layout = { bubble: "bubble", avatar: "all", name: false, gap: "normal", time: "show" };
const PAPER_CARD = `border:12px solid transparent !important;border-image:${svg(SHEET(C.sheet))} 12 fill / 12px stretch !important;background:transparent !important;border-radius:0 !important;box-shadow:none !important;filter:drop-shadow(0 1.5px 2px rgba(80,50,20,.16)) !important`;
const BTN = (img, w = 34) => `width:${w}px !important;min-width:${w}px !important;height:${w}px !important;padding:0 !important;border:none !important;box-shadow:none !important;border-radius:50% !important;font-size:0 !important;color:transparent !important;background:${svg(img)} center/contain no-repeat !important`;

const css = `
/* ───── ${NAME} · 底：和纸，散几片红叶 ───── */
[data-wk="chat"]{background:${svg(PAPER)} 0 0/240px 300px,${C.paper} !important}
[data-wk="body"]{background:transparent !important}

/* 顶栏：藏青暖帘，两道白缝分成三片，下摆三片垂下来 */
[data-wk="chathead"]{background:linear-gradient(90deg,transparent calc(33.33% - 1px),${C.paper} calc(33.33% - 1px) 33.33%,transparent 33.33% calc(66.66% - 1px),${C.paper} calc(66.66% - 1px) 66.66%,transparent 66.66%),${C.ai} !important;border-bottom:none !important;box-shadow:none !important;position:relative !important;overflow:visible !important;z-index:5 !important;gap:8px !important}
[data-wk="chathead"]::after{content:"" !important;position:absolute !important;left:0 !important;right:0 !important;top:100% !important;height:12px !important;background:${svg(FLAP)} 0 0/100% 100% no-repeat !important;pointer-events:none !important}
[data-wk="chathead"] + *:not([data-wk="body"]){margin-top:12px !important}
[data-wk="headink"],[data-wk="headink"] *{color:${C.paper} !important}
[data-wk="headname"] > [data-wk="headink"]{${MIN};letter-spacing:.2em !important;font-weight:600 !important}
[data-wk="headdim"],[data-wk="headname"] > div:last-child{color:rgba(239,230,212,.65) !important;${MIN};letter-spacing:.1em !important;white-space:nowrap !important}
[data-wk="chatback"] svg{stroke:${C.paper} !important}
[data-wk="chathead"] [data-wk="headname"]{flex:0 1 auto !important}
[data-wk="chathead"] [data-wk="sameroom"]{margin-left:auto !important}
[data-wk="sameroom"]{${BTN(I_DOOR, 30)}}
[data-wk="chatmore"]{${BTN(I_MORE, 30)};margin-left:2px !important}
[data-wk="sameroom"] *,[data-wk="chatmore"] *{opacity:0 !important}
[data-wk="now"]{border-bottom:none !important}
[data-wk="now"][data-dev="0"]{background:transparent !important}
[data-wk="now"] [data-wk="headink"],[data-wk="now"] [data-wk="headink"] *{color:${C.ink} !important}
[data-wk="nowdot"]{background:${C.shu2} !important}

/* 头像：家纹——白线圆框，外面再一圈藍 */
button[data-wk="avatar"],span[data-wk="avatar"],img[data-wk="avatar"]{border-radius:50% !important;box-shadow:0 0 0 1.5px ${C.paper},0 0 0 3px ${C.ai} !important}
button[data-wk="avatar"] *,span[data-wk="avatar"] *{border-radius:50% !important}
/* 顶栏不放头像，换成一枚家纹：白线双圈里一个「狐」字（她 2026-12-08：顶上头像去掉变成狐）。点它照旧打开状态卡 */
[data-wk="chathead"] [data-wk="headme"],[data-wk="chathead"] img[data-wk="avatar"]{display:none !important}
[data-wk="chat"] [data-wk="chathead"] button:has(> [data-wk="headname"]){position:static !important}
/* 名字和「说话 · 轻触切换」都藏掉，只留中间那枚家纹；点家纹＝原来点名字，翻开切换那一张单子（她 2026-12-08） */
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"]{display:none !important}
[data-wk="chathead"] [data-wk="headname"] > *{overflow:hidden !important;text-overflow:ellipsis !important;white-space:nowrap !important}
[data-wk="chathead"] button:has(> [data-wk="headname"])::before{content:"狐" !important;display:flex !important;position:absolute !important;left:calc(50% - 26px) !important;bottom:12px !important;z-index:1 !important;align-items:center !important;justify-content:center !important;flex-shrink:0 !important;width:52px !important;height:52px !important;border-radius:50% !important;background:${C.ai} !important;box-shadow:inset 0 0 0 1.8px ${C.paper},inset 0 0 0 4.5px ${C.ai},inset 0 0 0 5.6px ${C.paper} !important;color:${C.paper} !important;${MIN};font-size:24px !important;font-weight:600 !important;line-height:1 !important}
[data-wk="offline"] [data-wk="chathead"] button:has(> [data-wk="headname"])::before{content:none !important}
[data-wk="chathead"] [data-wk="headme"] > *,[data-wk="chathead"] [data-wk="headme"] img,[data-wk="chathead"] img[data-wk="avatar"]{width:32px !important;min-width:32px !important;height:32px !important;aspect-ratio:1 !important;object-fit:cover !important}

/* ───── 气泡：她的是毛边和纸片，一串第一条盖朱印；我的是朱红 ───── */
[data-wk="bubble"][data-kind="text"]{position:relative !important;overflow:visible !important;${MIN};letter-spacing:.05em !important;line-height:1.65 !important}
[data-wk="bubble"][data-kind="text"][data-me="0"]{${PAPER_CARD};color:${C.ink} !important;padding:0 4px !important}
[data-wk="bubble"][data-kind="text"][data-me="1"]{background:${C.shu} !important;color:#FBF2E4 !important;border:none !important;border-radius:2px !important;box-shadow:inset 0 0 0 3px ${C.shu},inset 0 0 0 3.6px rgba(251,242,228,.45),0 1.5px 3px rgba(80,30,20,.2) !important}
[data-wk="bubble"][data-kind="text"]::before,[data-wk="bubble"][data-kind="text"]::after{content:none !important}
[data-first="1"] [data-wk="bubble"][data-kind="text"][data-me="0"]::after,[data-wk="msg"]:not([data-first]) [data-wk="bubble"][data-kind="text"][data-me="0"]::after{content:"" !important;position:absolute !important;right:-16px !important;bottom:-16px !important;width:18px !important;height:18px !important;background:${svg(SEAL)} center/contain no-repeat !important;transform:rotate(-8deg) !important;border:none !important;z-index:2 !important;pointer-events:none !important}
[data-wk="bubble"] [data-wk="quotetext"]{display:block !important;border-left:2px solid ${C.shu} !important;padding-left:8px !important;opacity:.75 !important}
[data-wk="translatebody"]{border-top:1px dashed ${C.line} !important}

/* 时间：两片红叶夹一行明朝小字 */
[data-wk="time"] > span{display:inline-flex !important;align-items:center !important;justify-content:center !important;gap:8px !important;min-width:150px !important;background:transparent !important;border:none !important;color:${C.fog} !important;${MIN};letter-spacing:.24em !important;font-size:11px !important}
[data-wk="time"] > span::before,[data-wk="time"] > span::after{content:"" !important;width:11px !important;height:11px !important;background:${svg(LEAF(C.shu))} center/contain no-repeat !important;opacity:.8 !important}
[data-wk="name"]{color:${C.fog} !important;${MIN};font-size:11px !important;letter-spacing:.18em !important}
[data-wk="meta"]{color:${C.fog} !important;${MIN};font-size:10.5px !important;letter-spacing:.15em !important}
[data-wk="msg"][data-last="0"] [data-wk="meta"]{display:none !important}
[data-run][data-last="1"] + [data-wk="cardmeta"]{display:block !important;font-size:10.5px !important;color:${C.fog} !important;padding:2px 0 0 62px !important}
[data-run][data-last="1"] + [data-wk="cardmeta"][data-me="1"]{text-align:right !important;padding:2px 62px 0 0 !important}
[data-wk="bubble"][data-kind="typing"]{${PAPER_CARD}}
[data-wk="bubble"][data-kind="typing"]::before,[data-wk="bubble"][data-kind="typing"]::after{content:none !important}
[data-wk="typingdot"]{background:${C.shu} !important}

/* 动描、系统提示：不进纸，一行明朝斜字 */
[data-wk="narr"],[data-wk="myact"],[data-wk="sysnote"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="narrink"],[data-wk="myactink"]{display:block !important;background:transparent !important;border:none !important;box-shadow:none !important;color:#6E5C4A !important;opacity:1 !important;${MIN};font-style:italic !important;letter-spacing:.08em !important}
[data-wk="narrink"]{text-align:center !important}
[data-wk="narrbar"]{background:${C.ai2} !important;border:none !important}
[data-wk="narrkind"]{background:transparent !important;border:1px solid rgba(239,230,212,.5) !important;color:${C.paper} !important;border-radius:2px !important}
[data-wk="narrkind"][data-on="1"]{background:${C.shu} !important;border-color:${C.shu} !important}
[data-wk="sysnotelabel"]{display:none !important}
[data-wk="sysnotetext"]{background:transparent !important;border:none !important;color:${C.fog} !important;font-size:11px !important;${MIN};letter-spacing:.12em !important}

/* 底栏：藏青，和纸输入框；加号是红叶、发送是毛笔、回复是狐面 */
[data-wk="composer"]{background:${C.ai} !important;border-top:none !important;box-shadow:none !important;align-items:center !important;gap:8px !important}
[data-wk="composer"]::before,[data-wk="composer"]::after{content:none !important}
[data-wk="chatinput"]{background:${C.paper} !important;border:none !important;border-radius:2px !important;color:${C.ink} !important;${MIN}}
[data-wk="chatinput"]::placeholder{color:${C.fog} !important}
[data-wk="chatplus"]{${BTN(I_PLUS)};transform:none !important;rotate:none !important}
[data-wk="send"]{${BTN(I_BRUSH)};opacity:1 !important}
[data-wk="chatreply"]{${BTN(I_FOX)}}
[data-wk="chatplus"] *,[data-wk="send"] *,[data-wk="chatreply"] *{opacity:0 !important}
[data-wk="chatplus"]:active,[data-wk="send"]:active,[data-wk="chatreply"]:active{transform:scale(.9) !important}

/* ───── 卡片：都是一张和纸 ───── */
[data-wk="transfercard"],[data-wk="photocard"],[data-wk="wxcard"],[data-wk="geocard"] > [data-wk="card"],[data-wk="namecard"],[data-part="offlog"],[data-wk="callpill"] > [data-wk="block"],[data-wk="rpcard"]{${PAPER_CARD};overflow:visible !important}
[data-wk="transfercard"] *,[data-wk="namecard"] *,[data-part="offlog"] *,[data-wk="geocard"] *,[data-wk="callpill"] *,[data-wk="photocard"] *,[data-wk="wxcard"] *,[data-wk="rpcard"] *{color:${C.ink} !important;border-color:${C.line} !important}
[data-wk="transferamount"],[data-wk="transfercur"]{color:${C.shu} !important;${MIN}}
[data-wk="transfernotch"],[data-wk="rpflap"],[data-wk="rpseal"],[data-wk="rpcorner"]{display:none !important}
[data-wk="transferfoot"]{background:transparent !important;border-top:1px dashed ${C.line} !important}
[data-wk="transferbtn"]{border-radius:2px !important;${MIN}}
[data-wk="transferbtn"][data-part="take"]{background:${C.shu} !important;color:#FBF2E4 !important;border:none !important}
[data-wk="transferbtn"][data-part="back"]{background:transparent !important;border:1px solid ${C.line} !important}
[data-wk="transferseal"]{border:none !important;box-shadow:none !important;color:transparent !important;font-size:0 !important;width:38px !important;height:38px !important;background:${svg(SEAL)} center/contain no-repeat !important}
[data-wk="transferseal"] *{opacity:0 !important}
[data-wk="transfercard"][data-status="returned"],[data-wk="rpcard"][data-status="done"]{opacity:.55 !important}
[data-wk="rpenvelope"]{background:${svg(PAPER)} 0 0/240px 300px,${C.paper} !important;border:none !important;border-radius:4px !important;box-shadow:inset 0 0 0 6px ${C.paper},inset 0 0 0 7px ${C.shu},0 10px 30px rgba(0,0,0,.35) !important}
[data-wk="rpenvelope"] [data-wk="rparc"]{background:transparent !important;border:none !important}
[data-wk="rpenvelope"] *{color:${C.ink} !important}
[data-wk="rpopenbtn"]{background:${C.shu} !important;border:none !important;box-shadow:0 0 0 4px ${C.paper},0 0 0 5px ${C.shu} !important}
[data-wk="rpopenbtn"] *{color:#FBF2E4 !important}
[data-wk="rpamount"]{color:${C.shu} !important;${MIN}}
[data-wk="photoface"]{border-radius:0 !important;background:#E9DFCC !important;border:1px solid ${C.line} !important}
[data-wk="voice"][data-me]{${PAPER_CARD}}
[data-wk="voice"][data-me="1"]{border:none !important;border-image:none !important;filter:none !important;background:${C.shu} !important;border-radius:2px !important}
[data-wk="voice"] > *{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="voice"][data-me="1"] *{color:#FBF2E4 !important}
[data-wk="voice"][data-me="1"] [data-wk="voicewave"] span{background:#FBF2E4 !important}
[data-wk="voice"][data-me="0"] [data-wk="voicewave"] span{background:${C.shu} !important}
[data-wk="wxcardsky"] span[style*="999"],[data-wk="wxcardrain"]{background:transparent !important;border:1px solid ${C.line} !important;border-radius:2px !important}
[data-wk="wxcardsay"]{background:transparent !important;border-top:1px dashed ${C.line} !important}
[data-wk="note"][data-part="pat"],[data-wk="note"][data-part="call"],[data-wk="note"][data-part="callsum"]{background:transparent !important;border:none !important;box-shadow:none !important;color:${C.fog} !important;${MIN};font-size:11.5px !important;letter-spacing:.1em !important}
[data-wk="offlogtitle"],[data-wk="offlogopen"],[data-wk="offlogredo"],[data-wk="offlogundo"],[data-wk="offlogrestore"]{color:${C.shu} !important}
/* 加号面板：藏青，图标是白线圆纹 */
[data-wk="chatpanel"]{background:${C.ai} !important;border-top:none !important}
[data-wk="chattoolicon"]{background:transparent !important;border:1.4px solid ${C.paper} !important;border-radius:50% !important;box-shadow:none !important}
[data-wk="chattoolglyph"],[data-wk="chattoolglyph"] svg{stroke:${C.paper} !important;color:${C.paper} !important}
[data-wk="chattoollabel"]{color:rgba(239,230,212,.75) !important;${MIN}}
/* 引用 */
[data-wk="quotedraft"]{background:${C.ai} !important;border-top:none !important}
[data-wk="quote"]{background:${C.sheet} !important;color:#6E5C4A !important;border:none !important;border-left:2px solid ${C.shu} !important;border-radius:0 !important;opacity:1 !important}
[data-wk="quoteicon"],[data-wk="quoteclear"]{color:${C.shu} !important}

/* ───── 状态卡：一大张和纸，顶上一截暖帘 ───── */
[data-wk="statecard"]{background:${svg(PAPER)} 0 0/240px 300px,${C.paper} !important;border:none !important;border-radius:4px !important;box-shadow:0 12px 30px rgba(0,0,0,.3) !important;--sc-heart-ink:${C.shu} !important}
[data-wk="statehead"]{background:${C.ai} !important;border-bottom:none !important}
[data-wk="statehead"] *{color:${C.paper} !important}
[data-wk="statehead"] button{border:1.4px solid ${C.paper} !important;border-radius:50% !important;background:transparent !important}
[data-wk="statemood"]{display:inline-block !important;background:${C.shu} !important;color:#FBF2E4 !important;border:none !important;border-radius:2px !important;padding:1px 8px !important;margin-right:4px !important;${MIN}}
[data-wk="statecard"] div:has(> button[aria-pressed]){background:transparent !important;border:1px solid ${C.line} !important;border-radius:2px !important;padding:2px !important;margin:12px 16px !important}
[data-wk="statecard"] button[aria-pressed]{color:${C.fog} !important;border:none !important;border-radius:1px !important;background:transparent !important;${MIN}}
[data-wk="statecard"] button[aria-pressed="true"]{background:${C.ai} !important;color:${C.paper} !important}
[data-wk="stateseen"],[data-wk="statevoice"]{${PAPER_CARD};margin:16px 16px 10px !important;color:${C.ink} !important}
[data-wk="stateseen"] *,[data-wk="statevoice"] *{color:${C.ink} !important}
[data-wk="stateseen"] > span[aria-hidden],[data-wk="statevoice"] > span[aria-hidden]{display:none !important}
[data-wk="statewear"],[data-wk="statewear"] > span{background:transparent !important;border:1px solid ${C.line} !important;border-radius:2px !important}
[data-wk="stateaff"]{background:transparent !important;border-top:1px dashed ${C.line} !important}
[data-wk="stateaff"] *{color:${C.ink} !important}
[data-wk="stateheartfill"] > div{background:${C.shu} !important}
[data-wk="statehistbtn"]{background:transparent !important;color:${C.ink} !important;border:1px solid ${C.line} !important;border-radius:2px !important}
[data-wk="statehistitem"]{${PAPER_CARD};padding:4px 6px !important;margin:12px 0 !important}
[data-wk="statehistmood"]{background:${C.shu} !important;color:#FBF2E4 !important;border:none !important;border-radius:2px !important}
[data-wk="gazepage"]{background:${svg(PAPER)} 0 0/240px 300px,${C.paper} !important}
[data-wk="gazetab"]{background:transparent !important;color:${C.fog} !important;border:1px solid ${C.line} !important;border-radius:2px !important;clip-path:none !important}
[data-wk="gazetab"][data-on="1"]{background:${C.ai} !important;color:${C.paper} !important;border-color:${C.ai} !important}
[data-wk="gazecard"],[data-wk="gazeletter"],[data-wk="gazehistory"],[data-wk="gazeempty"]{${PAPER_CARD};color:${C.ink} !important}
[data-wk="gazetape"]{background:${svg(LEAF(C.shu))} center/contain no-repeat !important;width:20px !important;height:20px !important;box-shadow:none !important;border:none !important}

/* ───── 线下：同一张和纸，她的纸片、我的朱红 ───── */
[data-wk="offline"]:not([style*="url("]){background:${svg(PAPER)} 0 0/240px 300px,${C.paper} !important}
[data-wk="offline"] [data-wk="offbody"]{background:transparent !important;padding-top:20px !important}
[data-wk="offline"] [data-wk="chathead"] *{white-space:nowrap !important}
[data-wk="offline"] [data-wk="headname"] > div:last-child{white-space:normal !important;overflow:visible !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"]{${BTN(I_HINT, 26)};flex-shrink:0 !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"] *{opacity:0 !important}
[data-wk="offline"] [data-wk="chathead"] button:last-child:not([data-wk]){background:transparent !important;color:${C.paper} !important;border:1px solid rgba(239,230,212,.6) !important;border-radius:2px !important;padding:3px 8px !important;flex-shrink:0 !important}
[data-wk="offcomposer"]{background:${C.ai} !important;border-top:none !important}
[data-wk="offcomposer"] textarea{background:${C.paper} !important;border:none !important;border-radius:2px !important;color:${C.ink} !important;${MIN}}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"]{${BTN(I_PIC, 32)}}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"] *{opacity:0 !important}
[data-wk="offcomposer"] button:not([title]):not([data-wk]){${BTN(I_BRUSH)}}
[data-wk="offcomposer"] button:not([title]):not([data-wk]) *{opacity:0 !important}
[data-wk="offcard"]{${PAPER_CARD};color:${C.ink} !important}
[data-wk="offcard"][data-me="1"]{border:none !important;border-image:none !important;filter:none !important;background:#F6E1D6 !important;border-left:3px solid ${C.shu} !important;border-radius:0 !important}
[data-wk="offname"]{color:${C.shu} !important;${MIN};letter-spacing:.15em !important}
[data-wk="offtext"]{color:${C.ink} !important;${MIN}}
[data-wk="offsay"]{background:transparent !important;border:none !important;font-weight:700 !important}
[data-wk="offthought"]{background:transparent !important;border:none !important;color:#6E5C4A !important;font-style:italic !important}
[data-wk="offreplyopt"]{background:${C.sheet} !important;border:1px solid ${C.line} !important;border-radius:2px !important;color:${C.ink} !important}

/* ───── 通话 ───── */
[data-wk="callbubble"]{${PAPER_CARD};color:${C.ink} !important}
[data-wk="callmsg"][data-me="1"] [data-wk="callbubble"]{border:none !important;border-image:none !important;filter:none !important;background:${C.shu} !important;color:#FBF2E4 !important;border-radius:2px !important}
[data-wk="callbubble"]::before,[data-wk="callbubble"]::after{content:none !important}
[data-wk="call"][data-video="0"]{background:radial-gradient(ellipse at 50% 25%,rgba(168,50,42,.35),transparent 60%),${C.ai} !important}
[data-wk="call"][data-video="0"] [data-wk="calltitle"]{color:${C.paper} !important;${MIN};letter-spacing:.2em !important}
[data-wk="callavatar"]{border-radius:50% !important;box-shadow:0 0 0 2px ${C.paper},0 0 0 8px ${C.ai},0 0 0 9px rgba(239,230,212,.5) !important}
[data-wk="callbtns"] button > span:first-child{background:transparent !important;border-radius:50% !important;box-shadow:0 0 0 1.4px ${C.paper} !important}
[data-wk="callbtns"] button:nth-child(2) > span:first-child{background:${C.shu} !important;box-shadow:none !important}
`;
const pack = { kind: "chat-look", v: 1, name: NAME, look: { bubble, layout, customCSS: css.trim() }, assets: {} };
writeFileSync(join(here, NAME + "-美化.json"), JSON.stringify(pack));
console.log("ok", css.length);
