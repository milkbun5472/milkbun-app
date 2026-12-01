const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('她自己发的朋友圈：只写画面描述就当场画，画的是她',()=>{
  const a=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  const i=a.indexOf('const momentGenImage = async');const b=a.slice(i,i+1500);
  assert.match(b,/if \(!char && mom\.mine\)/); assert.match(b,/meSubject\(null, "", mk/);
  const j=a.indexOf('const postUserMoment = async');const c=a.slice(j,j+6000);
  assert.match(c,/!isImgRef\(mom\.image\) && !pics\.length && imgApiReady\(\) && loadJSON\("x_myMomentAutoImg", true\)\) setTimeout\(\(\) => momentGenImage\(id\)/);
});
test('她拼的限时动态：拼进去的第一张照片单独留一份（photoKey），能「存照片」',()=>{
  const st=fs.readFileSync(__dirname+'/../js/stories.js','utf8'),co=fs.readFileSync(__dirname+'/../js/collage.js','utf8'),c=fs.readFileSync(__dirname+'/../js/components.js','utf8');
  assert.match(st,/const keepRaw = \(rawPhoto && rawPhoto\.size\) \? rawPhoto : \(photoBlob && photoBlob\.size\) \? photoBlob : null;/);   // TA 当场配图的也留
  assert.match(co,/mine: await toBlob\(full\), rawPhoto,/);
  assert.match(c,/SK\.add\(\{ by: "me", blob: p0\.blob, rawPhoto: p0\.rawPhoto/);
});
