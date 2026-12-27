// 她 2026-12-20：群友问小窝能不能分享头像框——整套美化导入会覆盖别的，单独出一份只带头像框的
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const c = R("components.js"), nest = R("nest.js"), app = R("app.js");
const fn = (src, name) => { const i = src.indexOf("function " + name + "("); return src.slice(i, src.indexOf("\n}\n", i) + 2); };
test("chatLookDecoOnly 只认「只有 layout.deco」的那种", () => {
  const f = new Function(fn(c, "chatLookDecoOnly") + "\nreturn chatLookDecoOnly;")();
  assert.ok(f({ layout: { deco: { ta: { frame: "iv_a" } } } }));
  assert.equal(f({ layout: { deco: {}, gap: 3 } }), null);
  assert.equal(f({ layout: { deco: {} }, skin: "qq" }), null);
});
test("设置里能单独导出/导入；整套导入碰到它只合 deco；小窝也只合 deco", () => {
  assert.match(c, /exportChatLook\(\{ layout: \{ deco: \{ \[k === "me" \? "me" : "ta"\]: d \} \} \}, who \+ "的头像框"\)/);
  assert.match(c, /const look = deco \? Object\.assign\(\{\}, cur0, \{ layout: Object\.assign\(\{\}, cur0\.layout \|\| \{\}, \{ deco:/);
  assert.match(nest, /if \(deco\) \{ props\.onPatchLook\(where, id, \{ __deco: deco \}\); return; \}/);
  assert.match(app, /patch = \{ layout: \{ \.\.\.L, deco: \{ \.\.\.\(L\.deco \|\| \{\}\), \.\.\.patch0\.__deco \} \} \};/);
});
