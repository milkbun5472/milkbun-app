// 娜伽河湾（给玉南做的，她 2026-12-12 选的④+B）：米白到浅青渐变的底，右边三道金线从顶上弯进河里；
// 顶栏孔雀青渐变、下沿一排鳞边、名字上一顶细线七首冠；她的气泡米白细金边，一串第一条角上一滴金水；
// 我的是青色渐变压金线；底栏上两层浅青河波；按键浅金底：水滴加号、箭头发送。用法：node themes/naga-river/build.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const svg = s => "url(\"data:image/svg+xml;base64," + Buffer.from(s.replace(/>\s+</g, "><")).toString("base64") + "\")";
const NAME = "娜伽河湾";
const C = { cream: "#F7F1E6", mist: "#DFEAE4", sheet: "#FFFDF8", teal: "#1F4D4A", teal2: "#24595A", deep: "#173D3B", tealB: "#2A6663", gold: "#D9B65A", gold2: "#F5D98A", line: "#E6D29A", ink: "#2A2A22", fog: "#9A8F7A" };

const LINES = `<svg xmlns='http://www.w3.org/2000/svg' width='280' height='600' viewBox='0 0 280 600' preserveAspectRatio='none'><g fill='none' stroke='#C9A24A' stroke-linecap='round'><path d='M300 20 C210 90 250 190 175 250 S125 400 225 460 S300 560 270 620' stroke-opacity='.5' stroke-width='1.2'/><path d='M312 40 C225 105 265 205 190 262 S142 402 240 458 S305 540 290 620' stroke-opacity='.28' stroke-width='.8'/><path d='M290 10 C195 80 238 180 160 240 S108 398 210 465 S280 560 250 620' stroke-opacity='.18' stroke-width='.6'/></g></svg>`;
const SCALES = `<svg xmlns='http://www.w3.org/2000/svg' width='14' height='8' viewBox='0 0 14 8'><path d='M0 0 H14 A7 7 0 0 1 0 0Z' fill='${C.teal2}'/></svg>`;
const WAVE = `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='34' viewBox='0 0 80 34'><path d='M0 14 Q20 4 40 14 T80 14 V34 H0Z' fill='${C.teal}' opacity='.12'/><path d='M0 22 Q20 12 40 22 T80 22 V34 H0Z' fill='${C.teal}' opacity='.18'/></svg>`;
const CROWN = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 13'><path d='M2 12 L5 5 L9 9 L13 3 L17 8 L21 3 L25 9 L29 5 L32 12Z' fill='none' stroke='${C.gold2}' stroke-width='1.3' stroke-linejoin='round'/><circle cx='17' cy='2' r='1.3' fill='${C.gold2}'/></svg>`;
const DROP = (c) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 14 16'><path d='M7 1 C9.5 6 12 8 12 10.5 A5 5 0 0 1 2 10.5 C2 8 4.5 6 7 1Z' fill='${c}'/></svg>`;
const RIP = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 6'><path d='M1 5 Q4 1 7 5 T13 5 T19 5' fill='none' stroke='#C9B98F' stroke-width='1'/></svg>`;
const KEY = (inner) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><circle cx='17' cy='17' r='16' fill='${C.gold2}'/>${inner}</svg>`;
const I_PLUS = KEY(`<path d='M17 8 C20 14 23 16.5 23 19.5 A6 6 0 0 1 11 19.5 C11 16.5 14 14 17 8Z' fill='${C.teal}'/>`);
const I_SEND = KEY(`<path d='M10 17h13M18 11.5l5.5 5.5-5.5 5.5' stroke='${C.teal}' stroke-width='2.4' fill='none' stroke-linecap='round' stroke-linejoin='round'/>`);
const I_REPLY = KEY(`<path d='M9 21 L11 13 L14 17 L17 11 L20 17 L23 13 L25 21Z' fill='${C.teal}' stroke='${C.teal}' stroke-width='1' stroke-linejoin='round'/>`);
const HK = (inner) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><circle cx='17' cy='17' r='15.6' fill='rgba(245,217,138,.10)' stroke='${C.gold2}' stroke-width='1.1'/><circle cx='17' cy='17' r='13' fill='none' stroke='${C.gold2}' stroke-opacity='.35' stroke-width='.6'/>${inner}</svg>`;
const H_BACK = HK(`<path d='M19.5 11 L13.5 17 L19.5 23' fill='none' stroke='${C.gold2}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/>`);
const H_HOME = HK(`<path d='M10.5 16.5 L17 10.5 L23.5 16.5 M12.5 15 V23.5 H21.5 V15' fill='none' stroke='${C.gold2}' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/><path d='M17 17.2 C18.2 19.2 19.2 20 19.2 21 A2.2 2.2 0 0 1 14.8 21 C14.8 20 15.8 19.2 17 17.2Z' fill='${C.gold2}'/>`);
const H_MORE = HK(`<circle cx='11.5' cy='17' r='1.5' fill='${C.gold2}'/><path d='M17 14.2 L19 17 L17 19.8 L15 17Z' fill='${C.gold2}'/><circle cx='22.5' cy='17' r='1.5' fill='${C.gold2}'/>`);
const I_MORE = KEY(`<circle cx='11' cy='17' r='1.8' fill='${C.teal}'/><circle cx='17' cy='17' r='1.8' fill='${C.teal}'/><circle cx='23' cy='17' r='1.8' fill='${C.teal}'/>`);

