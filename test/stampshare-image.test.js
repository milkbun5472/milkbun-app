const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('寄进聊天的邮票带卡面图给他看',()=>{const s=fs.readFileSync(__dirname+'/../js/app.js','utf8');assert.match(s,/m\.kind === "stampshare" && m\.stamp && m\.stamp\.face \? m\.stamp\.face/);});
