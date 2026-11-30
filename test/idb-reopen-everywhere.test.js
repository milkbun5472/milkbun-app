const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('各个 IndexedDB 库读写都走「连接死了丢掉重开」那一层，不拿着可能被掐断的旧连接',()=>{
  const e=fs.readFileSync(__dirname+'/../js/engine.js','utf8');
  assert.doesNotMatch(e,/const db = await idb\w+Open\(\)/);
  for(const w of ['idbImgWith','idbVecWith','idbLoreVecWith','idbAudWith','idbVaultWith','idbTxtRun']) assert.match(e,new RegExp('function '+w+'\\(run\\) \\{ return idbWith\\('));
  const so=fs.readFileSync(__dirname+'/../js/somatic-shadow.js','utf8');
  assert.match(so,/catch \(e\) \{ dbPromise = null;/); assert.doesNotMatch(so,/await open\(\), tx = db\.transaction/);
});
