const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
const s=fs.readFileSync(__dirname+'/../js/engine.js','utf8');const f=new Function(s.slice(s.indexOf('const DANGLING_LEAD'),s.indexOf('function splitLongBubble'))+';return moveDanglingLeads')();
test('「…的话／…的时候」挂在上一泡尾巴，挪到下一泡开头',()=>{
  assert.deepEqual(f(['水汽糊了一半还能让你看出曼妙来了 真要看的话','本人不就在你面前站着呢么']),['水汽糊了一半还能让你看出曼妙来了','真要看的话 本人不就在你面前站着呢么']);
  assert.deepEqual(f(['你忙完了，有空的时候','来找我']),['你忙完了','有空的时候，来找我']);
  assert.deepEqual(f(['我说的是真的话','好']),['我说的是真的话','好']);
});
test('「照你这么夸」「要是…」跟着下一泡；「行吧」后面接「反正…」也挪',()=>{
  assert.deepEqual(f(['曼妙……你这形容词从哪儿翻出来的 照你这么夸','等真哪天去了温泉']),['曼妙……你这形容词从哪儿翻出来的','照你这么夸 等真哪天去了温泉']);
  assert.deepEqual(f(['某人眼睛岂不是得直接黏在上面挪不开了 行吧','反正现在人就在你眼前坐着呢']),['某人眼睛岂不是得直接黏在上面挪不开了','行吧 反正现在人就在你眼前坐着呢']);
  assert.deepEqual(f(['那就这样定了 行吧','我去睡了']),['那就这样定了 行吧','我去睡了']);
  assert.deepEqual(f(['我照你说的做了','嗯']),['我照你说的做了','嗯']);
});
