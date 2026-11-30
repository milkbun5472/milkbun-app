const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('OpenAI 格式语音：mp3 被 4xx 打回就改要 wav 再试一次（MOSS 那种只出 wav）',()=>{
  const e=fs.readFileSync(__dirname+'/../js/engine.js','utf8');
  assert.match(e,/r = await oaReq\("mp3"\);/); assert.match(e,/const r2 = await oaReq\("wav"\); if \(r2\.ok\) \{ r = r2; r\._wav = true; \}/);
  assert.match(e,/type: r\._wav \? "audio\/wav" : "audio\/mpeg"/);
});
test('OpenAI 格式语音能拉模型列表：走 fetchModelList',()=>{
  const s=fs.readFileSync(__dirname+'/../js/screens-ui.js','utf8');
  assert.match(s,/await fetchModelList\(\{ baseUrl: c\.oaBase \|\| "https:\/\/api\.openai\.com", apiKey: c\.oaKey \}\)/); assert.match(s,/"data-wk": "ttsoapull"/);
});
test('语音接口连不上（跨域）就借 MCP 转接去连，音频走 bin 模式带回来',()=>{
  const e=fs.readFileSync(__dirname+'/../js/engine.js','utf8'),w=fs.readFileSync(__dirname+'/../tools/mcp-relay-worker.js','utf8');
  assert.match(e,/const viaFetch = async \(url, init, ms\) =>/); assert.match(e,/mode: "bin", url/); assert.match(e,/const oaReq = fmt => viaFetch\(ttsOaUrl\(a\)/);
  assert.match(w,/if \(b\.mode === "bin"\)/); assert.match(w,/b64: btoa\(bin\)/);
});
