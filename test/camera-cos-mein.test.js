// 漫展 cosplay：拍一张、收尾都要定义 meIn（群友 2026-12-07「这一张没拍成：meIn is not defined」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
for (const fn of ["cosShot", "cosWrap", "paintRoom", "ballShot", "seriesShot"]) {
  const i = s.indexOf("const " + fn + " = async"); if (i < 0) continue;
  const body = s.slice(i, s.indexOf("\n  };", i));
  if (/\bmeIn\b/.test(body)) assert(/meIn = /.test(body), fn + " 用了 meIn 却没定义");
}
console.log("ok camera-cos-mein");
