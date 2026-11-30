const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('调用点写了 logLabel 就照它记；朋友圈自己写名字',()=>{
  const e=fs.readFileSync(__dirname+'/../js/engine.js','utf8'),a=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  const i=e.indexOf('async function runProbe(');const b=e.slice(i,i+2500);
  assert.ok(b.indexOf('probe.logLabel && !probe.logFrom')>=0 && b.indexOf('probe.logLabel && !probe.logFrom')<b.indexOf('"其他·"'));
  assert.match(a,/runProbeRetry\(policyApiFor\("moments", char\.id\), leanWriteCtx\(ctxFor\(char\)\), \{ logLabel: "朋友圈"/);
});
