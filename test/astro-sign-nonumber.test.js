const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('今日签不喂幸运数字（不然张张写「抱够 N 次」）',()=>{
  const s=fs.readFileSync(__dirname+'/../js/astro-core.js','utf8'),i=s.indexOf('function signInstruction('),b=s.slice(i,i+900);
  assert.match(b,/replace\(\/、幸运数字\\s\*\\d\+\/, ""\)/);
  assert.equal('综合 4 星，爱情 5、事业 1、财运 3 星；幸运色鹅黄、幸运数字 4；行运'.replace(/、幸运数字\s*\d+/,''),'综合 4 星，爱情 5、事业 1、财运 3 星；幸运色鹅黄；行运');
});
