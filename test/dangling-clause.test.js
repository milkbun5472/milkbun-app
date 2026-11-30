const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
const s=fs.readFileSync(__dirname+'/../js/engine.js','utf8');const f=new Function(s.slice(s.indexOf('const DANGLING_CLAUSE'),s.indexOf('function splitLongBubble'))+';return moveDanglingLeads')();
test('「…的话／…的时候」挂在上一泡尾巴，挪到下一泡开头',()=>{
  assert.deepEqual(f(['水汽糊了一半还能让你看出曼妙来了 真要看的话','本人不就在你面前站着呢么']),['水汽糊了一半还能让你看出曼妙来了','真要看的话 本人不就在你面前站着呢么']);
  assert.deepEqual(f(['你忙完了，有空的时候','来找我']),['你忙完了','有空的时候，来找我']);
  assert.deepEqual(f(['我说的是真的话','好']),['我说的是真的话','好']);
});
