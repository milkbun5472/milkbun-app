const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('心声先写：单聊 thought 排在 word 前，单人线下输出形状 thought 在 scene 前',()=>{
  const a=fs.readFileSync(__dirname+'/../js/app.js','utf8'),e=fs.readFileSync(__dirname+'/../js/engine.js','utf8');
  assert.ok(a.indexOf('thought: string，【每轮必须写')<a.indexOf('word: string[]，角色实际发送的消息'));
  assert.match(a,/\$\{_biThoughtSpec\}\$\{THOUGHT_FIRST\}/);
  assert.match(e,/输出形状：\{"thought":"本轮没说出口的真实第一人称心声","scene"/);
  assert.match(e,/const THOUGHT_FIRST = /);
});
