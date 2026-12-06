const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('今日签照给幸运数字，只是说清它是运势上的一个号码（不然张张写「抱够 N 次」）',()=>{
  const s=fs.readFileSync(__dirname+'/../js/astro-core.js','utf8'),i=s.indexOf('function signInstruction('),b=s.slice(i,i+1200);
  assert.doesNotMatch(b,/replace\(\/、幸运数字/); assert.match(b,/luckyUse\(char\)/);
  assert.match(s,/幸运数字是运势上的一个号码。今天这张签里，/);
});
// 她 2026-12-06「今日签又在幸运数字 x，亲 x 口了」：不给菜单，掷一个用法（按日子和人换），掷到的有「不提」
test('幸运数字的用法是掷出来的一样，不是一张让他每次挑同一样的菜单',()=>{
  const s=fs.readFileSync(__dirname+'/../js/astro-core.js','utf8');
  assert.match(s,/const LUCKY_USES = \[/); assert.match(s,/"这张签不提这个数字"/);
  assert.match(s,/LUCKY_USES\[h % LUCKY_USES\.length\]/);
});
