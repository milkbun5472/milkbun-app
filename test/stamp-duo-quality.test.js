const fs=require("fs"),assert=require("assert");
const app=fs.readFileSync(__dirname+"/../js/app.js","utf8");
// 满级两面（他一个人／你们俩）都带画面质感；双人面多一句两人画风一致
assert(app.includes('"\\n【画面质感】像一张精心画的乙游卡面：" + (duo ? "两个人是画面主体、占中部" : "你是画面主体")'),"满级两面都要带画面质感");
assert(app.includes('(duo ? "；两个人的画风、上色和光照一致'),"双人面要两人画风一致");
console.log("ok");
// 双人两张脸都看得清、机位随机（她 2026-12-04）：满级/纪念日/生日、番外 CG、故事集封面三处；她的视角那种不要求
const n = app.split("stampDuoAngle()").length - 1;
assert(n >= 3, "三处双人都要挂两张脸那一格：" + n);
assert(app.includes('(povShot ? "" : stampDuoAngle())'), "她的视角（只露她的手）不要求两张脸");
const fsrc = app.slice(app.indexOf("const STAMP_DUO_AXES = ["), app.indexOf("跟这一刻的事对不上就照这一刻来。\";") + 18);
const fn = new Function(fsrc + "; return stampDuoAngle;")();
const seen = new Set(); for (let i = 0; i < 200; i++) { const t = fn(); assert(/谁都不能只是背影或后脑勺/.test(t)); seen.add(t); }
assert(seen.size >= 150, "机位要有几十种以上的组合，不是固定几种：" + seen.size);
console.log("ok2");
