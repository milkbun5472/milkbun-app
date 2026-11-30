const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('线下「穿什么」自己写一身：会长高的框、600 字，存进去也不截到 80',()=>{
  const c=fs.readFileSync(__dirname+'/../js/components.js','utf8'),a=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  const i=c.indexOf('"data-wk": "closetpick"'),b=c.slice(i,i+1500);
  assert.match(b,/h\("textarea", \{ "data-wk": "input", rows: 1, value: q, onChange: e => \{ setQ\(e\.target\.value\.slice\(0, 600\)\); if \(typeof fitTextarea/);
  const j=a.indexOf('const wearScene = ');assert.match(a.slice(j,j+300),/\.slice\(0, 600\)/);
});
