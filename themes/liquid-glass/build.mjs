// 液态玻璃（她 2026-11-30，照 iMessage 那种做）：底是她自己配的图；气泡、按键都是玻璃——
// 我的是蓝玻璃（白字），他的是几乎无色的清玻璃（她 2026-11-30：「反了，他的白色我的蓝色，再透一点」）；玻璃靠「轻糊 + 提亮 + 一圈白色内光、上沿最亮」做出鼓起来的厚度。
// 按键照 iMessage：顶栏左一颗圆返回、中间头像名字一颗胶囊、右边圆键；底栏左一颗圆加号、一条输入胶囊、蓝色圆发送。
// 网页做不出真机边缘那种折射，只能用内光模仿。用法：node themes/liquid-glass/build.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const svg = s => "url(\"data:image/svg+xml;base64," + Buffer.from(s.replace(/>\s+</g, "><")).toString("base64") + "\")";
const C = { ink: "#1C1C1E", sub: "rgba(28,28,30,.62)", fog: "rgba(60,60,67,.6)", blue: "#0A84FF", bg: "#EEF1F6" };

// 玻璃三种：清（我的气泡）、蓝（他的气泡）、亮（按键、顶栏胶囊、卡片）
const BLUR = (b, s = 1.5, l = 1.06) => `-webkit-backdrop-filter:blur(${b}px) saturate(${s}) brightness(${l}) !important;backdrop-filter:blur(${b}px) saturate(${s}) brightness(${l}) !important`;
// 只留上沿一道亮光、下沿一道淡光，不再一圈白边（她 2026-11-30：「外面的 border 不好看」）
const RIM = (c = "255,255,255", o = .95) => `inset 0 1px 1px rgba(255,255,255,${o}),inset 0 -1px 1.5px rgba(${c},.45)`;
// 两套：透（原来那套）／晴（她 2026-11-30 第二张参考图：我的是实一点的亮蓝、他的是奶白玻璃带一道细灰边）
const VARIANTS = {
  "液态玻璃": { clear: `background:rgba(255,255,255,.03) !important;${BLUR(2.5)};box-shadow:${RIM()} !important;border:none !important`,
    blue: `background:linear-gradient(180deg,rgba(90,160,255,.44),rgba(40,120,250,.52)) !important;${BLUR(2.5, 1.6, 1.04)};box-shadow:inset 0 1px 1px rgba(255,255,255,.55) !important;border:none !important;color:#fff !important;text-shadow:0 1px 2px rgba(0,50,150,.3) !important`,
    tailMe: "rgba(40,120,250,.52)", tailTa: "rgba(255,255,255,.32)", off: "-7.6px" },
  "晴空玻璃": { clear: `background:rgba(255,255,255,.42) !important;${BLUR(3, 1.5, 1.05)};box-shadow:inset 0 1px 1px #fff,0 0 0 .6px rgba(0,0,0,.10),0 2px 8px rgba(0,0,0,.05) !important;border:none !important`,
    blue: `background:linear-gradient(180deg,rgba(60,160,255,.70),rgba(24,132,255,.74)) !important;${BLUR(3, 1.5, 1.05)};box-shadow:inset 0 1px 1px rgba(255,255,255,.45) !important;border:none !important;color:#fff !important;text-shadow:none !important`,
    tailMe: "rgba(24,132,255,.74)", tailTa: "rgba(255,255,255,.42)", off: "-7px", tailBlur: true, tailEdge: true },
};
const G_BTN = `background:rgba(255,255,255,.55) !important;${BLUR(14, 1.8, 1.05)};box-shadow:${RIM()},0 3px 10px rgba(0,0,0,.10) !important;border:none !important`;
const G_PANEL = `background:rgba(255,255,255,.62) !important;${BLUR(20, 1.8, 1.04)};box-shadow:${RIM()},0 8px 26px rgba(0,0,0,.12) !important;border:none !important`;
const FONT = `font-family:-apple-system,"SF Pro Text","PingFang SC","Noto Sans CJK SC",sans-serif !important`;

