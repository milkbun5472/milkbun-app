const test=require('node:test'),assert=require('node:assert');const fs=require('fs');
const eng=fs.readFileSync(__dirname+'/../js/engine.js','utf8'),app=fs.readFileSync(__dirname+'/../js/app.js','utf8'),cp=fs.readFileSync(__dirname+'/../js/components.js','utf8');
test('语音写成一串 JSON：拆包是公共一份，单聊、群聊、已存的语音条都走它',()=>{
  const i=eng.indexOf('function unwrapVoiceJson(w) {');assert.ok(i>0);
  const fn=new Function(eng.slice(i,eng.indexOf('\nfunction markPauseVoice',i))+'\nreturn unwrapVoiceJson;')();
  assert.deepEqual(fn('{"voice":"(sighs) 哼，不过你高兴就好。","emo":"neutral"}'),{voice:"(sighs) 哼，不过你高兴就好。",emo:"neutral"});
  assert.equal(fn('普通一句'),'普通一句');
  assert.match(eng,/\.map\(unwrapVoiceJson\)/);
  assert.match(app,/const _uj = unwrapVoiceJson\(item\.text\)/);
  assert.match(cp,/unwrapVoiceJson\(raw\)/);
});
test('「[语音] {…}」【voice】{…}【/voice】这种：剥完外壳在落地那一处再拆',()=>{
  const seg=app.slice(app.indexOf('const pushVoiceMsg = raw =>'),app.indexOf('const pushVoiceMsg = raw =>')+900);
  assert.match(seg,/unwrapVoiceJson\(String\(vt\)\.trim\(\)\)/);
  assert.match(seg,/_ujEmo/);
});
test('语音描述后面又跟一整串 {"voice":…}：拆开再认；已存下被劈成两半的，两头外壳剥掉（2026-12-14）',()=>{
  assert.match(eng,/const r2 = unwrapVoiceJson\(vd\.rest\)/);
  assert.match(cp,/const vShell = x =>/);
  assert.match(cp,/const vText = vShell\(vBi \? vBi\.text : vText0\), vZh = vShell\(/);
});
test('外壳后面还拖着「| 原文 | 中文」：取外壳那句，最后一段当译文（2026-12-14）',()=>{
  const i=eng.indexOf('function unwrapVoiceJson(w) {');
  const fn=new Function(eng.slice(i,eng.indexOf('\nfunction markPauseVoice',i))+'\nreturn unwrapVoiceJson;')();
  assert.deepEqual(fn('{"voice":"치.","emo":"happy"} | 치. | 哼。'),{voice:"치. | 哼。",emo:"happy"});
  assert.match(cp,/const mZh = /);
});
test('拆碎的 JSON 落成几泡：单独一泡「,」不要，开头挂着的「} |」剥掉（2026-12-14）',()=>{
  assert.match(eng,/const deJunk = w =>/);
  assert.match(eng,/raw\.map\(deJunk\)\.filter\(/);
});
