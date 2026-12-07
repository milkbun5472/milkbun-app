const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('每天至少发几条：全局一个数、每人能覆盖；巡检按 TA 的钟分段补',()=>{
  let store={};global.loadJSON=(k,d)=>k in store?JSON.parse(JSON.stringify(store[k])):d;global.saveJSON=(k,v)=>{store[k]=v;};
  delete require.cache[require.resolve('../js/auto-refresh-policy.js')];
  const P=require('../js/auto-refresh-policy.js');
  assert.equal(P.dailyTarget('moments','a'),0);
  P.setDaily('moments',2); assert.equal(P.dailyTarget('moments','a'),2);
  P.setDailyChar('moments','a',5); assert.equal(P.dailyTarget('moments','a'),5); assert.equal(P.dailyTarget('moments','b'),2);
  P.setDailyChar('moments','a',0); assert.equal(P.dailyTarget('moments','a'),0);
  P.setDailyChar('moments','a',null); assert.equal(P.dailyOwn('moments','a'),null); assert.equal(P.dailyTarget('moments','a'),2);
  const a=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  assert.match(a,/if \(hr < 9 \+ 14 \* \(done \+ 1\) \/ \(want \+ 1\)\) return;/); assert.match(a,/one\.kind === "moments" \? genMoment\(one\.c\)\.then\(ok => \{ (?:tried\(ok\); )?if \(!ok\) return; notifyApp\("moments"\); if \(window\.Notify\) window\.Notify\.push\(\{ title: one\.c\.name \+ " 发了条朋友圈"[^\n]*: autoForumForChar\(one\.c\)/);
});
