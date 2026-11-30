const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
const c=fs.readFileSync(__dirname+'/../js/components.js','utf8'),l=fs.readFileSync(__dirname+'/../js/chat-longshot.js','utf8');
test('往期线下书页：屏幕和长图用同一张纸单（OfflineBook）',()=>{
  const g={};new Function('window','document',l.replace('(function (g) {','(function (g) {').replace(/\}\)\(typeof window[^\n]*$/m,'})(window);'))(g,{});
  const OB=g.OfflineBook; assert.ok(OB && OB.PAPERS.length>=12);
  const ps=OB.bookParas([{role:'char',content:'一段\n两段'},{role:'user',content:'我说'},{role:'char',kind:'ooc',content:'x'},{role:'char',kind:'selfie',desc:'雨里'}]);
  assert.deepEqual(ps.map(x=>x.text),['一段','两段','我说','（照片：雨里）']);
  assert.match(c,/OB\.paperCss\(p, lhCss\)/); assert.match(c,/OB\.saveBook\(/); assert.match(c,/h\(OfflineBookView,/);
});
