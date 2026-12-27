// 密友私信（给 Riley Hart 做的，她 2026-12-19 在三个小样里选了 A）：照 Instagram 私信——
// 白底；他头像外一圈「密友」绿环，顶栏名字下写「密友」带绿星；他的气泡浅灰圆泡，我的紫蓝渐变；
// 连发时贴着的那一边圆角收小；时间是居中的灰色小字；底栏是带细边的胶囊输入框，左边蓝色相机圆键、右边一颗心。
// 用法：node themes/close-friends/build.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const svg = s => "url(\"data:image/svg+xml;base64," + Buffer.from(s.replace(/>\s+</g, "><")).toString("base64") + "\")";
const NAME = "密友私信";
const C = { green: "#1DBF3A", greenSoft: "#E8F8EB", ink: "#111111", gray: "#EFEFEF", fog: "#8E8E8E", line: "#EFEFEF", white: "#FFFFFF", blue: "#0095F6", g1: "#7B4DFF", g2: "#A64BF4", g3: "#3D7BFF" };
const GRAD = `linear-gradient(135deg,${C.g1},${C.g2} 45%,${C.g3})`;

// 按键：照 IG 的线条图标，但都是这套自己画的
const H = inner => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'>${inner}</svg>`;
// 顶栏：摄像机（同屋键）、带圈的 i（更多）
const H_CAM = H(`<rect x='6' y='11' width='15' height='12' rx='3.5' fill='none' stroke='${C.ink}' stroke-width='2'/><path d='M21 15.5l6-3.5v10l-6-3.5z' fill='none' stroke='${C.ink}' stroke-width='2' stroke-linejoin='round'/>`);
const H_INFO = H(`<circle cx='17' cy='17' r='10' fill='none' stroke='${C.ink}' stroke-width='2'/><circle cx='17' cy='12.2' r='1.4' fill='${C.ink}'/><path d='M17 15.8v6.4' stroke='${C.ink}' stroke-width='2.2' stroke-linecap='round'/>`);
// 底栏：蓝色圆里一台小相机（加号）、渐变圆里的纸飞机（发送）、一颗空心（回复）
const I_PLUS = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><circle cx='17' cy='17' r='16' fill='${C.blue}'/><path d='M11 13.5h3l1.6-2h2.8l1.6 2h3a1.4 1.4 0 0 1 1.4 1.4v7.2a1.4 1.4 0 0 1-1.4 1.4H11a1.4 1.4 0 0 1-1.4-1.4v-7.2a1.4 1.4 0 0 1 1.4-1.4z' fill='none' stroke='#fff' stroke-width='1.8' stroke-linejoin='round'/><circle cx='17' cy='18.4' r='2.8' fill='none' stroke='#fff' stroke-width='1.8'/></svg>`;
const I_SEND = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${C.g1}'/><stop offset='.5' stop-color='${C.g2}'/><stop offset='1' stop-color='${C.g3}'/></linearGradient></defs><circle cx='17' cy='17' r='16' fill='url(#g)'/><path d='M24.5 9.5L8.8 15.6l6.3 2.4 2.4 6.3z' fill='none' stroke='#fff' stroke-width='1.9' stroke-linejoin='round'/><path d='M15.1 18l9.4-8.5' stroke='#fff' stroke-width='1.9' stroke-linecap='round'/></svg>`;
const I_REPLY = H(`<path d='M17 26s-9-5.6-9-11.7A4.8 4.8 0 0 1 17 11.6a4.8 4.8 0 0 1 9 2.7C26 20.4 17 26 17 26z' fill='none' stroke='${C.ink}' stroke-width='2.1' stroke-linejoin='round'/>`);
// 小绿星（「密友」标志）
const I_HINT = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><circle cx='17' cy='17' r='14' fill='none' stroke='${C.green}' stroke-width='2'/><path d='M17 9.5l1.9 4.6 4.6 1.9-4.6 1.9L17 22.5l-1.9-4.6-4.6-1.9 4.6-1.9z' fill='${C.green}'/></svg>`;
const STAR = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'><circle cx='10' cy='10' r='10' fill='${C.green}'/><path d='M10 4.6l1.6 3.3 3.6.5-2.6 2.5.6 3.6L10 12.8l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z' fill='#fff'/></svg>`;

