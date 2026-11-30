const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
const c=fs.readFileSync(__dirname+'/../js/components.js','utf8'),l=fs.readFileSync(__dirname+'/../js/chat-longshot.js','utf8');
test('往期线下书页：屏幕和长图用同一张纸单（OfflineBook）',()=>{
  const g={};new Function('window','document',l.replace('(function (g) {','(function (g) {').replace(/\}\)\(typeof window[^\n]*$/m,'})(window);'))(g,{});
  const OB=g.OfflineBook; assert.ok(OB && OB.PAPERS.length>=12);
  const ps=OB.bookParas([{role:'char',content:'一段\n两段'},{role:'user',content:'我说'},{role:'char',kind:'ooc',content:'x'},{role:'char',kind:'selfie',desc:'雨里'}]);
  assert.deepEqual(ps.map(x=>x.text),['一段','两段','我说','（照片：雨里）']);
  assert.match(c,/OB\.paperCss\(p, lhCss\)/); assert.match(c,/OB\.saveBook\(/); assert.match(c,/h\(OfflineBookView,/);
});
test('同人文、小剧场的导出接同一支 OfflineBook',()=>{
  const f=fs.readFileSync(__dirname+'/../js/fanfic.js','utf8'),th=fs.readFileSync(__dirname+'/../js/theater.js','utf8');
  assert.match(f,/OB\.saveBook\(\{ paras: OB\.textParas\(ficBlocks\(\)\)/); assert.match(f,/saveTextFile\(/);
  assert.match(th,/OB\.saveBook\(\{ paras: OB\.textParas\(/);
  const g={};new Function('window','document',l)(g,{});
  assert.deepEqual(g.OfflineBook.textParas([{head:'第 1 章'},{text:'一\n二'},{text:'我',me:true}]).map(x=>(x.head?'#':'')+x.text+(x.me?'*':'')),['#第 1 章','一','二','我*']);
});
test('长图画好先问一声再存：分享面板在她点「存」那一下打开',()=>{
  assert.match(l,/function askThenShare\(/); assert.match(l,/return askThenShare\(files\)/); assert.match(l,/const r = await askThenShare\(\[new File/);
  assert.match(l,/requestAppConfirm\("长图排好了"[^\n]*\{ danger: false \}\)/);
});
test('saveFile：分享面板因为「不是刚点的」被拒，就弹一下让她再点「存」',()=>{
  const e=fs.readFileSync(__dirname+'/../js/engine.js','utf8'),i=e.indexOf('async function saveFile('),b=e.slice(i,i+2500);
  assert.match(b,/e\.name === "NotAllowedError" && !\(opt && opt\.retried\)/); assert.match(b,/requestAppConfirm\("准备好了"/);
  const st=fs.readFileSync(__dirname+'/../js/stories.js','utf8'); assert.match(st,/onClick: \(\) => saveNow\(url, "限时动态"/);
});
