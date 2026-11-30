const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const s=fs.readFileSync(__dirname+'/../js/app.js','utf8'),e=fs.readFileSync(__dirname+'/../js/engine.js','utf8');
test('她发的图认哪几种只有一处：单聊、群聊、线下、群线下都走 herImageRefsOf',()=>{
  for(const r of [/_uRef = herImageRefsOf\(m\)/,/freshImageDataUrls\(_windowMsgs, herImageRefsOf/,/freshImageDataUrls\(_gWindow, herImageRefsOf/,/freshImageDataUrls\(tail, herImageRefsOf/]) assert.match(s,r);
  const i=e.indexOf('function herImageRefsOf'),src=e.slice(i,e.indexOf('\n}\n',i)+2);const f=vm.runInNewContext(src+';herImageRefsOf');
  assert.deepEqual([...f({role:'user',kind:'stampshare',stamp:{face:'img_a'}})],['img_a']);
  assert.deepEqual([...f({role:'user',kind:'selfie',imgKey:'img_b'})],['img_b']);
  assert.deepEqual([...f({role:'assistant',kind:'selfie',imgKey:'img_b'})],[]);
  assert.deepEqual([...f({role:'user',kind:'poll',ask:{imageRef:'iv_c'}})],['iv_c']);
  assert.deepEqual([...f({role:'user',goodsImg:true,imageRef:'iv_d'})],['iv_d']);
});
