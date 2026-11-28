// 旧约新月（给闻玄做的，她 2026-11-28 定稿）：暗、细线、留白；背景图她自己配，这套只管底色兜底。
// 气泡是一张窄长的牌（只有上下两条银线，里面两根淡竖线收边）；她那串话第一条顶上横一截山楂枝、两粒红果；
// 头像圆，右上角挂一弯月牙（她那颗是金的）；已读是黑里一对金猫眼（煤球）；顶栏一弯描线月牙。
// 用法：node themes/moon-haw/build.mjs
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const svg = s => "url(\"data:image/svg+xml;base64," + Buffer.from(s.replace(/>\s+</g, "><")).toString("base64") + "\")";
const C = { bg: "#161417", bar: "rgba(13,11,13,.78)", card: "rgba(14,12,14,.84)", me: "rgba(50,22,30,.86)", line: "#CDC8CC", dim: "rgba(205,200,204,.26)",
  ink: "#ECE8EA", fog: "#9E999C", gold: "#C9A24F", eye: "#DDB24A", berry: "#A3202D", berry2: "#7C1821", leaf: "#7E8A74", solid: "#141214", solidMe: "#2E151C" };
const L1 = "1px solid " + C.line;
const NAME = "旧约新月";

// 山楂枝：一截细枝、两粒红果、一片叶
const TWIG = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 70 16'><path d='M1 11 C14 9,25 12,37 8 S58 6,69 3' stroke='#B9B2AD' stroke-width='1' fill='none' stroke-linecap='round'/><path d='M21 10 L25 3.5 M41 7 L43 12 M52 6 L55 2.5' stroke='#B9B2AD' stroke-width='.8' stroke-linecap='round'/><circle cx='25' cy='3.4' r='2.3' fill='${C.berry}'/><circle cx='28.4' cy='5.2' r='1.8' fill='${C.berry2}'/><circle cx='24.4' cy='2.6' r='.6' fill='#fff' opacity='.5'/><path d='M46 3.2 Q49.5 0 53 2.6 Q49.5 5.4 46 3.2Z' fill='${C.leaf}'/></svg>`;
// 一弯月牙（头像角上、顶栏、时间两侧都用它）
const MOON = (stroke, fill = "none", sw = 1.1) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'><path d='M12.5 2.2 A8 8 0 1 0 17.8 13.8 A6.4 6.4 0 1 1 12.5 2.2Z' fill='${fill}' stroke='${stroke}' stroke-width='${sw}' stroke-linejoin='round'/></svg>`;
// 顶栏下沿：两条细线夹一弯月牙，月牙尖上一粒金
const HEADORN = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 180 34'><path d='M8 10 H74 M106 10 H172' stroke='${C.line}' stroke-width='.7' opacity='.8'/><circle cx='4' cy='10' r='1.3' fill='${C.line}'/><circle cx='176' cy='10' r='1.3' fill='${C.line}'/><path d='M91.5 1.5 A8.4 8.4 0 1 0 97.2 16.2 A6.7 6.7 0 1 1 91.5 1.5Z' fill='none' stroke='#E7E2E5' stroke-width='.9'/><circle cx='97.2' cy='3.8' r='1.1' fill='${C.gold}'/><text x='90' y='31' text-anchor='middle' font-family='Georgia,serif' font-size='7.5' letter-spacing='5' fill='${C.fog}'>W Y N N</text></svg>`;
// 按键：加号＝一张描线塔罗牌；回复＝金眼睛的猫；发送＝一支斜插的木簪；房子＝一扇拱门、门上一弯月；更多＝三相月
const I_TAROT = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 30' fill='none' stroke='${C.line}' stroke-width='1.1'><rect x='5' y='2' width='16' height='26' rx='1'/><rect x='7.5' y='4.5' width='11' height='21' stroke-width='.6' opacity='.6'/><path d='M13 9.5 L14.2 13 L17.8 13.2 L15 15.4 L16 18.8 L13 16.8 L10 18.8 L11 15.4 L8.2 13.2 L11.8 13Z' stroke-width='.8' stroke-linejoin='round'/><path d='M13 21.5 V23.5 M12 22.5 H14' stroke-width='.8'/></svg>`;
const I_CAT = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='4 7 23 22'><path d='M11 27 C7.5 27 6.6 23.5 7.6 20.6 C8.6 17.6 10.8 16.3 11.4 13.6 L10.6 9.4 L12.6 11.2 C13.4 10.9 14.4 10.9 15.2 11.2 L17.2 9.4 L16.6 13.8 C17.6 16.2 19.6 18.2 19.8 21.6 C20 24.6 18.6 27 15.6 27 Z' fill='${C.solid}' stroke='${C.line}' stroke-width='.9' stroke-linejoin='round'/><path d='M19.2 25.6 C23.6 26.4 26.2 24 24.6 20.8 C23.6 18.8 21.4 19.6 22.2 21.2' fill='none' stroke='${C.line}' stroke-width='.9' stroke-linecap='round'/><ellipse cx='12.4' cy='14.2' rx='.9' ry='.55' fill='${C.eye}'/><ellipse cx='15.2' cy='14.2' rx='.9' ry='.55' fill='${C.eye}'/></svg>`;
const I_PIN = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 30 30'><path d='M5 25 L22 8' stroke='#B79A78' stroke-width='1.6' stroke-linecap='round'/><path d='M5 25 L22 8' stroke='#E9DDCC' stroke-width='.5' stroke-linecap='round' opacity='.6'/><path d='M20 6.5 L23.5 10' stroke='${C.gold}' stroke-width='1.2'/><circle cx='24.6' cy='5.4' r='3' fill='${C.berry}' stroke='${C.gold}' stroke-width='.8'/><circle cx='23.8' cy='4.6' r='.8' fill='#fff' opacity='.55'/></svg>`;
const I_DOOR = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 30' fill='none' stroke='${C.line}' stroke-width='1.1' stroke-linejoin='round'><path d='M5 28 V13 A8 8 0 0 1 21 13 V28 Z'/><path d='M13 28 V15' stroke-width='.6' opacity='.6'/><circle cx='16' cy='21' r='.9' fill='${C.line}' stroke='none'/><path d='M14.4 5.6 A3.4 3.4 0 1 0 16.6 10.4 A2.7 2.7 0 1 1 14.4 5.6Z' fill='${C.gold}' stroke='none'/></svg>`;
const I_PHASE = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 14' fill='none' stroke='${C.line}' stroke-width='1'><circle cx='7' cy='7' r='4.6'/><path d='M7 2.4 A4.6 4.6 0 0 1 7 11.6Z' fill='${C.line}' stroke='none'/><circle cx='20' cy='7' r='4.6' fill='${C.line}'/><circle cx='33' cy='7' r='4.6'/><path d='M33 2.4 A4.6 4.6 0 0 0 33 11.6Z' fill='${C.line}' stroke='none'/></svg>`;
const I_PIC = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 28' fill='none' stroke='${C.line}' stroke-width='1.1'><rect x='4' y='6' width='20' height='16' rx='1'/><path d='M4.6 20 L11 14 L15 18 L18.5 15 L23.4 19.5' stroke-linejoin='round'/><path d='M19.6 8.4 A2.4 2.4 0 1 0 21.2 11.8 A1.9 1.9 0 1 1 19.6 8.4Z' fill='${C.gold}' stroke='none'/></svg>`;
const I_HINT = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 26' fill='none' stroke='${C.line}' stroke-width='1.1'><path d='M13 3 L14.6 10.4 L22 12 L14.6 13.6 L13 21 L11.4 13.6 L4 12 L11.4 10.4Z' stroke-linejoin='round'/><circle cx='13' cy='12' r='1.2' fill='${C.gold}' stroke='none'/></svg>`;
// 火漆换成一枚月牙金印（转账收下）
const SEAL = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><circle cx='20' cy='20' r='17' fill='none' stroke='${C.gold}' stroke-width='1.2'/><circle cx='20' cy='20' r='13.5' fill='none' stroke='${C.gold}' stroke-width='.5' opacity='.7'/><path d='M22 10 A10 10 0 1 0 29.4 24.6 A8 8 0 1 1 22 10Z' fill='${C.gold}'/></svg>`;
// 好感：一轮会被灌满的月亮（遮罩）＋外圈
const BITE = "radial-gradient(circle at 91% 9%,transparent 17%,#000 calc(17% + .5px))";
const MOONMASK = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><circle cx='30' cy='30' r='29' fill='#000'/></svg>`;

