const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
const s=fs.readFileSync(__dirname+'/../js/app.js','utf8');
test('相机三种玩法的分镜跟邮票册同一套：SHOT_COMBO_SPEC＋stampCam',()=>{
  assert.match(s,/const CAM_SHOT_SPEC = [^\n]*\n\s*\+ SHOT_COMBO_SPEC/);
  for(const f of ['tripCard','movieScene','moviePremiere','worldCard','worldMore']){const i=s.indexOf('const '+f+' = async');assert.ok(i>0,'no '+f);const body=s.slice(i,i+9000);assert.ok(body.slice(0,body.indexOf('\n  };')).includes('CAM_SHOT_SPEC'),f);}
  assert.ok((s.match(/camShotOpts\(/g)||[]).length>=5);
});
