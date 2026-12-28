// 罗马石刻（给林霁泉做的，她 2026-12-27 在三个小样里选了 B）：
// 石灰华石面的底（细小斑点）；顶栏奶白，下沿一道金色双线，名字字距拉开，下面一行红字 CAMENA · ROMA；
// 她的头像是拱门形（罗马券门），一圈细金边；她的气泡像刻在石碑上的铭文：方框里再套一圈细框、第一个字母放大成庞贝红；
// 我的气泡是庞贝红方块；时间两边各一枝月桂；按键：月桂环（加号）、金色第纳尔银币（发送）、双耳陶罐（回复）、拱门（同屋）、三根石柱（更多）。
// 用法：node themes/roman-stone/build.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const svg = s => "url(\"data:image/svg+xml;base64," + Buffer.from(s.replace(/>\s+</g, "><")).toString("base64") + "\")";
const NAME = "罗马石刻";
const C = { stone: "#E9E1D3", paper: "#F7F2E8", head: "#F3EDE2", ink: "#2E2620", gold: "#B89B5E", gold2: "#D9C189", red: "#8C2F2B", red2: "#6E2420", rule: "#C9B38A", soft: "#E2D3B2", fog: "#8F8270", green: "#6F7F5B" };
const SERIF = `Georgia,"Times New Roman","Songti SC","STSong",serif`;

const H = inner => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'>${inner}</svg>`;
// 顶栏：拱门（同屋）、三根石柱（更多）
const H_ARCH = H(`<path d='M8 27V14a9 9 0 0 1 18 0v13' fill='none' stroke='${C.ink}' stroke-width='2'/><path d='M12.5 27V15.5a4.5 4.5 0 0 1 9 0V27' fill='none' stroke='${C.ink}' stroke-width='1.6'/><path d='M6 27h22' stroke='${C.ink}' stroke-width='2' stroke-linecap='round'/>`);
const H_COLS = H(`<path d='M7 9h20M8 11.5h18M7 26h20' stroke='${C.ink}' stroke-width='1.8' stroke-linecap='round'/><path d='M11 12v13M17 12v13M23 12v13' stroke='${C.ink}' stroke-width='2.2' stroke-linecap='round'/>`);
// 月桂枝（叶子一片片）
const leaf = (x, y, r) => `<ellipse cx='${x}' cy='${y}' rx='3.2' ry='1.4' transform='rotate(${r} ${x} ${y})' fill='${C.gold}'/>`;
// 加号：一圈月桂环（左右两枝在底下相交），中间一个红十字
const WR = [];
for (let k = 0; k < 6; k++) { const a = (110 + k * 26) * Math.PI / 180, x = 17 + 10.5 * Math.cos(a), y = 17 + 10.5 * Math.sin(a); WR.push(leaf(x.toFixed(1), y.toFixed(1), (110 + k * 26 + 90).toFixed(0))); }
for (let k = 0; k < 6; k++) { const a = (70 - k * 26) * Math.PI / 180, x = 17 + 10.5 * Math.cos(a), y = 17 + 10.5 * Math.sin(a); WR.push(leaf(x.toFixed(1), y.toFixed(1), (70 - k * 26 + 90).toFixed(0))); }
const I_PLUS = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><circle cx='17' cy='17' r='16' fill='${C.paper}' stroke='${C.rule}' stroke-width='1.2'/>${WR.join("")}<path d='M17 12.5v9M12.5 17h9' stroke='${C.red}' stroke-width='2.2' stroke-linecap='round'/></svg>`;
// 发送：金色第纳尔，边上一圈小点，中间一个朝上的箭头
const I_SEND = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><defs><radialGradient id='g' cx='.35' cy='.3' r='.8'><stop offset='0' stop-color='#F3DE9E'/><stop offset='1' stop-color='#B8892E'/></radialGradient></defs><circle cx='17' cy='17' r='16' fill='url(#g)'/><circle cx='17' cy='17' r='13' fill='none' stroke='#8E6A22' stroke-width='1' stroke-dasharray='1 1.6'/><path d='M17 24V11M12 16l5-5 5 5' stroke='#6B4E16' stroke-width='2.4' fill='none' stroke-linecap='round' stroke-linejoin='round'/></svg>`;
// 回复：双耳陶罐
const I_REPLY = H(`<path d='M13 8h8M14 8v3c-4 1.5-6 5-6 8.5C8 24 12 27 17 27s9-3 9-7.5c0-3.5-2-7-6-8.5V8' fill='${C.paper}' stroke='${C.ink}' stroke-width='1.8' stroke-linejoin='round'/><path d='M14 12c-3 0-4.5 2-4 4M20 12c3 0 4.5 2 4 4' fill='none' stroke='${C.ink}' stroke-width='1.6' stroke-linecap='round'/><path d='M10.5 19h13' stroke='${C.red}' stroke-width='1.6'/>`);
// 线下「给 Ta 一个提示」：一盏油灯
const I_HINT = H(`<path d='M6 20c3-4 12-5 18-2l4-3-1 5c-2 3-8 5-14 4-4-.5-6-2-7-4z' fill='${C.paper}' stroke='${C.ink}' stroke-width='1.6' stroke-linejoin='round'/><path d='M27 13c-1-2 0-4 1-5 .5 2 1.5 3 .5 5z' fill='${C.red}'/>`);
// 时间两边的月桂小枝
const SPRIG = (flip) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 10'><g transform='${flip ? "translate(26 0) scale(-1 1)" : ""}'><path d='M1 5h24' stroke='${C.gold}' stroke-width='.9'/>${leaf(6, 3.2, -25)}${leaf(6, 6.8, 25)}${leaf(12, 3.2, -25)}${leaf(12, 6.8, 25)}${leaf(18, 3.2, -25)}${leaf(18, 6.8, 25)}</g></svg>`;
// 石面：两层细斑点
const STONE = `radial-gradient(rgba(120,100,70,.09) 1px,transparent 1.6px) 0 0/7px 7px,radial-gradient(rgba(120,100,70,.06) 1px,transparent 1.6px) 3px 4px/11px 11px,linear-gradient(180deg,#EDE6D9,${C.stone})`;

