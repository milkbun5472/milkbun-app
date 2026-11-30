const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('今日签照给幸运数字，只是说清它是运势上的一个号码（不然张张写「抱够 N 次」）',()=>{
  const s=fs.readFileSync(__dirname+'/../js/astro-core.js','utf8'),i=s.indexOf('function signInstruction('),b=s.slice(i,i+1200);
  assert.doesNotMatch(b,/replace\(\/、幸运数字/); assert.match(b,/幸运数字是运势上的一个号码/);
});
