const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
const s=fs.readFileSync(__dirname+'/../js/app.js','utf8');
test('思念满了去抽屉时顺手回她没回的纸条，同一次调用',()=>{
  const i=s.indexOf('const leaveInCoupleSpace'),b=s.slice(i,s.indexOf('\n  };',i));
  assert.match(b,/x\.kind === "mine" && !x\.reply/);
  assert.match(b,/\\"replies\\"/);
  assert.ok(b.indexOf('d.replies')<b.indexOf('d.skip === true'),'回信先落、不被 skip 挡');
  assert.equal((b.match(/runProbe\(/g)||[]).length,1);
});
