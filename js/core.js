const {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useContext,
  createContext,
  Fragment
} = React;
const h = React.createElement; // 简写，供查手机等新模块使用
// 字号跟着主题工作台「字体 → 字号」那根条走（她 2026-10-20）：只放大字，头像和间距不动。
//   接上的地方把 fontSize: 13 写成 fontSize: "calc(13px * var(--app-fs, 1))"；--app-fs 没设就是 1，原样。
function fsz(px) { return "calc(" + px + "px * var(--app-fs, 1))"; }

// ============================================================
// TOKENS — iOS glass home + calm interior. warm neutral base.
// ============================================================
const DEFAULT_THEME = {
  // 冷白（她 2026-11-17：「主题色是不是也得从米白换成冰白了，就是每个默认界面的背景底色」）
  bg: "#eceff3",
  bg2: "#f7f9fb",
  ink: "#1b1a17",
  sub: "#474c54",
  fog: "#9097a0",
  line: "#d9dfe6",
  accent: "#c25a4a",
  tint: "#3f6d8c",
  // 名片那层斜铺的淡色（她 2026-11-17：主屏换成冰白以后「秋秋那张名片背景要不要弄一下颜色」）。
  //   只管名片；日历今天那颗红圈照旧用 accent（她：「红圈不改吧」）。名片里挑过颜色（profile.color）还是听那个。
  cardTint: "#7f9cc2"
};
// 「米白」旧版那套配色（配色页一键换回）。look:"classic" 让主屏底、图标、档案桌面一起回到旧版
const THEME_CLASSIC = { bg: "#ece8e1", bg2: "#f6f4ef", sub: "#4b493f", fog: "#96938a", line: "#ddd8cd", cardTint: "#c25a4a", look: "classic" };
const THEME_ICE = { bg: DEFAULT_THEME.bg, bg2: DEFAULT_THEME.bg2, sub: DEFAULT_THEME.sub, fog: DEFAULT_THEME.fog, line: DEFAULT_THEME.line, cardTint: DEFAULT_THEME.cardTint, look: "" };
const ThemeContext = createContext(DEFAULT_THEME);
const useTheme = () => useContext(ThemeContext);
// 自带材质的页面也在渲染时取当前 pagecolor；别在模块加载时冻结预览颜色。
// aliases 把旧版面的纸色/墨色名称接到八支公共色，不改变它们原来的底稿。
function pagePalette(page, base, aliases = {}) {
  const studio = typeof window !== "undefined" && window.ThemeStudio;
  if (!studio || !studio.tokensFor) return base;
  const tokens = studio.tokensFor(page);
  if (!Object.keys(tokens).length) return base;
  const out = { ...base }, set = {};
  Object.keys(base).forEach(key => {
    const token = aliases[key] || key;
    if (Object.prototype.hasOwnProperty.call(tokens, token)) { out[key] = tokens[token]; set[key] = true; }
  });
  // 底换了深浅、淡字没跟着换（她 2026-12-01 截图：梦境页换成白底，「踩到它的那一步」「已经带出来了」那几行白字贴在白底上看不见）：
  //   自带夜色的页面，sub／fog／line 底稿是浅色；她只把底换白，这几支还是浅的。没被她单独换过、又跟底一样深浅的，就从正文色 ink 按比例调出来
  const lum = c => { const t = String(c || "").trim(); let m = /^#([0-9a-f]{6})$/i.exec(t), r, g, b;
    if (m) { r = parseInt(m[1].slice(0, 2), 16); g = parseInt(m[1].slice(2, 4), 16); b = parseInt(m[1].slice(4, 6), 16); }
    else if ((m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(t))) { r = +m[1]; g = +m[2]; b = +m[3]; } else return null;
    return (r * 299 + g * 587 + b * 114) / 1000; };
  const bgL = lum(out.bg), inkL = lum(out.ink);
  if ((set.bg || set.bg2) && bgL != null && inkL != null && Math.abs(bgL - inkL) > 90) {
    const share = { sub: "b3", fog: "73", line: "24" };
    Object.keys(share).forEach(k => { if (!(k in base) || set[k]) return; const l = lum(base[k]); if (l != null && Math.abs(l - bgL) < 90) out[k] = paletteAlpha(out.ink, share[k]); });
  }
  return out;
}

// 一处只有一支底稿色时，仍走同一个覆盖入口。
const pageColor = (page, key, base) => pagePalette(page, { [key]: base })[key];
// 透明度既支持旧六位色号，也支持工作台允许的 rgb/hsl/命名颜色。
function paletteAlpha(color, alpha) {
  const text = String(color || "");
  return /^#[0-9a-f]{6}$/i.test(text) ? text + alpha
    : "color-mix(in srgb, " + text + " " + (parseInt(alpha, 16) / 255 * 100) + "%, transparent)";
}
const AV_COLORS = ["#c25a4a", "#5a6357", "#4f5a63", "#7a6a5a", "#6d5a78", "#33322e"];
// 这两支是全 App 唯一的字体出口（四十来个文件、五千来处行内样式都从这儿取）。
// 写成 CSS 变量之后，「换字体」就只是改这两个变量——界面代码一处都不用动。
// ⚠️var() 里那串是兜底：没挑过字体、或者主题 CSS 没加载出来时，原样还是原来那套。
// 名单和变量怎么写在 js/font-choice.js，这儿不另抄一份。
const F_DISPLAY = "var(--f-display,'Fraunces',serif)";
// 所有「选一份文件」的地方都用这一个（她 2026-10-14：「把全部能发文件的地方都弄成公共的全部放行」）：
//   iPhone／小米的选择器照后缀清单把 .css、.epub、.srt 这类不认识的类型变灰，点都点不了；
//   所以一律放行，读进来以后由各处自己看是不是能用的（解析不出就提示换一份）。图片、视频那几处不走这个。
// 安卓上选文件（五次同一回事，记全了别再来回改）：
//   ① 10-18、10-19 Edge「导入文件只能选相册」：它见到 */* 当成要拍照；② 10-29 夸克/UC 同一个毛病；
//   ③ 10-29 又一台安卓写着 */* 也跳相册；④ 于是改成「安卓一律不写 accept」——
//   ⑤ 11-01 一台原来好好的（Edge）反而只剩「相机／摄像机／照片和视频」：有的系统见到没写 accept 也只给拍照和相册。
//   现在安卓一律写「只要文档和文字这两大类」：不带图片类型、不写后缀（后缀翻不出类型会整串退回去），
//   安卓会开「文件」选择器；①② 当时就是靠这一串好的，③⑤ 坏在 */* 和没写。json、txt、css、epub、docx、字体都在这几类里。
//   iOS 照旧 */*：那边写大类反而把 .css、.epub 变灰。
const ANDROID_FILE_ACCEPT = ua => /Android/.test(ua);
const ANY_FILE = (typeof navigator !== "undefined" && ANDROID_FILE_ACCEPT(navigator.userAgent || ""))
  ? "application/*,text/*,font/*"
  : "*/*";
// 选音频（群友 2026-12-20：iPhone「文件」里一首 4MB 的 .mp3，在一起听里选的时候是灰的）：iOS 上写 audio/* 会按「这文件归哪个 App」来认，
//   被音乐 App 认领的 mp3 就变灰——跟上面 .css、.epub 变灰一个毛病。iOS 照旧 */*，选进来再按类型和后缀认是不是音频；安卓写 audio/* 没出过事
const AUDIO_FILE = (typeof navigator !== "undefined" && ANDROID_FILE_ACCEPT(navigator.userAgent || "")) ? "audio/*" : "*/*";
const isAudioFile = f => !!f && (/^audio\//.test(f.type || "") || /\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|amr|caf|aiff?|wma|m4b)$/i.test(f.name || ""));
const F_BODY = "var(--f-body,'Archivo','Noto Serif SC',system-ui,sans-serif)";
// wk：主题工作室的挂点（不传就没有）。stroke 是【属性】不是行内样式，
// 所以皮肤那边 `stroke: X !important` 盖得住 color 传进来的那个值。
// 头像裁成一小张正方形的 dataURL：联机发给对面、造物集给 app 用的都是这一份；没设图、取不到就是空串
function smallAvatarUrl(char, px) {
  const AVATAR_PX = px || 64;
  return new Promise(done => {
    try {
      const raw = char && char.avatarImage ? (typeof resolveImg === "function" ? resolveImg(char.avatarImage) : char.avatarImage) : "";
      if (!raw || typeof Image === "undefined" || typeof document === "undefined") return done("");
      const img = new Image();
      if (/^https?:/.test(raw)) img.crossOrigin = "anonymous";
      const tm = setTimeout(() => done(""), 4000);
      img.onload = () => {
        clearTimeout(tm);
        try {
          const c = document.createElement("canvas"); c.width = c.height = AVATAR_PX;
          const x = c.getContext("2d"), s = Math.min(img.width, img.height) || 1;
          x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, AVATAR_PX, AVATAR_PX);
          done(c.toDataURL("image/jpeg", 0.75));
        } catch (e) { done(""); }
      };
      img.onerror = () => { clearTimeout(tm); done(""); };
      img.src = raw;
    } catch (e) { done(""); }
  });
}
function Svg({
  size = 18,
  color = "currentColor",
  sw = 1.6,
  children,
  style,
  wk
}) {
  return /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: sw,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "data-wk": wk || undefined,
    style: style
  }, children);
}
const IArrow = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M19 12H5M12 19l-7-7 7-7"
}));
const IPlus = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M12 5v14M5 12h14"
}));
const IX = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M18 6L6 18M6 6l12 12"
}));
// 置顶图钉
const IPin = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 15v5"
}));
// 让角色回复：闪光/召唤感的小图标
const ISpark = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M12 4c.4 3.6 1.9 5.1 5.5 5.5C13.9 9.9 12.4 11.4 12 15c-.4-3.6-1.9-5.1-5.5-5.5C10.1 9.1 11.6 7.6 12 4z"
}), /*#__PURE__*/React.createElement("path", {
  d: "M18.5 13.5c.2 1.6.8 2.2 2.4 2.4-1.6.2-2.2.8-2.4 2.4-.2-1.6-.8-2.2-2.4-2.4 1.6-.2 2.2-.8 2.4-2.4z"
}));
const ISend = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M7 11l5-5 5 5M12 6v13"
}));
const ITrash = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"
}));
const IPencil = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"
}));
const IChevD = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M6 9l6 6 6-6"
}));
const IChevR = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M9 6l6 6-6 6"
}));
const IDots = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("circle", {
  cx: "5",
  cy: "12",
  r: "1.4",
  fill: p.color || "currentColor"
}), /*#__PURE__*/React.createElement("circle", {
  cx: "12",
  cy: "12",
  r: "1.4",
  fill: p.color || "currentColor"
}), /*#__PURE__*/React.createElement("circle", {
  cx: "19",
  cy: "12",
  r: "1.4",
  fill: p.color || "currentColor"
}));
const IRefresh = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M3 12a9 9 0 019-9 9 9 0 016.7 3H21M21 3v5h-5M21 12a9 9 0 01-9 9 9 9 0 01-6.7-3H3M3 21v-5h5"
}));
const ICamera = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"
}), /*#__PURE__*/React.createElement("circle", {
  cx: "12",
  cy: "13",
  r: "4"
}));
const ICheck = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M20 6L9 17l-5-5"
}));
const IHeart = p => /*#__PURE__*/React.createElement(Svg, {
  ...p,
  fill: p.filled ? p.color : "none"
}, /*#__PURE__*/React.createElement("path", {
  d: "M20.8 5.6a5.4 5.4 0 00-7.7 0L12 6.7l-1.1-1.1a5.4 5.4 0 10-7.7 7.7L12 22l8.8-8.7a5.4 5.4 0 000-7.7z"
}));
const IPulse = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M3 12h4l2-6 4 12 2-6h6"
}));
const ISearch = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("circle", {
  cx: "11",
  cy: "11",
  r: "7"
}), /*#__PURE__*/React.createElement("path", {
  d: "M21 21l-4.3-4.3"
}));
// 论坛底栏 / 操作条用（与聊天、查手机同一套线性图标风格）
const IHome = p => h(Svg, p, h("path", { d: "M3 11l9-8 9 8" }), h("path", { d: "M5 10v10h5v-6h4v6h5V10" }));
const IMail = p => h(Svg, p, h("rect", { x: 3, y: 5, width: 18, height: 14, rx: 2 }), h("path", { d: "M3 7l9 6 9-6" }));
const IRepeat = p => h(Svg, p, h("path", { d: "M17 2l4 4-4 4" }), h("path", { d: "M3 11V9a4 4 0 014-4h14" }), h("path", { d: "M7 22l-4-4 4-4" }), h("path", { d: "M21 13v2a4 4 0 01-4 4H3" }));
const IBars = p => h(Svg, p, h("path", { d: "M4 20V10M10 20V4M16 20v-8M22 20H2" }));
// dock/app glyphs
const GMsg = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M21 11.5a8.4 8.4 0 01-12.3 7.5L3 21l1.9-5.7A8.4 8.4 0 1121 11.5z"
}));
const GConfig = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("circle", {
  cx: "12",
  cy: "12",
  r: "3.2"
}), /*#__PURE__*/React.createElement("path", {
  d: "M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"
}));
const GUs = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M12 21C6 16.5 3 13 3 9.2 3 6.5 5 4.5 7.5 4.5c1.7 0 3.3 1 4.5 2.6C13.2 5.5 14.8 4.5 16.5 4.5 19 4.5 21 6.5 21 9.2 21 13 18 16.5 12 21z"
}));
const GShop = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M4 7h16l-1.2 11.2a2 2 0 01-2 1.8H7.2a2 2 0 01-2-1.8L4 7zM8.5 7l3.5-4 3.5 4"
}));
// 外卖：一只打包袋，袋口折一道、系着一张小票（跟购物那只提手袋分开）
const GTakeout = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M6 8.5h12l-1 11a1.8 1.8 0 01-1.8 1.6H8.8A1.8 1.8 0 017 19.5L6 8.5zM5.5 8.5l1.2-4h10.6l1.2 4M10 12.5h4M9.5 15.5h5"
}));
const GBag = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M6 8h12l-.9 11a2 2 0 01-2 1.8H8.9a2 2 0 01-2-1.8L6 8zM9 8V6.5a3 3 0 016 0V8"
}));
const GUser = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M12 12a4 4 0 100-8 4 4 0 000 8zM5 20c0-3.3 3.1-6 7-6s7 2.7 7 6"
}));
// 地方：一扇门 + 门里透出来的光（不是房子外观——这个 app 讲的是「进去之后什么样」）
const GDwell = p => h(Svg, p, h("path", { d: "M5 21V5.5a1.5 1.5 0 011.5-1.5h11A1.5 1.5 0 0119 5.5V21" }), h("path", { d: "M3 21h18" }), h("path", { d: "M12 11.5v1.2" }), h("path", { d: "M9 8.2h6M9 16.4h6" }));
const GCarry = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M7 8V6.5A2.5 2.5 0 019.5 4h5A2.5 2.5 0 0117 6.5V8M5.5 8h13a1.5 1.5 0 011.5 1.6l-.7 9A2 2 0 0117.3 20.4H6.7a2 2 0 01-2-1.8l-.7-9A1.5 1.5 0 015.5 8zM12 12v3"
}));
// 钱包：钱夹 + 卡扣
const GWallet = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M4 7.5A2.5 2.5 0 016.5 5h11A1.5 1.5 0 0119 6.5V8M4 7.5v9A2.5 2.5 0 006.5 19h12a1.5 1.5 0 001.5-1.5V10a1.5 1.5 0 00-1.5-1.5H6.5A2.5 2.5 0 014 6.5M16 13.5a1 1 0 100 .01"
}));
// —— 行程活动图标 ——
const GCoffee = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M4 8h13v5a5 5 0 01-5 5H9a5 5 0 01-5-5V8zM17 9h2.5a2.5 2.5 0 010 5H17M7 3.5c0 1-.8 1.3-.8 2.3M11 3.5c0 1-.8 1.3-.8 2.3"
}));
const GBrief = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M4 8.5A1.5 1.5 0 015.5 7h13A1.5 1.5 0 0120 8.5v9a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 17.5zM9 7V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V7M4 12.5h16"
}));
const GPen = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M15.5 5.5l3 3M4 20l1-4L16.5 4.5a1.5 1.5 0 012 0l1 1a1.5 1.5 0 010 2L8 19l-4 1z"
}));
const GMeal = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M6 3v7a2 2 0 004 0V3M8 10v11M17 3c-1.5 0-2.5 2-2.5 5s1 4 2.5 4M17 12v9"
}));
const GMoon = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"
}));
const GWalk = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M12 21s-6-4.5-6-9.5a6 6 0 0112 0c0 5-6 9.5-6 9.5zM12 9.5a2 2 0 100 .01"
}));
const GChat = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M4 6.5A1.5 1.5 0 015.5 5h13A1.5 1.5 0 0120 6.5v8a1.5 1.5 0 01-1.5 1.5H9l-4 3v-3H5.5A1.5 1.5 0 014 14.5z"
}));
// 日记：合起来的手账本，书脊 + 书签
const GDiary = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M6.5 3.5h11a1.5 1.5 0 011.5 1.5v14a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 015 18.5V5a1.5 1.5 0 011.5-1.5z"
}), /*#__PURE__*/React.createElement("path", {
  d: "M9 3.5v6l2-1.4 2 1.4v-6"
}), /*#__PURE__*/React.createElement("path", {
  d: "M8.5 20.5V22"
}));
const GStudy = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M3.5 6.5l8.5-3 8.5 3-8.5 3-8.5-3z"
}), /*#__PURE__*/React.createElement("path", {
  d: "M7 8v4.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V8"
}), /*#__PURE__*/React.createElement("path", {
  d: "M20.5 6.5v4.5"
}));
// 周刊：对折的报纸（外壳 + 卷起的右页 + 栏目线）
// 同人文：翻开的书 + 一支笔尖，寓意「续写」
// 同人文底 nav 用：书架（三本书）
// 一起看：一格胶片，中间一个放映的三角
const IFilm = p => h(Svg, p, h("rect", { x: 3, y: 5, width: 18, height: 14, rx: 2 }), h("path", { d: "M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4" }), h("path", { d: "M10.5 10l3 2-3 2z" }));
const IShelf = p => h(Svg, p, h("path", { d: "M4 4v16M8 6v14M12 5v15" }), h("path", { d: "M15.5 6.2l4.4 1.2-3.8 13.6-4.4-1.2" }), h("path", { d: "M4 20h16" }));
// 加笔：一支笔尖压在纸上（同人文底栏中间那一枚）
const IQuill = p => h(Svg, p,
  h("path", { d: "M4 20.5c1.2-4.6 3.4-8.2 6.6-11.4" }),
  h("path", { d: "M9.6 10.1l4.3 4.3" }),
  h("path", { d: "M14.2 5.5l4.3 4.3-4.6 4.6-4.3-4.3z" }),
  h("path", { d: "M4 20.5l3.9-1.1" }));
