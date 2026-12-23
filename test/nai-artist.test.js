// NAI 画师串：原样放最前，不经文字模型（她 2026-12-24）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs");
const e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
const i = e.indexOf("const NAI_TAG_SYSTEM"), j = e.indexOf("\n}\n", e.indexOf("async function naiTagsFor("));
test("画师串原样在最前；填了就不让翻标签那步写画风；没填一切照旧", async () => {
  const calls = [];
  const f = new Function("naiTagHelperProfile", "callAI", "extractJSON", e.slice(i, j + 2) + "\nreturn naiTagsFor;")(() => ({}), async (p, s, m) => { calls.push(s + JSON.stringify(m)); return '{"prompt":"1boy, solo","negative":"text"}'; }, JSON.parse);
  const A = "1.3::artist:foo_(bar)::, {{artist:baz}},\n[artist:qux], ";
  assert.equal((await f("在海边", A)).prompt, "1.3::artist:foo_(bar)::, {{artist:baz}}, [artist:qux], 1boy, solo");
  assert.match(calls[0], /output no medium, style/); assert.ok(!calls[0].includes("foo_"));
  assert.equal((await f("在海边", "")).prompt, "1boy, solo"); assert.doesNotMatch(calls[1], /output no medium/);
});
test("出图时用这个站的那一串；设置里只有 NAI 站露出这一栏", () => {
  assert.match(e, /naiTagsFor\(prompt, a\.naiArtist\)/); assert.match(ui, /isNaiImageModel\(c\.model\)\) \? row\("画师串/);
});