// 按键里的字形（深灰描线，跟系统一样细）
const ICON = (inner, vb = "0 0 24 24") => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}' fill='none' stroke='${C.ink}' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'>${inner}</svg>`;
const I_PLUS = ICON(`<path d='M12 6 V18 M6 12 H18'/>`);
const I_BACK = ICON(`<path d='M14.5 5.5 L8 12 L14.5 18.5'/>`);
const I_HOUSE = ICON(`<path d='M4.5 11 L12 4.8 L19.5 11 V19 H14.5 V14 H9.5 V19 H4.5Z'/>`);
const I_MORE = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='${C.ink}'><circle cx='6' cy='12' r='1.7'/><circle cx='12' cy='12' r='1.7'/><circle cx='18' cy='12' r='1.7'/></svg>`;
const I_TYPING = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M4 11.5 C4 7.6 7.6 5 12 5 S20 7.6 20 11.5 S16.4 18 12 18 C10.9 18 9.9 17.8 9 17.5 L5.4 19 L6.2 15.8 C4.8 14.6 4 13.1 4 11.5Z' fill='none' stroke='${C.ink}' stroke-width='1.8' stroke-linejoin='round'/><circle cx='8.6' cy='11.6' r='1.2' fill='${C.ink}'/><circle cx='12' cy='11.6' r='1.2' fill='${C.ink}'/><circle cx='15.4' cy='11.6' r='1.2' fill='${C.ink}'/></svg>`;
const I_SEND = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><circle cx='16' cy='16' r='15' fill='${C.blue}'/><path d='M16 23.5 V9.5 M10 15 L16 9 L22 15' fill='none' stroke='#fff' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/></svg>`;
const I_PIC = ICON(`<rect x='3.5' y='5.5' width='17' height='13' rx='2.5'/><circle cx='9' cy='10' r='1.6'/><path d='M4 17 L9.5 12.5 L13 15.5 L15.5 13.5 L20 17.5'/>`);
const I_HINT = ICON(`<path d='M12 4 L13.6 10.4 L20 12 L13.6 13.6 L12 20 L10.4 13.6 L4 12 L10.4 10.4Z'/>`);

const TAIL = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 26'><path d='M26 0 C 26 9 22 13 17.5 15 C 15 16.2 14.5 20 15.4 23 C 15.8 24.4 16.4 25.3 16.8 25.8 C 11.5 25.6 6 22 0.5 18 L0 18 L0 0 Z'/></svg>`;
const TAIL_L = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 26'><path d='M0 0 C 0 9 4 13 8.5 15 C 11 16.2 11.5 20 10.6 23 C 10.2 24.4 9.6 25.3 9.2 25.8 C 14.5 25.6 20 22 25.5 18 L26 18 L26 0 Z'/></svg>`;
const TAIL_EDGE = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 26'><path d='M26 0 C 26 9 22 13 17.5 15 C 15 16.2 14.5 20 15.4 23 C 15.8 24.4 16.4 25.3 16.8 25.8 C 11.5 25.6 6 22 0.5 18' fill='none' stroke='rgba(0,0,0,.13)' stroke-width='.7'/></svg>`;
const TAIL_EDGE_L = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 26'><path d='M0 0 C 0 9 4 13 8.5 15 C 11 16.2 11.5 20 10.6 23 C 10.2 24.4 9.6 25.3 9.2 25.8 C 14.5 25.6 20 22 25.5 18' fill='none' stroke='rgba(0,0,0,.13)' stroke-width='.7'/></svg>`;
const bubble = { myBg: "rgba(40,120,250,.48)", myText: "#fff", myBorder: "none", charBg: "rgba(255,255,255,.03)", charText: C.ink, charBorder: "none", radius: 18, shadow: "none", myAlpha: 100, charAlpha: 100 };
const layout = { bubble: "bubble", avatar: "all", name: false, gap: "normal", time: "show" };
const CIRC = (w) => `width:${w}px !important;min-width:${w}px !important;height:${w}px !important;border-radius:50% !important;padding:0 !important;font-size:0 !important;color:transparent !important`;

