// 她 2026-12-06 实测：试用音乐源那头回 503，用的人看到的却是光秃秃一句「Load failed」。
// 错误页不带跨域头，浏览器在代码读到状态码之前就把回应挡了，所以只剩这一句。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../js/music-source.js'), 'utf8');

function boot(fetchImpl) {
  const storage = { x_gdMusicCalls: '[]' };
  const ctx = { URL, Map, Promise, AbortController, setTimeout, clearTimeout,
    Date: { now: () => 1000000 },
    localStorage: { getItem: k => storage[k], setItem: (k, v) => storage[k] = v },
    fetch: fetchImpl };
  vm.createContext(ctx); vm.runInContext(source + '\nthis.api = MusicSource;', ctx);
  return ctx.api;
}
const gd = { provider: 'gd', base: 'https://private.invalid', cookie: 'MUSIC_U=private' };

test('那头挂了：说成「连不上」，不把 Load failed 原样甩给用的人', async () => {
  const api = boot(async () => { throw new Error('Load failed'); });
  const e = await api.request(gd, '/cloudsearch?keywords=x').then(() => null, err => err);
  assert.ok(e, '该报错');
  assert.ok(!/load failed/i.test(e.message), '不许原样露出来：' + e.message);
  assert.match(e.message, /用不了了/);
  assert.match(e.message, /不是你的设置/, '先把人从查自己的网和梯子里拉出来');
  assert.match(e.message, /配一个自己的接口/, '给出口');
});

test('等不到回话：说等一下再搜，不说别的', async () => {
  const api = boot(async () => { const e = new Error('aborted'); e.name = 'AbortError'; throw e; });
  const e = await api.request(gd, '/cloudsearch?keywords=x').then(() => null, err => err);
  assert.match(e.message, /没回话/);
});
