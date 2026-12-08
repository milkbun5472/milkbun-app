// 漫展 cosplay：拍一张、收尾都要定义 meIn（群友 2026-12-07「这一张没拍成：meIn is not defined」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
for (const fn of ["cosShot", "cosWrap", "paintRoom", "ballShot", "seriesShot"]) {
  const i = s.indexOf("const " + fn + " = async"); if (i < 0) continue;
  const body = s.slice(i, s.indexOf("\n  };", i));
  if (/\bmeIn\b/.test(body)) assert(/meIn = /.test(body), fn + " 用了 meIn 却没定义");
}
console.log("ok camera-cos-mein");
// 出 cos：点了她就有她一身，没点就没有；只写了「cos 谁」也能直接出发（她 2026-12-07）
{ const st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8");
  assert(/const cosPlan = async \(ids, brief, where, meGo\)/.test(s) && /who = tripNames\(ids\)\.concat\(meGo \? \[uName\] : \[\]\)/.test(s));
  assert(/const miss = who\.filter\(n => !cos\.some\(x => x\.who === n\)\);/.test(s), "漏了谁再单要一次");
  assert(/filter\(x => meGo \|\| x\.who !== uName\)/.test(s), "没点她不排她");
  assert(/ids\.indexOf\("me"\) >= 0\); if \(!p\.cos\.length\)/.test(st));
  assert(/String\(d\.brief \|\| ""\)\.trim\(\)\) \{ const p = await plan\(\)/.test(st), "只写了 cos 谁：出发时先排");
  console.log("ok cos-me"); }