const bubble = { myBg: C.teal, myText: C.cream, myBorder: "none", charBg: C.sheet, charText: C.ink, charBorder: "none", radius: 16, shadow: "none", myAlpha: 100, charAlpha: 100 };
const layout = { bubble: "bubble", avatar: "all", name: false, gap: "normal", time: "show" };
const SHEET = `background:${C.sheet} !important;border:1px solid ${C.line} !important;border-radius:16px !important;box-shadow:0 2px 0 rgba(31,77,74,.08) !important;color:${C.ink} !important`;
const MINE = `background:linear-gradient(135deg,${C.tealB},#1A4442) !important;color:${C.cream} !important;border:none !important;border-radius:16px !important;box-shadow:inset 0 -2px 0 ${C.gold} !important`;
const BTN = (img, w = 34) => `width:${w}px !important;min-width:${w}px !important;height:${w}px !important;padding:0 !important;border:none !important;box-shadow:none !important;border-radius:50% !important;font-size:0 !important;color:transparent !important;background:${svg(img)} center/contain no-repeat !important`;
const BG = `${svg(LINES)} right top/280px 100% no-repeat,linear-gradient(${C.cream},#F2ECDF 55%,${C.mist})`;

const css = `
/* ───── ${NAME} · 底：米白到浅青，右边三道金线 ───── */
[data-wk="chat"]{background-color:${C.cream} !important}
[data-wk="chat"]:not([style*="url("]){background:${BG} !important}
[data-wk="body"]{background:transparent !important}

/* 顶栏：孔雀青渐变，下沿一排鳞边，名字上一顶细线冠 */
[data-wk="chathead"]{background:linear-gradient(${C.deep},${C.teal2}) !important;border-bottom:none !important;box-shadow:none !important;position:relative !important;overflow:visible !important;z-index:5 !important}
[data-wk="chathead"]::after{content:"" !important;position:absolute !important;left:0 !important;right:0 !important;top:100% !important;height:8px !important;background:${svg(SCALES)} 0 0/14px 8px repeat-x !important;pointer-events:none !important}
[data-wk="headink"],[data-wk="headink"] *{color:${C.gold2} !important}
[data-wk="headname"] > [data-wk="headink"]{letter-spacing:.12em !important;font-weight:600 !important;display:inline-flex !important;align-items:center !important;gap:6px !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"] > [data-wk="headink"]::before{content:"" !important;width:26px !important;height:10px !important;flex-shrink:0 !important;background:${svg(CROWN)} center/contain no-repeat !important}
[data-wk="headdim"],[data-wk="headname"] > div:last-child{color:rgba(245,217,138,.6) !important;letter-spacing:.08em !important}
[data-wk="chatback"]{${BTN(H_BACK, 32)}}
[data-wk="sameroom"]{${BTN(H_HOME, 32)}}
[data-wk="chatmore"]{${BTN(H_MORE, 32)};margin-left:4px !important}
[data-wk="chatback"] *,[data-wk="sameroom"] *,[data-wk="chatmore"] *{opacity:0 !important}
[data-wk="chatback"]:active,[data-wk="sameroom"]:active,[data-wk="chatmore"]:active{transform:scale(.9) !important}
[data-wk="chathead"] + *:not([data-wk="body"]){margin-top:8px !important}
[data-wk="now"]{border-bottom:none !important}
[data-wk="now"][data-dev="0"]{background:rgba(255,253,248,.85) !important;border-bottom:1px solid ${C.line} !important}
[data-wk="now"] [data-wk="headink"],[data-wk="now"] [data-wk="headink"] *{color:${C.ink} !important}
[data-wk="now"] [data-wk="headdim"],[data-wk="now"] [data-wk="headdim"] *{color:${C.teal} !important;font-weight:600 !important;opacity:1 !important}
[data-wk="nowdot"]{background:${C.gold} !important}
[data-wk="now"] svg{stroke:${C.fog} !important}
[data-wk="chathead"] img[data-wk="avatar"],[data-wk="chathead"] [data-wk="headme"] > *{box-shadow:0 0 0 2px ${C.deep},0 0 0 3.4px ${C.gold2},0 0 0 5.5px ${C.deep},0 0 0 6.3px rgba(245,217,138,.55) !important}

/* 头像：她的是米白衬一圈金、外面再一道细金，右下角一滴金水；我的是孔雀青衬一圈浅金 */
button[data-wk="avatar"],span[data-wk="avatar"],img[data-wk="avatar"]{border-radius:50% !important;box-shadow:0 0 0 2px ${C.sheet},0 0 0 3.4px ${C.gold},0 0 0 5.4px ${C.sheet},0 0 0 6.2px rgba(217,182,90,.55) !important}
[data-wk="msg"][data-me="1"] [data-wk="avatar"],[data-wk="cardrow"][data-me="1"] [data-wk="avatar"]{box-shadow:0 0 0 2px ${C.sheet},0 0 0 3.6px ${C.teal},0 0 0 5px ${C.sheet},0 0 0 5.8px ${C.gold} !important}
[data-wk="msg"][data-me="0"] [data-wk="avatar"]:not(img),[data-wk="cardrow"][data-me="0"] [data-wk="avatar"]:not(img){position:relative !important;overflow:visible !important}
[data-wk="msg"][data-me="0"] [data-wk="avatar"]:not(img)::after,[data-wk="cardrow"][data-me="0"] [data-wk="avatar"]:not(img)::after{content:"" !important;position:absolute !important;right:-4px !important;bottom:-3px !important;width:13px !important;height:13px !important;border-radius:50% !important;background:${svg(DROP(C.teal))} center/7px 8px no-repeat,${C.gold2} !important;box-shadow:0 0 0 1.5px ${C.sheet} !important;z-index:2 !important;pointer-events:none !important}
button[data-wk="avatar"] *,span[data-wk="avatar"] *{border-radius:50% !important}

/* ───── 气泡 ───── */
[data-wk="bubble"][data-kind="text"]{position:relative !important;overflow:visible !important;line-height:1.55 !important}
[data-wk="bubble"][data-kind="text"][data-me="0"]{${SHEET};border-bottom-left-radius:4px !important}
[data-wk="bubble"][data-kind="text"][data-me="1"]{${MINE};border-bottom-right-radius:4px !important}
[data-wk="bubble"][data-kind="text"]::before,[data-wk="bubble"][data-kind="text"]::after{content:none !important}
[data-first="1"] [data-wk="bubble"][data-kind="text"][data-me="0"]::after,[data-wk="msg"]:not([data-first]) [data-wk="bubble"][data-kind="text"][data-me="0"]::after{content:"" !important;position:absolute !important;left:-5px !important;top:-6px !important;width:10px !important;height:12px !important;background:${svg(DROP(C.gold))} center/contain no-repeat !important;transform:rotate(-30deg) !important;border:none !important;z-index:2 !important;pointer-events:none !important}
[data-wk="bubble"] [data-wk="quotetext"]{display:block !important;border-left:2px solid ${C.gold} !important;padding-left:8px !important;opacity:.75 !important}
[data-wk="translatebody"]{border-top:1px dashed ${C.line} !important}
[data-wk="bubble"][data-kind="typing"]{${SHEET}}
[data-wk="bubble"][data-kind="typing"]::before,[data-wk="bubble"][data-kind="typing"]::after{content:none !important}
[data-wk="typingdot"]{background:${C.teal} !important}

/* 时间：两段细水波夹一行小字 */
[data-wk="time"] > span{display:inline-flex !important;align-items:center !important;justify-content:center !important;gap:7px !important;background:transparent !important;border:none !important;color:${C.fog} !important;font-size:11px !important;letter-spacing:.1em !important}
[data-wk="time"] > span::before,[data-wk="time"] > span::after{content:"" !important;width:22px !important;height:6px !important;background:${svg(RIP)} center/contain no-repeat !important}
[data-wk="name"],[data-wk="meta"]{color:${C.fog} !important}
[data-wk="msg"][data-last="0"] [data-wk="meta"]{display:none !important}

[data-wk="narr"],[data-wk="myact"],[data-wk="sysnote"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="narrink"],[data-wk="myactink"]{display:block !important;background:transparent !important;border:none !important;box-shadow:none !important;color:#5E6B62 !important;opacity:1 !important;font-style:italic !important}
[data-wk="narrink"]{text-align:center !important}
[data-wk="narrbar"]{background:${C.teal} !important;border:none !important}
[data-wk="narrkind"]{background:transparent !important;border:1px solid rgba(245,217,138,.5) !important;color:${C.gold2} !important}
[data-wk="narrkind"][data-on="1"]{background:${C.gold2} !important;color:${C.teal} !important;border-color:${C.gold2} !important}
[data-wk="sysnotelabel"]{display:none !important}
[data-wk="sysnotetext"]{background:transparent !important;border:none !important;color:${C.fog} !important;font-size:11px !important}

/* 底栏：孔雀青，上面两层浅青河波 */
[data-wk="composer"]{background:${C.teal} !important;border-top:none !important;box-shadow:none !important;align-items:center !important;gap:8px !important;position:relative !important;overflow:visible !important}
[data-wk="composer"]::after{content:none !important}
[data-wk="composer"]::before{content:"" !important;position:absolute !important;left:0 !important;right:0 !important;bottom:100% !important;height:34px !important;background:${svg(WAVE)} 0 100%/80px 34px repeat-x !important;pointer-events:none !important}
[data-wk="chatinput"]{background:#2B605C !important;border:none !important;border-radius:16px !important;color:${C.cream} !important}
[data-wk="chatinput"]::placeholder{color:rgba(247,241,230,.5) !important}
[data-wk="chatplus"]{${BTN(I_PLUS)};transform:none !important;rotate:none !important}
[data-wk="send"]{${BTN(I_SEND)};opacity:1 !important}
[data-wk="chatreply"]{${BTN(I_REPLY)}}
[data-wk="chatplus"] *,[data-wk="send"] *,[data-wk="chatreply"] *{opacity:0 !important}
[data-wk="chatplus"]:active,[data-wk="send"]:active,[data-wk="chatreply"]:active{transform:scale(.9) !important}

/* ───── 卡片：米白细金边 ───── */
[data-wk="transfercard"],[data-wk="photocard"],[data-wk="wxcard"],[data-wk="geocard"] > [data-wk="card"],[data-wk="namecard"],[data-part="offlog"],[data-wk="callpill"] > [data-wk="block"],[data-wk="rpcard"]{${SHEET};overflow:hidden !important}
[data-wk="transfercard"] *,[data-wk="namecard"] *,[data-part="offlog"] *,[data-wk="geocard"] *,[data-wk="callpill"] *,[data-wk="photocard"] *,[data-wk="wxcard"] *,[data-wk="rpcard"] *{color:${C.ink} !important;border-color:${C.line} !important}
[data-wk="transferamount"],[data-wk="transfercur"],[data-wk="rpamount"]{color:${C.teal} !important}
[data-wk="transferfoot"]{background:transparent !important;border-top:1px dashed ${C.line} !important}
[data-wk="transferbtn"][data-part="take"]{background:${C.teal} !important;color:${C.cream} !important;border:none !important}
[data-wk="transferbtn"][data-part="back"]{background:transparent !important;border:1px solid ${C.line} !important}
[data-wk="voice"][data-me="0"]{${SHEET}}
[data-wk="voice"][data-me="1"]{${MINE}}
[data-wk="voice"] > *{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="voice"][data-me="1"] *{color:${C.cream} !important}
[data-wk="voice"][data-me="1"] [data-wk="voicewave"] span{background:${C.cream} !important}
[data-wk="voice"][data-me="0"] [data-wk="voicewave"] span{background:${C.teal} !important}
[data-wk="note"][data-part="pat"],[data-wk="note"][data-part="call"],[data-wk="note"][data-part="callsum"]{background:transparent !important;border:none !important;box-shadow:none !important;color:${C.fog} !important;font-size:11.5px !important}
[data-wk="chatpanel"]{background:${C.teal} !important;border-top:none !important}
[data-wk="chattoolicon"]{background:transparent !important;border:1.4px solid ${C.gold2} !important;border-radius:50% !important;box-shadow:none !important}
[data-wk="chattoolglyph"],[data-wk="chattoolglyph"] svg{stroke:${C.gold2} !important;color:${C.gold2} !important}
[data-wk="chattoollabel"]{color:rgba(245,217,138,.8) !important}
[data-wk="quotedraft"]{background:${C.teal} !important;border-top:none !important}
[data-wk="quote"]{background:${C.sheet} !important;color:#5E6B62 !important;border:none !important;border-left:2px solid ${C.gold} !important;opacity:1 !important}
[data-wk="quoteicon"],[data-wk="quoteclear"]{color:${C.gold2} !important}

/* ───── 状态卡 ───── */
[data-wk="statecard"]{background:linear-gradient(${C.cream},${C.mist}) !important;border:none !important;border-radius:16px !important;--sc-heart-ink:${C.teal} !important}
[data-wk="statehead"]{background:linear-gradient(${C.deep},${C.teal2}) !important;border-bottom:none !important}
[data-wk="statehead"] *{color:${C.gold2} !important}
[data-wk="statemood"]{display:inline-block !important;background:${C.teal} !important;color:${C.gold2} !important;border:none !important;border-radius:10px !important;padding:1px 8px !important;margin-right:4px !important}
[data-wk="statecard"] button[aria-pressed="true"]{background:${C.teal} !important;color:${C.gold2} !important}
[data-wk="stateseen"],[data-wk="statevoice"],[data-wk="statehistitem"]{${SHEET}}
[data-wk="stateheartfill"] > div{background:${C.teal} !important}

/* ───── 线下 / 通话 ───── */
[data-wk="offline"]:not([style*="url("]){background:${BG} !important}
[data-wk="offcomposer"]{background:${C.teal} !important;border-top:none !important}
[data-wk="offcomposer"] textarea{background:#2B605C !important;border:none !important;border-radius:16px !important;color:${C.cream} !important}
[data-wk="offcomposer"] button:not([title]):not([data-wk]){${BTN(I_SEND)}}
[data-wk="offcomposer"] button:not([title]):not([data-wk]) *{opacity:0 !important}
[data-wk="offcard"]{${SHEET}}
[data-wk="offcard"][data-me="1"]{background:#E4EEE9 !important;border:none !important;border-left:3px solid ${C.teal} !important;border-radius:4px !important}
[data-wk="offname"]{color:${C.teal} !important;letter-spacing:.1em !important}
[data-wk="offtext"]{color:${C.ink} !important}
[data-wk="offthought"]{color:#5E6B62 !important;font-style:italic !important}
[data-wk="callbubble"]{${SHEET}}
[data-wk="callmsg"][data-me="1"] [data-wk="callbubble"]{${MINE}}
[data-wk="callbubble"]::before,[data-wk="callbubble"]::after{content:none !important}
[data-wk="call"][data-video="0"]{background:radial-gradient(ellipse at 50% 25%,rgba(217,182,90,.25),transparent 60%),${C.deep} !important}
[data-wk="call"][data-video="0"] [data-wk="calltitle"]{color:${C.gold2} !important}
`;
const pack = { kind: "chat-look", v: 1, name: NAME, look: { bubble, layout, customCSS: css.trim() }, assets: {} };
writeFileSync(join(here, NAME + "-美化.json"), JSON.stringify(pack));
console.log("ok", css.length);
