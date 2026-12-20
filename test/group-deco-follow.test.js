const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("群里各人戴自己私聊的头像框：按 data-sid 挂、开关在群排版里", () => {
  const c = rd("js/components.js"), a = rd("js/app.js");
  assert.ok(c.includes("function avatarDecoCSS(d, sel)") && c.includes('"data-wk": "gdecofollow"') && c.includes('"data-sid": (!isU && m.senderId) || undefined'));
  assert.ok(a.includes("g.layout && typeof avatarDecoCSS") && a.includes('[data-me="0"][data-sid="'));
  // 一个框能出 CSS
  const i = c.indexOf("function avatarDecoCSS("); let d = 0, j = c.indexOf("{", i), k = j; for (; k < c.length; k++) { if (c[k] === "{") d++; if (c[k] === "}") { d--; if (!d) break; } }
  const f = new Function(c.slice(i, k + 1) + "; return avatarDecoCSS;")();
  const css = f({ frame: "iv_x" }, '[data-me="0"][data-sid="c1"]');
  assert.ok(css.includes('[data-wk="msg"][data-me="0"][data-sid="c1"] [data-wk="row"] > [data-wk="avatar"]::after') && css.includes('url("iv_x")'));
});
test("群里能给每个人单独设头像框，单独设的排第一", () => {
  const c = rd("js/components.js"), a = rd("js/app.js");
  assert.ok(c.includes('members.map(m => h(AvatarDecoRow, { key: m.id, who: m.name, k: "m:" + m.id') && c.includes('members: members.map(c => ({ id: c.id, name: c.remark || c.name }))'));
  assert.ok(a.includes('const own = ((g.layout.deco || {})["m:" + id]);') && a.includes("const d = _has(own) ? own : g.layout.decoFollow ?"));
});