// 作者榜：一叠稿纸，最上面那张有一道签名
const IAuthors = p => h(Svg, p,
  h("path", { d: "M7 3.5h10.5v14H7z" }),
  h("path", { d: "M4.5 6.5v14H15" }),
  h("path", { d: "M9.5 7h5.5M9.5 10h5.5" }),
  h("path", { d: "M9.8 14c1-1.1 1.9-1.1 2.6 0s1.6 1.1 2.6 0" }));
// 擂台：一个搭起来的台子——台面＋台腿＋台上两个人，上方吊着记分牌。
// （原来是天平，那是「辩论」的图；改名之后天平只说得了「判胜负」这一半，说不了「上台吵」那一半。）
const GDebate = p => h(Svg, p, h("path", { d: "M9.5 2.6v1.8M14.5 2.6v1.8" }), h("rect", { x: 8, y: 4.4, width: 8, height: 4.6, rx: 1 }), h("circle", { cx: 9, cy: 13.4, r: 1.7 }), h("circle", { cx: 15, cy: 13.4, r: 1.7 }), h("path", { d: "M3 16.4h18" }), h("path", { d: "M5.5 16.4V21M18.5 16.4V21" }));
// 联机：两台手机、中间一根线
const GNetRoom = p => h(Svg, p, h("rect", { x: 2.6, y: 5, width: 7, height: 12, rx: 1.6 }), h("rect", { x: 14.4, y: 7, width: 7, height: 12, rx: 1.6 }), h("path", { d: "M9.6 11c1.6-1.6 3.2-1.6 4.8 0" }), h("path", { d: "M5.2 14.6h1.8M17 16.6h1.8" }));
// 梦境：弯月 + 星
// 塔罗：两张摊开的牌 + 星
// 番茄钟：计时器（表身 + 顶钮 + 指针）
// 小游戏：游戏手柄（机身 + 十字键 + 两个圆钮）
// 互救台：带十字的救生圈；值班室：常亮的服务器；会客室：三把座椅围桌。
const GDuty = p => h(Svg, p, h("rect", { x: 4, y: 4.5, width: 16, height: 6, rx: 1.6 }), h("rect", { x: 4, y: 13.5, width: 16, height: 6, rx: 1.6 }), h("circle", { cx: 7.2, cy: 7.5, r: .8 }), h("circle", { cx: 7.2, cy: 16.5, r: .8 }), h("path", { d: "M10 7.5h6.5M10 16.5h6.5" }));

// 天气：一套线条画的天象（她 2026-09-04：「一起换了吧」——主屏上最后几个 emoji）。
// kind 由 wmoKind(code) 给：sun / partly / cloud / fog / storm / snow / rain。
// ⚠️和别的图标同一套画法（24 格、只描边、颜色从外面传），换主题跟着走。
const GWx = p => {
  const k = p && p.kind;
  const cloud = h("path", { d: "M7.6 19h9.1a3.4 3.4 0 000-6.8 4.8 4.8 0 00-9.2 1.1 2.9 2.9 0 00.1 5.7z" });
  const sun = h(React.Fragment, null,
    h("circle", { cx: "12", cy: "9.5", r: "3.6" }),
    h("path", { d: "M12 2.4v1.8M12 14.8v1.8M4.6 9.5h1.8M17.6 9.5h1.8M6.8 4.3l1.3 1.3M15.9 13.4l1.3 1.3M17.2 4.3l-1.3 1.3M8.1 13.4l-1.3 1.3" }));
  if (k === "sun") return h(Svg, p, sun);
  if (k === "cloud") return h(Svg, p, cloud);
  if (k === "fog") return h(Svg, p, cloud, h("path", { d: "M5 21.4h6M13.5 21.4h5.5" }));
  if (k === "storm") return h(Svg, p, cloud, h("path", { d: "M12.6 20.4l-2 2.9h3l-2 3" }));
  if (k === "snow") return h(Svg, p, cloud, h("path", { d: "M8.5 21.4v2.2M7.5 22.5h2M14.5 21.4v2.2M13.5 22.5h2" }));
  if (k === "rain") return h(Svg, p, cloud, h("path", { d: "M9 21v2.4M12.5 21v2.4M16 21v2.4" }));
  // partly：云后面露半个太阳
  return h(Svg, p,
    h("circle", { cx: "9.4", cy: "8.2", r: "3" }),
    h("path", { d: "M9.4 2.6v1.5M4.9 8.2H3.4M5.9 4.7L4.8 3.6M12.9 4.7L14 3.6M14.9 8.2h1" }),
    h("path", { d: "M10.6 19.6h6.6a3.1 3.1 0 000-6.2 4.4 4.4 0 00-8.4 1 2.7 2.7 0 001.8 5.2z" }));
};
// 「来这儿第几天」——名片底下那个数，开屏那行日子也是它。
// ⚠️数的是【日历天】，不是【过了几个 24 小时】。
//   原来写的是 floor((now - first) / 86400000) + 1：起点如果是晚上 9 点，
//   那这个数就在每天晚上 9 点翻，白天一整天都还停在昨天那个数
//   （她 2026-09-05 早上 9:29 报「昨天就是 63 天了，今天还显示 63」）。
//   翻页的时刻必须是【午夜】，所以两边都先落到当地的那一天上再相减。
// ⚠️用 round 不用 floor：夏令时那两天差的是 23 或 25 小时，floor 会少算一天。
// ── 梦里带出来的东西留不住（她 2026-09-05 同意的那一条）──────────────────
// 那几件不是买来的，是她从TA梦里拿出来的：所以它们该像梦一样，一段时间没人提起就淡掉。
// 这也顺手治了「只进不出」——名册里唯一自己会走的一类。
// 「提起过」＝这个名字出现在最近的对话里，那时把 keepTs 续上（见 app.js 那个 effect）。
// ⚠️只管 source==="dream" 的那些。买的和TA送的都是真东西，不许自己消失。
const DREAM_FADE_DAYS = 14;   // 这么久没被提起：开始变浅
const DREAM_GONE_DAYS = 30;   // 再没被提起：它自己回梦里去了
function dreamStage(item, now) {
  if (!item || item.source !== "dream") return "keep";
  const base = Number(item.keepTs || item.addedTs || 0);
  if (!base) return "keep";                       // 认不出日子的不删（照相册回收站那条）
  const d = ((now || Date.now()) - base) / 86400000;
  if (d >= DREAM_GONE_DAYS) return "gone";
  if (d >= DREAM_FADE_DAYS) return "fading";
  return "keep";
}
function homeDayNo(firstTs, now) {
  const f = Number(firstTs) || 0;
  if (!f) return 1;
  const a = new Date(f), b = now instanceof Date ? now : new Date(now || Date.now());
  const A = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const B = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.max(1, Math.round((B - A) / 86400000) + 1);
}
// 「来这儿第几天」的起点：这本档案里最早的那条东西（记忆 → 朋友圈 → 情书），算完顺手落一份 x_firstDayTs 给开屏读。
//   开屏跑在一切脚本之前，读不了 IDB，只认这份小缓存。原来只有主屏名片挂上来时才算、才写：
//   主屏没摆名片的人（她 2026-12-17 群里报「开屏显示第一天，里面数据还在」），开屏就永远是第 1 天。
//   现在开机读完存档也算一次（app.js），名片照旧调这一处。
function homeFirstTs() {
  const rd = (k, d) => { try { return (typeof loadJSON === "function" ? loadJSON(k, d) : d); } catch (e) { return d; } };
  let first = 0;
  const eat = ts => { const n = Number(ts) || 0; if (n && (!first || n < first)) first = n; };
  const lib = rd("x_memLib", []); (Array.isArray(lib) ? lib : []).forEach(m => eat(m && (m.ts || m.createdAt)));
  const mom = rd("x_moments", []); (Array.isArray(mom) ? mom : []).forEach(m => eat(m && m.ts));
  const lts = rd("x_coupleLetters", []); (Array.isArray(lts) ? lts : []).forEach(m => eat(m && m.createdAt));
  try { if (first) localStorage.setItem("x_firstDayTs", String(first)); } catch (e) {}
  return first;
}
// wmo 天气码 → 上面那七种画法（和 engine.js 的 wmoEmoji 一一对应）
function wmoKind(c) {
  if (c === 0 || c === 1) return "sun";
  if (c === 2) return "partly";
  if (c === 3) return "cloud";
  if (c === 45 || c === 48) return "fog";
  if (c >= 95) return "storm";
  if (c >= 71 && c <= 86 && c !== 80 && c !== 81 && c !== 82) return "snow";
  if (c >= 51) return "rain";
  return "partly";
}