const bubble = { myBg: C.red, myText: C.paper, myBorder: "none", charBg: C.paper, charText: C.ink, charBorder: C.rule, radius: 2, shadow: "none", myAlpha: 100, charAlpha: 100 };
const layout = { bubble: "bubble", avatar: "all", name: false, gap: "normal", time: "show" };
const HERS = `background:${C.paper} !important;color:${C.ink} !important;border:1.5px solid ${C.rule} !important;border-radius:2px !important;box-shadow:inset 0 0 0 3px ${C.paper},inset 0 0 0 4px ${C.soft} !important;font-family:${SERIF} !important`;
const MINE = `background:${C.red} !important;color:${C.paper} !important;border:1.5px solid ${C.red2} !important;border-radius:2px !important;box-shadow:inset 0 0 0 3px ${C.red},inset 0 0 0 4px rgba(247,242,232,.25) !important`;
const CARD = `background:${C.paper} !important;color:${C.ink} !important;border:1.5px solid ${C.rule} !important;border-radius:2px !important;box-shadow:inset 0 0 0 3px ${C.paper},inset 0 0 0 4px ${C.soft} !important`;
const BTN = (img, w = 34) => `width:${w}px !important;min-width:${w}px !important;height:${w}px !important;padding:0 !important;border:none !important;box-shadow:none !important;border-radius:50% !important;font-size:0 !important;color:transparent !important;background:${svg(img)} center/contain no-repeat !important`;
const ARCH = "50% 50% 3px 3px / 42% 42% 3px 3px";
const FRAME = `0 0 0 2px ${C.head},0 0 0 3.5px ${C.gold}`;

