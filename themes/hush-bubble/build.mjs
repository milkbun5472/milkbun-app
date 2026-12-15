// 雾紫泡泡（给장산하做的，她 2026-12-14 选的 Bubble 风·更淡的雾紫）：像偶像私信软件，白顶栏、雾紫白底；
// 2026-12-14 照真 Bubble 截图改：顶栏居中名字+「bubble ♡」，她的话不包气泡、名字前 ARTIST 小牌、下面一道虚线，底是雾紫波点；
// 名字后面挂一枚小小的 HUSH；她的气泡白色软阴影，我的雾紫深紫字；时间两边各一小段声波；按键雾紫圆。用法：node themes/hush-bubble/build.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const svg = s => "url(\"data:image/svg+xml;base64," + Buffer.from(s.replace(/>\s+</g, "><")).toString("base64") + "\")";
const NAME = "雾紫泡泡";
const C = { purple: "#A47CF3", bg: "#F8F6FC", white: "#FFFFFF", lilac: "#D6CBF4", lilac2: "#CBBDF0", soft: "#F2EEFC", deep: "#4A3D72", accent: "#9B6BEF", ink: "#222222", fog: "#B2A8C6", line: "#ECE7F6" };

const WAVE = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 10'><g fill='${C.lilac2}'><rect x='1' y='4' width='2' height='2' rx='1'/><rect x='5' y='2.5' width='2' height='5' rx='1'/><rect x='9' y='0.5' width='2' height='9' rx='1'/><rect x='13' y='3' width='2' height='4' rx='1'/><rect x='17' y='1.5' width='2' height='7' rx='1'/><rect x='21' y='4' width='2' height='2' rx='1'/></g></svg>`;
const KEY = (inner) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><circle cx='17' cy='17' r='16' fill='${C.lilac}'/>${inner}</svg>`;
const I_PLUS = KEY(`<path d='M17 11v12M11 17h12' stroke='${C.deep}' stroke-width='2' stroke-linecap='round'/>`);
const I_SEND = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'><circle cx='17' cy='17' r='16' fill='${C.accent}'/><path d='M17 24V10.5M11 16.5L17 10.5L23 16.5' stroke='#fff' stroke-width='2.4' fill='none' stroke-linecap='round' stroke-linejoin='round'/></svg>`;
const I_REPLY = KEY(`<g fill='${C.deep}'><rect x='9.5' y='15' width='2.2' height='4' rx='1.1'/><rect x='13.4' y='12' width='2.2' height='10' rx='1.1'/><rect x='17.3' y='9.5' width='2.2' height='15' rx='1.1'/><rect x='21.2' y='13' width='2.2' height='8' rx='1.1'/></g>`);

const H = (inner) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 34 34'>${inner}</svg>`;
const H_SEARCH = H(`<circle cx='15' cy='15' r='7' fill='none' stroke='${C.ink}' stroke-width='2'/><path d='M20.2 20.2 L25.5 25.5' stroke='${C.ink}' stroke-width='2.2' stroke-linecap='round'/>`);
const H_MORE = H(`<circle cx='17' cy='10' r='2' fill='${C.ink}'/><circle cx='17' cy='17' r='2' fill='${C.ink}'/><circle cx='17' cy='24' r='2' fill='${C.ink}'/>`);
const bubble = { myBg: C.purple, myText: "#FFFFFF", myBorder: "none", charBg: C.white, charText: C.ink, charBorder: "none", radius: 18, shadow: "none", myAlpha: 100, charAlpha: 100 };
const layout = { bubble: "bubble", avatar: "all", name: true, gap: "normal", time: "show" };
const HERS = `background:${C.white} !important;color:${C.ink} !important;border:1px solid #EDE7F8 !important;border-radius:20px !important;box-shadow:0 2px 8px rgba(120,90,180,.12) !important`;
const MINE = `background:${C.purple} !important;color:#fff !important;border:none !important;border-radius:20px !important;box-shadow:none !important`;
const BTN = (img, w = 34) => `width:${w}px !important;min-width:${w}px !important;height:${w}px !important;padding:0 !important;border:none !important;box-shadow:none !important;border-radius:50% !important;font-size:0 !important;color:transparent !important;background:${svg(img)} center/contain no-repeat !important`;

