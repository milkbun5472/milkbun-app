const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('主题工作台：列出还有 CSS 的页、一键清空全部 CSS（全 App 和每一页）',()=>{
  const s=fs.readFileSync(__dirname+'/../js/theme-studio-ui.js','utf8');
  assert.match(s,/"data-wk": "csspagesleft"/); assert.match(s,/patchDraft\(\{ globalCSS: "", pageCSS: \{\} \}\)/);
});
