const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('拉黑期间 TA 说话：没按格式交也照发，真没话才提示',()=>{
  const a=fs.readFileSync(__dirname+'/../js/app.js','utf8'),i=a.indexOf('const blockedReaction = async'),b=a.slice(i,i+12000);
  assert.match(b,/const sayRaw = d\.say != null \? d\.say/); assert.match(b,/if \(plain\) says = plain\.split/); assert.match(b,/这一轮没说出话来，再点一次/); assert.match(b,/这一轮没开口，就那么看着手机/); assert.match(b,/say 里至少有一句你发出去的话/);
});