const css = `
/* ───── ${NAME} · 底：雾紫白 ───── */
[data-wk="chat"]{background-color:${C.white} !important}
[data-wk="chat"]:not([style*="url("]){background:radial-gradient(circle,${C.soft} 3px,transparent 3.6px) 0 0/34px 34px,radial-gradient(circle,${C.soft} 3px,transparent 3.6px) 17px 17px/34px 34px,${C.white} !important}
[data-wk="body"]{background:transparent !important}

/* 顶栏：白，名字后面挂一枚 HUSH */
[data-wk="chathead"]{background:${C.white} !important;border-bottom:1px solid ${C.line} !important;box-shadow:none !important}
[data-wk="headink"],[data-wk="headink"] *{color:${C.ink} !important}
[data-wk="headname"] > [data-wk="headink"]{font-weight:700 !important;display:inline-flex !important;align-items:baseline !important;gap:6px !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"] > [data-wk="headink"]::after{content:"HUSH" !important;font-family:-apple-system,"Helvetica Neue",Arial,sans-serif !important;font-size:10px !important;font-weight:600 !important;letter-spacing:.08em !important;color:${C.accent} !important;background:${C.soft} !important;padding:1px 7px !important;border-radius:9px !important}
[data-wk="headdim"],[data-wk="headname"] > div:last-child{color:${C.fog} !important}
/* 名字旁边那颗下拉小箭头藏掉（她 2026-12-14）；点名字照旧能切换 */
[data-wk="chathead"] [data-wk="headink"] > svg[data-wk="headdim"]{display:none !important}
/* 照真的 Bubble：顶栏不放头像，名字居中，底下一行斜体小字「bubble ♡」（点它照旧切换模式） */
[data-wk="chat"] [data-wk="chathead"] img[data-wk="avatar"],[data-wk="chat"] [data-wk="chathead"] [data-wk="headme"]{display:none !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"]{flex:1 1 auto !important;align-items:center !important;text-align:center !important}
[data-wk="chat"] [data-wk="chathead"] button:has(> [data-wk="headname"]){flex:1 1 auto !important;justify-content:center !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"] > div:last-child{font-size:0 !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="headname"] > div:last-child::before{content:"bubble ♡" !important;font-size:12px !important;font-style:italic !important;font-weight:800 !important;letter-spacing:.02em !important;color:${C.deep} !important;font-family:-apple-system,"Helvetica Neue",Arial,sans-serif !important}
[data-wk="chatback"] svg{stroke:${C.ink} !important}
[data-wk="chatback"]{color:${C.ink} !important}
/* 右上照 Bubble：放大镜 + 竖三点（她 2026-12-14）。放大镜还是原来那颗「同屋」键，点了照旧 */
[data-wk="sameroom"]{${BTN(H_SEARCH, 32)}}
[data-wk="chatmore"]{${BTN(H_MORE, 32)}}
[data-wk="sameroom"] *,[data-wk="chatmore"] *{opacity:0 !important}
[data-wk="now"]{border-bottom:none !important}
[data-wk="now"][data-dev="0"]{background:${C.soft} !important}
[data-wk="now"] [data-wk="headink"],[data-wk="now"] [data-wk="headink"] *{color:${C.ink} !important}
[data-wk="now"] [data-wk="headdim"],[data-wk="now"] [data-wk="headdim"] *{color:${C.accent} !important;font-weight:600 !important;opacity:1 !important}
[data-wk="nowdot"]{background:${C.accent} !important}

/* 头像：圆，一圈雾紫细线 */
button[data-wk="avatar"],span[data-wk="avatar"],img[data-wk="avatar"]{border-radius:50% !important;box-shadow:0 0 0 1.5px ${C.lilac} !important}
button[data-wk="avatar"] *,span[data-wk="avatar"] *{border-radius:50% !important}
[data-wk="msg"][data-me="0"] [data-wk="avatar"],[data-wk="cardrow"][data-me="0"] [data-wk="avatar"]{box-shadow:0 0 0 2px #fff,0 0 0 3.6px ${C.accent},0 0 0 4.4px #F3A6D8 !important}

/* ───── 气泡 ───── */
[data-wk="bubble"][data-kind="text"]{line-height:1.5 !important}
[data-wk="bubble"][data-kind="text"][data-me="0"]{${HERS};border-radius:4px 22px 22px 22px !important;padding:11px 16px !important}
[data-wk="bubble"][data-kind="text"][data-me="1"]{${MINE};border-radius:22px 22px 4px 22px !important}
[data-wk="bubble"][data-kind="text"]{position:relative !important;overflow:visible !important}
[data-wk="bubble"][data-kind="text"]::before,[data-wk="bubble"][data-kind="text"]::after{content:none !important}
/* 照 Bubble：她的左上角是直角、我的右下角是直角，其余圆角（她 2026-12-14） */
[data-wk="bubble"] [data-wk="quotetext"]{display:block !important;border-left:2px solid ${C.lilac2} !important;padding-left:8px !important;opacity:.75 !important}
[data-wk="translatebody"]{border-top:1.5px dashed ${C.line} !important;color:${C.accent} !important}
[data-wk="translatebody"] > span:last-child{color:${C.accent} !important}
[data-wk="msg"][data-me="1"] [data-wk="translatebody"]{border-top-color:rgba(255,255,255,.35) !important;color:#fff !important}
[data-wk="msg"][data-me="1"] [data-wk="translatebody"] > span:last-child{color:#fff !important}
/* 名字前一枚 ARTIST 小牌 */
[data-wk="msg"] [data-wk="name"][data-me="1"]{display:none !important}
[data-wk="msg"] [data-wk="name"][data-me="0"]{display:inline-flex !important;align-items:center !important;gap:6px !important;color:${C.ink} !important;font-size:12.5px !important;font-weight:600 !important}
[data-wk="msg"] [data-wk="name"][data-me="0"]::before{content:"ARTIST" !important;font-family:-apple-system,"Helvetica Neue",Arial,sans-serif !important;font-size:9.5px !important;font-weight:800 !important;letter-spacing:.06em !important;color:#fff !important;background:${C.accent} !important;padding:2px 6px !important;border-radius:10px !important}
[data-wk="bubble"][data-kind="typing"]{${HERS}}
[data-wk="bubble"][data-kind="typing"]::before,[data-wk="bubble"][data-kind="typing"]::after{content:none !important}
[data-wk="typingdot"]{background:${C.lilac2} !important}

/* 时间：两边各一小段声波 */
[data-wk="time"] > span{display:inline-flex !important;align-items:center !important;justify-content:center !important;gap:7px !important;background:transparent !important;border:none !important;color:${C.fog} !important;font-size:11px !important}
[data-wk="time"] > span::before,[data-wk="time"] > span::after{content:"" !important;width:20px !important;height:9px !important;background:${svg(WAVE)} center/contain no-repeat !important}
[data-wk="name"],[data-wk="meta"]{color:${C.fog} !important}
[data-wk="msg"][data-last="0"] [data-wk="meta"]{display:none !important}

[data-wk="narr"],[data-wk="myact"],[data-wk="sysnote"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="narrink"],[data-wk="myactink"]{display:block !important;background:transparent !important;border:none !important;box-shadow:none !important;color:#8A80A0 !important;opacity:1 !important;font-style:italic !important}
[data-wk="narrink"]{text-align:center !important}
[data-wk="narrbar"]{background:${C.white} !important;border:none !important}
[data-wk="narrkind"]{background:${C.soft} !important;border:none !important;color:${C.accent} !important}
[data-wk="narrkind"][data-on="1"]{background:${C.lilac} !important;color:${C.deep} !important}
[data-wk="sysnotelabel"]{display:none !important}
[data-wk="sysnotetext"]{background:transparent !important;border:none !important;color:${C.fog} !important;font-size:11px !important}

/* 底栏：白，输入框雾紫 */
[data-wk="composer"]{background:${C.white} !important;border-top:1px solid ${C.line} !important;box-shadow:none !important;align-items:center !important;gap:8px !important}
[data-wk="composer"]::before,[data-wk="composer"]::after{content:none !important}
[data-wk="chatinput"]{background:${C.soft} !important;border:none !important;border-radius:18px !important;color:${C.ink} !important}
[data-wk="chatinput"]::placeholder{color:${C.fog} !important}
[data-wk="chatplus"]{${BTN(I_PLUS)};transform:none !important;rotate:none !important}
[data-wk="send"]{${BTN(I_SEND)};opacity:1 !important}
[data-wk="chatreply"]{${BTN(I_REPLY)}}
[data-wk="chatplus"] *,[data-wk="send"] *,[data-wk="chatreply"] *{opacity:0 !important}
[data-wk="chatplus"]:active,[data-wk="send"]:active,[data-wk="chatreply"]:active{transform:scale(.9) !important}

/* ───── 卡片 / 语音 ───── */
[data-wk="transfercard"],[data-wk="photocard"],[data-wk="wxcard"],[data-wk="geocard"] > [data-wk="card"],[data-wk="namecard"],[data-part="offlog"],[data-wk="callpill"] > [data-wk="block"],[data-wk="rpcard"]{${HERS};overflow:hidden !important}
[data-wk="transfercard"] *,[data-wk="namecard"] *,[data-part="offlog"] *,[data-wk="geocard"] *,[data-wk="callpill"] *,[data-wk="photocard"] *,[data-wk="wxcard"] *,[data-wk="rpcard"] *{color:${C.ink} !important;border-color:${C.line} !important}
[data-wk="transferamount"],[data-wk="transfercur"],[data-wk="rpamount"]{color:${C.accent} !important}
[data-wk="transferfoot"]{background:transparent !important;border-top:1px solid ${C.line} !important}
[data-wk="transferbtn"][data-part="take"]{background:${C.lilac} !important;color:${C.deep} !important;border:none !important}
[data-wk="transferbtn"][data-part="back"]{background:transparent !important;border:1px solid ${C.line} !important}
[data-wk="voice"][data-me="0"]{${HERS};border-radius:4px 22px 22px 22px !important}
[data-wk="voice"][data-me="1"]{${MINE};border-radius:22px 22px 4px 22px !important}
[data-wk="voice"] > *{background:transparent !important;border:none !important;box-shadow:none !important}
/* 她的语音：转写正文是黑字（跟文字气泡一样），只有波形和秒数是紫的（她 2026-12-14：语音没套） */
[data-wk="voice"][data-me="0"]{color:${C.ink} !important}
[data-wk="voice"][data-me="0"] [data-wk="voicetime"]{color:${C.accent} !important;opacity:1 !important}
[data-wk="voice"][data-me="0"] [data-wk="voicebar"] button{color:${C.accent} !important}
[data-wk="voice"][data-me="1"] *{color:#fff !important}
[data-wk="voice"][data-me="0"] [data-wk="voicewave"] span{background:${C.accent} !important;opacity:.75 !important}
/* 语音那一行 app 不给名字：至少照 Bubble 在框上面挂一枚 ARTIST */
[data-wk="cardrow"][data-me="0"][data-kind="voice"] [data-wk="voice"]{margin-top:24px !important}
[data-wk="cardrow"][data-me="0"][data-kind="voice"] [data-wk="voice"]::before{content:"ARTIST" !important;position:absolute !important;left:6px !important;top:-24px !important;font-family:-apple-system,"Helvetica Neue",Arial,sans-serif !important;font-size:9.5px !important;font-weight:800 !important;letter-spacing:.06em !important;line-height:1.6 !important;color:#fff !important;background:${C.accent} !important;padding:1px 7px !important;border-radius:10px !important;pointer-events:none !important}
[data-wk="voice"][data-me="1"] [data-wk="voicewave"] span{background:#fff !important}
[data-wk="note"][data-part="pat"],[data-wk="note"][data-part="call"],[data-wk="note"][data-part="callsum"]{background:transparent !important;border:none !important;box-shadow:none !important;color:${C.fog} !important;font-size:11.5px !important}
[data-wk="chatpanel"]{background:${C.white} !important;border-top:1px solid ${C.line} !important}
[data-wk="chattoolicon"]{background:${C.soft} !important;border:none !important;border-radius:16px !important;box-shadow:none !important}
[data-wk="chattoolglyph"],[data-wk="chattoolglyph"] svg{stroke:${C.accent} !important;color:${C.accent} !important}
[data-wk="chattoollabel"]{color:#8A80A0 !important}
[data-wk="quotedraft"]{background:${C.white} !important;border-top:1px solid ${C.line} !important}
[data-wk="quote"]{background:${C.soft} !important;color:#6E6488 !important;border:none !important;border-left:2px solid ${C.lilac2} !important;opacity:1 !important}
[data-wk="quoteicon"],[data-wk="quoteclear"]{color:${C.accent} !important}

/* ───── 状态卡 ───── */
[data-wk="statecard"]{background:${C.bg} !important;border:none !important;border-radius:20px !important;--sc-heart-ink:${C.accent} !important}
[data-wk="statehead"]{background:${C.white} !important;border-bottom:1px solid ${C.line} !important}
[data-wk="statehead"] *{color:${C.ink} !important}
[data-wk="statemood"]{display:inline-block !important;background:${C.lilac} !important;color:${C.deep} !important;border:none !important;border-radius:10px !important;padding:1px 8px !important;margin-right:4px !important}
[data-wk="statecard"] button[aria-pressed="true"]{background:${C.lilac} !important;color:${C.deep} !important}
[data-wk="stateseen"],[data-wk="statevoice"],[data-wk="statehistitem"]{${HERS}}
[data-wk="stateheartfill"] > div{background:${C.lilac2} !important}

/* ───── 线下 / 通话 ───── */
[data-wk="offline"]:not([style*="url("]){background:${C.bg} !important}
[data-wk="offcomposer"]{background:${C.white} !important;border-top:1px solid ${C.line} !important}
[data-wk="offcomposer"] textarea{background:${C.soft} !important;border:none !important;border-radius:18px !important;color:${C.ink} !important}
[data-wk="offcomposer"] button:not([title]):not([data-wk]){${BTN(I_SEND)}}
[data-wk="offcomposer"] button:not([title]):not([data-wk]) *{opacity:0 !important}
[data-wk="offcard"]{${HERS}}
[data-wk="offcard"][data-me="1"]{background:${C.soft} !important;border:none !important;border-left:3px solid ${C.lilac2} !important;border-radius:6px !important}
[data-wk="offname"]{color:${C.accent} !important}
[data-wk="offtext"]{color:${C.ink} !important}
[data-wk="offthought"]{color:#8A80A0 !important;font-style:italic !important}
[data-wk="callbubble"]{${HERS}}
[data-wk="callmsg"][data-me="1"] [data-wk="callbubble"]{${MINE}}
[data-wk="callbubble"]::before,[data-wk="callbubble"]::after{content:none !important}
[data-wk="call"][data-video="0"]{background:radial-gradient(ellipse at 50% 25%,rgba(214,203,244,.45),transparent 60%),#2A2540 !important}
`;
const pack = { kind: "chat-look", v: 1, name: NAME, look: { bubble, layout, customCSS: css.trim() }, assets: {} };
writeFileSync(join(here, NAME + "-美化.json"), JSON.stringify(pack));
console.log("ok", css.length);
