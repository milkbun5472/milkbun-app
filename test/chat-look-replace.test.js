const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('聊天窗换一整套是整套替换：新那套没写的（气泡、字体、排版、CSS）回默认，不留上一套的',()=>{
  const s=fs.readFileSync(__dirname+'/../js/components.js','utf8');
  assert.match(s,/onApply: L => \{ setSkin\(L\.skin \|\| ""\); setBubble\(L\.bubble && typeof L\.bubble === "object" \? L\.bubble : null\);/);
  assert.match(s,/onApply: L => \{ setChatBg\(L\.chatBg \|\| ""\); setGLayout/);
});
