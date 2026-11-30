const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('平行人生世界路线没去过的不用分隔线色、删除键不再半透明',()=>{const s=fs.readFileSync(__dirname+'/../js/camera-story.js','utf8');const l=s.split('\n').find(x=>x.includes('"worldroute"'));assert.ok(!/th\.line/.test(l));assert.ok(/✓/.test(l));assert.ok(!/delpw[^\n]*opacity/.test(s));});