const build = (NAME, V) => { const G_CLEAR = V.clear, G_BLUE = V.blue;
const css = `
/* ───── ${NAME} · 底 ───── */
/* 背景图她自己配：只给底色兜底，不写 background-image，不然盖掉她的图 */
[data-wk="chat"]{background-color:${C.bg} !important}
[data-wk="body"]{background-color:transparent !important}

/* 顶栏：整条透明，只留几颗玻璃键浮着——左圆返回、中间头像名字胶囊、右边圆键 */
[data-wk="chathead"]{background:transparent !important;border-bottom:none !important;box-shadow:none !important;gap:8px !important;-webkit-backdrop-filter:none !important;backdrop-filter:none !important}
[data-wk="chatback"]{${G_BTN};${CIRC(40)};display:flex !important;align-items:center !important;justify-content:center !important;flex-shrink:0 !important}
[data-wk="chatback"] svg{stroke:${C.ink} !important}
[data-wk="chatback"] > *:not(svg){font-size:12px !important;color:${C.ink} !important}
/* 中间那颗：头像在上、名字一颗小胶囊垫在头像下面（照 iMessage）；「说话 · 轻触切换」那行藏掉，切换点头像 */
[data-wk="chat"] [data-wk="chathead"]{position:relative !important;padding-bottom:30px !important;overflow:visible !important}
[data-wk="chat"] [data-wk="chathead"] > button:has(> [data-wk="headname"]){position:absolute !important;left:50% !important;bottom:2px !important;transform:translateX(-50%) !important;flex:0 0 auto !important;flex-direction:column !important;align-items:center !important;justify-content:center !important;gap:0 !important;min-width:0 !important}
[data-wk="chat"] [data-wk="headname"]{${G_BTN};border-radius:14px !important;padding:3px 12px !important;margin-top:-7px !important;position:relative !important;z-index:1 !important;text-align:center !important;max-width:70vw !important}
[data-wk="chat"] [data-wk="headname"] > div:last-child{display:none !important}
[data-wk="chat"] [data-wk="headname"] > [data-wk="headink"]{font-size:13px !important;justify-content:center !important}
[data-wk="headink"],[data-wk="headink"] *{color:${C.ink} !important}
[data-wk="headname"] > [data-wk="headink"]{${FONT};font-weight:600 !important;letter-spacing:0 !important}
[data-wk="headdim"],[data-wk="headname"] > div:last-child{color:${C.fog} !important;white-space:nowrap !important}
[data-wk="chathead"] [data-wk="headme"]{display:none !important}
[data-wk="chathead"] img[data-wk="avatar"]{width:46px !important;min-width:46px !important;height:46px !important;border-radius:50% !important;object-fit:cover !important;box-shadow:none !important}
[data-wk="sameroom"],[data-wk="chatmore"]{${G_BTN};${CIRC(40)};flex-shrink:0 !important}
[data-wk="chat"] [data-wk="chathead"] [data-wk="sameroom"]{margin-left:auto !important}
[data-wk="sameroom"]{background-image:${svg(I_HOUSE)} !important;background-position:center !important;background-size:20px 20px !important;background-repeat:no-repeat !important}
[data-wk="chatmore"]{background-image:${svg(I_MORE)} !important;background-position:center !important;background-size:20px 20px !important;background-repeat:no-repeat !important;margin-left:0 !important}
[data-wk="chatmore"] *,[data-wk="sameroom"] *{opacity:0 !important}
/* 日程条：一条玻璃，不要白底和硬线 */
[data-wk="now"]{border-bottom:none !important;margin:4px 12px 0 !important;border-radius:16px !important}
[data-wk="now"][data-dev="0"]{${G_BTN}}

/* 头像：圆，一圈细白边 */
button[data-wk="avatar"],span[data-wk="avatar"],img[data-wk="avatar"]{border-radius:50% !important;box-shadow:none !important;border:none !important}
button[data-wk="avatar"] *,span[data-wk="avatar"] *{border-radius:50% !important}

/* ───── 气泡：他的深蓝玻璃、我的清玻璃 ───── */
[data-wk="bubble"][data-kind="text"]{position:relative !important;overflow:visible !important;border-radius:18px !important;padding:10px 16px !important;${FONT};font-size:15.5px !important;line-height:1.38 !important}
[data-wk="bubble"][data-kind="text"][data-me="1"]{${G_BLUE}}
[data-wk="bubble"][data-kind="text"][data-me="0"]{${G_CLEAR};color:${C.ink} !important}
[data-wk="bubble"][data-kind="text"]::before,[data-wk="bubble"][data-kind="text"]::after{content:none !important}
/* 一串的最后一条带小尾巴（照 iOS 原样描）。她 2026-12-03：「气泡连接尾巴那里有点突兀看得见」——
   原来尾巴是另一层玻璃拼上去的，两层半透明各糊各的，接缝一定看得见。
   现在尾巴就是气泡自己：气泡往下多长 8px，用遮罩剪出「圆角身子 + 尾巴」一整块轮廓，只有一层玻璃，没有缝。
   遮罩会裁掉外面那圈细边（box-shadow），晴空的浅边改画在气泡里面（inset 圈 + 底线 + 另一角的弧 + 尾巴外沿） */
[data-wk="msg"]:not([data-last="0"]) [data-wk="bubble"][data-kind="text"]{padding-bottom:18px !important;border-bottom-left-radius:0 !important;border-bottom-right-radius:0 !important}
[data-wk="msg"]:not([data-last="0"]) [data-wk="bubble"][data-kind="text"]::after{content:none !important}
[data-wk="msg"]:not([data-last="0"]) [data-wk="bubble"][data-kind="text"][data-me="1"]{-webkit-mask:linear-gradient(#000 0 0) 0 0/100% calc(100% - 26px) no-repeat,linear-gradient(#000 0 0) 18px calc(100% - 8px)/calc(100% - 44px) 18px no-repeat,radial-gradient(circle at 100% 0,#000 17.6px,transparent 18px) 0 calc(100% - 8px)/18px 18px no-repeat,${svg(TAIL)} 100% 100%/26px 26px no-repeat !important;mask:linear-gradient(#000 0 0) 0 0/100% calc(100% - 26px) no-repeat,linear-gradient(#000 0 0) 18px calc(100% - 8px)/calc(100% - 44px) 18px no-repeat,radial-gradient(circle at 100% 0,#000 17.6px,transparent 18px) 0 calc(100% - 8px)/18px 18px no-repeat,${svg(TAIL)} 100% 100%/26px 26px no-repeat !important}
[data-wk="msg"]:not([data-last="0"]) [data-wk="bubble"][data-kind="text"][data-me="0"]{-webkit-mask:linear-gradient(#000 0 0) 0 0/100% calc(100% - 26px) no-repeat,linear-gradient(#000 0 0) 26px calc(100% - 8px)/calc(100% - 44px) 18px no-repeat,radial-gradient(circle at 0 0,#000 17.6px,transparent 18px) 100% calc(100% - 8px)/18px 18px no-repeat,${svg(TAIL_L)} 0 100%/26px 26px no-repeat !important;mask:linear-gradient(#000 0 0) 0 0/100% calc(100% - 26px) no-repeat,linear-gradient(#000 0 0) 26px calc(100% - 8px)/calc(100% - 44px) 18px no-repeat,radial-gradient(circle at 0 0,#000 17.6px,transparent 18px) 100% calc(100% - 8px)/18px 18px no-repeat,${svg(TAIL_L)} 0 100%/26px 26px no-repeat !important}
${V.tailEdge ? `[data-wk="msg"]:not([data-last="0"]) [data-wk="bubble"][data-kind="text"][data-me="0"]{box-shadow:inset 0 0 0 .7px rgba(0,0,0,.13),inset 0 1px 1px #fff !important;background:${svg(TAIL_EDGE_L)} 0 100%/26px 26px no-repeat,linear-gradient(rgba(0,0,0,.13),rgba(0,0,0,.13)) 26px calc(100% - 8px)/calc(100% - 44px) .7px no-repeat,radial-gradient(circle at 0 0,transparent 17.3px,rgba(0,0,0,.13) 17.4px,rgba(0,0,0,.13) 18px,transparent 18.2px) 100% calc(100% - 8px)/18px 18px no-repeat,rgba(255,255,255,.42) !important}
[data-wk="msg"]:not([data-last="0"]) [data-wk="bubble"][data-kind="text"]::before{content:none !important}` : ""}
[data-wk="bubble"] [data-wk="quotetext"]{display:block !important;border-left:2px solid rgba(255,255,255,.7) !important;padding-left:8px !important;opacity:.8 !important}
[data-wk="translatebody"]{border-top:1px solid rgba(255,255,255,.4) !important}
[data-wk="translatebutton"]{border-radius:6px !important}

/* 名字、时间、已读：小灰字直接压在图上，垫一点白光托着 */
[data-wk="name"]{color:${C.sub} !important;font-size:11px !important;text-shadow:0 0 4px rgba(255,255,255,.9) !important}
[data-wk="time"] > span{background:transparent !important;border:none !important;color:${C.sub} !important;${FONT};font-size:11.5px !important;text-shadow:0 0 4px rgba(255,255,255,.95),0 0 1px #fff !important;min-width:150px !important}
[data-wk="meta"]{color:${C.sub} !important;font-size:11px !important;text-shadow:0 0 4px rgba(255,255,255,.95) !important}
[data-wk="msg"][data-last="0"] [data-wk="meta"]{display:none !important}
[data-run][data-last="1"] + [data-wk="cardmeta"]{display:block !important;font-size:11px !important;color:${C.sub} !important;padding:2px 0 0 62px !important}
[data-run][data-last="1"] + [data-wk="cardmeta"][data-me="1"]{text-align:right !important;padding:2px 62px 0 0 !important}
[data-wk="bubble"][data-kind="typing"]{${G_CLEAR};border-radius:22px !important}
[data-wk="bubble"][data-kind="typing"]::before,[data-wk="bubble"][data-kind="typing"]::after{content:none !important}
[data-wk="typingdot"]{background:${C.ink} !important}

/* 动描、系统提示：不进玻璃，一行小字 */
[data-wk="narr"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="narrink"]{display:block !important;background:transparent !important;border:none !important;box-shadow:none !important;color:${C.sub} !important;opacity:1 !important;font-style:italic !important;text-align:center !important;text-shadow:0 0 4px rgba(255,255,255,.95) !important}
[data-wk="myact"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="myactink"]{background:transparent !important;border:none !important;color:${C.sub} !important;font-style:italic !important;text-shadow:0 0 4px rgba(255,255,255,.95) !important}
[data-wk="narrbar"]{background:transparent !important;border:none !important}
[data-wk="narrkind"]{${G_BTN};border-radius:14px !important;color:${C.ink} !important}
[data-wk="narrkind"][data-on="1"]{background:rgba(10,132,255,.85) !important;color:#fff !important}
[data-wk="sysnote"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="sysnotelabel"]{display:none !important}
[data-wk="sysnotetext"]{background:transparent !important;border:none !important;color:${C.sub} !important;font-size:11px !important;text-shadow:0 0 4px rgba(255,255,255,.95) !important}

/* 底栏：整条透明；左一颗圆加号、中间输入胶囊、发送是蓝色圆球、回复是一颗圆键 */
[data-wk="composer"]{background:transparent !important;border-top:none !important;box-shadow:none !important;align-items:center !important;gap:8px !important;-webkit-backdrop-filter:none !important;backdrop-filter:none !important}
[data-wk="composer"]::before,[data-wk="composer"]::after{content:none !important}
[data-wk="chatinput"]{${G_BTN};border-radius:22px !important;color:${C.ink} !important;${FONT};min-height:40px !important}
[data-wk="chatinput"]::placeholder{color:${C.fog} !important}
[data-wk="chatplus"],[data-wk="chatreply"]{${G_BTN};${CIRC(40)};transform:none !important;rotate:none !important}
[data-wk="chatplus"]{background-image:${svg(I_PLUS)} !important;background-position:center !important;background-size:22px 22px !important;background-repeat:no-repeat !important}
[data-wk="chatreply"]{background-image:${svg(I_TYPING)} !important;background-position:center !important;background-size:22px 22px !important;background-repeat:no-repeat !important}
[data-wk="send"]{${CIRC(34)};border:none !important;box-shadow:0 2px 8px rgba(10,132,255,.35) !important;background:${svg(I_SEND)} center/contain no-repeat !important;opacity:1 !important}
[data-wk="chatplus"] *,[data-wk="send"] *,[data-wk="chatreply"] *{opacity:0 !important}
[data-wk="chatplus"]:active,[data-wk="send"]:active,[data-wk="chatreply"]:active{transform:scale(.9) !important}

/* ───── 卡片：都是亮玻璃，圆角跟气泡一样大 ───── */
[data-wk="transfercard"],[data-wk="photocard"],[data-wk="wxcard"],[data-wk="geocard"] > [data-wk="card"],[data-wk="namecard"],[data-part="offlog"],[data-wk="callpill"] > [data-wk="block"],[data-wk="rpcard"]{${G_PANEL};border-radius:22px !important;overflow:hidden !important}
[data-wk="transfercard"] *,[data-wk="namecard"] *,[data-part="offlog"] *,[data-wk="geocard"] *,[data-wk="callpill"] *,[data-wk="photocard"] *,[data-wk="wxcard"] *{color:${C.ink} !important;border-color:rgba(60,60,67,.14) !important}
[data-wk="transferamount"],[data-wk="transfercur"]{color:${C.ink} !important}
[data-wk="transfernotch"]{display:none !important}
[data-wk="transferfoot"]{background:transparent !important}
[data-wk="transferbtn"]{border-radius:16px !important}
[data-wk="transferbtn"][data-part="take"]{${G_BTN};color:${C.ink} !important;font-weight:600 !important}
[data-wk="transferbtn"][data-part="back"]{${G_BTN}}
[data-wk="transfercard"][data-status="returned"]{opacity:.55 !important}
[data-wk="rpcard"] *{color:${C.ink} !important}
[data-wk="rpflap"],[data-wk="rpseal"],[data-wk="rpcorner"]{display:none !important}
[data-wk="rpcard"][data-status="done"]{opacity:.55 !important}
[data-wk="rpenvelope"]{${G_PANEL};border-radius:28px !important}
[data-wk="rpenvelope"] *{color:${C.ink} !important}
[data-wk="rpopenbtn"]{${G_BTN}}
[data-wk="rpopenbtn"] *{color:${C.ink} !important}
[data-wk="rpamount"]{color:${C.ink} !important}
[data-wk="photoface"]{border-radius:16px !important;background:rgba(255,255,255,.4) !important;border:none !important}
[data-wk="voice"][data-me]{${G_CLEAR};border-radius:22px !important}
[data-wk="voice"][data-me="1"]{${G_BLUE};border-radius:22px !important}
[data-wk="voice"] > *{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="voice"][data-me="1"] *{color:#fff !important}
[data-wk="voice"][data-me="1"] [data-wk="voicewave"] span{background:#fff !important}
[data-wk="voice"][data-me="0"] [data-wk="voicewave"] span{background:${C.ink} !important}
[data-wk="wxcardsky"] span[style*="999"],[data-wk="wxcardrain"]{background:rgba(255,255,255,.4) !important;border:none !important}
[data-wk="wxcardsay"]{background:transparent !important}
[data-wk="note"][data-part="pat"],[data-wk="note"][data-part="call"]{background:transparent !important;border:none !important;box-shadow:none !important;color:${C.sub} !important;font-size:11.5px !important;text-shadow:0 0 4px rgba(255,255,255,.95) !important}
[data-wk="note"][data-part="callsum"]{color:${C.sub} !important;background:transparent !important;border:none !important;text-shadow:0 0 4px rgba(255,255,255,.95) !important}
[data-wk="offlogtitle"],[data-wk="offlogopen"],[data-wk="offlogredo"],[data-wk="offlogundo"],[data-wk="offlogrestore"]{color:${C.blue} !important}
/* 加号面板：一块亮玻璃，图标格也是玻璃 */
[data-wk="chatpanel"]{${G_PANEL};border-radius:28px 28px 0 0 !important}
[data-wk="chattoolicon"]{${G_BTN};border-radius:18px !important}
[data-wk="chattoolglyph"],[data-wk="chattoolglyph"] svg{stroke:${C.ink} !important;color:${C.ink} !important}
[data-wk="chattoollabel"]{color:${C.sub} !important}
/* 引用 */
[data-wk="quotedraft"]{background:transparent !important;border-top:none !important}
[data-wk="quote"]{${G_BTN};border-radius:14px !important;color:${C.sub} !important;opacity:1 !important}
[data-wk="quoteicon"],[data-wk="quoteclear"]{color:${C.blue} !important}

/* ───── 状态卡：一整块亮玻璃 ───── */
[data-wk="statecard"]{${G_PANEL};border-radius:30px !important;--sc-heart-ink:${C.blue} !important}
[data-wk="statehead"]{background:transparent !important;border-bottom:1px solid rgba(60,60,67,.12) !important}
[data-wk="statehead"] *{color:${C.ink} !important}
[data-wk="statehead"] button{${G_BTN};border-radius:50% !important}
[data-wk="statemood"]{display:inline-block !important;background:rgba(10,132,255,.12) !important;color:${C.blue} !important;border:none !important;border-radius:10px !important;padding:1px 8px !important;margin-right:4px !important}
[data-wk="statecard"] div:has(> button[aria-pressed]){background:rgba(118,118,128,.14) !important;border:none !important;border-radius:12px !important;padding:2px !important;margin:12px 16px !important}
[data-wk="statecard"] button[aria-pressed]{color:${C.ink} !important;border:none !important;border-radius:10px !important;background:transparent !important}
[data-wk="statecard"] button[aria-pressed="true"]{background:#fff !important;box-shadow:0 2px 6px rgba(0,0,0,.12) !important}
[data-wk="stateseen"],[data-wk="statevoice"]{${G_BTN};border-radius:20px !important;margin:14px 16px 10px !important;color:${C.ink} !important}
[data-wk="statevoice"]{${G_CLEAR};border-radius:20px !important}
[data-wk="stateseen"] *{color:${C.ink} !important}
[data-wk="statevoice"] *{color:${C.ink} !important}
[data-wk="stateseen"] > span[aria-hidden],[data-wk="statevoice"] > span[aria-hidden]{display:none !important}
[data-wk="statewear"],[data-wk="statewear"] > span{background:rgba(255,255,255,.5) !important;border:none !important;border-radius:10px !important}
[data-wk="stateaff"]{background:transparent !important;border-top:1px solid rgba(60,60,67,.12) !important}
[data-wk="stateaff"] *{color:${C.ink} !important}
[data-wk="stateheartfill"] > div{background:${C.blue} !important}
[data-wk="statehistbtn"]{${G_BTN};color:${C.ink} !important;border-radius:14px !important}
[data-wk="statehistitem"]{${G_BTN};border-radius:20px !important;padding:14px 16px !important;margin:12px 0 !important}
[data-wk="statehistmood"]{background:rgba(10,132,255,.12) !important;color:${C.blue} !important;border:none !important;border-radius:8px !important}
[data-wk="gazepage"]{background-color:${C.bg} !important}
[data-wk="gazetab"]{${G_BTN};color:${C.ink} !important;border-radius:14px !important;clip-path:none !important}
[data-wk="gazetab"][data-on="1"]{background:${C.blue} !important;color:#fff !important}
[data-wk="gazecard"],[data-wk="gazeletter"],[data-wk="gazehistory"],[data-wk="gazeempty"]{${G_BTN};border-radius:20px !important;color:${C.ink} !important}
[data-wk="gazetape"]{background:rgba(10,132,255,.7) !important;border-radius:6px !important;box-shadow:none !important}

/* ───── 线下：同一套玻璃；他的卡蓝、我的清 ───── */
[data-wk="offline"]:not([style*="url("]){background-color:${C.bg} !important}
[data-wk="offline"] [data-wk="offbody"]{background:transparent !important}
[data-wk="offline"] [data-wk="chathead"] *{white-space:nowrap !important}
[data-wk="offline"] [data-wk="headname"] > div:last-child{white-space:normal !important;overflow:visible !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"]{${G_BTN};${CIRC(34)};background-image:${svg(I_HINT)} !important;background-position:center !important;background-size:18px 18px !important;background-repeat:no-repeat !important;flex-shrink:0 !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"] *{opacity:0 !important}
[data-wk="offline"] [data-wk="chathead"] button:last-child:not([data-wk]){${G_BTN};border-radius:16px !important;padding:4px 10px !important;color:${C.ink} !important;flex-shrink:0 !important}
[data-wk="offcomposer"]{background:transparent !important;border-top:none !important}
[data-wk="offcomposer"] textarea{${G_BTN};border-radius:22px !important;color:${C.ink} !important}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"]{${G_BTN};${CIRC(38)};background-image:${svg(I_PIC)} !important;background-position:center !important;background-size:20px 20px !important;background-repeat:no-repeat !important}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"] *{opacity:0 !important}
[data-wk="offcomposer"] button:not([title]):not([data-wk]){${CIRC(34)};border:none !important;box-shadow:0 2px 8px rgba(10,132,255,.35) !important;background:${svg(I_SEND)} center/contain no-repeat !important}
[data-wk="offcomposer"] button:not([title]):not([data-wk]) *{opacity:0 !important}
[data-wk="offcard"]{${G_CLEAR};border-radius:24px !important;color:${C.ink} !important}
[data-wk="offcard"] *{color:${C.ink} !important}
[data-wk="offcard"][data-me="1"]{${G_BLUE};border-radius:24px !important}
[data-wk="offcard"][data-me="1"] *{color:#fff !important}
[data-wk="offthought"]{background:transparent !important;border:none !important;font-style:italic !important;opacity:.85 !important}
[data-wk="offsay"]{background:transparent !important;border:none !important;font-weight:600 !important}
[data-wk="offreplyopt"]{${G_BTN};border-radius:18px !important;color:${C.ink} !important}

/* ───── 通话 ───── */
[data-wk="callbubble"]{${G_CLEAR};border-radius:22px !important;color:${C.ink} !important}
[data-wk="callmsg"][data-me="1"] [data-wk="callbubble"]{${G_BLUE};border-radius:22px !important}
[data-wk="callbubble"]::before,[data-wk="callbubble"]::after{content:none !important}
[data-wk="callbtns"] button > span:first-child{${G_BTN};border-radius:50% !important}
[data-wk="callbtns"] button:nth-child(2) > span:first-child{background:#FF3B30 !important;box-shadow:0 4px 14px rgba(255,59,48,.4) !important}
`;

const pack = { kind: "chat-look", v: 1, name: NAME, look: { bubble, layout, customCSS: css.trim() }, assets: {} };
writeFileSync(join(here, NAME + "-美化.json"), JSON.stringify(pack));
console.log("ok", NAME, css.length);
};
Object.entries(VARIANTS).forEach(([n, v]) => build(n, v));
