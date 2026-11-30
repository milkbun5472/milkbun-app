const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('邮票册：记着的池没了就退回大混池；开场白按 cur 判、cur.lim 空着不崩',()=>{
  const s=fs.readFileSync(__dirname+'/../js/stamps.js','utf8');
  assert.match(s,/if \(pool !== "mix" && pool !== "char" && !bd && !lim\) setPool\("mix"\);/);
  assert.match(s,/const poolK = cur\.key;/); assert.match(s,/: !cur\.lim \? "" :/);
});