// ============================================================
// 页面皮肤 pageSkin —— 让每一页长成一件东西，不是一块米白
// ============================================================
// 她 2026-08-30：「不要初始的米白或者单纯换色，要有设计感」。
// 平涂是换色，加个渐变还是换色。真正把一页撑起来的是几层叠在一起：
//   ① 底色    —— 主题给的 t.bg，不动
//   ② 一束光  —— 大 radial，页面有了光源，米白才不是一张死平面
//   ③ 一层纹理—— 按这一页【是什么】选：纸／信纸／方格／织物／木／夜／柔光
//   ④ 一笔几何—— 角上一道极淡的大弧，编辑设计里让人觉得「这页是设计过的」那一笔
//
// ⚠️铁律：纹理和光的颜色必须【从主题算出来】，不许写死 rgba(0,0,0,…)。
// 主题工作台允许她把 bg 调成任何颜色（包括深底），写死的黑纹在深底上就是一层脏。
//
// 用法（摊在页面最外层那个容器上，不是滚动容器——
// 标题栏在滚动容器外面，只给滚动容器上色的话顶上会留一条没上色的白带）：
//   h("div", { className: "h-full flex flex-col", style: pageSkin("paper", t) }, ...)
function skinRGB(hex) {
  const s = String(hex || "").replace("#", "").trim();
  const f = s.length === 3 ? s.split("").map(c => c + c).join("") : s.slice(0, 6);
  const n = parseInt(f, 16);
  if (f.length !== 6 || isNaN(n)) return [236, 232, 225];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
// 299/587/114：和衣柜那边判「这件衣服算不算深色」用的是同一支公式
function skinIsDark(hex) {
  const [r, g, b] = skinRGB(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 < 128;
}

// 往黑里压 / 往白里提一档（k<0 变暗，k>0 变亮）。
// ⚠️它本来只长在 fanfic.js 的闭包里，components.js v62.06 那一版直接喊了它的名字
//   → ReferenceError，整个 App 开不了机（救援页）。所以搬到 skinIsDark 边上，
//   跟它同一个家：谁都看得见，也只有这一份。
// 两个色按比例掺一掺（k=0 全是 a，k=1 全是 b）。
// 分页底色要「这一页是那一格自己的颜色」时用：拿 t.bg 掺一点那一格的 tint 进去，
// 比调 strength 靠谱——strength 会把纹理和光一起加重，页面会脏。
function skinMix(a, b, k) {
  const x = skinRGB(a), y = skinRGB(b), m = Math.max(0, Math.min(1, Number(k) || 0));
  const v = x.map(function (n, i) { return Math.round(n + (y[i] - n) * m); });
  return "#" + v.map(function (n) { return n.toString(16).padStart(2, "0"); }).join("");
}
function skinShade(hex, k) {
  const c = skinRGB(hex).map(function (v) { return Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); });
  return "rgb(" + c.join(",") + ")";
}

// 纹理表：kind → 生成 [backgroundImage, backgroundSize] 的函数。
// ink 是「压下去的那一笔」，lit 是「提上来的那一笔」——深底浅底自动对调，
// 所以同一份纹理在米白和在墨黑上都成立。
// 主屏那 24 个图标以前是一模一样的白玻璃片，摆满一屏就是一片白
//（她 2026-08-30：「没有壁纸是米白加白色图标，有点单调」）。
// 给每个 app 一个自己的色相：底下透一层很淡的光，线条也往那个色偏一点——
// 还是同一家人（都是玻璃），但认得出谁是谁。
// ⚠️只挑【暖而闷】的十二个色相，避开荧光色：这一屏的底子是米白，跳色会很脏。
// 主屏图标的颜色：一个 app 一个固定色相（她 2026-08-30 说没壁纸时「米白加白色图标有点单调」）
// ⚠️不许用哈希算色相：12 个 key 撞成 8 个色，同一行里挨着的两个图标常常一个色。
// 这里按 key 逐个点名，摆的时候就照默认布局的行序错开——相邻两个的色相至少差 40。
const APP_TONE_HUE = {
  cast: 210, ties: 340, phone: 168, shop: 16, carry: 88, cwallet: 152, dwell: 108,
  lore: 250, memlib: 292, anon: 200, study: 328,
  fanfic: 316, theater: 186,
  // 相机借一起读那一档青绿（同上：不往池子里加新值）
  camera: 158, impression: 20, weekly: 206,
  // 时刻借月度印象隔壁的周刊那一档（同上：不往池子里加新值）
  shike: 206,
  // watch 借一个已有的色相：往池子里加新值会让所有文件夹的哈希色一起挪位
  read: 158, watch: 262, debate: 8, biece: 316, radio: 20, dream: 248, tarot: 296, astro: 262,
  pomodoro: 4, fairyGarden: 112, companion: 206, games: 190, trpg: 134, sim: 134, dreamjournal: 224,
  yanqiu: 262, loungeapp: 106, rescue: 352, vpscodex: 130,
  // 进山借小世界那一档（112）：同是「一个小世界」，而且借现成值不会把文件夹哈希色整体挪位
  mountain: 112,
  assistant: 174, stylelab: 316, nest: 52, maker: 206,
  diary: 226, memo: 52, ledger: 136,
  // 外卖借便签那一档暖黄（跟外卖页同一种黄）；同样不往池子里加新值
  takeout: 52,
  // 健康借去处那一档鼠尾草绿（跟健康页的墨绿同一家）；同样不往池子里加新值
  health: 108,
  // 直播借购物那一档暖红（同上：不往池子里加新值）
  live: 16, shua: 16,
  // 底部 dock 那四个也点名（它每一页都在，不能交给哈希）
  // 照影（一面小镜子）借塔罗那一档：在「查一查」里挨着去处(108)，差得够远；同样不往池子里加新值
  zhaoying: 296,
  // 邮票册借小剧场那一档（同上：不往池子里加新值）
  // 联机借塔罗那一档（同上：不往池子里加新值）
  stamps: 186, netroom: 296,
  messages: 196, forum: 112, config: 352
};
// 没点名的（文件夹、以后新加的 app）才走哈希，落进上面这张表已有的色相里
const APP_HUE_POOL = Object.keys(APP_TONE_HUE).map(function (k) { return APP_TONE_HUE[k]; })
  .filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
function appTone(key) {
  const s = String(key || "?");
  let hue = APP_TONE_HUE[s];
  if (typeof hue !== "number") {
    let x = 0;
    for (let i = 0; i < s.length; i++) x = (x * 33 + s.charCodeAt(i)) >>> 0;
    hue = APP_HUE_POOL[x % APP_HUE_POOL.length];
  }
  return {
    hue: hue,
    // 图标底下那层光：从左下角透上来，不铺满，免得变成一块色卡
    // 色相、浓淡认 --iconfill-hue / --iconfill-sat（主题工作台「图标颜色」），图标和格子一起换（她 2026-11-17：「格子也弄吧」）
    wash: "radial-gradient(125% 118% at 18% 104%, hsla(var(--iconfill-hue," + hue + "),calc(var(--iconfill-sat,52%) * 1.08),58%,.30), hsla(var(--iconfill-hue," + hue + "),calc(var(--iconfill-sat,52%) * .96),62%,.10) 52%, transparent 74%)",
    // 线条只往那个色偏一点点，仍然要压得住、看得清
    glyph: "hsl(var(--iconfill-hue," + hue + "),calc(var(--iconfill-sat,52%) * .5),32%)"
  };
}
// 没铺壁纸时主屏那块底。**必须由 App 根节点来画**，不是 Home 自己画——
// 根节点上面还垫着一条 env(safe-area-inset-top) 的空带（home-screen-layout.md：不许动），
// 谁画谁负责那条带子：Home 自己画就只从带子下面开始，刘海那一条留着根节点的纯色，
// 顶上就多一条颜色接不上的横杠（她 2026-08-30：「主界面的顶部又是坏的」）。
// 壁纸那一支早就是这么走的（根节点铺满、Home 透明），这一支现在跟它一模一样。
const HOME_PAPER_BG = [
  // 冷白底＋四团雾蓝雾紫的光（她 2026-11-17 定的，跟冰白图标同一个温度）。原来那两道斜纸纹拿掉了（她选的「1」）。
  "radial-gradient(75% 46% at 0% 0%, rgba(170,195,230,0.32), transparent 70%)",
  "radial-gradient(70% 48% at 100% 100%, rgba(150,180,220,0.30), transparent 72%)",
  "radial-gradient(60% 40% at 95% 25%, rgba(200,195,235,0.22), transparent 72%)",
  "radial-gradient(64% 40% at 15% 72%, rgba(215,230,245,0.40), transparent 72%)",
  // ⚠️打底这一层必须【接近中性】。玻璃的 saturate(1.9) 会把它背后的颜色乘上去：
  //   底色本身偏色时，压在上面的组件就会被放大成一片（她 2026-08-30：「组件背景都还是太米黄了」）。
  //   所以颜色全交给上面那四团光——玻璃放大的是那几团光，平的地方保持干净。
  "linear-gradient(170deg, #f6f8fa 0%, #eff2f5 55%, #e7ebef 100%)"
].join(", ");
// 实心圆润的图标（她 2026-11-17：「先放进底栏，整体大一点铺满格子」）：
//   一个 app 在这张表里就画实心版、不画线条版；没在表里的照旧线条。{m} 主色、{d} 深一档、{l} 浅一档，都按 appTone 的色相算。
//   她换过图标（appIconSrc）的不走这里。秋秋那只鸟是她给的画（APP_BUILTIN_ICON），不进这张表。以后一页页往里加，别另开第二张表。
const FILLED_ICONS = {"mk_ft": "<rect fill='{d}' x='5.900' y='2.600' width='14' height='18.800' rx='3' transform='rotate(7 12 12)'/><rect fill='{m}' x='4.200' y='2.400' width='14.200' height='18.800' rx='3'/><rect fill='{l}' x='5.900' y='4.100' width='10.800' height='15.400' rx='1.900'/><circle fill='{d}' cx='11.300' cy='9.500' r='2.900'/><path fill='{d}' d='M5.900 18.200c.3-3.300 2.500-5 5.400-5s5.100 1.700 5.400 5v-.6a1.900 1.900 0 01-1.900 1.900H7.800a1.900 1.900 0 01-1.900-1.900z'/><path fill='#F5B1C2' d='M17.700 21.900c-3-1.950-4.600-3.450-4.600-5.200 0-1.500 1.150-2.500 2.450-2.500.95 0 1.700.5 2.150 1.350.45-.85 1.200-1.350 2.150-1.350 1.300 0 2.450 1 2.450 2.500 0 1.750-1.600 3.250-4.600 5.200z'/><ellipse fill='#fff' opacity='.65' cx='15' cy='16' rx='.9' ry='.6' transform='rotate(-32 15 16)'/>", "maker": "<path fill='{l}' d='M12 1.8v5' stroke='{d}' stroke-width='1.4' stroke-linecap='round'/><path fill='{m}' d='M7.6 5h8.8L20 8.6V20a1.6 1.6 0 01-1.6 1.6H5.6A1.6 1.6 0 014 20V8.6z'/><circle cx='12' cy='8.4' r='1.5' fill='{d}'/><path fill='none' stroke='{l}' stroke-width='1.7' stroke-linecap='round' d='M12 12v6M9 15h6'/>", "sim": "<path fill='{m}' d='M6 2.6h12v2.2c0 3-1.9 5.2-4.4 7.2 2.5 2 4.4 4.2 4.4 7.2v2.2H6v-2.2c0-3 1.9-5.2 4.4-7.2C7.9 10 6 7.8 6 4.8z'/>", "radio": "<rect fill='{m}' x='2.6' y='7.4' width='18.8' height='13' rx='3'/><path fill='none' stroke='{m}' stroke-width='1.6' stroke-linecap='round' d='M6.5 7.2 17 3.2'/><circle fill='#fff' cx='8.2' cy='13.9' r='3.3'/><circle fill='{d}' cx='8.2' cy='13.9' r='1.2'/><rect fill='#fff' opacity='.85' x='13.4' y='10.6' width='5.4' height='1.5' rx='.75'/><rect fill='#fff' opacity='.6' x='13.4' y='13.4' width='5.4' height='1.5' rx='.75'/><rect fill='#fff' opacity='.6' x='13.4' y='16.2' width='3.6' height='1.5' rx='.75'/>", "biece": "<path fill='{m}' d='M3 5.2c3.2-1.3 6.2-1 9 .9v14c-2.8-1.9-5.8-2.2-9-.9z'/><path fill='{m}' opacity='.78' d='M21 5.2c-3.2-1.3-6.2-1-9 .9v14c2.8-1.9 5.8-2.2 9-.9z'/><path fill='#fff' d='M15 6.2l2.2-.5v6.6l-1.1-1-1.1 1z'/><path fill='none' stroke='#fff' stroke-width='.9' stroke-linecap='round' opacity='.7' d='M5.2 9c1.8-.5 3.6-.3 5 .4M5.2 11.8c1.8-.5 3.6-.3 5 .4'/>", "messages": "<path fill='{m}' d='M12 2.6c5.3 0 9.4 3.6 9.4 8.2s-4.1 8.2-9.4 8.2c-1.2 0-2.3-.17-3.4-.5L3.6 21l1.4-4.2C3.5 15.3 2.6 13.2 2.6 10.8c0-4.6 4.1-8.2 9.4-8.2z'/><path fill='#fff' d='M12 15c-2.1-1.4-3.2-2.4-3.2-3.6 0-1 .8-1.7 1.7-1.7.7 0 1.2.3 1.5.9.3-.6.8-.9 1.5-.9.9 0 1.7.7 1.7 1.7 0 1.2-1.1 2.2-3.2 3.6z'/><ellipse fill='#fff' opacity='.55' cx='7.8' cy='6.7' rx='2.6' ry='1.3' transform='rotate(-25 7.8 6.7)'/>", "forum": "<path fill='{l}' d='M9 2.6h10.6a2.3 2.3 0 012.3 2.3v6.4a2.3 2.3 0 01-2.3 2.3H19v3l-3.3-3H9a2.3 2.3 0 01-2.3-2.3V4.9A2.3 2.3 0 019 2.6z'/><path fill='{m}' d='M4.6 8h10a2.3 2.3 0 012.3 2.3v5.8a2.3 2.3 0 01-2.3 2.3H9.4L5 21.6v-3.2h-.4a2.3 2.3 0 01-2.3-2.3v-5.8A2.3 2.3 0 014.6 8z'/><g fill='#fff'><circle cx='6.6' cy='13.2' r='1.2'/><circle cx='9.6' cy='13.2' r='1.2'/><circle cx='12.6' cy='13.2' r='1.2'/></g><ellipse fill='#fff' opacity='.55' cx='6.4' cy='9.9' rx='2' ry='.9'/>", "diary": "<rect fill='{d}' x='3.8' y='2.2' width='16.4' height='19.4' rx='2.6'/><rect fill='{m}' x='5.6' y='2.2' width='14.6' height='19.4' rx='2.4'/><path fill='#F5B1C2' d='M14.6 19.6v4.2l1.5-1.2 1.5 1.2v-4.2z'/><path fill='#fff' d='M12.9 13.8c-2.1-1.4-3.2-2.4-3.2-3.6 0-1 .8-1.7 1.7-1.7.7 0 1.2.3 1.5.9.3-.6.8-.9 1.5-.9.9 0 1.7.7 1.7 1.7 0 1.2-1.1 2.2-3.2 3.6z'/><rect fill='#fff' opacity='.55' x='8.4' y='3.9' width='9' height='1.7' rx='.85'/>", "config": "<path fill='{m}' stroke='{m}' stroke-width='1.5' stroke-linejoin='round' d='M12.8 4.1L15.0 2.2L16.8 3.0L17.0 5.9L18.1 7.0L21.0 7.2L21.8 9.0L19.9 11.2L19.9 12.8L21.8 15.0L21.0 16.8L18.1 17.0L17.0 18.1L16.8 21.0L15.0 21.8L12.8 19.9L11.2 19.9L9.0 21.8L7.2 21.0L7.0 18.1L5.9 17.0L3.0 16.8L2.2 15.0L4.1 12.8L4.1 11.2L2.2 9.0L3.0 7.2L5.9 7.0L7.0 5.9L7.2 3.0L9.0 2.2L11.2 4.1Z'/><circle fill='#fff' cx='12' cy='12' r='3.3'/><circle fill='{d}' cx='12' cy='12' r='1.4'/><ellipse fill='#fff' opacity='.55' cx='8.2' cy='7' rx='2' ry='1' transform='rotate(-35 8.2 7)'/>", "cast": "<rect fill='{d}' x='2.6' y='4.6' width='18.8' height='15.4' rx='3'/><rect fill='{m}' x='2.6' y='3.6' width='18.8' height='15.4' rx='3'/><circle fill='#fff' cx='8.6' cy='9.6' r='2.4'/><path fill='#fff' d='M4.8 15.6c.4-2.2 2-3.4 3.8-3.4s3.4 1.2 3.8 3.4z'/><rect fill='#fff' opacity='.85' x='13.6' y='8' width='5.6' height='1.6' rx='.8'/><rect fill='#fff' opacity='.6' x='13.6' y='11.2' width='4' height='1.6' rx='.8'/><ellipse fill='#fff' opacity='.55' cx='5.6' cy='5.4' rx='2' ry='1' transform='rotate(-25 5.6 5.4)'/>", "ties": "<path stroke='{d}' stroke-width='2.2' stroke-linecap='round' d='M7.5 8.5L16.5 15.5M7.5 8.5l9-2'/><circle fill='{m}' cx='6.8' cy='8.4' r='4.4'/><circle fill='{l}' cx='17.4' cy='6.2' r='3.4'/><circle fill='{m}' cx='17' cy='16.4' r='4.2'/><path fill='#fff' transform='translate(6.8 7.8) scale(0.9)' d='M0 3.4c-2.1-1.4-3.2-2.4-3.2-3.6 0-1 .8-1.7 1.7-1.7.7 0 1.2.3 1.5.9.3-.6.8-.9 1.5-.9.9 0 1.7.7 1.7 1.7 0 1.2-1.1 2.2-3.2 3.6z'/><ellipse fill='#fff' opacity='.55' cx='5.2' cy='6.2' rx='1.4' ry='0.7' transform='rotate(-25 5.2 6.2)'/>", "phone": "<rect fill='{d}' x='5.4' y='1.6' width='13.2' height='20.8' rx='3.4'/><rect fill='{m}' x='5.4' y='1.6' width='12.4' height='20.2' rx='3.2'/><rect fill='#fff' x='7.2' y='4.6' width='8.8' height='12.6' rx='1.4'/><circle fill='#fff' cx='11.6' cy='19.6' r='1.1'/><path fill='{m}' transform='translate(11.6 10.2) scale(0.85)' d='M0 3.4c-2.1-1.4-3.2-2.4-3.2-3.6 0-1 .8-1.7 1.7-1.7.7 0 1.2.3 1.5.9.3-.6.8-.9 1.5-.9.9 0 1.7.7 1.7 1.7 0 1.2-1.1 2.2-3.2 3.6z'/>", "shop": "<path fill='none' stroke='{d}' stroke-width='2' stroke-linecap='round' d='M8.6 8V6.4a3.4 3.4 0 016.8 0V8'/><path fill='{m}' d='M5 7.4h14l-1 12.6a2.2 2.2 0 01-2.2 2H8.2A2.2 2.2 0 016 20z'/><path fill='#fff' transform='translate(12 13.4) scale(1)' d='M0 3.4c-2.1-1.4-3.2-2.4-3.2-3.6 0-1 .8-1.7 1.7-1.7.7 0 1.2.3 1.5.9.3-.6.8-.9 1.5-.9.9 0 1.7.7 1.7 1.7 0 1.2-1.1 2.2-3.2 3.6z'/><ellipse fill='#fff' opacity='.55' cx='7.8' cy='9.6' rx='2' ry='1' transform='rotate(-25 7.8 9.6)'/>", "takeout": "<path fill='{l}' d='M7.4 3.2c.8 1-.6 2 .2 3M12 2.6c.8 1-.6 2 .2 3M16.6 3.2c.8 1-.6 2 .2 3' stroke='{d}' stroke-width='1.4' stroke-linecap='round'/><path fill='{m}' d='M2.6 10.4h18.8c0 5.4-4.2 9.4-9.4 9.4s-9.4-4-9.4-9.4z'/><rect fill='{d}' x='8.4' y='19.4' width='7.2' height='2.2' rx='1.1'/><path fill='#fff' opacity='.85' d='M5 12.6h4'/><rect fill='#fff' opacity='.6' x='4.6' y='12.2' width='5' height='1.4' rx='.7'/>", "carry": "<path fill='none' stroke='{d}' stroke-width='2' d='M9 6V4.6a3 3 0 016 0V6'/><rect fill='{m}' x='4.2' y='5.6' width='15.6' height='16.2' rx='4'/><rect fill='{d}' x='7.4' y='13.4' width='9.2' height='5.6' rx='1.6'/><rect fill='#fff' x='10.6' y='12.4' width='2.8' height='2.4' rx='.6'/><ellipse fill='#fff' opacity='.55' cx='7.2' cy='8' rx='2' ry='1' transform='rotate(-25 7.2 8)'/>", "dwell": "<path fill='{d}' d='M12 2.4l10 8.2h-2.6L12 4.6 4.6 10.6H2z'/><path fill='{m}' d='M4.6 10.4L12 4.4l7.4 6V20a2 2 0 01-2 2H6.6a2 2 0 01-2-2z'/><rect fill='#fff' x='9.6' y='14' width='4.8' height='8' rx='1.6'/><circle fill='{m}' cx='13.2' cy='18' r='.6'/><ellipse fill='#fff' opacity='.55' cx='7.4' cy='11.6' rx='1.4' ry='0.8' transform='rotate(-25 7.4 11.6)'/>", "cwallet": "<rect fill='{d}' x='2.6' y='5.6' width='18.8' height='15' rx='3.4'/><path fill='{l}' d='M4.6 6.4l11-3.6a1.6 1.6 0 012 1.2l.4 1.8z'/><rect fill='{m}' x='2.6' y='6.6' width='18.8' height='14' rx='3.2'/><rect fill='#fff' x='14.2' y='11' width='7.2' height='5.4' rx='2.2'/><circle fill='{m}' cx='17' cy='13.7' r='1.3'/><ellipse fill='#fff' opacity='.55' cx='6.2' cy='9.2' rx='2' ry='1' transform='rotate(-25 6.2 9.2)'/>", "lore": "<circle fill='{m}' cx='12' cy='12' r='9.6'/><path fill='{l}' d='M7 5.4c2 .6 2.6 2.4 1.6 3.6s-.2 2.8 1.6 3c1.6.2 1.4 2.4.2 3.4-1 .8-1 2.4-.4 3.6-3.4-1-6-4.2-6-8 0-2.4 1.2-4.4 3-5.6zM15.6 4.4c1.6.8 1.2 2.4 2.6 2.8 1.2.4 2.2 1.4 2.4 3-1.6.4-3 1.6-3 3.4 0 1.6-1 2.8-2.6 3 .2-1.6-.4-3-1.6-3.6-1.4-.8-1.2-2.6.2-3.2 1.4-.6 1.6-2.2 1-3.6z'/><ellipse fill='#fff' opacity='.55' cx='8' cy='6.4' rx='2.2' ry='1' transform='rotate(-25 8 6.4)'/>", "memlib": "<rect fill='{d}' x='7.4' y='2' width='9.2' height='3' rx='1.2'/><path fill='{l}' d='M6.6 6.6h10.8a1.6 1.6 0 011.6 1.6V19a3 3 0 01-3 3H8a3 3 0 01-3-3V8.2a1.6 1.6 0 011.6-1.6z' opacity='.75'/><path fill='{m}' d='M5 13h14v6a3 3 0 01-3 3H8a3 3 0 01-3-3z'/><path fill='#fff' stroke='#fff' stroke-width='1.2' stroke-linejoin='round' d='M9.6 9.0L10.2 10.4L11.7 10.5L10.6 11.5L10.9 13.0L9.6 12.2L8.3 13.0L8.6 11.5L7.5 10.5L9.0 10.4Z'/><path fill='#fff' stroke='#fff' stroke-width='1.2' stroke-linejoin='round' d='M14.4 14.6L14.9 15.8L16.1 15.8L15.2 16.6L15.5 17.9L14.4 17.2L13.3 17.9L13.6 16.6L12.7 15.8L13.9 15.8Z'/><circle fill='#fff' cx='13.6' cy='9.6' r='.9'/><rect fill='#fff' opacity='.7' x='7' y='8.2' width='1.4' height='6' rx='.7'/>", "anon": "<path fill='{m}' d='M12 2.6c5.3 0 9.4 3.6 9.4 8.2s-4.1 8.2-9.4 8.2c-1.2 0-2.3-.17-3.4-.5L3.6 21l1.4-4.2C3.5 15.3 2.6 13.2 2.6 10.8c0-4.6 4.1-8.2 9.4-8.2z'/><path fill='{d}' d='M6.2 9.2c1.6-1.2 3.6-1.2 5 0 .4.3.4.3.8 0 1.4-1.2 3.4-1.2 5 0v1.2c0 1.4-1.2 2.4-2.6 2.4-1.2 0-2-.6-2.6-1.6-.6 1-1.4 1.6-2.6 1.6-1.4 0-2.6-1-2.6-2.4z'/><g fill='#fff'><circle cx='8.8' cy='10.2' r='.9'/><circle cx='15.2' cy='10.2' r='.9'/></g><ellipse fill='#fff' opacity='.55' cx='7.6' cy='6' rx='2' ry='1' transform='rotate(-25 7.6 6)'/>", "study": "<path fill='{d}' d='M6 11.4v4.4c0 1.6 2.8 3.2 6 3.2s6-1.6 6-3.2v-4.4z'/><path fill='{m}' d='M12 3.6l10 5-10 5-10-5z'/><path fill='none' stroke='{d}' stroke-width='1.6' stroke-linecap='round' d='M19.6 9.8v5'/><circle fill='{l}' cx='19.6' cy='16' r='1.6'/><ellipse fill='#fff' opacity='.55' cx='9' cy='7.2' rx='2' ry='0.8' transform='rotate(-20 9 7.2)'/>", "fanfic": "<path fill='{m}' d='M20.6 2.6c-7 .4-12.2 5-13.6 12.4l2.4 2.4C16.6 16 21 10.6 20.6 2.6z'/><path fill='{l}' d='M20.6 2.6c-3 1.8-6 4.8-8 8.6' stroke='{l}' stroke-width='1.4' stroke-linecap='round'/><path fill='{d}' d='M7 15l2.4 2.4-4.6 4.6a1.2 1.2 0 01-1.8-1.6z'/><rect fill='{d}' x='12' y='19.6' width='9' height='2.2' rx='1.1'/>", "weekly": "<rect fill='{d}' x='4.6' y='2.6' width='15.4' height='19.4' rx='2.2'/><rect fill='{m}' x='3.8' y='2' width='15.4' height='19.4' rx='2.2'/><rect fill='#fff' x='6' y='4.6' width='11' height='3' rx='.8'/><rect fill='#fff' opacity='.8' x='6' y='9.6' width='5' height='5.6' rx='1'/><rect fill='#fff' opacity='.7' x='12.6' y='9.6' width='4.4' height='1.4' rx='.7'/><rect fill='#fff' opacity='.7' x='12.6' y='12.4' width='4.4' height='1.4' rx='.7'/><rect fill='#fff' opacity='.7' x='6' y='17' width='11' height='1.4' rx='.7'/>", "read": "<path fill='{d}' d='M2.4 6.4c3.4-1.2 6.6-1 9.6.8 3-1.8 6.2-2 9.6-.8V20c-3.4-1.2-6.6-1-9.6.8-3-1.8-6.2-2-9.6-.8z'/><path fill='{m}' d='M3 5.6c3.2-1 6.2-.8 9 1v13c-2.8-1.6-5.8-1.8-9-.8zM21 5.6c-3.2-1-6.2-.8-9 1v13c2.8-1.6 5.8-1.8 9-.8z'/><path fill='none' stroke='#fff' stroke-width='1.2' stroke-linecap='round' opacity='.8' d='M5.4 9.4c1.6-.3 3-.2 4.4.4M5.4 12.4c1.6-.3 3-.2 4.4.4M14.2 9.8c1.4-.6 2.8-.7 4.4-.4'/><path fill='#fff' transform='translate(16.4 13.4) scale(0.8)' d='M0 3.4c-2.1-1.4-3.2-2.4-3.2-3.6 0-1 .8-1.7 1.7-1.7.7 0 1.2.3 1.5.9.3-.6.8-.9 1.5-.9.9 0 1.7.7 1.7 1.7 0 1.2-1.1 2.2-3.2 3.6z'/>", "watch": "<rect fill='{d}' x='2.4' y='4.6' width='19.2' height='14' rx='3.2'/><rect fill='{m}' x='2.4' y='4' width='19.2' height='13.6' rx='3.2'/><rect fill='{l}' x='4.6' y='6.2' width='14.8' height='9.2' rx='1.6'/><path fill='{d}' d='M10.4 8.4l4.6 2.4-4.6 2.4z'/><rect fill='{d}' x='8' y='19.4' width='8' height='2.2' rx='1.1'/>", "debate": "<rect fill='{m}' x='8.2' y='2' width='7.6' height='12' rx='3.8'/><path fill='none' stroke='{d}' stroke-width='2' stroke-linecap='round' d='M5.6 11a6.4 6.4 0 0012.8 0M12 17.4v3.4M8.6 21h6.8'/><rect fill='#fff' opacity='.6' x='9.8' y='4' width='1.6' height='5' rx='.8'/>", "shua": "<rect fill='{d}' x='3' y='3.6' width='18' height='17.6' rx='5'/><rect fill='{m}' x='3' y='2.8' width='18' height='17.6' rx='5'/><path fill='#fff' d='M10 7.6a1 1 0 011.5-.86l5 3.2a1 1 0 010 1.7l-5 3.2A1 1 0 0110 14z'/><ellipse fill='#fff' opacity='.55' cx='7' cy='5.6' rx='2' ry='1' transform='rotate(-25 7 5.6)'/>", "dream": "<path fill='{m}' d='M15.6 2.6A8.6 8.6 0 1021 15.4a7 7 0 01-5.4-12.8z'/><path fill='{l}' d='M7.4 22h11a3.6 3.6 0 00.4-7.2 4.4 4.4 0 00-8.4-.8 3.8 3.8 0 00-3 8z'/><ellipse fill='#fff' opacity='.55' cx='7.6' cy='7.6' rx='2' ry='1' transform='rotate(-25 7.6 7.6)'/>", "tarot": "<rect fill='{l}' x='8' y='3' width='12' height='17.6' rx='2' transform='rotate(10 14 12)'/><rect fill='{m}' x='4.6' y='3' width='12.4' height='18' rx='2.2'/><path fill='#fff' stroke='#fff' stroke-width='1.2' stroke-linejoin='round' d='M10.8 8.4L11.7 10.7L14.2 10.9L12.3 12.5L12.9 14.9L10.8 13.6L8.7 14.9L9.3 12.5L7.4 10.9L9.9 10.7Z'/><rect fill='none' stroke='#fff' stroke-width='.9' opacity='.6' x='6.2' y='4.6' width='9.2' height='14.8' rx='1.2'/>", "astro": "<path fill='{m}' stroke='{m}' stroke-width='1.2' stroke-linejoin='round' d='M12.0 2.2L14.6 8.8L21.7 9.2L16.2 13.8L18.0 20.7L12.0 16.8L6.0 20.7L7.8 13.8L2.3 9.2L9.4 8.8Z'/><circle fill='#fff' cx='12' cy='12.4' r='2.2'/><path fill='{l}' stroke='{l}' stroke-width='1.2' stroke-linejoin='round' d='M19.4 1.2L20.0 2.8L21.7 2.9L20.4 3.9L20.8 5.5L19.4 4.6L18.0 5.5L18.4 3.9L17.1 2.9L18.8 2.8Z'/><ellipse fill='#fff' opacity='.55' cx='9.4' cy='8.4' rx='1.6' ry='0.8' transform='rotate(-25 9.4 8.4)'/>", "zhaoying": "<rect fill='{d}' x='10.6' y='14' width='2.8' height='8.4' rx='1.4'/><circle fill='{d}' cx='12' cy='9.4' r='7.6'/><circle fill='{l}' cx='12' cy='9.4' r='5.8'/><path fill='#fff' opacity='.85' d='M8.6 8.6a3.6 3.6 0 012.6-3.2'/><ellipse fill='#fff' opacity='.8' cx='9.4' cy='7.6' rx='1.4' ry='.8' transform='rotate(-40 9.4 7.6)'/>", "stamps": "<path fill='{m}' d='M3 3h18v18H3z' stroke='{m}' stroke-width='1' stroke-dasharray='1.4 1.1' stroke-linejoin='round'/><rect fill='#fff' x='5.6' y='5.6' width='12.8' height='12.8' rx='1'/><rect fill='{l}' x='7' y='7' width='10' height='10' rx='.8'/><path fill='{m}' transform='translate(12 11.6) scale(1.1)' d='M0 3.4c-2.1-1.4-3.2-2.4-3.2-3.6 0-1 .8-1.7 1.7-1.7.7 0 1.2.3 1.5.9.3-.6.8-.9 1.5-.9.9 0 1.7.7 1.7 1.7 0 1.2-1.1 2.2-3.2 3.6z'/>", "health": "<path fill='{m}' d='M12 21c-6.4-4.2-9.6-7.6-9.6-11.4C2.4 6.4 4.8 4 7.8 4c1.8 0 3.2.9 4.2 2.4C13 4.9 14.4 4 16.2 4c3 0 5.4 2.4 5.4 5.6 0 3.8-3.2 7.2-9.6 11.4z'/><path fill='none' stroke='#fff' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round' d='M4.8 11.6h3.6l1.6-3 2.4 6 1.8-3h5'/><ellipse fill='#fff' opacity='.55' cx='6.8' cy='6.8' rx='1.6' ry='0.8' transform='rotate(-25 6.8 6.8)'/>", "pomodoro": "<circle fill='{m}' cx='12' cy='13.6' r='8.6'/><path fill='{d}' d='M12 5.4c-1.6-1.6-3.6-1.8-5-1.2 1 .6 1.6 1.4 2 2.4-1 0-2 .4-2.8 1.2 2 .4 3.8.2 5.2-.6.4 1 .2 2.2-.2 3.4 1.6-.6 2.6-2 2.8-3.2 1.2.6 2.4.6 3.6.2-.8-.8-2-1.4-3.2-1.6.4-.8 1-1.6 1.8-2-1.6-.2-3 .4-4.2 1.4z'/><path fill='none' stroke='#fff' stroke-width='1.6' stroke-linecap='round' d='M12 11.4v3.4l2.2 1.4'/><ellipse fill='#fff' opacity='.55' cx='7.6' cy='11' rx='1.6' ry='0.8' transform='rotate(-25 7.6 11)'/>", "companion": "<circle fill='{m}' cx='5.6' cy='6.4' r='3.2'/><circle fill='{m}' cx='18.4' cy='6.4' r='3.2'/><circle fill='{l}' cx='5.6' cy='6.4' r='1.6'/><circle fill='{l}' cx='18.4' cy='6.4' r='1.6'/><circle fill='{m}' cx='12' cy='13.4' r='8.6'/><ellipse fill='{l}' cx='12' cy='16' rx='3.8' ry='3'/><g fill='{d}'><circle cx='8.8' cy='11.6' r='1.1'/><circle cx='15.2' cy='11.6' r='1.1'/><ellipse cx='12' cy='14.8' rx='1.3' ry='.9'/></g>", "games": "<path fill='{m}' d='M7 6.4h10a5 5 0 014.8 3.6l1 4.2a3 3 0 01-5 2.8l-1.8-1.8H8l-1.8 1.8a3 3 0 01-5-2.8l1-4.2A5 5 0 017 6.4z'/><path fill='#fff' d='M6.4 9.6h1.4V8.2h1.6v1.4h1.4v1.6H9.4v1.4H7.8v-1.4H6.4z'/><circle fill='#fff' cx='15.4' cy='9.2' r='1.1'/><circle fill='{l}' cx='17.6' cy='11.4' r='1.1'/>", "fairyGarden": "<path fill='{m}' d='M2.4 11.8C2.4 6.6 6.6 3 12 3s9.6 3.6 9.6 8.8z'/><g fill='#fff'><circle cx='7.4' cy='7.6' r='1.5'/><circle cx='13.8' cy='5.8' r='1.2'/><circle cx='17.2' cy='9' r='1.4'/></g><path fill='{l}' d='M7.4 11.8h9.2V20a2 2 0 01-2 2H9.4a2 2 0 01-2-2z'/><rect fill='{d}' x='10.6' y='15.4' width='2.8' height='6.6' rx='1.4'/><circle fill='#fff' cx='14.6' cy='14.8' r='1'/>", "dreamjournal": "<rect fill='{d}' x='3.8' y='2.2' width='16.4' height='19.4' rx='2.6'/><rect fill='{m}' x='5.6' y='2.2' width='14.6' height='19.4' rx='2.4'/><path fill='#fff' d='M15 7.2a4.6 4.6 0 103.4 7.6 3.8 3.8 0 01-3.4-7.6z'/><path fill='#fff' stroke='#fff' stroke-width='1.2' stroke-linejoin='round' d='M10.0 6.8L10.4 7.8L11.5 7.9L10.7 8.6L10.9 9.7L10.0 9.1L9.1 9.7L9.3 8.6L8.5 7.9L9.6 7.8Z'/><rect fill='#fff' opacity='.55' x='8.4' y='3.9' width='9' height='1.7' rx='.85'/>", "yanqiu": "<path fill='{m}' d='M20.4 3.2C12 2.8 4.6 7.4 4.4 15.2c0 1.4.4 2.8 1 4 6.8-1 13.4-6.6 15-16z'/><path fill='none' stroke='{d}' stroke-width='1.6' stroke-linecap='round' d='M3 21.4c3.4-5.8 8-10.4 13.6-13.6'/><path fill='none' stroke='#fff' stroke-width='1' stroke-linecap='round' opacity='.7' d='M10.4 13.4l-.6-3.4M13.4 11l-.2-3'/>", "rescue": "<circle fill='{m}' cx='12' cy='12' r='9.6'/><circle fill='#fff' cx='12' cy='12' r='4.6'/><g fill='#fff'><path d='M9.6 2.7a9.6 9.6 0 014.8 0l-.8 5a4.6 4.6 0 00-3.2 0z'/><path d='M9.6 21.3a9.6 9.6 0 004.8 0l-.8-5a4.6 4.6 0 01-3.2 0z'/><path d='M2.7 9.6a9.6 9.6 0 000 4.8l5-.8a4.6 4.6 0 010-3.2z'/><path d='M21.3 9.6a9.6 9.6 0 010 4.8l-5-.8a4.6 4.6 0 000-3.2z'/></g>", "vpscodex": "<rect fill='{d}' x='2.4' y='3.6' width='19.2' height='17' rx='3.2'/><rect fill='{m}' x='2.4' y='3' width='19.2' height='16.6' rx='3.2'/><path fill='none' stroke='#fff' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' d='M6.4 9l3 2.6-3 2.6'/><rect fill='#fff' x='11.4' y='13.4' width='6' height='1.8' rx='.9'/><g fill='{l}'><circle cx='5' cy='5.4' r='.7'/><circle cx='7' cy='5.4' r='.7'/></g>", "loungeapp": "<rect fill='{d}' x='3' y='16' width='2' height='4.6' rx='1'/><rect fill='{d}' x='19' y='16' width='2' height='4.6' rx='1'/><rect fill='{m}' x='4.8' y='5.4' width='14.4' height='9' rx='3.4'/><path fill='{m}' d='M2 11.4a2.2 2.2 0 014.4 0v2.2h11.2v-2.2a2.2 2.2 0 014.4 0v5.4a1.6 1.6 0 01-1.6 1.6H3.6A1.6 1.6 0 012 16.8z'/><rect fill='{l}' x='6.4' y='12.4' width='11.2' height='3.2' rx='1.4'/><ellipse fill='#fff' opacity='.55' cx='8.4' cy='7.4' rx='2' ry='0.8' transform='rotate(-10 8.4 7.4)'/>", "theater": "<path fill='{l}' d='M10.4 4.2l9.8-1.6c.8-.1 1.4.5 1.4 1.3v5.6c0 4-3 7.2-6.4 7.2-1 0-2-.3-2.8-.8z'/><path fill='{m}' d='M2.4 5.6c0-.8.7-1.4 1.5-1.3l9.8 1.6v6.6c0 4-3 7.2-6.4 7.2s-4.9-3.2-4.9-7.2z'/><g fill='#fff'><path d='M4.6 9.4c.8-.8 2-.8 2.8 0M9.2 9.4c.8-.8 2-.8 2.8 0' stroke='#fff' stroke-width='1.2' stroke-linecap='round' fill='none'/><path d='M5.6 13c1.2 1.6 3.8 1.6 5 0z'/></g>", "trpg": "<path fill='{d}' d='M12 1.8l9.4 5.4v10.6L12 23.2l-9.4-5.4V7.2z'/><path fill='{m}' d='M12 1.8l9.4 5.4L12 12.6 2.6 7.2z'/><path fill='{l}' d='M2.6 7.2L12 12.6v10.6l-9.4-5.4z'/><text x='14.6' y='18.6' font-size='6' font-weight='700' fill='#fff' font-family='sans-serif'>20</text>", "impression": "<rect fill='{d}' x='2.6' y='4.4' width='18.8' height='17.2' rx='3'/><rect fill='{m}' x='2.6' y='4' width='18.8' height='5.4' rx='3'/><rect fill='{m}' x='2.6' y='7' width='18.8' height='2.4'/><rect fill='#fff' x='4' y='9.4' width='16' height='10.8' rx='1.6'/><g fill='{d}'><rect x='7' y='2' width='2' height='4' rx='1'/><rect x='15' y='2' width='2' height='4' rx='1'/></g><path fill='{m}' transform='translate(12 13.6) scale(1)' d='M0 3.4c-2.1-1.4-3.2-2.4-3.2-3.6 0-1 .8-1.7 1.7-1.7.7 0 1.2.3 1.5.9.3-.6.8-.9 1.5-.9.9 0 1.7.7 1.7 1.7 0 1.2-1.1 2.2-3.2 3.6z'/>", "shike": "<circle fill='{m}' cx='12' cy='12' r='9.8'/><circle fill='#fff' cx='12' cy='12' r='7.4'/><path fill='none' stroke='{d}' stroke-width='2' stroke-linecap='round' d='M12 7.2V12l3.2 2'/><circle fill='{d}' cx='12' cy='12' r='1.2'/><ellipse fill='#fff' opacity='.55' cx='6.4' cy='6.6' rx='1.6' ry='0.8' transform='rotate(-40 6.4 6.6)'/>", "stylelab": "<path fill='{m}' d='M12 2.6c5.6 0 9.6 3.8 9.6 8.2 0 2.6-2.2 3.6-4 3.4-1.4-.2-2.4.6-2.2 2 .4 2.4-1 4.2-3.4 4.2-5.2 0-9.6-4-9.6-8.8S6.4 2.6 12 2.6z'/><g><circle fill='#fff' cx='7.4' cy='11.4' r='1.6'/><circle fill='{l}' cx='9.6' cy='6.8' r='1.6'/><circle fill='#fff' cx='14.6' cy='6.4' r='1.6'/><circle fill='{d}' cx='18' cy='9.8' r='1.4'/></g>", "nest": "<ellipse fill='{l}' cx='12' cy='10.4' rx='4.4' ry='5.4'/><path fill='{m}' d='M2.6 11.6h18.8c0 5-4.2 9-9.4 9s-9.4-4-9.4-9z'/><path fill='none' stroke='{d}' stroke-width='1.2' stroke-linecap='round' d='M4.4 13.8c3 1 6.4.6 9.4-.4M7 17.6c3 .4 6.4-.4 9.2-1.8M13.2 12.4c2.2.6 4.6.2 6.2-.6'/><ellipse fill='#fff' opacity='.55' cx='10.6' cy='7.4' rx='1.2' ry='0.8' transform='rotate(-30 10.6 7.4)'/>", "camera": "<rect fill='{d}' x='2.4' y='6.4' width='19.2' height='14.6' rx='3.6'/><path fill='{m}' d='M8.2 5.2l1.2-1.8a1.6 1.6 0 011.3-.7h2.6a1.6 1.6 0 011.3.7l1.2 1.8h3.4a3.4 3.4 0 013.4 3.4v8.6a3.4 3.4 0 01-3.4 3.4H5.8a3.4 3.4 0 01-3.4-3.4V8.6a3.4 3.4 0 013.4-3.4z'/><circle fill='#fff' cx='12' cy='12.6' r='4.6'/><circle fill='{l}' cx='12' cy='12.6' r='3.2'/><circle fill='#fff' opacity='.85' cx='10.9' cy='11.5' r='1'/><circle fill='#fff' cx='18.2' cy='8.4' r='.9'/><ellipse fill='#fff' opacity='.55' cx='6.4' cy='7.6' rx='1.8' ry='.8' transform='rotate(-20 6.4 7.6)'/>", "mountain": "<path fill='{d}' d='M12 2.2L22.6 21.4H1.4z'/><path fill='{m}' d='M12 4.4L20.9 20.6H3.1z'/><path fill='{l}' d='M12 4.4l3.3 6c-1.1.8-2.2.5-3.3-.1s-2.2-.6-3.3.2z'/><path fill='{d}' d='M8.4 20.6l2.3-4 1.3 2.2 1.3-2.2 2.3 4z'/><ellipse fill='#fff' opacity='.55' cx='9.4' cy='9.6' rx='1.5' ry='.75' transform='rotate(-62 9.4 9.6)'/>", "netroom": "<rect fill='{m}' x='2.4' y='4.6' width='7.6' height='13' rx='1.8'/><rect fill='{m}' x='14' y='6.6' width='7.6' height='13' rx='1.8'/><path fill='none' stroke='{l}' stroke-width='1.6' stroke-linecap='round' d='M10.4 10.6c1.2-1.2 2.4-1.2 3.6 0'/><rect fill='#fff' x='4.6' y='14.4' width='3.2' height='1.3' rx='.6'/><rect fill='#fff' x='16.2' y='16.4' width='3.2' height='1.3' rx='.6'/>"};
function filledIconSvg(key, hue) {
  const s = FILLED_ICONS[key]; if (!s) return "";
  // 颜色写进 style 而不是 fill="" 属性：属性里认不了 CSS 变量，style 里认。
  //   美化写 --iconfill-hue（统一成一个色相）、--iconfill-sat（0% 就是灰）就能把整套换成一个色系，图不用换（她 2026-11-17：有人想统一色系但不想换图标）。
  //   出厂是冰白（她 2026-11-17：「有颜色太花了，灰度又不够高级感」，照她给的那张冰白磨砂图定的）：
  //   默认值不写在这里，写在下面 ICONFILL_DEFAULT_CSS 的 :root 上；这里的兜底是各 app 自己的原色，
  //   所以美化把这几个变量设成 initial，就回到原色（主题工作台「图标颜色 → 原色」就是这么做的）。
  //   --iconfill-lm / -ld / -ll 是三档的亮度，--iconfill-dot 是图上那些白色小细节（爱心、点点）。
  const H = "var(--iconfill-hue," + hue + ")", S = "var(--iconfill-sat,52%)";
  const col = { m: "hsl(" + H + "," + S + ",var(--iconfill-lm,64%))", d: "hsl(" + H + ",calc(" + S + " * .77),var(--iconfill-ld,44%))", l: "hsl(" + H + ",calc(" + S + " * 1.35),var(--iconfill-ll,86%))" };
  return s.replace(/<(\w+)([^>]*?)(\/?)>/g, function (all, tag, attrs, close) {
    const st = [];
    let rest = attrs.replace(/\s(fill|stroke)='\{([mdl])\}'/g, function (_, a, c) { st.push(a + ":" + col[c]); return ""; });
    // 白色细节跟着 --iconfill-dot 走；带 opacity 的白色实心块是高光，永远白，不染
    rest = rest.replace(/\s(fill|stroke)='#fff'/g, function (m0, a) {
      if (a === "fill" && /\sopacity=/.test(attrs)) return m0;
      st.push(a + ":var(--iconfill-dot,#fff)"); return "";
    });
    return st.length ? "<" + tag + rest + " style='" + st.join(";") + "'" + close + ">" : all;
  });
}
// 自己搓的 app 画的实心图标也跟着美化走（她 2026-12-29：「没有办法跟着主题色走吗」）。
//   图标里用这四个颜色填的地方按上面同一套变量现染，别的颜色（腮红、嘴）原样留着；老版本不认识这一步，看到的就是这几个冰白原色。
//   #f3f5f9 主色、#c9d4e3 深一档、#fdfeff 浅一档、#5f7799 最深（眼睛这种）
function tintIconSvg(svg, hue) {
  const H = "var(--iconfill-hue," + (Number(hue) || 0) + ")", S = "var(--iconfill-sat,52%)", D = "var(--iconfill-ld,44%)";
  const col = { "#f3f5f9": "hsl(" + H + "," + S + ",var(--iconfill-lm,64%))", "#c9d4e3": "hsl(" + H + ",calc(" + S + " * .77)," + D + ")", "#fdfeff": "hsl(" + H + ",calc(" + S + " * 1.35),var(--iconfill-ll,86%))", "#5f7799": "hsl(" + H + ",calc(" + S + " * .8),max(16%,calc(" + D + " - 38%)))" };
  return String(svg || "").replace(/<(\w+)([^>]*?)(\/?)>/g, function (all, tag, attrs, close) {
    const st = [], rest = attrs.replace(/\s(fill|stroke)\s*=\s*["'](#[0-9a-f]{6})["']/gi, function (m0, a, c) { const v = col[c.toLowerCase()]; if (!v) return m0; st.push(a.toLowerCase() + ":" + v); return ""; });
    return st.length ? "<" + tag + rest + " style='" + st.join(";") + "'" + close + ">" : all;
  });
}
// 出厂冰白那几个值。:where(:root) 是零权重，任何美化写的 :root 都压得住它。
const ICONFILL_DEFAULT_CSS = ":where(:root:not([data-look=classic])){--iconfill-hue:214;--iconfill-sat:30%;--iconfill-lm:96%;--iconfill-ld:84%;--iconfill-ll:100%;--iconfill-dot:#9fb6d3}";
if (typeof document !== "undefined" && document.head && !document.getElementById("iconfill-default")) {
  const st = document.createElement("style"); st.id = "iconfill-default"; st.textContent = ICONFILL_DEFAULT_CSS; document.head.appendChild(st);
}
if (typeof window !== "undefined") { window.FILLED_ICONS = FILLED_ICONS; window.filledIconSvg = filledIconSvg; window.tintIconSvg = tintIconSvg; }

// 「米白」旧版那套线稿（她 2026-11-17：「你把以前那个界面恢复一下放预设里，就是那个线稿」）。
//   冰白（出厂）画实心图；配色里选了「米白」，FG 就改画这一套。别再删。
const GForum = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M4 5h16v10H9l-4 4V5z"
}), /*#__PURE__*/React.createElement("path", {
  d: "M8 9h8M8 12h5"
}));
const GCast = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("circle", {
  cx: "9",
  cy: "8",
  r: "3.2"
}), /*#__PURE__*/React.createElement("path", {
  d: "M3.5 20a5.5 5.5 0 0111 0"
}), /*#__PURE__*/React.createElement("circle", {
  cx: "17",
  cy: "9",
  r: "2.6"
}), /*#__PURE__*/React.createElement("path", {
  d: "M15 20a4.5 4.5 0 016.5-4"
}));
const GTies = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("circle", {
  cx: "6",
  cy: "6",
  r: "2.3"
}), /*#__PURE__*/React.createElement("circle", {
  cx: "18",
  cy: "7",
  r: "2.3"
}), /*#__PURE__*/React.createElement("circle", {
  cx: "12",
  cy: "18",
  r: "2.3"
}), /*#__PURE__*/React.createElement("path", {
  d: "M7.6 7.5L11 16M16.2 9L13 16M8 6.2h7.7"
}));
const GPhone = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("rect", {
  x: "6",
  y: "2.5",
  width: "12",
  height: "19",
  rx: "2.4"
}), /*#__PURE__*/React.createElement("path", {
  d: "M10 5.5h4"
}));
const GLore = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M4 4.5A1.5 1.5 0 015.5 3H12v16H5.5A1.5 1.5 0 004 20.5zM20 4.5A1.5 1.5 0 0018.5 3H12v16h6.5a1.5 1.5 0 011.5 1.5z"
}));
const GMem = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M12 3a5 5 0 00-5 5c0 1 .3 1.7.8 2.5M12 3a5 5 0 015 5c0 1-.3 1.7-.8 2.5M12 3v18M7.8 10.5A4 4 0 006 14a4 4 0 004 4h0M16.2 10.5A4 4 0 0118 14a4 4 0 01-4 4h0M8 8H5.5M16 8H18.5M8.5 13.5H6M15.5 13.5H18"
}));
const GWeekly = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M4 6h12a1 1 0 011 1v11a1.5 1.5 0 01-1.5 1.5h-9A2.5 2.5 0 014 18V6z"
}), /*#__PURE__*/React.createElement("path", {
  d: "M17 9h2a1 1 0 011 1v7.5a2 2 0 01-4 0V7"
}), /*#__PURE__*/React.createElement("path", {
  d: "M7 9.5h6M7 12.5h6M7 15.5h4"
}));
const GFanfic = p => /*#__PURE__*/React.createElement(Svg, p, /*#__PURE__*/React.createElement("path", {
  d: "M4 5.5c2.5-1 4.5-1 7 0v12c-2.5-1-4.5-1-7 0v-12z"
}), /*#__PURE__*/React.createElement("path", {
  d: "M11 5.5c2.5-1 4.5-1 7 0v8"
}), /*#__PURE__*/React.createElement("path", {
  d: "M15.5 21l4-4 1.5 1.5-4 4-2 .5.5-2z"
}));
const GDream = p => h(Svg, p, h("path", { d: "M20 14.5A8 8 0 019.5 4 7 7 0 1020 14.5z" }), h("path", { d: "M16.5 3.6l.5 1.6 1.6.5-1.6.5-.5 1.6-.5-1.6-1.6-.5 1.6-.5z" }));
const GTarot = p => h(Svg, p, h("rect", { x: 4, y: 6, width: 9, height: 13, rx: 1.4, transform: "rotate(-11 8.5 12.5)" }), h("rect", { x: 11, y: 5, width: 9, height: 13, rx: 1.4, transform: "rotate(9 15.5 11.5)" }), h("path", { d: "M15.3 8.4l.45 1.35 1.35.45-1.35.45-.45 1.35-.45-1.35-1.35-.45 1.35-.45z" }));
const GFocus = p => h(Svg, p, h("circle", { cx: 12, cy: 14, r: 7.5 }), h("path", { d: "M12 14V9.5" }), h("path", { d: "M12 3.5v2.4M9.6 4.2h4.8" }), h("path", { d: "M17.8 7.6l1.3-1.3" }));
const GGame = p => h(Svg, p, h("rect", { x: 3, y: 8, width: 18, height: 9, rx: 4.5 }), h("path", { d: "M7.5 10.8v3.4M5.8 12.5h3.4" }), h("circle", { cx: 16, cy: 11.8, r: 1 }), h("circle", { cx: 18, cy: 14, r: 1 }));
const GRescue = p => h(Svg, p, h("circle", { cx: 12, cy: 12, r: 8.5 }), h("circle", { cx: 12, cy: 12, r: 3.2 }), h("path", { d: "M12 3.5v5.3M12 15.2v5.3M3.5 12h5.3M15.2 12h5.3" }));
const GLounge = p => h(Svg, p, h("circle", { cx: 12, cy: 12, r: 3.2 }), h("circle", { cx: 12, cy: 4.8, r: 2.1 }), h("circle", { cx: 5.7, cy: 15.8, r: 2.1 }), h("circle", { cx: 18.3, cy: 15.8, r: 2.1 }), h("path", { d: "M10.2 7.1l.8 1.9M7.8 14.3l1.9-1M16.2 14.3l-1.9-1" }));
// 「米白」那套界面（旧版）的主屏底，原样留着（她 2026-11-17：「把以前那个界面恢复一下放预设里」）
const HOME_PAPER_CLASSIC = [
  // 两道细纸纹，给玻璃一点可折的东西
  "repeating-linear-gradient(58deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 7px)",
  "repeating-linear-gradient(-32deg, rgba(27,26,23,0.022) 0px, rgba(27,26,23,0.022) 1px, transparent 1px, transparent 10px)",
  // 四团光：暖的在上、冷的在右和下
  "radial-gradient(74% 48% at 0% -2%, rgba(200,94,78,0.30), transparent 68%)",
  "radial-gradient(70% 46% at 104% 16%, rgba(52,108,150,0.30), transparent 70%)",
  "radial-gradient(80% 52% at 80% 104%, rgba(88,122,100,0.26), transparent 72%)",
  "radial-gradient(56% 38% at 28% 58%, rgba(148,114,176,0.18), transparent 74%)",
  // ⚠️打底这一层必须【接近中性】。玻璃的 saturate(1.9) 会把它背后的颜色乘上去：
  //   底色本身偏黄（色度 12）时，压在上面的组件就会被放大成色度 22 的米黄一片
  //   （她 2026-08-30：「app文件夹和组件背景都还是太米黄了，我想要透一点的高级感」）。
  //   所以颜色全交给上面那四团光——玻璃放大的是那几团光，平的地方保持干净。
  "linear-gradient(163deg, #f1efec 0%, #e8e5e1 46%, #dbd8d4 100%)"
].join(", ");
if (typeof window !== "undefined") window.HOME_PAPER_CLASSIC = HOME_PAPER_CLASSIC;
// 现在是不是「米白」旧版界面：App 渲染时把 theme.look 写到 <html data-look>，拿不到 theme 的地方也能问
function isClassicLook() { try { return document.documentElement.getAttribute("data-look") === "classic"; } catch (e) { return false; } }
if (typeof window !== "undefined") window.isClassicLook = isClassicLook;
// 实心图当组件用：主屏名单里线稿已经删掉的那些 app，G 就是它（她 2026-11-17：「把原先的线稿删了吧」）。
//   文件夹小格、主题工作台换图标那一列、切换器——凡是要 a.G 的地方都拿到实心版。
function FG(key, line) {
  return function FilledGlyph(p) {
    // 米白旧版：画线稿（line 可以是组件，也可以是返回组件的函数——别的文件晚加载的 window.GAstro 那种要到画的时候才拿）
    if (line && isClassicLook()) { const L = line.length === 0 ? line() : line; if (L) return React.createElement(L, p); }
    const hue = (typeof appTone === "function" ? appTone(key) : { hue: 200 }).hue, n = (p && p.size) || 18;
    return React.createElement("svg", { "data-wk": "iconfill", viewBox: "0 0 24 24", width: n, height: n, style: Object.assign({ display: "block" }, p && p.style), dangerouslySetInnerHTML: { __html: filledIconSvg(key, hue) } });
  };
}
if (typeof window !== "undefined") window.FG = FG;
if (typeof window !== "undefined") { window.appTone = appTone; window.HOME_PAPER_BG = HOME_PAPER_BG; }
const SKIN_PATS = {
  // 纸：两道极细的斜纹交叉，看不出线，只觉得这页不是塑料
  paper: (ink, lit) => [
    ["repeating-linear-gradient(58deg," + lit(.05) + " 0px," + lit(.05) + " 1px,transparent 1px,transparent 6px)", "auto"],
    ["repeating-linear-gradient(-32deg," + ink(.022) + " 0px," + ink(.022) + " 1px,transparent 1px,transparent 9px)", "auto"]
  ],
  // 信纸：横线，行距照正文走
  lined: (ink, lit) => [
    ["repeating-linear-gradient(180deg,transparent 0px,transparent 27px," + ink(.05) + " 27px," + ink(.05) + " 28px)", "auto"],
    ["linear-gradient(90deg,transparent 0 33px," + ink(.05) + " 33px 34px,transparent 34px)", "auto"]
  ],
  // 方格：账本、日历、行程——有格子才像「记录」
  grid: (ink, lit) => [
    ["repeating-linear-gradient(90deg," + ink(.035) + " 0px," + ink(.035) + " 1px,transparent 1px,transparent 23px)", "auto"],
    ["repeating-linear-gradient(180deg," + ink(.035) + " 0px," + ink(.035) + " 1px,transparent 1px,transparent 23px)", "auto"]
  ],
  // 织物：经纬交叉，衣柜和随身物那一路
  cloth: (ink, lit) => [
    ["repeating-linear-gradient(90deg," + ink(.03) + " 0px," + ink(.03) + " 1px," + lit(.045) + " 1px," + lit(.045) + " 3px)", "auto"],
    ["repeating-linear-gradient(180deg," + ink(.028) + " 0px," + ink(.028) + " 1px,transparent 1px,transparent 3px)", "auto"]
  ],
  // 木：竖纹，宽窄不齐才像木头——等宽的是条形码
  wood: (ink, lit) => [
    ["repeating-linear-gradient(90deg," + ink(.032) + " 0px," + ink(.032) + " 1px,transparent 1px,transparent 5px," + lit(.04) + " 5px," + lit(.04) + " 6px,transparent 6px,transparent 13px)", "auto"],
    ["repeating-linear-gradient(90deg,transparent 0px,transparent 46px," + ink(.03) + " 46px," + ink(.03) + " 47px)", "auto"]
  ],
  // 夜：星点。梦、悄悄话、睡着的时候
  night: (ink, lit) => [
    ["radial-gradient(" + lit(.16) + " 1px,transparent 1.3px)", "17px 17px"],
    ["radial-gradient(" + lit(.09) + " 1px,transparent 1.2px)", "29px 23px"]
  ],
  // 柔光：一点线都没有，只有光斑。主屏、设置这种本来就该退到后面的页
  glass: (ink, lit) => [
    ["radial-gradient(46% 30% at 84% 14%," + lit(.5) + " 0%,transparent 64%)", "auto"],
    ["radial-gradient(58% 40% at 10% 74%," + ink(.045) + " 0%,transparent 68%)", "auto"],
    ["radial-gradient(34% 22% at 24% 22%," + lit(.34) + " 0%,transparent 70%)", "auto"]
  ]
};

