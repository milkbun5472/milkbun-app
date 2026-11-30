const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('她自己发的朋友圈：只写画面描述就当场画，画的是她',()=>{
  const a=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  const i=a.indexOf('const momentGenImage = async');const b=a.slice(i,i+1500);
  assert.match(b,/if \(!char && mom\.mine\)/); assert.match(b,/meSubject\(null, userName\(profile\)/);
  const j=a.indexOf('const postUserMoment = async');const c=a.slice(j,j+6000);
  assert.match(c,/!isImgRef\(mom\.image\) && !pics\.length && imgApiReady\(\)\) setTimeout\(\(\) => momentGenImage\(id\)/);
});
