const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('温泉这一期自己写穿成什么样（fit）：写卡、画卡都用它，不再说「外套、上衣到下装整套换」',()=>{
  const c=fs.readFileSync(__dirname+'/../js/stamps-core.js','utf8'),a=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  const i=c.indexOf('id: "onsen26"');assert.match(c.slice(i,i+1500),/fit: "这一期身上是轻便、敞开的一身/);
  assert.match(a,/themeFit: x\.fit \|\| ""/); assert.match(a,/stampLim\(card\)\.themeFit \? stampLim\(card\)\.themeFit/); assert.match(a,/lim\.themeFit \? "shot 里的 outfit 照这一期的穿法写：" \+ lim\.themeFit/);
});
test('温泉画卡：有 themeFit 就不再加分镜里的 outfit（旧卡重画也变轻便）',()=>{
  const a=fs.readFileSync(__dirname+'/../js/app.js','utf8'); assert.match(a,/\+ \(stampLim\(card\)\.themeFit \? "" : stampShotFit\(card\)\);/);
});