const bubble = { myBg: C.solidMe, myText: C.ink, myBorder: "none", charBg: C.solid, charText: C.ink, charBorder: "none", radius: 0, shadow: "none", myAlpha: 100, charAlpha: 100 };
const layout = { bubble: "bubble", avatar: "all", name: true, gap: "normal", time: "show" };
// 牌：上下两条银线 + 里面两根淡竖线
const CARD = (bg) => `background:linear-gradient(${C.dim},${C.dim}) 6px 0/1px 100% no-repeat,linear-gradient(${C.dim},${C.dim}) calc(100% - 6px) 0/1px 100% no-repeat,${bg} !important;border:none !important;border-top:${L1} !important;border-bottom:${L1} !important;border-radius:0 !important`;
const SERIF = `font-family:Georgia,"Songti SC","Noto Serif CJK SC",serif !important`;

const css = `
/* ───── ${NAME} · 底 ───── */
/* 背景图她自己配：这里只给底色兜底，不写 background-image，不然盖掉她的图 */
[data-wk="chat"]{background-color:${C.bg} !important}
[data-wk="body"]{background-color:transparent !important}

/* 顶栏：半透明深色，不画下沿实线；名字下面一行描线月牙 */
[data-wk="chathead"]{background:${C.bar} !important;border-bottom:none !important;box-shadow:none !important;position:relative !important;overflow:visible !important;z-index:5 !important;-webkit-backdrop-filter:blur(6px) !important;backdrop-filter:blur(6px) !important}
[data-wk="chathead"]::after{content:"" !important;position:absolute !important;left:calc(50% - 80px) !important;top:calc(100% - 9px) !important;width:160px !important;height:30px !important;background:${svg(HEADORN)} center/contain no-repeat !important;pointer-events:none !important}
[data-wk="headink"],[data-wk="headink"] *{color:${C.ink} !important}
/* 日程条：紧贴顶栏下面（她 2026-11-28：「日程太矮了放高一点」），跟顶栏同一层半透明深色；顶上留一点给那弯月牙 */
[data-wk="now"][data-dev="0"]{background:${C.bar} !important;border-bottom:1px solid ${C.dim} !important;padding-top:26px !important;margin-top:0 !important}
[data-wk="now"]{border-bottom-color:${C.dim} !important}
[data-wk="now"] [data-wk="headink"]{${SERIF};letter-spacing:.06em !important}
[data-wk="nowdot"]{background:${C.gold} !important}
[data-wk="headname"] > [data-wk="headink"]{${SERIF};letter-spacing:.16em !important;font-weight:500 !important}
[data-wk="headdim"],[data-wk="headname"] > div:last-child{color:${C.fog} !important;letter-spacing:.12em !important}
[data-wk="chatback"] svg{stroke:${C.ink} !important}
[data-wk="sameroom"],[data-wk="chatmore"]{font-size:0 !important;color:transparent !important;padding:0 !important;border:none !important;box-shadow:none !important;background-color:transparent !important;border-radius:0 !important}
[data-wk="sameroom"]{background:${svg(I_DOOR)} center/contain no-repeat !important}
[data-wk="chatmore"]{background:${svg(I_PHASE)} center/contain no-repeat !important}
[data-wk="chatmore"] *,[data-wk="sameroom"] *{opacity:0 !important}
[data-wk="chathead"]{gap:8px !important}
[data-wk="chathead"] [data-wk="headname"]{flex:1 1 auto !important;min-width:120px !important}
[data-wk="chathead"] [data-wk="headname"] > div:last-child{white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important}
[data-wk="chathead"] [data-wk="sameroom"]{width:24px !important;min-width:24px !important;height:28px !important}
[data-wk="chathead"] [data-wk="chatmore"]{width:34px !important;min-width:34px !important;height:14px !important;margin-left:2px !important}

/* 头像：照片右上角被月亮咬掉一口；外面隔开一圈极淡的细线，也缺同一口（她 2026-11-28：黑框银框太实，不高级）。
   缺口只挖在照片上（mask 写在里面那层），外圈画在 ::before 上、自己再挖一次，她那颗缺口里亮一粒金 */
button[data-wk="avatar"],span[data-wk="avatar"],img[data-wk="avatar"]{border-radius:50% !important;box-shadow:none !important;border:none !important}
img[data-wk="avatar"],[data-wk="msg"] [data-wk="avatar"]:not(img) > *,[data-wk="cardrow"] [data-wk="avatar"]:not(img) > *,[data-wk="rpsingle"] > [data-wk="avatar"]:not(img) > *{-webkit-mask:${BITE} !important;mask:${BITE} !important;border-radius:50% !important}
[data-wk="msg"] [data-wk="avatar"]:not(img),[data-wk="cardrow"] [data-wk="avatar"]:not(img),[data-wk="rpsingle"] > [data-wk="avatar"]:not(img){position:relative !important;overflow:visible !important;background:transparent !important}
[data-wk="msg"] [data-wk="avatar"]:not(img)::before,[data-wk="cardrow"] [data-wk="avatar"]:not(img)::before,[data-wk="rpsingle"] > [data-wk="avatar"]:not(img)::before{content:"" !important;position:absolute !important;inset:-4px !important;border-radius:50% !important;border:1px solid rgba(205,200,204,.26) !important;-webkit-mask:${BITE} !important;mask:${BITE} !important;pointer-events:none !important;background:none !important;transform:none !important;width:auto !important;height:auto !important}
[data-wk="msg"][data-me="0"] [data-wk="avatar"]:not(img)::before,[data-wk="cardrow"][data-me="0"] [data-wk="avatar"]:not(img)::before,[data-wk="rpsingle"] > [data-wk="avatar"]:first-child:not(img)::before{border-color:rgba(201,162,79,.32) !important}
[data-wk="msg"] [data-wk="avatar"]:not(img)::after,[data-wk="cardrow"] [data-wk="avatar"]:not(img)::after,[data-wk="rpsingle"] > [data-wk="avatar"]:not(img)::after{content:none !important}
[data-wk="msg"][data-me="0"] [data-wk="avatar"]:not(img)::after,[data-wk="cardrow"][data-me="0"] [data-wk="avatar"]:not(img)::after,[data-wk="rpsingle"] > [data-wk="avatar"]:first-child:not(img)::after{content:"" !important;position:absolute !important;right:2px !important;top:2px !important;left:auto !important;width:4px !important;height:4px !important;border-radius:50% !important;background:${C.gold} !important;box-shadow:0 0 5px rgba(201,162,79,.8) !important;pointer-events:none !important;border:none !important;transform:none !important}
button[data-wk="avatar"] *,span[data-wk="avatar"] *{border-radius:50% !important}
/* 我的：整圆，不缺口（她 2026-11-28） */
[data-wk="msg"][data-me="1"] [data-wk="avatar"],[data-wk="msg"][data-me="1"] [data-wk="avatar"] > *,[data-wk="cardrow"][data-me="1"] [data-wk="avatar"],[data-wk="cardrow"][data-me="1"] [data-wk="avatar"] > *,[data-wk="msg"][data-me="1"] [data-wk="avatar"]:not(img)::before,[data-wk="cardrow"][data-me="1"] [data-wk="avatar"]:not(img)::before,[data-wk="rpsingle"] > [data-wk="rpcard"] + [data-wk="avatar"],[data-wk="rpsingle"] > [data-wk="rpcard"] + [data-wk="avatar"] > *,[data-wk="rpsingle"] > [data-wk="rpcard"] + [data-wk="avatar"]::before{-webkit-mask:none !important;mask:none !important}


/* 顶栏只留她一个（她 2026-11-28）：我的那颗藏掉；她那颗大一点，黑圈、右上一口月牙缺口；名字衬线、字距拉开 */
[data-wk="chathead"] [data-wk="headme"]{display:none !important}
/* 顶栏她那颗跟聊天里一样：照片缺一口、外面隔一圈淡金细线也缺同一口、缺口里一粒金。
   顶栏头像是 img 本身，没有外层能挂伪元素，所以全靠 mask 叠：线＝border、空隙＝padding，(照片圈 ∪ 外圈线) ∩ 缺口。
   金点放不进去：img 的照片铺满整个内容方框，缺口那块不管写什么底色都被照片盖着 */
[data-wk="chathead"] img[data-wk="avatar"]{width:46px !important;min-width:46px !important;height:46px !important;aspect-ratio:1 !important;box-sizing:border-box !important;padding:5px !important;border:1px solid rgba(201,162,79,.38) !important;border-radius:50% !important;object-fit:cover !important;margin-right:4px !important;
 -webkit-mask:radial-gradient(circle at 80% 20%,transparent 6px,#000 6.5px),radial-gradient(closest-side,#000 calc(100% - 6px),transparent calc(100% - 5.5px)),radial-gradient(closest-side,transparent calc(100% - 1.5px),#000 calc(100% - 1.2px)) !important;
 -webkit-mask-composite:source-in,source-over !important;
 mask:radial-gradient(circle at 80% 20%,transparent 6px,#000 6.5px),radial-gradient(closest-side,#000 calc(100% - 6px),transparent calc(100% - 5.5px)),radial-gradient(closest-side,transparent calc(100% - 1.5px),#000 calc(100% - 1.2px)) !important;
 mask-composite:intersect,add !important}
[data-wk="chat"] [data-wk="headname"] > [data-wk="headink"]{font-size:18px !important;letter-spacing:.28em !important;font-weight:400 !important}
[data-wk="chat"] [data-wk="headname"] > div:last-child{font-size:10px !important;letter-spacing:.2em !important;margin-top:2px !important}

/* ───── 气泡：一张窄长的牌 ───── */
[data-wk="bubble"][data-kind="text"]{position:relative !important;overflow:visible !important;${CARD(C.card)};box-shadow:0 6px 14px rgba(0,0,0,.45) !important;color:${C.ink} !important;${SERIF};letter-spacing:.09em !important;padding:10px 18px !important}
[data-wk="bubble"][data-kind="text"][data-me="1"]{${CARD(C.me)};border-top-color:rgba(214,170,182,.62) !important;border-bottom-color:rgba(214,170,182,.62) !important;color:#F3E8EB !important}
[data-wk="bubble"][data-kind="text"]::before,[data-wk="bubble"][data-kind="text"]::after{content:none !important}
/* 她那串话的第一条：顶上横一截山楂枝 */
[data-first="1"] [data-wk="bubble"][data-kind="text"][data-me="0"]::after,[data-wk="msg"]:not([data-first]) [data-wk="bubble"][data-kind="text"][data-me="0"]::after{content:"" !important;position:absolute !important;left:14px !important;top:-12px !important;width:76px !important;height:17px !important;background:${svg(TWIG)} left center/76px 17px no-repeat !important;border:none !important;transform:none !important;z-index:2 !important;pointer-events:none !important}
[data-wk="translatebody"]{border-top:1px solid ${C.dim} !important}
[data-wk="translatebody"],[data-wk="translatebody"] *{color:#CFC9CC !important;opacity:1 !important}
[data-wk="translatebody"] > span:first-child{color:${C.fog} !important;letter-spacing:.2em !important}
[data-wk="translatebutton"]{color:${C.fog} !important;border-color:${C.dim} !important;opacity:1 !important;border-radius:0 !important}
[data-wk="bubble"] [data-wk="quotetext"]{display:block !important;border-left:1px solid ${C.gold} !important;padding-left:8px !important;opacity:.72 !important}

/* 名字：每串第一条上面一行小字，衬线、字距拉开；她的名字淡金 */
[data-wk="name"]{color:${C.fog} !important;${SERIF};font-size:11px !important;letter-spacing:.22em !important;margin-bottom:12px !important}
[data-wk="msg"][data-me="0"] [data-wk="name"]{color:#BFA46A !important}
/* 时间：两弯月牙夹一行小字 */
[data-wk="time"]{position:relative !important}
[data-wk="time"] > span{display:inline-flex !important;align-items:center !important;justify-content:center !important;gap:10px !important;min-width:150px !important;background:transparent !important;border:none !important;color:${C.fog} !important;${SERIF};letter-spacing:.24em !important;font-size:11px !important}
[data-wk="time"] > span::before,[data-wk="time"] > span::after{content:"" !important;width:30px !important;height:1px !important;background:linear-gradient(90deg,transparent,${C.dim}) !important}
[data-wk="time"] > span::after{background:linear-gradient(90deg,${C.dim},transparent) !important}

/* 已读：只留一行小字（她 2026-11-28：不要眼睛） */
[data-wk="meta"]{color:${C.fog} !important;font-size:10.5px !important;letter-spacing:.18em !important;display:inline-flex !important;align-items:center !important;gap:6px !important}
[data-wk="msg"][data-last="0"] [data-wk="meta"]{display:none !important}
[data-run][data-last="1"] + [data-wk="cardmeta"]{display:block !important;font-size:10.5px !important;color:${C.fog} !important;padding:2px 0 0 62px !important;letter-spacing:.18em !important}
[data-run][data-last="1"] + [data-wk="cardmeta"][data-me="1"]{text-align:right !important;padding:2px 62px 0 0 !important}
[data-wk="bubble"][data-kind="typing"]{${CARD(C.card)}}
[data-wk="bubble"][data-kind="typing"]::before,[data-wk="bubble"][data-kind="typing"]::after{content:none !important}
[data-wk="typingdot"]{background:${C.eye} !important}

/* 动描：不进牌——一行斜体小字，两头各一弯小月 */
[data-wk="narr"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="narrink"]{display:block !important;background:transparent !important;border:none !important;border-radius:0 !important;box-shadow:none !important;color:#B9B2B6 !important;opacity:1 !important;${SERIF};font-style:italic !important;letter-spacing:.1em !important;text-align:center !important}
[data-wk="narrink"]::before{content:"☾ " !important;color:${C.gold} !important;font-style:normal !important}
[data-wk="narrink"]::after{content:" ☽" !important;color:${C.gold} !important;font-style:normal !important}
[data-wk="myact"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="myactink"]{background:transparent !important;border:none !important;color:#C7AEB5 !important;font-style:italic !important;${SERIF};letter-spacing:.08em !important}
[data-wk="narrbar"]{background:${C.bar} !important;border-top:1px solid ${C.dim} !important}
[data-wk="narrkind"]{color:${C.fog} !important;border:1px solid ${C.dim} !important;background:transparent !important;border-radius:0 !important}
[data-wk="narrkind"][data-on="1"]{color:${C.ink} !important;border-color:${C.line} !important}
/* 系统提示：不带框，一行小字 */
[data-wk="sysnote"]{background:transparent !important;border:none !important;box-shadow:none !important}
[data-wk="sysnotelabel"]{display:none !important}
[data-wk="sysnotetext"]{background:transparent !important;border:none !important;color:${C.fog} !important;font-size:11px !important;font-style:normal !important;letter-spacing:.14em !important}
[data-wk="sysnotetext"]::before{content:"✦ " !important;color:${C.gold} !important}

/* 底栏：半透明深色、一条淡线；输入框也是一张牌（只有上下线）；塔罗牌、木簪、金眼猫 */
[data-wk="composer"]{background:${C.bar} !important;border-top:1px solid ${C.dim} !important;box-shadow:none !important;align-items:center !important;gap:10px !important;-webkit-backdrop-filter:blur(6px) !important;backdrop-filter:blur(6px) !important}
[data-wk="composer"]::before,[data-wk="composer"]::after{content:none !important}
[data-wk="chatinput"]{background:rgba(10,9,10,.55) !important;border:none !important;border-top:1px solid rgba(205,200,204,.45) !important;border-bottom:1px solid rgba(205,200,204,.45) !important;border-radius:0 !important;color:${C.ink} !important;${SERIF};letter-spacing:.06em !important}
[data-wk="chatinput"]::placeholder{color:${C.fog} !important}
[data-wk="chatplus"],[data-wk="send"],[data-wk="chatreply"]{border:none !important;box-shadow:none !important;border-radius:0 !important;opacity:1 !important}
[data-wk="chatplus"]{width:28px !important;min-width:28px !important;height:32px !important;background:${svg(I_TAROT)} center/contain no-repeat !important;transform:none !important;rotate:none !important}
[data-wk="send"]{width:32px !important;min-width:32px !important;height:32px !important;background:${svg(I_PIN)} center/contain no-repeat !important}
[data-wk="chatreply"]{width:32px !important;min-width:32px !important;height:32px !important;background:${svg(I_CAT)} center/contain no-repeat !important}
[data-wk="chatplus"] *,[data-wk="send"] *,[data-wk="chatreply"] *{opacity:0 !important}
[data-wk="chatplus"]:active,[data-wk="send"]:active,[data-wk="chatreply"]:active{transform:scale(.9) !important}

/* ───── 卡片：都是同一张牌（上下线、淡竖线），不加花 ───── */
[data-wk="transfercard"],[data-wk="photocard"],[data-wk="wxcard"],[data-wk="geocard"] > [data-wk="card"],[data-wk="namecard"],[data-part="offlog"],[data-wk="callpill"] > [data-wk="block"],[data-wk="rpcard"]{position:relative !important;overflow:visible !important;${CARD(C.card)};box-shadow:0 6px 14px rgba(0,0,0,.45) !important}
[data-wk="transfercard"] *,[data-wk="namecard"] *,[data-part="offlog"] *,[data-wk="geocard"] *,[data-wk="callpill"] *,[data-wk="photocard"] *,[data-wk="wxcard"] *{color:${C.ink} !important;border-color:${C.dim} !important}
/* 转账：金额是一行金色衬线字；收下印一枚月牙金印 */
[data-wk="transferamount"],[data-wk="transfercur"]{color:${C.gold} !important;${SERIF}}
[data-wk="transferrule"]{border:none !important;height:1px !important;background:linear-gradient(90deg,transparent,${C.dim},transparent) !important}
[data-wk="transfernotch"]{display:none !important}
[data-wk="transferfoot"]{background:transparent !important;border-top:1px solid ${C.dim} !important}
[data-wk="transferbtn"]{border-radius:0 !important;${SERIF};letter-spacing:.1em !important}
[data-wk="transferbtn"][data-part="take"]{background:rgba(201,162,79,.16) !important;border:1px solid ${C.gold} !important;color:${C.gold} !important}
[data-wk="transferbtn"][data-part="back"]{background:transparent !important;border:1px solid ${C.dim} !important}
[data-wk="transferseal"]{border:none !important;box-shadow:none !important;color:transparent !important;width:42px !important;height:42px !important;background:${svg(SEAL)} center/contain no-repeat !important;font-size:0 !important}
[data-wk="transferseal"] *{opacity:0 !important}
[data-wk="transfercard"][data-status="accepted"] [data-wk="transferseal"]{transform:rotate(-14deg) !important}
[data-wk="transfercard"][data-status="returned"]{opacity:.5 !important}
[data-wk="transfercard"][data-status="returned"] [data-wk="transferseal"]{filter:grayscale(1) !important}
/* 红包：一张深酒红的牌，左上一截山楂枝；领完褪暗 */
[data-wk="rpcard"]{${CARD(C.me)}}
[data-wk="rpcard"]::before{content:"" !important;position:absolute !important;left:-8px !important;top:-11px !important;width:70px !important;height:16px !important;background:${svg(TWIG)} left center/70px 16px no-repeat !important;z-index:2 !important}
[data-wk="rpcard"] *{color:${C.ink} !important}
[data-wk="rpflap"],[data-wk="rpseal"],[data-wk="rpcorner"]{display:none !important}
[data-wk="rpcard"][data-status="done"]{opacity:.55 !important}
[data-wk="rpenvelope"]{background:radial-gradient(circle at 50% 30%,#3A1A22,#1A0E12 75%) !important;border:none !important;border-top:${L1} !important;border-bottom:${L1} !important;border-radius:0 !important;box-shadow:0 10px 30px rgba(0,0,0,.6) !important}
[data-wk="rpenvelope"] [data-wk="rparc"]{background:transparent !important;border:none !important}
[data-wk="rpenvelope"] *{color:${C.ink} !important}
[data-wk="rpenvelope"][data-stage="open"]{background:radial-gradient(circle at 50% 30%,#242025,${C.bg} 75%) !important}
[data-wk="rpopenbtn"]{background:transparent !important;border:1px solid ${C.gold} !important;box-shadow:0 0 0 4px rgba(13,11,13,.8),0 0 0 5px rgba(201,162,79,.4),0 0 18px rgba(201,162,79,.35) !important}
[data-wk="rpopenbtn"] *{color:${C.gold} !important}
[data-wk="rpamount"]{color:${C.gold} !important;${SERIF}}
[data-wk="rpavatar"]{border-radius:50% !important;box-shadow:0 0 0 1px ${C.line} !important}
/* 照片、语音 */
[data-wk="photocard"]{padding:10px 10px 12px !important}
[data-wk="photoface"]{border-radius:0 !important;background:#1F1C20 !important;border:1px solid ${C.dim} !important}
[data-wk="photoface"] *,[data-wk="phototext"],[data-wk="photocap"],[data-wk="photohint"]{color:${C.ink} !important}
[data-wk="photoface"] svg{stroke:${C.fog} !important}
[data-wk="voice"][data-me]{position:relative !important;${CARD(C.card)};overflow:visible !important}
[data-wk="voice"][data-me="1"]{${CARD(C.me)}}
[data-wk="voice"] > *{background:transparent !important;border:none !important;box-shadow:none !important;color:${C.ink} !important}
[data-wk="voicewave"] span{background:${C.line} !important}
/* 天气、位置、名片 */
[data-wk="wxcardsky"]{background:radial-gradient(circle at 80% 20%,rgba(201,162,79,.16),transparent 60%),transparent !important}
[data-wk="wxcardsky"] > div:first-child{background:radial-gradient(circle,rgba(205,200,204,.14),transparent 70%) !important}
[data-wk="wxcardsky"] svg{stroke:${C.line} !important}
[data-wk="wxcardsky"] span[style*="999"],[data-wk="wxcardrain"]{background:transparent !important;border:1px solid ${C.dim} !important;border-radius:0 !important}
[data-wk="wxcardtemp"]{${SERIF}}
[data-wk="wxcardsay"]{background:transparent !important;border-top:1px solid ${C.dim} !important}
[data-wk="geopin"]{background:${C.berry} !important;border-radius:50% 50% 50% 0 !important;box-shadow:0 0 0 1.4px ${C.line} !important}
[data-wk="geopinstem"]{background:${C.line} !important}
[data-wk="namecard"] img{border-radius:50% !important;box-shadow:0 0 0 1px ${C.line} !important}
/* 拍一拍、通话结束：一行衬线小字，两头月牙 */
[data-wk="note"][data-part="pat"],[data-wk="note"][data-part="call"]{display:inline-block !important;background:transparent !important;border:none !important;color:${C.fog} !important;${SERIF};padding:2px 6px !important;font-size:12px !important;letter-spacing:.12em !important;box-shadow:none !important}
[data-wk="note"][data-part="pat"]::before,[data-wk="note"][data-part="call"]::before{content:"☾ " !important;color:${C.gold} !important}
[data-wk="note"][data-part="call"] svg{stroke:${C.fog} !important}
[data-wk="note"][data-part="callsum"]{color:${C.fog} !important;${SERIF};font-style:italic !important;background:transparent !important;border:none !important}
[data-wk="noteink"]{color:${C.fog} !important}
/* 线下小结 */
[data-wk="offlogtitle"]{${SERIF};font-style:italic !important;letter-spacing:.2em !important;color:${C.gold} !important}
[data-wk="offlogopen"],[data-wk="offlogredo"],[data-wk="offlogundo"],[data-wk="offlogrestore"]{color:${C.gold} !important}
[data-wk="offlogtranscript"]{border-top:1px solid ${C.dim} !important}
/* 加号面板 */
[data-wk="chatpanel"]{background:${C.bar} !important;border-top:1px solid ${C.dim} !important}
[data-wk="chattoolicon"]{background:rgba(14,12,14,.7) !important;border:none !important;border-top:1px solid rgba(205,200,204,.45) !important;border-bottom:1px solid rgba(205,200,204,.45) !important;border-radius:0 !important;box-shadow:none !important}
[data-wk="chattoolglyph"],[data-wk="chattoolglyph"] svg{stroke:${C.ink} !important;color:${C.ink} !important}
[data-wk="chattoollabel"]{color:${C.fog} !important;letter-spacing:.08em !important}
/* 引用三处：左边一条金线 */
[data-wk="quotedraft"]{background:${C.bar} !important;border-top:none !important}
[data-wk="quote"]{background:rgba(14,12,14,.7) !important;color:${C.fog} !important;border:none !important;border-left:1px solid ${C.gold} !important;border-radius:0 !important;opacity:1 !important}
[data-wk="quote"][data-me="1"]{background:rgba(50,22,30,.7) !important}
[data-wk="quoteicon"],[data-wk="quoteclear"]{color:${C.gold} !important}

/* ───── 状态卡：一张夜里的大牌 ───── */
[data-wk="statecard"]{background:radial-gradient(ellipse at 50% 0%,rgba(201,162,79,.08),transparent 55%),${C.bg} !important;border:none !important;border-top:${L1} !important;border-radius:0 !important;box-shadow:0 12px 30px rgba(0,0,0,.55) !important;--sc-heart-ink:${C.gold} !important}
[data-wk="statehead"]{background:transparent !important;border-bottom:1px solid ${C.dim} !important}
[data-wk="statehead"] *{color:${C.ink} !important}
[data-wk="statehead"] button{border:1px solid ${C.dim} !important;border-radius:50% !important;background:transparent !important}
[data-wk="statemood"]{display:inline-block !important;background:transparent !important;border:1px solid ${C.gold} !important;color:${C.gold} !important;padding:1px 10px !important;margin-right:4px !important;border-radius:0 !important;${SERIF}}
[data-wk="statecard"] div:has(> button[aria-pressed]){background:transparent !important;border:none !important;border-top:1px solid ${C.dim} !important;border-bottom:1px solid ${C.dim} !important;border-radius:0 !important;padding:2px !important;margin:14px 16px !important}
[data-wk="statecard"] button[aria-pressed]{color:${C.fog} !important;border:none !important;border-radius:0 !important;background:transparent !important;${SERIF};letter-spacing:.14em !important}
[data-wk="statecard"] button[aria-pressed="true"]{color:${C.ink} !important;background:rgba(205,200,204,.08) !important}
[data-wk="stateseen"],[data-wk="statevoice"]{position:relative !important;overflow:visible !important;${CARD(C.card)};margin:20px 16px 12px !important;color:${C.ink} !important}
[data-wk="statevoice"]{${CARD(C.me)}}
[data-wk="stateseen"]::before{content:"" !important;position:absolute !important;left:-6px !important;top:-11px !important;width:70px !important;height:16px !important;background:${svg(TWIG)} left center/70px 16px no-repeat !important}
[data-wk="stateseen"] *,[data-wk="statevoice"] *{color:${C.ink} !important}
[data-wk="stateseen"] > span[aria-hidden],[data-wk="statevoice"] > span[aria-hidden]{display:none !important}
[data-wk="statewear"]{background:transparent !important;border:1px solid ${C.dim} !important;border-radius:0 !important}
[data-wk="statewear"] > span{background:transparent !important;border:1px solid ${C.dim} !important;border-radius:0 !important}
[data-wk="statevoicedel"],[data-wk="statevoiceclear"]{color:${C.gold} !important}
[data-wk="statevoice"] + div > button{background:transparent !important;color:${C.ink} !important;border:1px solid ${C.dim} !important;border-radius:0 !important}
/* 好感：一轮月亮，从下往上灌金 */
[data-wk="stateaff"]{background:transparent !important;border-top:1px solid ${C.dim} !important;position:relative !important;display:block !important;padding:18px 110px 20px 20px !important;min-height:104px !important;overflow:hidden !important}
[data-wk="stateaff"] *{color:${C.ink} !important}
[data-wk="stateheart"]{position:absolute !important;left:auto !important;right:28px !important;top:50% !important;bottom:auto !important;width:58px !important;height:58px !important;margin-top:-29px !important;transform:none !important;--sc-heart-mask:${svg(MOONMASK)} !important;filter:drop-shadow(0 0 8px rgba(201,162,79,.35)) !important}
[data-wk="stateheart"] > div{-webkit-mask-size:100% 100% !important;mask-size:100% 100% !important}
[data-wk="stateheartline"]{background:${C.line} !important;opacity:.7 !important}
[data-wk="stateheart"] > div:not([data-wk="stateheartline"]){inset:1px !important}
[data-wk="stateheartbase"]{background:${C.bg} !important;opacity:1 !important}
[data-wk="stateheartfill"] > div{background:linear-gradient(180deg,#E8CB84,${C.gold}) !important;opacity:1 !important}
[data-wk="stateheartknob"]{display:none !important}
[data-wk="stateheartnum"]{position:absolute !important;inset:0 !important;display:flex !important;align-items:center !important;justify-content:center !important;z-index:3 !important;transform:none !important;font:500 14px/1 Georgia,serif !important;color:${C.ink} !important;-webkit-text-stroke:0 !important;text-shadow:0 0 4px #000,0 0 2px #000 !important}
[data-wk="stateaffval"]{display:none !important}
/* 翻旧的 */
[data-wk="statehistbtn"]{background:transparent !important;color:${C.ink} !important;border:1px solid ${C.dim} !important;border-radius:0 !important}
[data-wk="statehistbtn"][data-part="back"]{display:inline-block !important;width:auto !important;padding:4px 16px !important}
[data-wk="statehisthead"] > :first-child{color:${C.ink} !important;${SERIF}}
[data-wk="statehisthead"] [data-wk="statevoiceclear"]{border:1px solid ${C.gold} !important;border-radius:0 !important;background:transparent !important}
[data-wk="statehistitem"]{position:relative !important;${CARD(C.card)};padding:16px 18px 14px !important;margin:14px 0 10px !important}
[data-wk="statehistmood"]{background:transparent !important;color:${C.gold} !important;border:1px solid ${C.gold} !important;border-radius:0 !important;padding:0 6px !important}
[data-wk="statehisttime"]{color:${C.fog} !important}
[data-wk="statehisttext"],[data-wk="statehistact"],[data-wk="statehistwear"]{color:${C.ink} !important}
[data-wk="statehisttext"]{${SERIF}}
[data-wk="statehistmeta"]{background:transparent !important;border-top:1px solid ${C.dim} !important;border-radius:0 !important}
[data-wk="statehistend"]{color:${C.fog} !important;letter-spacing:.3em !important}
[data-wk="statehistend"]::before{content:"☾ " !important;color:${C.gold} !important}
/* Ta 眼里：贴条换成一截山楂枝 */
[data-wk="gazepage"]{background:${C.bg} !important}
[data-wk="gazetitle"]{color:${C.ink} !important;${SERIF}}
[data-wk="gazetab"]{background:transparent !important;color:${C.fog} !important;border:1px solid ${C.dim} !important;border-radius:0 !important;clip-path:none !important}
[data-wk="gazetab"][data-on="1"]{color:${C.ink} !important;border-color:${C.line} !important}
[data-wk="gazetab"] *{clip-path:none !important}
[data-wk="gazestatus"]{color:${C.fog} !important}
[data-wk="gazecard"]{position:relative !important;overflow:visible !important;${CARD(C.card)}}
[data-wk="gazetape"]{background:${svg(TWIG)} center/contain no-repeat !important;width:60px !important;height:14px !important;box-shadow:none !important;border:none !important}
[data-wk="gazecardname"]{color:${C.ink} !important;${SERIF}}
[data-wk="gazecardtext"],[data-wk="gazecardtime"]{color:${C.fog} !important}
[data-wk="gazeletter"],[data-wk="gazehistory"],[data-wk="gazeempty"]{${CARD(C.card)};color:${C.ink} !important}
[data-wk="gazeletter"] *,[data-wk="gazehistory"] *,[data-wk="gazeempty"] *{color:${C.ink} !important}
[data-wk="gazeempty"] button{background:transparent !important;border:1px solid ${C.gold} !important;border-radius:0 !important;color:${C.gold} !important}

/* ───── 线下：同一张牌，一页页往下；心里话是斜体、前面一弯月 ───── */
[data-wk="offline"]:not([style*="url("]){background-color:${C.bg} !important}
[data-wk="offline"] [data-wk="chathead"]::after{content:none !important}
[data-wk="offline"] [data-wk="offbody"]{background:transparent !important;padding-top:26px !important}
[data-wk="offline"] [data-wk="chathead"] *{white-space:nowrap !important}
[data-wk="offline"] [data-wk="headname"] > div:last-child{white-space:normal !important;overflow:visible !important;line-height:1.35 !important;color:${C.fog} !important}
[data-wk="offline"] [data-wk="offtitle"],[data-wk="offline"] [data-wk="offtitle"] *,[data-wk="offline"] [data-wk="chatback"] *{color:${C.ink} !important}
[data-wk="offline"] [data-wk="offtitle"]{${SERIF};letter-spacing:.14em !important}
[data-wk="offline"] [data-wk="chatback"] svg{stroke:${C.ink} !important}
[data-wk="offline"] [data-wk="chathead"] button:last-child:not([data-wk]){background:transparent !important;color:${C.ink} !important;border:1px solid ${C.dim} !important;border-radius:0 !important;font-size:12px !important;padding:3px 8px !important;flex-shrink:0 !important}
[data-wk="offline"] [data-wk="chatmore"]{width:30px !important;min-width:30px !important;height:14px !important;flex-shrink:0 !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"]{width:22px !important;min-width:22px !important;height:24px !important;flex-shrink:0 !important;background:${svg(I_HINT)} center/contain no-repeat !important;border:none !important;box-shadow:none !important}
[data-wk="offline"] [data-wk="chathead"] button[title="给 Ta 一个提示"] *{opacity:0 !important}
[data-wk="offcomposer"]{background:${C.bar} !important;border-top:1px solid ${C.dim} !important}
[data-wk="offcomposer"] textarea{background:rgba(10,9,10,.55) !important;border:none !important;border-top:1px solid rgba(205,200,204,.45) !important;border-bottom:1px solid rgba(205,200,204,.45) !important;border-radius:0 !important;color:${C.ink} !important;${SERIF}}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"]{width:28px !important;min-width:28px !important;height:28px !important;border:none !important;box-shadow:none !important;font-size:0 !important;background:${svg(I_PIC)} center/contain no-repeat !important}
[data-wk="offcomposer"] button[title="给 Ta 看真实照片"] *{opacity:0 !important}
[data-wk="offcomposer"] button:not([title]):not([data-wk]){width:32px !important;min-width:32px !important;height:32px !important;background:${svg(I_PIN)} center/contain no-repeat !important;border:none !important;box-shadow:none !important;border-radius:0 !important}
[data-wk="offcomposer"] button:not([title]):not([data-wk]) *{opacity:0 !important}
[data-wk="offcard"]{position:relative !important;overflow:visible !important;${CARD(C.card)};box-shadow:0 6px 14px rgba(0,0,0,.45) !important}
[data-wk="offcard"][data-me="1"]{${CARD(C.me)}}
[data-wk="offcard"][data-me="0"]::before{content:"" !important;position:absolute !important;left:-6px !important;top:-11px !important;width:70px !important;height:16px !important;background:${svg(TWIG)} left center/70px 16px no-repeat !important}
[data-wk="offhead"] img,[data-wk="offhead"] [data-wk="avatar"]{border-radius:50% !important;overflow:hidden !important;box-shadow:0 0 0 1px ${C.line} !important}
[data-wk="offname"]{color:${C.gold} !important;${SERIF};font-style:italic !important;letter-spacing:.12em !important}
[data-wk="offtext"]{color:#DCD6D9 !important;${SERIF}}
[data-wk="offsay"]{color:#fff !important;background:transparent !important;border:none !important;font-weight:600 !important}
[data-wk="offthought"]{background:transparent !important;border:none !important;border-radius:0 !important;color:#B7A9AF !important;font-style:italic !important}
[data-wk="offthought"]::before{content:"☾ " !important;color:${C.gold} !important;font-style:normal !important}
[data-wk="offcardacts"] svg{stroke:${C.fog} !important;color:${C.fog} !important}
[data-wk="offreplyopt"]{background:rgba(14,12,14,.7) !important;border:none !important;border-top:1px solid ${C.dim} !important;border-bottom:1px solid ${C.dim} !important;border-radius:0 !important;color:${C.ink} !important}

/* ───── 通话 ───── */
[data-wk="callbubble"]{${CARD(C.card)};color:${C.ink} !important}
[data-wk="callmsg"][data-me="1"] [data-wk="callbubble"]{${CARD(C.me)}}
[data-wk="callbubble"]::before,[data-wk="callbubble"]::after{content:none !important}
[data-wk="callbubble"][data-kind="typing"]{${CARD(C.card)}}
[data-wk="callact"]{color:#B9B2B6 !important;font-style:italic !important}
[data-wk="callavatar"]{border-radius:50% !important;overflow:hidden !important;box-shadow:0 0 0 1px ${C.line},0 0 0 8px rgba(13,11,13,.8),0 0 0 9px rgba(201,162,79,.45) !important}
[data-wk="call"][data-video="0"]{background:radial-gradient(ellipse at 50% 22%,rgba(201,162,79,.12),transparent 55%),${C.bg} !important}
[data-wk="call"][data-video="0"] [data-wk="calltitle"]{color:${C.ink} !important;${SERIF};letter-spacing:.16em !important}
[data-wk="call"][data-video="0"] [data-wk="callhead"] > div:not([data-wk]){color:${C.fog} !important}
[data-wk="callbtns"] button > span:first-child{background:transparent !important;border-radius:50% !important;box-shadow:0 0 0 1px ${C.line} !important}
[data-wk="callbtns"] button > span:first-child svg{stroke:${C.ink} !important}
[data-wk="callbtns"] button:nth-child(2) > span:first-child{background:rgba(163,32,45,.85) !important;box-shadow:0 0 0 1px ${C.gold},0 0 14px rgba(163,32,45,.6) !important}
[data-wk="callbtns"] button:nth-child(2) > span:first-child svg{stroke:#fff !important}
[data-wk="call"][data-video="0"] [data-wk="callbtns"] button > span:last-child{color:${C.fog} !important}
`;

const pack = { kind: "chat-look", v: 1, name: NAME, look: { bubble, layout, customCSS: css.trim() }, assets: {} };
writeFileSync(join(here, NAME + "-美化.json"), JSON.stringify(pack));
console.log("ok", css.length);
