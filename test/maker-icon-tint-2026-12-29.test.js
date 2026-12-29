// 自己搓的 app 画的实心图标跟着美化的图标颜色走（她 2026-12-29：「没有办法跟着主题色走吗」）
const { test } = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), core = read("js/core.js");
const src = core.slice(core.indexOf("function tintIconSvg"), core.indexOf("// 出厂冰白那几个值。:where(:root)"));
const tint = new Function(src + "; return tintIconSvg;")();
test("四个约定的颜色换成跟着美化走的变量，别的颜色原样", () => {
  const out = tint('<svg viewBox="0 0 24 24"><path d="M0 0" fill="#F3F5F9" opacity=".5"/><path stroke="#c9d4e3" fill="none"/><circle r="1" fill="#f5b1c2"/></svg>', 30);
  assert.match(out, /<path d="M0 0" opacity="\.5" style='fill:hsl\(var\(--iconfill-hue,30\)[^']*--iconfill-lm/);
  assert.match(out, /stroke:hsl\([^']*--iconfill-ld/); assert.match(out, /fill="none"/); assert.match(out, /<circle r="1" fill="#f5b1c2"\/>/);
});
test("主屏只染实心的，线条和经典外观不动；换了图标认得出来", () => {
  const c = read("js/components.js"), g = c.slice(c.indexOf("function makerGlyph"), c.indexOf("// atoms"));
  assert.match(g, /solid && !isClassicLook\(\) \? tintIconSvg\(a\.icon, a\.hue\)/); assert.match(g, /const k = a\.id \+ "\|" \+ a\.name \+ "\|" \+ \(a\.icon \|\| ""\);/);
});
// 只有连了TA声音才给「听TA说」（她 2026-12-29）：app 先问得到配没配，不花钱
test("qiu.voiced：配了语音又给这个人填了声音才是 true", () => {
  const m = read("js/maker.js"), g = read("js/gen-frame.js"); assert.match(g, /voiced:function\(w\)\{return call\('voiced',\[w\]\)\}/);
  const body = /voiced: async \(\[w\]\) => \{([^\n]*)\},\n/.exec(m)[1], run = (chars, tts) => new Function("allow", "pr", "ttsReady", "S", "return (async w => {" + body + "})('a')")(x => [x], { current: { allChars: chars } }, () => tts, v => String(v || ""));
  return Promise.all([run([{ id: "a", voiceId: "v" }], true), run([{ id: "a", voiceId: " " }], true), run([{ id: "a", voiceId: "v" }], false), run([], true)]).then(r => assert.deepEqual(r, [true, false, false, false]));
});
