const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync(require('node:path').join(__dirname, '../js/app.js'), 'utf8');
const a = app.indexOf('  const neteaseSearchRows ='), b = app.indexOf('\n  };', app.indexOf('  const neteaseSearchOne =')) + 5;
function fixture(fetch) {
  const ctx = { musicProvider: 'netease', fetch: async (...args) => ({ ok: true, ...await fetch(...args) }), Date: { now: () => 123 }, encodeURIComponent, Map, URL };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, '../js/music-source.js'), 'utf8') + '\nconst musicRequest = (path, options) => MusicSource.request({ provider: "netease", base: "https://music.invalid" }, path, options);', ctx);
  vm.runInContext(app.slice(a, b) + '\nthis.search = neteaseSearchOne;', ctx);
  return ctx.search;
}
test('五条业务链共用一个请求入口，错误策略显式保留', () => {
  assert.equal((app.match(/\?keywords=/g) || []).length, 1, "往接口上打的只有 neteaseSearchRows 一处");
  assert.match(app, /neteaseSearchOne\(\(x\.title \+ " " \+ \(x\.artist \|\| ""\)\)\.trim\(\), \{ throwOnError: true \}\)/);
  assert.match(app, /neteaseSearchOne\(query, \{ throwOnError: true \}\)/);
  assert.match(app, /neteaseSearchBest\(tt, \{ cacheBust: false, hint: say \}\)/);
  assert.match(app, /neteaseSearchOne\(q\)/);
  assert.match(app, /neteaseSearchOne\(w.title\)/);
});
test('中文及特殊字符编码、缓存参数、原始歌曲对象不变', async () => {
  const urls = [], song = { id: 1, name: '歌曲', ar: [{ name: '歌手' }], al: { picUrl: 'cover' } };
  const search = fixture(async url => { urls.push(url); return { json: async () => ({ result: { songs: [song, { id: 2 }] } }) }; });
  assert.equal(await search('歌 & A'), song);
  await search('邀请', { cacheBust: false });
  // v68.15 起每条请求都带 realIP（海外 IP 会被网易云按无版权处理，VIP 也放不了）
  assert.equal(urls[0], 'https://music.invalid/cloudsearch?keywords=' + encodeURIComponent('歌 & A') + '&limit=10&realIP=116.25.146.177&timestamp=123');
  assert.equal(urls[1], 'https://music.invalid/cloudsearch?keywords=' + encodeURIComponent('邀请') + '&limit=10&realIP=116.25.146.177');
});
test('空结果返回 null，网络和解析错误按调用策略处理且不自动重试', async () => {
  for (const data of [null, {}, { result: {} }, { result: { songs: [] } }]) {
    assert.equal(await fixture(async () => ({ json: async () => data }))('x'), null);
  }
  for (const parse of [false, true]) {
    const error = new Error('offline'); let calls = 0;
    const search = fixture(async () => { calls++; if (!parse) throw error; return { json: async () => { throw error; } }; });
    assert.equal(await search('x'), null); assert.equal(calls, 2, '/cloudsearch 不通退回 /search，各一次');
    await assert.rejects(search('x', { throwOnError: true }), e => e === error);
    assert.equal(calls, 4);
  }
});