const bubble = { myBg: C.g2, myText: "#FFFFFF", myBorder: "none", charBg: C.gray, charText: C.ink, charBorder: "none", radius: 22, shadow: "none", myAlpha: 100, charAlpha: 100 };
const layout = { bubble: "bubble", avatar: "all", name: false, gap: "tight", time: "show" };
const HERS = `background:${C.gray} !important;color:${C.ink} !important;border:none !important;box-shadow:none !important`;
const MINE = `background:${GRAD} !important;color:#fff !important;border:none !important;box-shadow:none !important`;
const CARD = `background:${C.white} !important;color:${C.ink} !important;border:1px solid ${C.line} !important;border-radius:18px !important;box-shadow:none !important`;
const BTN = (img, w = 34) => `width:${w}px !important;min-width:${w}px !important;height:${w}px !important;padding:0 !important;border:none !important;box-shadow:none !important;border-radius:50% !important;font-size:0 !important;color:transparent !important;background:${svg(img)} center/contain no-repeat !important`;
const RING = `0 0 0 2px #fff,0 0 0 4px ${C.green}`;

const css = `
/* ───── ${NAME} · 底：纯白 ───── */
[data-wk="chat"]{background-color:${C.white} !important}
[data-wk="chat"]:not([style*="url("]){background:${C.white} !important}
[data-wk="body"]{background:transparent !important}

/* 顶栏：白，名字粗体，下面一行「★ 密友」 */
[data-wk="chathead"]{background:${C.white} !important;border-bottom:1px solid ${C.line} !important;box-shadow:none !important}
[data-wk="headink"],[data-wk="headink"] *{color:${C.ink} !important}
[data-wk="headname"] > [data-wk="headink"]{font-weight:700 !important}
[data-wk="headname"],[data-wk="chat"] [data-wk="chathead"] button:has(> [data-wk="headname"]){flex:1 1 auto !important;min-width:0 !important}
[data-wk="chathead"] [data-wk="headink"] > svg[data-wk="headdim"]{display:none !important}
[data-wk="headdim"],[data-wk="headname"] > div:last-child{color:${C.fog} !important;white-space:nowrap !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"] > div:last-child{font-size:0 !important;display:flex !important;align-items:center !important;gap:4px !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"] > div:last-child::before{content:"" !important;width:13px !important;height:13px !important;background:${svg(STAR)} center/contain no-repeat !important;flex:none !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"] > div:last-child::after{content:"密友" !important;font-size:12px !important;font-weight:600 !important;color:${C.green} !important}
[data-wk="chat"] [data-wk="chathead"] img[data-wk="avatar"]{border-radius:50% !important;box-shadow:${RING} !important}
[data-wk="chatback"] svg{stroke:${C.ink} !important}
[data-wk="chatback"]{color:${C.ink} !important}
[data-wk="sameroom"]{${BTN(H_CAM, 30)}}
[data-wk="chatmore"]{${BTN(H_INFO, 30)}}
[data-wk="sameroom"] *,[data-wk="chatmore"] *{opacity:0 !important}
[data-wk="now"]{border-bottom:none !important}
[data-wk="now"][data-dev="0"]{background:${C.greenSoft} !important}
[data-wk="now"] [data-wk="headink"],[data-wk="now"] [data-wk="headink"] *{color:${C.ink} !important}
[data-wk="now"] [data-wk="headdim"],[data-wk="now"] [data-wk="headdim"] *{color:${C.green} !important;font-weight:600 !important;opacity:1 !important}
[data-wk="nowdot"]{background:${C.green} !important}

/* 头像：圆；他的外面一圈密友绿环，我的不加框 */
button[data-wk="avatar"],span[data-wk="avatar"],img[data-wk="avatar"]{border-radius:50% !important;box-shadow:none !important}
button[data-wk="avatar"] *,span[data-wk="avatar"] *{border-radius:50% !important}
[data-wk="msg"][data-me="0"] [data-wk="avatar"],[data-wk="cardrow"][data-me="0"] [data-wk="avatar"],[data-wk="rpsingle"] > [data-wk="avatar"]:first-child,[data-wk="body"] > [data-run]:not([data-wk]) > [data-wk="avatar"]:first-child{box-shadow:${RING} !important}
/* 连发时头像只留最后一条那颗（IG 就是这样） */
[data-wk="msg"][data-me="0"][data-last="0"] [data-wk="avatar"]{visibility:hidden !important}

/* ───── 气泡 ───── */
[data-wk="bubble"][data-kind="text"]{line-height:1.42 !important;padding:9px 14px !important;font-size:15px !important}
[data-wk="bubble"][data-kind="text"]::before,[data-wk="bubble"][data-kind="text"]::after{content:none !important}
[data-wk="bubble"][data-kind="text"][data-me="0"]{${HERS};border-radius:22px !important}
[data-wk="bubble"][data-kind="text"][data-me="1"]{${MINE};border-radius:22px !important}
/* 连发：贴着下一条/上一条的那一边收成小圆角 */
[data-wk="msg"][data-me="0"][data-last="0"] [data-wk="bubble"][data-kind="text"]{border-bottom-left-radius:6px !important}
[data-wk="msg"][data-me="0"][data-first="0"] [data-wk="bubble"][data-kind="text"]{border-top-left-radius:6px !important}
[data-wk="msg"][data-me="1"][data-last="0"] [data-wk="bubble"][data-kind="text"]{border-bottom-right-radius:6px !important}
[data-wk="msg"][data-me="1"][data-first="0"] [data-wk="bubble"][data-kind="text"]{border-top-right-radius:6px !important}
[data-wk="bubble"] [data-wk="quotetext"]{display:block !important;border-left:2px solid rgba(0,0,0,.18) !important;padding-left:8px !important;opacity:.7 !important}
[data-wk="msg"][data-me="1"] [data-wk="quotetext"]{border-left-color:rgba(255,255,255,.5) !important}
/* 他的「英语（中文）」：中文那段在下面，灰色小一号 */
[data-wk="translatebody"]{border-top:1px solid rgba(0,0,0,.07) !important;color:${C.fog} !important;font-size:13px !important}
[data-wk="translatebody"] > span:last-child{color:${C.fog} !important}
[data-wk="msg"][data-me="1"] [data-wk="translatebody"]{border-top-color:rgba(255,255,255,.3) !important;color:rgba(255,255,255,.85) !important}
[data-wk="msg"][data-me="1"] [data-wk="translatebody"] > span:last-child{color:rgba(255,255,255,.85) !important}
[data-wk="msg"] [data-wk="name"]{display:none !important}
[data-wk="bubble"][data-kind="typing"]{${HERS};border-radius:22px !important}
[data-wk="bubble"][data-kind="typing"]::before,[data-wk="bubble"][data-kind="typing"]::after{content:none !important}
[data-wk="typingdot"]{background:#B5B5B5 !important}

/* 时间：居中一行灰字，不要胶囊 */
[data-wk="time"] > span{background:transparent !important;border:none !important;box-shadow:none !important;color:${C.fog} !important;font-size:11.5px !important;font-weight:500 !important;min-width:150px !important}
[data-wk="name"],[data-wk="meta"]{color:${C.fog} !important}
[data-wk="msg"][data-last="0"] [data-wk="meta"]{display:none !important}
/* 已读：IG 是「已读」小灰字 */
[data-wk="meta"]{font-size:11px !important}

/* 动描/旁白/系统提示：不带框的一行灰色小字，跟气泡分开 */
[data-wk="narr"],[data-wk="myact"],[data-wk="sysnote"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="narrink"],[data-wk="myactink"]{display:block !important;background:transparent !important;border:none !important;box-shadow:none !important;color:${C.fog} !important;opacity:1 !important;font-size:12.5px !important}
[data-wk="narrink"]{text-align:center !important}
[data-wk="narrink"]::before{content:"✦ " !important;color:${C.green} !important}
[data-wk="narrbar"]{background:${C.white} !important;border:none !important}
[data-wk="narrkind"]{background:${C.gray} !important;border:none !important;color:${C.ink} !important}
[data-wk="narrkind"][data-on="1"]{background:${C.greenSoft} !important;color:${C.green} !important}
[data-wk="sysnotelabel"]{display:none !important}
[data-wk="sysnotetext"]{background:transparent !important;border:none !important;color:${C.fog} !important;font-size:11.5px !important}

/* 底栏：白，细边胶囊输入框；左蓝相机、右一颗心 */
[data-wk="composer"]{background:${C.white} !important;border-top:none !important;box-shadow:none !important;align-items:center !important;gap:8px !important}
[data-wk="composer"]::before,[data-wk="composer"]::after{content:none !important}
[data-wk="chatinput"]{background:${C.white} !important;border:1px solid #DBDBDB !important;border-radius:22px !important;color:${C.ink} !important}
[data-wk="chatinput"]::placeholder{color:${C.fog} !important}
[data-wk="chatplus"]{${BTN(I_PLUS)};transform:none !important;rotate:none !important}
[data-wk="send"]{${BTN(I_SEND)};opacity:1 !important}
[data-wk="chatreply"]{${BTN(I_REPLY, 32)}}
[data-wk="chatplus"] *,[data-wk="send"] *,[data-wk="chatreply"] *{opacity:0 !important}
[data-wk="chatplus"]:active,[data-wk="send"]:active,[data-wk="chatreply"]:active{transform:scale(.9) !important}
/* ───── 卡片 / 语音：白底细灰边圆角，像 IG 里分享过来的帖子 ───── */
[data-wk="transfercard"],[data-wk="photocard"],[data-wk="wxcard"],[data-wk="geocard"] > [data-wk="card"],[data-wk="namecard"],[data-part="offlog"],[data-wk="callpill"] > [data-wk="block"],[data-wk="rpcard"]{${CARD};overflow:hidden !important}
[data-wk="transfercard"] *,[data-wk="namecard"] *,[data-part="offlog"] *,[data-wk="geocard"] *,[data-wk="callpill"] *,[data-wk="photocard"] *,[data-wk="wxcard"] *,[data-wk="rpcard"] *{color:${C.ink} !important;border-color:${C.line} !important}
[data-wk="transferamount"],[data-wk="transfercur"],[data-wk="rpamount"]{color:${C.g2} !important}
[data-wk="transferfoot"]{background:transparent !important;border-top:1px solid ${C.line} !important}
[data-wk="transferbtn"][data-part="take"]{background:${C.blue} !important;color:#fff !important;border:none !important;border-radius:8px !important}
[data-wk="transferbtn"][data-part="back"]{background:${C.gray} !important;border:none !important;border-radius:8px !important}
[data-wk="cardmeta"]{color:${C.fog} !important;font-size:11px !important}
[data-wk="voice"][data-me="0"]{${HERS};border-radius:22px !important}
[data-wk="voice"][data-me="1"]{${MINE};border-radius:22px !important}
[data-wk="voice"] > *{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="voice"][data-me="0"]{color:${C.ink} !important}
[data-wk="voice"][data-me="0"] [data-wk="voicetime"]{color:${C.fog} !important;opacity:1 !important}
[data-wk="voice"][data-me="0"] [data-wk="voicebar"] button{color:${C.ink} !important}
[data-wk="voice"][data-me="0"] [data-wk="voicewave"] span{background:${C.ink} !important;opacity:.55 !important}
[data-wk="voice"][data-me="1"] *{color:#fff !important}
[data-wk="voice"][data-me="1"] [data-wk="voicewave"] span{background:#fff !important}
[data-wk="note"][data-part="pat"],[data-wk="note"][data-part="call"],[data-wk="note"][data-part="callsum"]{background:transparent !important;border:none !important;box-shadow:none !important;color:${C.fog} !important;font-size:11.5px !important}
[data-wk="noteink"],[data-wk="callact"]{color:${C.fog} !important}
[data-wk="chatpanel"]{background:${C.white} !important;border-top:1px solid ${C.line} !important}
[data-wk="chattoolicon"]{background:${C.gray} !important;border:none !important;border-radius:50% !important;box-shadow:none !important}
[data-wk="chattoolglyph"],[data-wk="chattoolglyph"] svg{stroke:${C.ink} !important;color:${C.ink} !important}
[data-wk="chattoollabel"]{color:${C.fog} !important}
/* 引用：IG 回复是一块淡灰小圆泡挂在上面 */
[data-wk="quotedraft"]{background:${C.white} !important;border-top:1px solid ${C.line} !important}
[data-wk="quote"]{background:${C.gray} !important;color:${C.fog} !important;border:none !important;border-radius:14px !important;opacity:1 !important}
[data-wk="quote"][data-me="1"]{background:#F1EAFE !important}
[data-wk="quoteicon"],[data-wk="quoteclear"]{color:${C.fog} !important}

/* ───── 状态卡：像点进他的主页，头上一圈密友绿环 ───── */
[data-wk="statecard"]{background:${C.white} !important;border:none !important;border-radius:22px !important;--sc-heart-ink:${C.g2} !important}
[data-wk="statehead"]{background:${C.white} !important;border-bottom:1px solid ${C.line} !important}
[data-wk="statehead"] *{color:${C.ink} !important}
[data-wk="statehead"] [data-wk="avatar"],[data-wk="statehead"] img{border-radius:50% !important;box-shadow:${RING} !important}
[data-wk="statemood"]{display:inline-block !important;background:${C.greenSoft} !important;color:${C.green} !important;border:none !important;border-radius:999px !important;padding:1px 9px !important;margin-right:4px !important;font-weight:600 !important}
[data-wk="statecard"] button[aria-pressed]{border-radius:999px !important}
[data-wk="statecard"] button[aria-pressed="true"]{background:${C.ink} !important;color:#fff !important}
[data-wk="statecard"] button[aria-pressed="false"]{background:${C.gray} !important;color:${C.ink} !important}
[data-wk="stateseen"],[data-wk="statevoice"],[data-wk="statehistitem"]{background:${C.gray} !important;color:${C.ink} !important;border:none !important;border-radius:18px !important;box-shadow:none !important}
[data-wk="stateheartfill"] > div{background:${GRAD} !important}
[data-wk="gazeempty"],[data-wk="gazetape"]{background:${C.greenSoft} !important;color:${C.green} !important;border:none !important}

/* ───── 线下小结卡 ───── */
[data-part="offlog"] [data-wk="offlogtitle"]{color:${C.ink} !important;font-weight:700 !important}
[data-part="offlog"] button{background:${C.gray} !important;border:none !important;border-radius:8px !important;color:${C.ink} !important}

/* ───── 线下 / 通话 ───── */
[data-wk="offline"]:not([style*="url("]){background:#FAFAFA !important}
[data-wk="offcomposer"]{background:${C.white} !important;border-top:1px solid ${C.line} !important}
[data-wk="offcomposer"] textarea{background:${C.white} !important;border:1px solid #DBDBDB !important;border-radius:22px !important;color:${C.ink} !important}
[data-wk="offcomposer"] button:not([title]):not([data-wk]){${BTN(I_SEND)}}
[data-wk="offcomposer"] button:not([title]):not([data-wk]) *{opacity:0 !important}
[data-wk="offcard"]{${CARD}}
[data-wk="offcard"][data-me="1"]{background:#F6F1FF !important;border:none !important;border-left:3px solid ${C.g2} !important;border-radius:8px !important}
[data-wk="offname"]{color:${C.ink} !important;font-weight:700 !important}
[data-wk="offtext"]{color:${C.ink} !important}
[data-wk="offthought"]{color:${C.fog} !important;font-style:italic !important}
[data-wk="callbubble"]{${HERS};border-radius:22px !important}
[data-wk="callmsg"][data-me="1"] [data-wk="callbubble"]{${MINE};border-radius:22px !important}
[data-wk="callbubble"]::before,[data-wk="callbubble"]::after{content:none !important}
[data-wk="callbubble"][data-kind="typing"]{${HERS}}
[data-wk="callavatar"]{border-radius:50% !important;box-shadow:0 0 0 3px #fff,0 0 0 6px ${C.green} !important}
[data-wk="call"][data-video="0"]{background:radial-gradient(ellipse at 50% 20%,rgba(166,75,244,.55),transparent 60%),radial-gradient(ellipse at 80% 90%,rgba(61,123,255,.45),transparent 55%),#16121F !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"]{width:28px !important;min-width:28px !important;height:28px !important;padding:0 !important;border:none !important;background:${svg(I_HINT)} center/contain no-repeat !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"] *{opacity:0 !important}
[data-wk="offline"] [data-wk="chathead"] button:last-child:not([data-wk]){background:${C.gray} !important;border:none !important;color:${C.ink} !important;border-radius:999px !important;padding:4px 12px !important;font-weight:600 !important}
[data-wk="offline"] [data-wk="headname"] > div:last-child{white-space:normal !important}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"]{${BTN(I_PLUS)}}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"] *{opacity:0 !important}
[data-wk="statecard"] button[aria-pressed]{border-bottom:none !important;box-shadow:none !important}
/* Ta 眼里：白纸、黑字，像他主页的「简介」 */
[data-wk="gazepage"]{background:${C.white} !important;border:1px solid ${C.line} !important;box-shadow:none !important}
[data-wk="gazetitle"]{color:${C.ink} !important;font-weight:700 !important}
[data-wk="gazetab"]{border-radius:999px !important;clip-path:none !important;-webkit-mask:none !important;mask:none !important}
[data-wk="gazetab"][aria-pressed="true"],[data-wk="gazetab"][data-on="1"]{background:${C.ink} !important;color:#fff !important}
[data-wk="gazetab"][aria-pressed="false"],[data-wk="gazetab"][data-on="0"]{background:${C.gray} !important;color:${C.ink} !important}
[data-wk="gazeempty"]{background:${C.greenSoft} !important;color:${C.ink} !important;border:none !important;border-radius:16px !important}
[data-wk="gazebtn"]{background:${C.blue} !important;color:#fff !important;border:none !important;border-radius:10px !important;box-shadow:none !important}
[data-wk="gazecard"]{background:${C.white} !important;border:1px solid ${C.line} !important;border-radius:16px !important;box-shadow:none !important;transform:none !important}
[data-wk="gazecardname"]{color:${C.ink} !important;font-weight:700 !important}
[data-wk="gazecardtext"]{color:${C.fog} !important}
[data-wk="gazetape"]{background:${C.greenSoft} !important;border:none !important}
`;
const pack = { kind: "chat-look", v: 1, name: NAME, look: { bubble, layout, customCSS: css.trim() }, assets: {} };
writeFileSync(join(here, NAME + "-美化.json"), JSON.stringify(pack));
console.log("ok", css.length);
