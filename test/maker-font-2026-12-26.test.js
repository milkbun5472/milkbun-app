// 秋秋机自带的圆圆字：app 写一句 qiu-font，打开时替它装上；传小窝先把塞着的字体摘掉（她 2026-12-26「小窝不收字体咋办」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const G = R("js/gen-frame.js"), i = G.indexOf("  const FONTS = "), j = G.indexOf("  function appDoc(", i), M = R("js/maker.js");
const kit = fetch => new Function("fetch", "FileReader", G.slice(i, j) + "return { FONTS, fontWant, fontCss };")(fetch, class { readAsDataURL() { this.result = "data:;base64,QUJD"; this.onload(); } });
test("认得要哪款；没写、写了没有的都当没要", () => { const K = kit(); assert.equal(K.fontWant('<meta name="qiu-font" content="kuaile">'), "kuaile"); assert.equal(K.fontWant("<meta name=\"qiu-font\" content=\"constructor\">"), ""); assert.equal(K.fontWant("<body>"), ""); });
test("字体文件真的在；取一次就记着，没取到下次再试", async () => {
  let n = 0, bad = true; const K = kit(async () => { n++; return bad ? { ok: false } : { ok: true, headers: { get: () => "font/woff2" }, blob: async () => ({}) }; });
  K.FONTS.kuaile.files.forEach(([f]) => assert.ok(fs.existsSync(path.join(__dirname, "..", f.split("?")[0])), f)); assert.ok(fs.existsSync(path.join(__dirname, "../vendor/fonts/zcool-kuaile.LICENSE")));
  await assert.rejects(K.fontCss("kuaile")); bad = false; await new Promise(r => setTimeout(r)); const css = await K.fontCss("kuaile"), was = n; await K.fontCss("kuaile"); assert.equal(n, was); assert.match(css, /font-family:"qiu-kuaile"/); assert.match(css, /base64,QUJD/);
});
test("传小窝的那份没有字体，别的一个字不少", () => {
  const a = M.indexOf("  const nestFile = "), b = M.indexOf("\n", a), f = new Function("S", "packFile", M.slice(a, b) + "return nestFile;")(String, (x, h) => h);
  assert.equal(f({}, '<style>a{color:red}@font-face{font-family:Q;src:url(data:font/woff2;base64,AAAA) format("woff2")}b{}</style>'), "<style>a{color:red}b{}</style>");
  assert.doesNotMatch(R("js/nest.js"), /makerKit\(\)\.packFile/); assert.match(M, /payload: nestFile\(/);
});
