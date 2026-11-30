const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('邮票册「抽完再写」：开着时抽到先空着，卡册那颗键「一起写」走同一个 onWrite',()=>{
  const s=fs.readFileSync(__dirname+'/../js/stamps.js','utf8');
  assert.match(s,/if \(fresh\.length && opt\.holdWrite\)/); assert.match(s,/else if \(fresh\.length\) Promise\.resolve\(onWrite\(fresh\)\)/);
  assert.match(s,/setOpt\(\{ holdWrite: !opt\.holdWrite \}\)/); assert.match(s,/一起写/);
});
test('邮票册番外、重写分镜也走写长文那一套（流式、最长 10 分钟）',()=>{
  const a=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  const e=a.indexOf('const stampExtra = async'), r=a.indexOf('const stampReshot = async');
  assert.match(a.slice(e,e+1500),/\{ \.\.\.LONG_WRITE, voice: true,/); assert.match(a.slice(r,r+800),/\{ \.\.\.LONG_WRITE, voice: true,/);
});