const css = `
/* ───── ${NAME} · 底：石灰华 ───── */
[data-wk="chat"]{background-color:${C.stone} !important}
[data-wk="chat"]:not([style*="url("]){background:${STONE} !important}
[data-wk="body"]{background:transparent !important}

/* 顶栏：奶白，下沿金色双线；名字字距拉开，下面红字 CAMENA · ROMA */
[data-wk="chathead"]{background:${C.head} !important;border-bottom:3px double ${C.gold} !important;box-shadow:none !important}
[data-wk="headink"],[data-wk="headink"] *{color:${C.ink} !important}
[data-wk="headname"] > [data-wk="headink"]{font-family:${SERIF} !important;font-weight:700 !important;letter-spacing:.14em !important}
[data-wk="headname"],[data-wk="chat"] [data-wk="chathead"] button:has(> [data-wk="headname"]){flex:1 1 auto !important;min-width:0 !important}
[data-wk="chathead"] [data-wk="headink"] > svg[data-wk="headdim"]{display:none !important}
[data-wk="headdim"],[data-wk="headname"] > div:last-child{color:${C.fog} !important;white-space:nowrap !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"] > div:last-child{font-size:0 !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"] > div:last-child::before{content:"CAMENA · ROMA" !important;font-family:${SERIF} !important;font-size:10px !important;letter-spacing:.16em !important;color:${C.red} !important}
[data-wk="chat"] [data-wk="chathead"] img[data-wk="avatar"]{border-radius:${ARCH} !important;box-shadow:${FRAME} !important}
[data-wk="chatback"] svg{stroke:${C.ink} !important}
[data-wk="chatback"]{color:${C.ink} !important}
[data-wk="sameroom"]{${BTN(H_ARCH, 30)}}
[data-wk="chatmore"]{${BTN(H_COLS, 30)}}
[data-wk="sameroom"] *,[data-wk="chatmore"] *{opacity:0 !important}
[data-wk="now"]{border-bottom:1px solid ${C.rule} !important}
[data-wk="now"][data-dev="0"]{background:${C.paper} !important}
[data-wk="now"] [data-wk="headink"],[data-wk="now"] [data-wk="headink"] *{color:${C.ink} !important}
[data-wk="now"] [data-wk="headdim"],[data-wk="now"] [data-wk="headdim"] *{color:${C.red} !important;font-weight:600 !important;opacity:1 !important}
[data-wk="nowdot"]{background:${C.gold} !important}

/* 头像：她是拱门形、金边；我的是圆角方，细金线 */
button[data-wk="avatar"],span[data-wk="avatar"],img[data-wk="avatar"]{border-radius:6px !important;box-shadow:0 0 0 1.5px ${C.rule} !important}
button[data-wk="avatar"] *,span[data-wk="avatar"] *{border-radius:inherit !important}
[data-wk="msg"][data-me="0"] [data-wk="avatar"],[data-wk="cardrow"][data-me="0"] [data-wk="avatar"],[data-wk="rpsingle"] > [data-wk="avatar"]:first-child,[data-wk="body"] > [data-run]:not([data-wk]) > [data-wk="avatar"]:first-child{border-radius:${ARCH} !important;box-shadow:${FRAME} !important}

/* ───── 气泡：她的是铭文，我的是庞贝红 ───── */
[data-wk="bubble"][data-kind="text"]{line-height:1.5 !important;padding:10px 15px !important}
[data-wk="bubble"][data-kind="text"]::before,[data-wk="bubble"][data-kind="text"]::after{content:none !important}
[data-wk="bubble"][data-kind="text"][data-me="0"]{${HERS}}
[data-wk="bubble"][data-kind="text"][data-me="1"]{${MINE}}
/* 铭文首字母：放大的庞贝红（只她的，只第一行第一个字） */
[data-wk="bubble"][data-kind="text"][data-me="0"]::first-letter{font-size:1.3em !important;color:${C.red} !important;font-weight:700 !important}
[data-wk="bubble"] [data-wk="quotetext"]{display:block !important;border-left:2px solid ${C.gold} !important;padding-left:8px !important;opacity:.75 !important;font-style:italic !important}
[data-wk="translatebody"]{border-top:1px solid ${C.soft} !important;color:${C.fog} !important;font-family:"Songti SC","STSong",serif !important}
[data-wk="translatebody"] > span:last-child{color:${C.fog} !important}
[data-wk="msg"][data-me="1"] [data-wk="translatebody"]{border-top-color:rgba(247,242,232,.3) !important;color:rgba(247,242,232,.85) !important}
[data-wk="msg"][data-me="1"] [data-wk="translatebody"] > span:last-child{color:rgba(247,242,232,.85) !important}
[data-wk="msg"] [data-wk="name"]{display:none !important}
[data-wk="bubble"][data-kind="typing"]{${HERS}}
[data-wk="bubble"][data-kind="typing"]::before,[data-wk="bubble"][data-kind="typing"]::after{content:none !important}
[data-wk="typingdot"]{background:${C.gold} !important}

/* 时间：两边各一枝月桂 */
[data-wk="time"] > span{display:inline-flex !important;align-items:center !important;justify-content:center !important;gap:8px !important;min-width:150px !important;background:transparent !important;border:none !important;box-shadow:none !important;color:${C.fog} !important;font-family:${SERIF} !important;font-size:11px !important;letter-spacing:.12em !important}
[data-wk="time"] > span::before,[data-wk="time"] > span::after{content:"" !important;width:26px !important;height:10px !important;background:${svg(SPRIG(false))} center/contain no-repeat !important}
[data-wk="time"] > span::after{background:${svg(SPRIG(true))} center/contain no-repeat !important}
[data-wk="name"],[data-wk="meta"]{color:${C.fog} !important}
[data-wk="meta"]{font-family:${SERIF} !important;font-size:10.5px !important;letter-spacing:.06em !important}
[data-wk="msg"][data-last="0"] [data-wk="meta"]{display:none !important}

/* 动描/系统提示：一行斜体小字，前面一枚叶形符 */
[data-wk="narr"],[data-wk="myact"],[data-wk="sysnote"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="narrink"],[data-wk="myactink"]{display:block !important;background:transparent !important;border:none !important;box-shadow:none !important;color:${C.fog} !important;opacity:1 !important;font-style:italic !important;font-family:${SERIF} !important}
[data-wk="narrink"]{text-align:center !important}
[data-wk="narrink"]::before{content:"❧ " !important;color:${C.gold} !important;font-style:normal !important}
[data-wk="narrbar"]{background:${C.head} !important;border:none !important}
[data-wk="narrkind"]{background:${C.paper} !important;border:1px solid ${C.rule} !important;color:${C.ink} !important;border-radius:2px !important}
[data-wk="narrkind"][data-on="1"]{background:${C.red} !important;color:${C.paper} !important;border-color:${C.red2} !important}
[data-wk="sysnotelabel"]{display:none !important}
[data-wk="sysnotetext"]{background:transparent !important;border:none !important;color:${C.fog} !important;font-size:11px !important;letter-spacing:.06em !important}

/* 底栏：奶白，上沿细金线；输入框方，双线 */
[data-wk="composer"]{background:${C.head} !important;border-top:1px solid ${C.rule} !important;box-shadow:none !important;align-items:center !important;gap:8px !important}
[data-wk="composer"]::before,[data-wk="composer"]::after{content:none !important}
[data-wk="chatinput"]{background:${C.paper} !important;border:1.5px solid ${C.rule} !important;border-radius:2px !important;box-shadow:inset 0 0 0 2px ${C.paper},inset 0 0 0 3px ${C.soft} !important;color:${C.ink} !important;font-family:${SERIF} !important}
[data-wk="chatinput"]::placeholder{color:${C.fog} !important}
[data-wk="chatplus"]{${BTN(I_PLUS)};transform:none !important;rotate:none !important}
[data-wk="send"]{${BTN(I_SEND)};opacity:1 !important}
[data-wk="chatreply"]{${BTN(I_REPLY, 32)}}
[data-wk="chatplus"] *,[data-wk="send"] *,[data-wk="chatreply"] *{opacity:0 !important}
[data-wk="chatplus"]:active,[data-wk="send"]:active,[data-wk="chatreply"]:active{transform:scale(.9) !important}

/* ───── 卡片：都是石碑方框 ───── */
[data-wk="transfercard"],[data-wk="photocard"],[data-wk="wxcard"],[data-wk="geocard"] > [data-wk="card"],[data-wk="namecard"],[data-part="offlog"],[data-wk="callpill"] > [data-wk="block"],[data-wk="rpcard"]{${CARD};overflow:hidden !important}
[data-wk="transfercard"] *,[data-wk="namecard"] *,[data-part="offlog"] *,[data-wk="geocard"] *,[data-wk="callpill"] *,[data-wk="photocard"] *,[data-wk="rpcard"] *{color:${C.ink} !important;border-color:${C.soft} !important}
[data-wk="transferamount"],[data-wk="transfercur"],[data-wk="rpamount"]{color:${C.red} !important;font-family:${SERIF} !important}
[data-wk="transferfoot"]{background:transparent !important;border-top:1px solid ${C.soft} !important}
[data-wk="transferbtn"][data-part="take"]{background:${C.red} !important;color:${C.paper} !important;border:none !important;border-radius:2px !important}
[data-wk="transferbtn"][data-part="back"]{background:transparent !important;border:1px solid ${C.rule} !important;border-radius:2px !important}
[data-wk="cardmeta"]{color:${C.fog} !important;font-size:10.5px !important}
[data-wk="voice"][data-me="0"]{${HERS}}
[data-wk="voice"][data-me="1"]{${MINE}}
[data-wk="voice"] > *{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="voice"][data-me="0"] [data-wk="voicetime"]{color:${C.fog} !important;opacity:1 !important}
[data-wk="voice"][data-me="0"] [data-wk="voicebar"] button{color:${C.red} !important}
[data-wk="voice"][data-me="0"] [data-wk="voicewave"] span{background:${C.gold} !important;opacity:.9 !important}
[data-wk="voice"][data-me="1"] *{color:${C.paper} !important}
[data-wk="voice"][data-me="1"] [data-wk="voicewave"] span{background:${C.paper} !important}
[data-wk="note"][data-part="pat"],[data-wk="note"][data-part="call"],[data-wk="note"][data-part="callsum"]{background:transparent !important;border:none !important;box-shadow:none !important;color:${C.fog} !important;font-size:11.5px !important;font-style:italic !important}
[data-wk="noteink"],[data-wk="callact"]{color:${C.fog} !important}
[data-wk="chatpanel"]{background:${C.head} !important;border-top:1px solid ${C.rule} !important}
[data-wk="chattoolicon"]{background:${C.paper} !important;border:1.5px solid ${C.rule} !important;border-radius:${ARCH} !important;box-shadow:inset 0 0 0 3px ${C.paper},inset 0 0 0 4px ${C.soft} !important}
[data-wk="chattoolglyph"],[data-wk="chattoolglyph"] svg{stroke:${C.red} !important;color:${C.red} !important}
[data-wk="chattoollabel"]{color:${C.fog} !important;font-family:${SERIF} !important}
[data-wk="quotedraft"]{background:${C.head} !important;border-top:1px solid ${C.rule} !important}
[data-wk="quote"]{background:${C.paper} !important;color:${C.fog} !important;border:none !important;border-left:2px solid ${C.gold} !important;border-radius:0 !important;opacity:1 !important;font-style:italic !important}
[data-wk="quoteicon"],[data-wk="quoteclear"]{color:${C.red} !important}

/* ───── 状态卡 ───── */
[data-wk="statecard"]{background:${STONE} !important;border:1.5px solid ${C.rule} !important;border-radius:4px !important;box-shadow:inset 0 0 0 4px ${C.stone},inset 0 0 0 5px ${C.gold} !important;--sc-heart-ink:${C.red} !important}
[data-wk="statehead"]{background:${C.head} !important;border-bottom:3px double ${C.gold} !important}
[data-wk="statehead"] *{color:${C.ink} !important}
[data-wk="statehead"] img,[data-wk="statehead"] [data-wk="avatar"]{border-radius:${ARCH} !important;box-shadow:${FRAME} !important}
[data-wk="statemood"]{display:inline-block !important;background:${C.red} !important;color:${C.paper} !important;border:none !important;border-radius:2px !important;padding:1px 8px !important;margin-right:4px !important;font-family:${SERIF} !important;letter-spacing:.08em !important}
[data-wk="statecard"] button[aria-pressed]{border-bottom:none !important;box-shadow:none !important;font-family:${SERIF} !important;letter-spacing:.16em !important}
[data-wk="statecard"] button[aria-pressed="true"]{background:${C.paper} !important;color:${C.red} !important;box-shadow:inset 0 -2px 0 ${C.red} !important}
[data-wk="statecard"] button[aria-pressed="false"]{background:transparent !important;color:${C.fog} !important}
[data-wk="stateseen"],[data-wk="statevoice"],[data-wk="statehistitem"]{${CARD}}
[data-wk="stateheartfill"] > div{background:linear-gradient(180deg,${C.red},${C.red2}) !important}
[data-wk="gazepage"]{background:${C.paper} !important;border:1.5px solid ${C.rule} !important;box-shadow:inset 0 0 0 4px ${C.paper},inset 0 0 0 5px ${C.soft} !important;border-radius:2px !important}
[data-wk="gazetitle"]{color:${C.ink} !important;font-family:${SERIF} !important;letter-spacing:.14em !important}
[data-wk="gazetab"]{border-radius:2px !important;clip-path:none !important;-webkit-mask:none !important;mask:none !important;font-family:${SERIF} !important}
[data-wk="gazetab"][aria-pressed="true"],[data-wk="gazetab"][data-on="1"]{background:${C.red} !important;color:${C.paper} !important}
[data-wk="gazetab"][aria-pressed="false"],[data-wk="gazetab"][data-on="0"]{background:transparent !important;color:${C.fog} !important;border:1px solid ${C.rule} !important}
[data-wk="gazeempty"]{background:${C.stone} !important;color:${C.ink} !important;border:none !important;border-radius:2px !important}
[data-wk="gazebtn"]{background:${C.red} !important;color:${C.paper} !important;border:none !important;border-radius:2px !important;box-shadow:none !important;font-family:${SERIF} !important}
[data-wk="gazecard"]{background:${C.paper} !important;border:1px solid ${C.rule} !important;border-radius:2px !important;box-shadow:none !important;transform:none !important}
[data-wk="gazecardname"]{color:${C.red} !important;font-family:${SERIF} !important}
[data-wk="gazecardtext"]{color:${C.fog} !important}
[data-wk="gazetape"]{background:rgba(184,155,94,.35) !important;border:none !important}

/* ───── 线下小结 ───── */
[data-part="offlog"] [data-wk="offlogtitle"]{color:${C.red} !important;font-family:${SERIF} !important;letter-spacing:.14em !important}
[data-part="offlog"] button{background:transparent !important;border:1px solid ${C.rule} !important;border-radius:2px !important;color:${C.ink} !important}

/* ───── 线下 / 通话 ───── */
[data-wk="offline"]:not([style*="url("]){background:${STONE} !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"]{width:28px !important;min-width:28px !important;height:28px !important;padding:0 !important;border:none !important;background:${svg(I_HINT)} center/contain no-repeat !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"] *{opacity:0 !important}
[data-wk="offline"] [data-wk="chathead"] button:last-child:not([data-wk]){background:${C.red} !important;border:none !important;color:${C.paper} !important;border-radius:2px !important;padding:4px 12px !important;font-family:${SERIF} !important;letter-spacing:.1em !important}
[data-wk="offline"] [data-wk="headname"] > div:last-child{white-space:normal !important}
[data-wk="offcomposer"]{background:${C.head} !important;border-top:1px solid ${C.rule} !important}
[data-wk="offcomposer"] textarea{background:${C.paper} !important;border:1.5px solid ${C.rule} !important;border-radius:2px !important;color:${C.ink} !important;font-family:${SERIF} !important}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"]{${BTN(I_PLUS)}}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"] *{opacity:0 !important}
[data-wk="offcomposer"] button:not([title]):not([data-wk]){${BTN(I_SEND)}}
[data-wk="offcomposer"] button:not([title]):not([data-wk]) *{opacity:0 !important}
[data-wk="offcard"]{${CARD}}
[data-wk="offcard"][data-me="1"]{background:${C.paper} !important;border:none !important;border-left:3px solid ${C.red} !important;border-radius:2px !important;box-shadow:none !important}
[data-wk="offname"]{color:${C.red} !important;font-family:${SERIF} !important;letter-spacing:.1em !important}
[data-wk="offtext"]{color:${C.ink} !important;font-family:${SERIF} !important}
[data-wk="offthought"]{color:${C.fog} !important;font-style:italic !important}
[data-wk="callbubble"]{${HERS}}
[data-wk="callmsg"][data-me="1"] [data-wk="callbubble"]{${MINE}}
[data-wk="callbubble"]::before,[data-wk="callbubble"]::after{content:none !important}
[data-wk="callbubble"][data-kind="typing"]{${HERS}}
[data-wk="callavatar"]{border-radius:${ARCH} !important;box-shadow:0 0 0 3px #2A211B,0 0 0 5px ${C.gold} !important}
[data-wk="call"][data-video="0"]{background:radial-gradient(ellipse at 50% 22%,rgba(217,193,137,.35),transparent 60%),linear-gradient(180deg,#3A2E25,#1E1813) !important}
`;
const pack = { kind: "chat-look", v: 1, name: NAME, look: { bubble, layout, customCSS: css.trim() }, assets: {} };
writeFileSync(join(here, NAME + "-美化.json"), JSON.stringify(pack));
// 淡彩版：聊天底换成一张钢笔淡彩（penwash 画的：玻璃瓶、罗马铜板、一块钱），别的都一样。
// 图用 pencil-case/penwash（PolyForm Noncommercial；pencil-case — hand-built drawing skills by 盏 & North. https://github.com/Qizhan7/pencil-case）
import { readFileSync, existsSync } from "node:fs";
const BG = join(here, "penwash-bg.jpg");
if (existsSync(BG)) {
  const ref = "iv_lymphapenwash";
  const bgCss = css.replace('[data-wk="chat"]:not([style*="url("]){background:${STONE} !important}'.replace("${STONE}", STONE),
    `[data-wk="chat"]:not([style*="url("]){background:#F0E8D8 url(${ref}) center bottom/100% auto no-repeat !important}`);
  const assets = { [ref]: "data:image/jpeg;base64," + readFileSync(BG).toString("base64") };
  // 按键也换成钢笔淡彩画的（penwash-icons.py 出的透明 PNG）
  const IC = join(here, "penwash-icons"), ic = k => { const f = join(IC, k + ".png"); if (!existsSync(f)) return null; const r = "iv_pw" + k; assets[r] = "data:image/png;base64," + readFileSync(f).toString("base64"); return `background:url(${r}) center/contain no-repeat !important`; };
  const pick = [['[data-wk="chatplus"],[data-wk="offcomposer"] button[title="给 Ta 看真实照片"]', "plus"], ['[data-wk="send"],[data-wk="offcomposer"] button:not([title]):not([data-wk])', "send"], ['[data-wk="chatreply"]', "reply"], ['[data-wk="sameroom"]', "arch"], ['[data-wk="chatmore"]', "cols"], ['[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"]', "hint"]];
  const icCss = pick.map(([sel, k]) => { const b = ic(k); return b ? `${sel}{${b}}` : ""; }).join("\n");
  // 头像框：钢笔淡彩的月桂拱门，盖在她的头像外面（按钮那种用 ::after；顶栏那颗是 img，用 border-image 往外画）
  const fr = existsSync(join(IC, "frame.png")) ? (assets.iv_pwframe = "data:image/png;base64," + readFileSync(join(IC, "frame.png")).toString("base64"), "iv_pwframe") : null;
  const HERAV = '[data-wk="msg"][data-me="0"] button[data-wk="avatar"],[data-wk="cardrow"][data-me="0"] button[data-wk="avatar"],[data-wk="rpsingle"] > button[data-wk="avatar"]:first-child,[data-wk="body"] > [data-run]:not([data-wk]) > button[data-wk="avatar"]:first-child';
  const frCss = fr ? `${HERAV}{position:relative !important;overflow:visible !important;box-shadow:none !important}
${HERAV.split(",").map(x => x + "::after").join(",")}{content:"" !important;position:absolute !important;left:-1% !important;right:-1% !important;top:-12% !important;bottom:-18% !important;background:url(${fr}) center/100% 100% no-repeat !important;pointer-events:none !important;z-index:2 !important}
${HERAV.split(",").map(x => x + " img").join(",")}{border-radius:0 !important;box-shadow:none !important;clip-path:inset(0 11% 0 11% round 40% 40% 3px 3px) !important}
[data-wk="chat"] [data-wk="chathead"] img[data-wk="avatar"]{box-shadow:none !important;border-style:solid !important;border-width:0 !important;border-image:url(${fr}) 40 34 40 34 fill / 9px 8px 10px 8px / 7px 6px 9px 6px stretch !important}` : "";
  const pack2 = { kind: "chat-look", v: 1, name: "罗马淡彩", look: { bubble, layout, customCSS: (bgCss + "\n/* 淡彩按键 */\n" + icCss + "\n/* 淡彩头像框 */\n" + frCss).trim() }, assets };
  writeFileSync(join(here, "罗马淡彩-美化.json"), JSON.stringify(pack2));
  console.log("淡彩版 ok", bgCss !== css);
}
console.log("ok", css.length);