// tint：这一页的色相（"r,g,b"）。不给就用主题的 accent —— 于是默认皮肤
// 也跟着她换的主题走，不会一换主题就有一页还挂着上一套颜色。
// ── 这个 App 有哪些页 · 全库唯一那一份（v63.44）──────────────────────────
// 谁在用它：① 主题工作台的「页面 CSS」下拉（哪几页能单独写样式）
//           ② 秋秋报「她此刻在哪一页」
// ⚠️原来这两处各存了一份名单：工作台那份只有十页（而作用域机制
//   html[data-lisa-screen="<screen>"] 是【每一页都自带】的，十页是手写的限制，
//   不是能力的限制），秋秋那份有五十页——于是「秋秋知道你在查手机，
//   却没法给查手机写样式」。而且工作台把 messages 标成了「朋友圈」，
//   实际上那一页是整个消息 app（聊天/通讯录/朋友圈/我 四栏）。
//   两份名单必然对不上，所以收成这一份。
// 加一页的规矩：这里加一行，两处自动都有；名字写【她在界面上看到的那个名字】。
// ⚠️名字要短、要能直接说出口——秋秋会拿它组一句「你正开着『XX』」。
//   有几页的【范围】跟名字对不上（写 thread 的样式，线下浮层也跟着变），
//   那种提示放 SCREEN_NOTE，只给主题工作台那个下拉用；名字这一份不背这个包袱。
const SCREEN_NOTE = {
  // 聊天设置也是从聊天里点开的那一层，算在单聊／群聊里（群里 2026-10-18：「没找到有聊天设置这个」）
  thread: "线下浮层、聊天设置也算这一页", gthread: "群线下浮层、群设置也算这一页",
  messages: "聊天 / 通讯录 / 朋友圈 / 我 四栏都算"
};
// 贴进来／挑进来的这一份是 CSS，还是一份美化包（JSON）？
//   原来这道认法手写在 components.js 的「导入美化」里（群里 2026-10-29 截图：贴的是 CSS）。
//   她 2026-12-05：「CSS 聊天美化导入主题那里失败能不能单独加一个报错告诉她们去哪儿导入，
//   每次都在问」——于是导入主题包、导入气泡那两处也要认，认法只许有这一份。
//   CSS 起头是选择器、@ 规则或注释，身子里有「{ … : … }」。
//   ⚠️不能只看头一个字是不是 {［：属性选择器 `[data-wk="bubble"]{…}` 也从 [ 起头，
//   跟 JSON 数组撞了。所以从 {［起头的那些再问一句：像不像一份 JSON。
const looksLikeCSS = s => {
  const v = String(s || "").trim();
  if (!v) return false;
  if (v[0] === "{" || v[0] === "[") {
    if (/"\s*:/.test(v)) return false;               // 有「"键":」的样子，哪怕这份包是截断的也不当 CSS
    try { JSON.parse(v); return false; } catch (_) {}
  }
  return /\{[^{}]*:[^{}]*(;|\})/.test(v) || /^(\/\*|@media|@import|@font-face|@keyframes|@supports|:root|html|body|\.|#|\[)/.test(v);
};
const SCREEN_ZH = {
  home: "主屏", messages: "消息", selfchat: "给自己",
  thread: "单聊", gthread: "群聊", space: "频道空间",
  contact: "资料卡", cast: "人格档案馆", castForm: "编角色卡", ties: "关系",
  phone: "查手机", shop: "购物", takeout: "外卖", carry: "随身物", mycloset: "我的衣柜", dwell: "去处",
  cwallet: "钱包", wallet: "我的钱包", kincard: "亲属卡账单", mykin: "给TA的亲属卡", ledger: "记账",
  calendar: "日历", memo: "备忘录", map: "好友地图",
  listen: "一起听", musiccard: "一起听那张卡的背面",
  diary: "日记", lore: "世界书", memlib: "记忆库", anon: "匿名问答", anonme: "我的匿名主页",
  study: "一起学", fanfic: "同人文", read: "一起读", watch: "一起看", weekly: "周刊", debate: "擂台", live: "直播", shua: "片刻",
  dream: "梦境", dreamjournal: "解梦馆", tarot: "塔罗", astro: "星测", zhaoying: "照影", netroom: "联机", stamps: "邮票册", health: "健康", companion: "陪伴", pomodoro: "番茄钟",
  games: "小游戏", fairyGarden: "小世界", trpg: "跑团", theater: "小剧场", camera: "相机", impression: "月度印象", shike: "时刻", biece: "别册", sim: "模拟器", radio: "电台", mountain: "进山",
  yanqiu: "秋声", loungeapp: "三席会客", rescue: "互救台", vpscodex: "值班室",
  forum: "论坛", momprofile: "朋友圈个人页", us: "情侣空间",
  favorites: "收藏", emotes: "表情包", stylelab: "文风台", nest: "秋秋小窝", maker: "造物集",
  config: "设置", assistant: "秋秋", codex: "攻略"
};
function pageSkin(kind, t, opts) {
  const o = opts || {};
  const th = t || DEFAULT_THEME;
  // base：默认铺页面的 t.bg；传 t.bg2 就是给卡片/抽屉上同一套皮。
  // 卡片一般要 corner:false、word 留空、strength 压到 .4 上下——
  // 一页十几张卡，每张都带角上的弧和大字就成花布了。
  const bg = o.base || th.bg || DEFAULT_THEME.bg;
  const dark = skinIsDark(bg);
  // 深底上「压下去」要用白、「提上来」要用更白；浅底反过来。
  const inkRGB = dark ? "255,255,255" : skinRGB(th.ink || "#000").join(",");
  const litRGB = dark ? "255,255,255" : "255,255,255";
  const k = o.strength == null ? 1 : Number(o.strength) || 0;
  const ink = a => "rgba(" + inkRGB + "," + (a * k * (dark ? .55 : 1)).toFixed(4) + ")";
  const lit = a => "rgba(" + litRGB + "," + (a * k * (dark ? .5 : 1)).toFixed(4) + ")";
  const tint = o.tint || skinRGB(th.accent || DEFAULT_THEME.accent).join(",");
  const tinted = a => "rgba(" + tint + "," + (a * k).toFixed(4) + ")";

  // 每层 [图, size, position, repeat]，后两格不写就是默认
  const layers = [];
  // ⑤ 页脚那个特大字：拿这一页本来就有的英文眉标（FANFIC / SHELF / WARDROBE），
  // 放到左下角、大到出血、淡到只剩一个影子。这是编辑设计里最省事也最见效的一笔。
  // ⚠️做成 SVG data URI 塞进 background，不做成 DOM 节点——绝对定位的兄弟节点
  // 会盖在正文上面（定位元素永远画在非定位的在流内容之上），做成背景就没这问题，
  // 而且每一页白得这一笔，不用挨个去加 position:relative。
  // wordLift：页底压着 tab bar / 输入栏的页面，把这个词抬到栏上面去，
  // 否则它整个躲在栏后面，等于没画。传 CSS 长度，如 "58px"。
  const wm = skinWordLayer(o.word, dark ? "255,255,255" : skinRGB(th.ink).join(","), dark ? .055 : .045, o.wordLift);
  if (wm) layers.push(wm);
  // 汉字水印走同一条路：一页只印一个字，淡到只剩个影子
  const gm = skinGlyphLayer(o.glyph, dark ? "255,255,255" : skinRGB(th.ink).join(","), dark ? .07 : .055, o.glyphLift);
  if (gm) layers.push(gm);
  // ④ 角上那两笔：右下一道大弧、左上一个配重。构图里一对对角的重量，
  // 是「这页被安排过」和「这页只是铺了个底色」的分界。
  if (o.corner !== false) {
    layers.push(["radial-gradient(circle at 103% 99%," + tinted(.17) + " 0%," + tinted(.085) + " 24%,transparent 45%)", "auto"]);
    layers.push(["radial-gradient(74% 30% at -8% 2%," + tinted(.10) + " 0%,transparent 60%)", "auto"]);
  }
  // ③ 纹理
  (SKIN_PATS[kind] || SKIN_PATS.paper)(ink, lit).forEach(x => layers.push(x));
  // ② 光：顶上一束、底下一沉，页面才有上下
  layers.push(["radial-gradient(128% 62% at 50% -12%," + lit(dark ? .07 : .55) + " 0%,transparent 58%)", "auto"]);
  layers.push(["linear-gradient(180deg," + tinted(.055) + " 0%,transparent 22%,transparent 70%," + tinted(.075) + " 100%)", "auto"]);
  layers.push(["linear-gradient(180deg,transparent 0%,transparent 76%," + ink(.045) + " 100%)", "auto"]);

  return {
    backgroundColor: bg,
    backgroundImage: layers.map(x => x[0]).join(","),
    backgroundSize: layers.map(x => x[1] || "auto").join(","),
    backgroundPosition: layers.map(x => x[2] || "0 0").join(","),
    backgroundRepeat: layers.map(x => x[3] || "repeat").join(",")
  };
}

// 特大汉字。跟下面那个英文页脚字是同一招，但这个 app 的规矩是【标题不留英文】
// （施工规则/no-english-titles.md），所以要一个能印汉字的。
// ⚠️SVG 背景里能不能画出汉字，是【浏览器里量过】的：竖排那次（v63.66）字形全叠成
//   一坨、量出来的框却完全正常，只有截图看得出来。这次先在浏览器里画了「性」和「A」
//   两张对照，确认汉字正常才写进来。
// 印在【右下角】：英文那个在左下，两个同时出现也不会打架。
function skinGlyphLayer(ch, rgb, a, lift) {
  const c = String(ch || "").trim().slice(0, 1);
  if (!c || /[\x00-\x7F]/.test(c)) return null;   // 只印汉字；拉丁字母走下面那个
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260">'
    + '<text x="130" y="212" text-anchor="middle" font-family="Songti SC,Noto Serif CJK SC,serif"'
    + ' font-size="238" fill="rgba(' + rgb + ',' + Number(a).toFixed(3) + ')">' + c + '</text></svg>';
  // ⚠️只让它从【右边】出血一点；底下要留够，否则上下都被切就不像「有意压在角上」，
  //   像是没画完。默认抬高 76px 让开悬浮球和底部安全区。
  return ["url('data:image/svg+xml;utf8," + encodeURIComponent(svg).replace(/'/g, "%27") + "')",
    "236px 236px", "right -6px bottom " + (lift || "76px"), "no-repeat"];
}
// 特大页脚字。SVG 里加载不了 Archivo（外链字体在 img 语境不生效），
// 就让它退到系统无衬线——5% 的淡影子上没人分得出字体，但少了它页面就空。
function skinWordLayer(word, rgb, a, lift) {
  const w = String(word || "").trim().toUpperCase().replace(/[^A-Z0-9 ·]/g, "").slice(0, 13);
  if (w.length < 2) return null;
  // 字号按【字数】反推，让这个词的天然宽度正好接近 1000（粗体大写约 0.68em 一个字），
  // 再用 textLength 兜住尾差。于是不管是 SHELF 还是 WARDROBE，
  // 出来的图都恰好 1000 宽——换算成 background-size 就是「永远铺满页宽」，
  // 不会在窄屏上只剩半个词。lengthAdjust 只调字距不调字形，字母不会被压扁。
  const fs = Math.round(1000 / (w.length * 0.68));
  const hh = Math.round(fs * 0.78);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="' + hh + '">'
    + '<text x="0" y="' + Math.round(fs * 0.72) + '" textLength="1000" lengthAdjust="spacing"'
    + ' font-family="Helvetica,Arial,sans-serif" font-size="' + fs + '" font-weight="700"'
    + ' fill="rgba(' + rgb + ',' + a.toFixed(3) + ')">' + w + '</text></svg>';
  // 用单引号包 url()：payload 里的单引号已经编成 %27，而双引号包起来的话
  // 一旦这串被塞进 HTML 的 style="" 属性里就会把属性提前闭合。
  return ["url('data:image/svg+xml," + encodeURIComponent(svg).replace(/'/g, "%27") + "')",
    "104% auto", "-2% " + (lift ? "calc(100% - " + lift + ")" : "100%"), "no-repeat"];
}

// ── 纪念日的「下一次」在哪天（v62.08）─────────────────────────────────────
// 纪念日只存 月/日。每年重复的：下一次＝今年这一天，过了就是明年——永远有下一次。
// 【不重复】的：它指的就是立下它之后遇到的第一个这一天——那天过了就是过了，
// 不该再滚到明年去倒数（她 2026-09-04 拍板：过期显示「已过去 N 天」，不再倒数）。
// 四处共用这一个（我们的日子倒数列表 / 情侣空间 TODAY 卡 / 上下文当天一行 / 纪念日主动消息），
// 各写各的判断迟早对不上——「一层写在四处」那个老形状。
// 老数据没有 createdAt 的按每年重复算：宁可多提醒一次，不能让老纪念日凭空消失。
function annivNext(a, nowTs) {
  const now = new Date(nowTs || Date.now()); now.setHours(0, 0, 0, 0);
  const mk = y => { const d = new Date(y, (a.month || 1) - 1, a.day || 1); d.setHours(0, 0, 0, 0); return d; };
  const yearly = a.yearlyRepeat !== false || !a.createdAt;
  // 年份（v62.41，她 2026-09-04：「我们的日子能不能设定年份，不然……明年二月我想填
  // 今年 7 月的事情就填不了了」）。原来【只有月和日】：不重复的那一档只能拿 createdAt
  // 去猜是哪一年——猜的规矩是「从建的那一年往后找第一个」，所以站在明年二月，
  // 「7 月」永远指向明年七月，**今年七月这个日子根本表达不出来**。
  // 存了 year 就照它来，一天不猜；老存档没有 year，照旧走 createdAt 那条。
  const yr = Number(a.year);
  const hasYear = Number.isFinite(yr) && yr > 1900 && yr < 3000;
  let t;
  if (yearly) {
    t = mk(now.getFullYear());
    if (t < now) t = mk(now.getFullYear() + 1);
  } else if (hasYear) {
    t = mk(yr);
  } else {
    const c = new Date(a.createdAt); c.setHours(0, 0, 0, 0);
    t = mk(c.getFullYear());
    if (t < c) t = mk(c.getFullYear() + 1);
  }
  const days = Math.round((t - now) / 86400000);
  return { ts: t.getTime(), days: days, passed: !yearly && days < 0 };
}

// 她叫什么（v65.05）。她 2026-09-06：「你确认一下这种（Lisa 字眼）都删了」。
// ⚠️没填名字时的兜底原来写在 55 个地方，其中【7 处写的是她本人的名字】——
//   别人装上这个 app、还没填名字时，角色会管TA叫「Lisa」。
//   全库主流那 48 处写的都是「用户」，那 7 处只是没跟上（一层写在两处的老形状）。
//   收成这一处之后：改称呼一处就够，也再写不出第二种兜底。
//   test/no-owner-name-65-05 钉着「全库不许再出现 name || "Lisa"」。
function userName(profile) {
  return (profile && String(profile.name || "").trim()) || "用户";
}
if (typeof module !== "undefined" && module.exports) module.exports.userName = userName;

// 传进来的文本文件到底是什么编码（v71.89，她 2026-09-19：「为啥一起读放 txt 会乱码」）。
// ⚠️`File.text()` 和 `FileReader.readAsText()` 都【只按 UTF-8 解】，而且解不动也不报错——
//   无效字节被静默换成 U+FFFD。中文 txt 十有八九不是 UTF-8：网上下的小说、Windows
//   记事本存的、聊天软件传的，基本都是 GBK/GB2312（都是 GB18030 的子集）。
//   于是整本书全是方块，而代码一路绿灯。
// 认的顺序：BOM 说了算 → 没 BOM 就拿 fatal 的 UTF-8 试一次（解得通就是它，UTF-8 的
// 字节形状很挑，中文 GBK 几乎不可能碰巧通过）→ 还不行才退 GB18030。
// 一处开好给三个入口用：一起读的书、线下文风/设定集、表情包导入（one-public-mechanism.md）。
function decodeTextBytes(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dec = (enc, from) => new TextDecoder(enc).decode(b.subarray(from || 0));
  if (b.length >= 3 && b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return dec("utf-8", 3);
  if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) return dec("utf-16le", 2);
  if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) return dec("utf-16be", 2);
  // 没有 BOM 的 UTF-16（有的电脑、小说站导出来就是这种）：中文字节里一半是 0，按 UTF-8 解出来满屏怪字
  if (b.length >= 4) {
    const n = Math.min(b.length - (b.length % 2), 4000); let z0 = 0, z1 = 0;
    for (let k = 0; k < n; k += 2) { if (b[k] === 0) z0++; if (b[k + 1] === 0) z1++; }
    if (z1 > n / 2 * 0.3 && z0 < z1 / 4) return dec("utf-16le");
    if (z0 > n / 2 * 0.3 && z1 < z0 / 4) return dec("utf-16be");
  }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch (_) {}
  // gb18030 是浏览器规范里的必备编码；真碰上不认的环境（老 Node 少 ICU）也不能整个卡住，
  // 退回宽松的 UTF-8——那正是改这一层之前的老样子，不会比原来更坏。
  // 不是 UTF-8：简体 GBK、繁体 Big5（当 GBK 解整本乱码）、没 BOM 的纯中文 UTF-16 都可能（她 2026-10-13 群里：「导进去是乱码」）。
  //   几种都解一遍，看哪一份里最常见的字和标点多、怪字符少，就用哪份。
  try {
    const common = /[，。的是了不我你他她在有这這个個们們说說一人来來到上就也和]/g;
    const score = t => { const head = t.slice(0, 20000); const good = (head.match(common) || []).length; const bad = (head.match(/[\u0000-\u0008\uFFFD]/g) || []).length; return good - bad * 3; };
    let best = null, bestScore = -Infinity;
    ["gb18030", "big5", "utf-16le", "utf-16be"].forEach(enc => { try { const t = dec(enc), sc = score(t); if (sc > bestScore) { best = t; bestScore = sc; } } catch (_) {} });
    return best != null ? best : dec("utf-8");
  } catch (_) { return dec("utf-8"); }
}
async function readTextFileSmart(file) {
  // Word（.docx）也认：抽出里面的字（她 2026-10-25 群友问「导入的能不能加 txt、json、docx」）——凡是走这一处读文件的导入都一起会读
  if (/\.docx$/i.test(String(file && file.name || "")) && typeof docxToText === "function") return await docxToText(await file.arrayBuffer());
  // PDF 也认（群友 2026-11-24：小红书导出的表情包清单是 PDF，原来当成字解码，9MB 乱码塞进输入框直接卡死）：抽文字层
  if ((/\.pdf$/i.test(String(file && file.name || "")) || /pdf/i.test(String(file && file.type || ""))) && typeof extractPdfText === "function") return await extractPdfText(file);
  return decodeTextBytes(await file.arrayBuffer());
}
// ---- 读 zip 里的文件（epub 用；docx 走 mammoth 那一份）----
// 只用浏览器自带的 DecompressionStream，不再拉一个库进来。返回 { names, read(name) → Uint8Array }。
async function openZip(buf) {
  const view = new DataView(buf), dec = new TextDecoder("utf-8");
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("不是有效的压缩包");
  const n = view.getUint16(eocd + 10, true); let pos = view.getUint32(eocd + 16, true);
  const map = {};
  for (let i = 0; i < n && pos + 46 <= buf.byteLength; i++) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;
    const nameLen = view.getUint16(pos + 28, true), extraLen = view.getUint16(pos + 30, true), commentLen = view.getUint16(pos + 32, true);
    const name = dec.decode(new Uint8Array(buf, pos + 46, nameLen));
    map[name] = { method: view.getUint16(pos + 10, true), size: view.getUint32(pos + 20, true), off: view.getUint32(pos + 42, true) };
    pos += 46 + nameLen + extraLen + commentLen;
  }
  const read = async name => {
    const e = map[name]; if (!e) return null;
    const start = e.off + 30 + view.getUint16(e.off + 26, true) + view.getUint16(e.off + 28, true);
    const raw = new Uint8Array(buf, start, e.size);
    if (e.method === 0) return raw;
    if (e.method !== 8 || typeof DecompressionStream === "undefined") throw new Error("这台手机解不开这个文件，换成 txt 再传");
    return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
  };
  return { names: Object.keys(map), read };
}
// ---- epub → 纯文字（她 2026-10-13 群里：「一起读要么导入不了，要么导进去是乱码」——书多半是 epub）----
//   按书脊（spine）的顺序一章章读，每段一行，章与章之间空一行。
async function epubToText(buf) {
  const z = await openZip(buf), dec = new TextDecoder("utf-8");
  const txt = async name => { const b = await z.read(name); return b ? dec.decode(b) : ""; };
  const container = await txt("META-INF/container.xml");
  const opfPath = ((container.match(/full-path="([^"]+)"/) || [])[1]) || z.names.find(x => /\.opf$/i.test(x));
  if (!opfPath) throw new Error("这本 epub 里找不到目录");
  const base = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const opf = new DOMParser().parseFromString(await txt(opfPath), "application/xml");
  const items = {}; Array.from(opf.getElementsByTagNameNS("*", "item")).forEach(it => { items[it.getAttribute("id")] = it.getAttribute("href"); });
  let order = Array.from(opf.getElementsByTagNameNS("*", "itemref")).map(r => items[r.getAttribute("idref")]).filter(Boolean);
  if (!order.length) order = z.names.filter(x => /\.x?html?$/i.test(x)).map(x => x.slice(base.length));
  const norm = p => { const out = []; p.split("/").forEach(seg => { if (seg === "..") out.pop(); else if (seg && seg !== ".") out.push(seg); }); return out.join("/"); };
  const chapters = [];
  for (const href of order) {
    const html = await txt(norm(base + decodeURIComponent(href.split("#")[0])));
    if (!html) continue;
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script,style").forEach(x => x.remove());
    doc.querySelectorAll("p,div,h1,h2,h3,h4,h5,h6,li,br,tr").forEach(x => x.insertAdjacentText("afterend", "\n"));
    const t = String((doc.body && doc.body.textContent) || "").replace(/[ \t\u00a0]+/g, " ").split("\n").map(x => x.trim()).filter(Boolean).join("\n");
    if (t) chapters.push(t);
  }
  return chapters.join("\n\n");
}
// ---- 大段正文放 IndexedDB 的一张表：key＝id，value＝全文字符串 ----
// ============================================================
// IndexedDB 连接公共一层（施工规则/one-public-mechanism.md）
// ============================================================
// 病根有两个，原来各处的 idbXxxOpen 两个都中：
// 1) 【每次开一条新连接，而且从不关】。一张图一次 open，聊半小时翻几百张图就是几百条
//    连在身上的连接；iOS 的 WKWebView 扛不住，到某个点之后 open 开始失败——
//    表现正是群友 2026-11-08 截到的那一幕：好好的玩了半小时，一退出聊天，
//    头像、壁纸、图标【整屏的图同时变成裂图】，而手机根本没满。
// 2) 【连接死在手里】：切后台再回来，系统常把连接掐断，而 onclose 不一定发得出来，
//    握着的那条从此每一笔事务都报错，再也好不了（保险箱那头 2026-11-02 已经踩过一次，
//    当时只在 WAL 自己家里修了，就是这条规则说的「写在自己家里，别人只能照着抄」）。
// 所以抽成这一层，WAL 也搬过来：一个库一条连接、存着复用；出错就把连接丢掉重开再跑一次，
//   两次都不成才算真失败。⚠️自己会 db.close() 的（credential-vault、video-api）不许用这一层：
//   它们关掉的正是这里存着的那一条。
const _idbPool = {};
function idbKeep(name, ver, upgrade) {
  return new Promise((res, rej) => {
    const k = name + "@" + ver;
    if (_idbPool[k]) return res(_idbPool[k]);
    const rq = indexedDB.open(name, ver);
    // oldVersion===0 ＝【这个库这台机器上原来没有】。开机那道「这不是新档」的闸就靠它分辨
    //   「真·第一次用」和「用过、但东西读不出来了」（她 2026-12-01 群里那位：卡了一下之后
    //   存档、线路、API 全空，看着跟新档一样）。只记一个布尔，不改这一层任何行为。
    rq.onupgradeneeded = (ev) => {
      try { if (!ev || ev.oldVersion === 0) { window.__idbFresh = window.__idbFresh || {}; window.__idbFresh[name] = true; } } catch (e) {}
      try { if (upgrade) upgrade(rq.result); } catch (e) {}
    };
    rq.onsuccess = () => {
      const db = rq.result;
      _idbPool[k] = db;
      const forget = () => { if (_idbPool[k] === db) delete _idbPool[k]; };
      db.onclose = forget;
      db.onversionchange = () => { try { db.close(); } catch (e) {} forget(); };
      res(db);
    };
    rq.onerror = () => rej(rq.error);
  });
}
function idbDrop(name, ver) {
  const k = name + "@" + ver, db = _idbPool[k];
  try { if (db) db.close(); } catch (e) {}
  delete _idbPool[k];
}
// 一笔事务没成，手机到底报的什么（她 2027-01-03 转来：群友一直弹「没存进手机」，句尾却没有原因）。
//   ⚠️某一条写入出错时，事件先冒到事务上，那一刻 tx.error 还是 null，真原因在出错的那条请求（ev.target.error）上；
//   只读 tx.error 就永远拿到空的，「存储满了」也认不出来，被说成「手机这一下没写进去」。
//   用法一律 tx.onabort = tx.onerror = ev => rej(txErr(ev, tx))：只接 onerror 的话，提交那一下被系统取消（满了常走这条）连报都不报。
function txErr(ev, tx) {
  const t = ev && ev.target;
  return (t && t.error) || (tx && tx.error) || new Error("IndexedDB " + ((ev && ev.type) || "abort"));
}
// 一笔读写走这里：连接死了就丢掉重开再跑一次（只重一次，别把真失败拖成死循环）
function idbWith(name, ver, upgrade, run) {
  return idbKeep(name, ver, upgrade).then(run)
    .catch(() => { idbDrop(name, ver); return idbKeep(name, ver, upgrade).then(run); });
}
// 原来只长在一起读里（一本书的正文）；一起学的课程资料是第二处，所以搬到这儿共用。
// ⚠️不走 saveJSON 那一层：那一层开机会把整张表读进内存，整本书、整份讲义不该一直占着内存。
function makeTextStore(dbName, storeName) {
  // 连接的那一套（存着复用、死了丢掉重开）搬去上面的公共一层了（施工规则/one-public-mechanism.md）：
  //   原来这儿、图库那儿、保险箱那儿各写了一份，于是 2026-11-08 群友那次「图全裂了」
  //   只有这一处是好的，另外两处照旧每读一次开一条连接。
  const up = db => { if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName); };
  const run = (mode, fn) => idbWith(dbName, 1, up, db => new Promise((res, rej) => {
    const tx = db.transaction(storeName, mode), rq = fn(tx.objectStore(storeName));
    tx.oncomplete = () => res(rq && mode === "readonly" ? (rq.result || "") : undefined);
    tx.onabort = tx.onerror = ev => rej(txErr(ev, tx));
  }));
  return {
    put: (id, text) => run("readwrite", st => st.put(text, id)),
    get: id => run("readonly", st => st.get(id)),
    del: id => run("readwrite", st => st.delete(id))
  };
}
// 「一起做件事」那几处（一起读、一起看）给角色的 system 头：接得上上下文就发整份 buildBundle，
//   再补三条 bundle 不白送、只能调用点 push 的。原来只写在 read.js 里（readHead），
//   一起看是第二处要它的，所以搬到这儿、一起读也改成调这一份（施工规则/one-public-mechanism.md）。
function companionHead(ctxFor, char) {
  let head = "";
  if (typeof ctxFor === "function" && typeof buildBundle === "function" && char) {
    try { head = buildBundle(ctxFor(char)) + "\n\n"; } catch (e) { head = ""; }
  }
  // 接不上的时候退回老那两条，并且【人设由这儿补】——所以底下五处提示词
  // 一律不再自己写一遍「【你的人设】」：bundle 里本来就有，写两遍等于把人设发两份。
  if (!head) head = (typeof ANTI_CLICHE !== "undefined" ? ANTI_CLICHE + "\n\n" : "") + (typeof ContentBoundaries !== "undefined" && ContentBoundaries.prompt ? ContentBoundaries.prompt + "\n\n" : "")
    + "【你的人设】\n" + ((char && char.persona) || "（暂无设定）") + "\n\n";
  const more = [];
  if (typeof ECHO_QUESTION_BAN !== "undefined") more.push(ECHO_QUESTION_BAN);
  if (typeof REGISTER_FOLLOWS_SCENE !== "undefined") more.push(REGISTER_FOLLOWS_SCENE);
  if (typeof ReplyPacing !== "undefined" && ReplyPacing.reading) { try { more.push(ReplyPacing.reading()); } catch (e) {} }
  return head + (more.length ? more.join("\n\n") + "\n\n" : "");
}
// ---- 懒加载 pdf.js（仅在导入 PDF 时才拉），抽取含文本层 / 已 OCR 的 PDF 文字 ----
let _pdfjsP = null;
function loadPdfjs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (_pdfjsP) return _pdfjsP;
  // 先用 App 自带的那份（vendor/，国内网络、离线都能用），载不下来再退到 CDN
  const tryLoad = (src, worker) => new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => {
      if (!window.pdfjsLib) { rej(new Error("pdf.js 没挂上")); return; }
      try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = worker; } catch (e) {}
      res(window.pdfjsLib);
    };
    s.onerror = () => rej(new Error("pdf.js 加载失败"));
    document.head.appendChild(s);
  });
  _pdfjsP = tryLoad("vendor/pdf.min.js", "vendor/pdf.worker.min.js")
    .catch(() => tryLoad("https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js", "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js"))
    .catch(e => { _pdfjsP = null; throw new Error("pdf.js 加载失败（需要联网）"); });
  return _pdfjsP;
}
// opts.pageMarks：每页前面标「〔PDF 第 N 页〕」（她 2026-10-06 群友：「为什么它一直识别 pdf 识别不出页数」——
//   原来各页文字直接拼成一长串，老师根本不知道哪段在第几页，她说「第十七页」它只能猜）。
//   一起读那边是给人读的正文，不标（标了会混进书页里）；一起学的资料、聊天里发的文件都标。
// opts.maxPages / opts.maxChars：只读前几页／读够了就停（聊天发文件那一路用）。
// ⚠️聊天发文件原来另有一份 pdfToText（components.js），跟这份几乎一样——合成这一份了（one-public-mechanism）。
async function extractPdfText(file, onProg, opts) {
  opts = opts || {};
  const lib = await loadPdfjs();
  const data = file && typeof file.arrayBuffer === "function" ? await file.arrayBuffer() : file;
  const pdf = await lib.getDocument({ data: data instanceof Uint8Array ? data : new Uint8Array(data) }).promise;
  const pages = [];
  const lastPage = Math.min(pdf.numPages, opts.maxPages || pdf.numPages);
  let total = 0;
  for (let p = 1; p <= lastPage; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    let line = "", lastY = null, lastH = 0;
    const rows = [];
    tc.items.forEach(it => {
      if (typeof it.str !== "string") return;
      const y = it.transform ? it.transform[5] : null;
      const hgt = Math.abs((it.transform && it.transform[3]) || it.height || 0);
      // 上标／下标（群友 2026-10-07：单词右上角的考频数字读不出来）：字比这一行小、只挪了不到一行高。
      //   原来 y 一跳就当换行，「deep¹³」被拆成「deep」「13」两行，后面半行又另起一行。
      //   现在照原样贴在这个词后面，写成 deep^13 / x_2，不动这一行的基线。
      const dy = lastY !== null && y !== null ? y - lastY : 0;
      if (line && lastH && hgt && hgt < lastH * 0.85 && Math.abs(dy) > 0.5 && Math.abs(dy) < lastH * 0.8 && it.str.trim()) {
        line += (dy > 0 ? "^" : "_") + it.str.trim();
        if (it.hasEOL) { rows.push(line); line = ""; lastY = null; }
        return;
      }
      // 换行：pdf.js 给了 EOL，或 y 坐标跳了一行
      if (lastY !== null && y !== null && Math.abs(dy) > 2 && line) { rows.push(line); line = ""; }
      line += it.str;
      if (it.hasEOL) { rows.push(line); line = ""; }
      lastY = y;
      if (hgt && it.str.trim()) lastH = hgt;
    });
    if (line) rows.push(line);
    const body = rows.join("\n");
    pages.push(opts.pageMarks ? "〔PDF 第 " + p + " 页〕\n" + body : body);
    total += body.length;
    if (onProg) onProg(p, pdf.numPages);
    if (opts.maxChars && total > opts.maxChars) break;
  }
  return pages.join("\n\n");
}
if (typeof module !== "undefined" && module.exports) {
  module.exports.decodeTextBytes = decodeTextBytes;
  module.exports.readTextFileSmart = readTextFileSmart;
}
// ── 给自己写 CSS 的人用的屏幕尺寸（她 2026-09-30：「有人做了一个美化但是高度不适配其他型号的手机」）──
//   写死 px 的美化换一台手机就错位：这里把【这台手机此刻】的尺寸挂在 <html> 上，CSS 里直接用。
//   --app-h / --app-w：可视区高宽（px，键盘弹起时 --app-h 跟着缩）；--app-vh：高度的 1%；
//   --app-safe-top / --app-safe-bottom：刘海和底部横条那两条安全区；--app-kb：键盘占掉的高度。
//   另挂 data-screen-size="short|mid|tall"（< 700 / 700~850 / > 850）方便按机型整段分开写。
//   只写变量和属性，一个元素的长相都不碰（home-screen-layout 那条管的是长相，这里不越界）。
(function lisaViewportVars() {
  if (typeof window === "undefined" || typeof document === "undefined" || !document.documentElement) return;
  const root = document.documentElement;
  if (!root.style || typeof root.style.setProperty !== "function") return;   // 桩环境里没有 style，别拖垮开机
  root.style.setProperty("--app-safe-top", "env(safe-area-inset-top, 0px)");
  root.style.setProperty("--app-safe-bottom", "env(safe-area-inset-bottom, 0px)");
  let full = 0;
  const put = () => {
    const vv = window.visualViewport;
    const h = Math.round(vv ? vv.height : window.innerHeight), w = Math.round(vv ? vv.width : window.innerWidth);
    full = Math.max(full, window.innerHeight || 0, h);
    root.style.setProperty("--app-h", h + "px");
    root.style.setProperty("--app-w", w + "px");
    root.style.setProperty("--app-vh", (h / 100).toFixed(2) + "px");
    root.style.setProperty("--app-kb", Math.max(0, full - h) + "px");
    // 不算键盘的可见高度（她 2026-12-30：信息页底栏被挤出屏幕）：给页面当高度上限用，键盘弹起不跟着缩
    root.style.setProperty("--app-full-h", full + "px");
    const size = full < 700 ? "short" : full > 850 ? "tall" : "mid";
    if (root.getAttribute("data-screen-size") !== size) root.setAttribute("data-screen-size", size);
  };
  put();
  window.addEventListener("resize", () => { full = 0; put(); });
  window.addEventListener("orientationchange", () => { full = 0; setTimeout(put, 300); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", put);
})();
// 键盘升起那几帧漏出最底层的米黄底子（她 2026-10-23「修的键盘跳出黄色一截还是没好」——上次只修在聊天窗，
//   购物页这类别的页一点输入框照样闪黄）。全 App 一处兜：点进输入框那一下，量出这一页最底下那块的底色，
//   临时刷到 html / body / #root 上，焦点一走就还原。只换颜色，不碰根节点的布局、高度、安全区（home-screen-layout）。
//   聊天窗自己已经染过（useBrowserKbPad 挂着时 html 上有内联底色）就不插手。
(function lisaKbUnderTint() {
  if (typeof window === "undefined" || typeof document === "undefined" || !document.addEventListener) return;
  let was = null, under = [];
  const clear = c => !c || /transparent|rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(c);
  const restore = () => { if (!was) return; under.forEach((x, i) => { x.style.backgroundColor = was[i]; }); was = null; };
  document.addEventListener("focusin", e => {
    // iframe 也算：HTML 小卡、心声卡这些框里的输入框，焦点在外面看到的就是那个 iframe
    const t = e.target, tag = t && (t.tagName || "").toLowerCase();
    if (!(tag === "input" || tag === "textarea" || tag === "iframe" || (t && t.isContentEditable))) return;
    if (was || !window.getComputedStyle || !document.elementFromPoint) return;
    const root = document.documentElement;
    if (root.style.backgroundColor) return;
    // 量的是这一页自己的底：浮在上面的东西（秋秋小球、唱片、悬浮旋钮、弹出的提示）拖到底边中间时别量到它们身上
    const inFixed = el => { for (let x = el; x && x !== document.body; x = x.parentElement) { if (getComputedStyle(x).position === "fixed") return true; } return false; };
    const stack = document.elementsFromPoint ? document.elementsFromPoint(Math.round(window.innerWidth / 2), Math.max(0, window.innerHeight - 2)) : [document.elementFromPoint(Math.round(window.innerWidth / 2), Math.max(0, window.innerHeight - 2))];
    let n = stack.find(el => el && !inFixed(el)) || stack[0], c = "";
    for (let k = 0; n && k < 40 && !c; k++, n = n.parentElement) { const bg = getComputedStyle(n).backgroundColor; if (!clear(bg)) c = bg; }
    if (!c) return;
    // 漏出来的那条往往不是 html，是 App 外壳 [data-wk="app"] 自己的主题底色（群友 2026-10-23「哪个界面都是这样」）——一起刷
    under = [root, document.body, document.getElementById("root"), document.querySelector('[data-wk="app"]')].filter(Boolean);
    was = under.map(x => x.style.backgroundColor);
    under.forEach(x => { x.style.backgroundColor = c; });
  });
  document.addEventListener("focusout", () => setTimeout(() => {
    const a = document.activeElement, tag = a && (a.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "iframe" || (a && a.isContentEditable)) return;
    restore();
  }, 400));
})();
// 全局 toast（2026-10-31）：组件外面那些 `typeof toast === "function" && toast(…)` 原来一直是空的——
//   全局没有这个名字，提示全被吞了（选文件「太大了」那几句她从来没看见过）。转给 App 挂在 window.__toast 上的那一个；
//   组件里自己有 toast（props 或局部 const）的照旧用自己的，不受影响。
function toast(msg, ms) { try { if (typeof window !== "undefined" && typeof window.__toast === "function") return window.__toast(msg, ms); } catch (e) {} }
// 列表滚到哪儿记住，点进去再出来回到原位（群友 2026-10-31：查手机微信滑到下面点进聊天，出来回了顶上）。
//   用法：h("div", { ref: keepScroll("phone:wechat:" + id), className: "overflow-y-auto" }, …)。
//   只记在这一次打开 app 期间（内存里），关了 app 再开照常从顶上开始。
const _keepScrollMem = {};
function keepScroll(key, also) {
  return el => {
    if (typeof also === "function") also(el); else if (also && typeof also === "object") also.current = el;
    if (!el || el.__ksKey === key) return;
    el.__ksKey = key;
    const v = _keepScrollMem[key];
    // 恢复要补几次（2026-10-31 查手机小红书：页面一出来，「切分栏回顶」那个 effect 晚一拍跑，又把它清回 0）。
    //   她自己一动手（touch/滚轮）就不再补
    let touched = false, restoring = !!v;
    const touch = () => { touched = true; };
    el.addEventListener("touchstart", touch, { passive: true }); el.addEventListener("wheel", touch, { passive: true });
    const put = () => { if (!touched && el.isConnected && el.__ksKey === key && Math.abs(el.scrollTop - v) > 4) el.scrollTop = v; };
    if (v) { requestAnimationFrame(put); setTimeout(put, 60); setTimeout(put, 220); setTimeout(() => { put(); restoring = false; }, 450); }
    el.addEventListener("scroll", () => { if (el.__ksKey === key && (!restoring || touched)) _keepScrollMem[key] = el.scrollTop; }, { passive: true });
  };
}
// 线下线路选「跟随全局线下」存的值（群友 2026-11-29：线上给这个人单挑了一条以后，线下「跟上面一样」就回不到设置里的全局线下那条）。
//   单人和群的线下设置都存它；认它的只有 app.js 的 offlineApiFor / groupOfflineApiFor
const OFFLINE_ROUTE_GLOBAL = "__globalOffline";
// 要它下次从顶上开始（比如换了一批内容）：忘掉这一格记着的位置
keepScroll.forget = key => { delete _keepScrollMem[key]; };
