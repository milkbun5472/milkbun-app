const fs=require("fs"),assert=require("assert");
const app=fs.readFileSync(__dirname+"/../js/app.js","utf8");
// 满级两面（他一个人／你们俩）都带画面质感；双人面多一句两人画风一致
assert(app.includes('"\\n【画面质感】像一张精心画的乙游卡面：" + (duo ? "两个人是画面主体、占中部" : "你是画面主体")'),"满级两面都要带画面质感");
assert(app.includes('(duo ? "；两个人的画风、上色和光照一致'),"双人面要两人画风一致");
console.log("ok");
