const fs=require("fs"),assert=require("assert");
const app=fs.readFileSync(__dirname+"/../js/app.js","utf8");
assert(/\(duo \? "\\n【画面质感】像一张精心画的乙游卡面：[^"]*两个人的画风、上色和光照一致/.test(app),"满级双人面要带画面质感那几句");
console.log("ok");
