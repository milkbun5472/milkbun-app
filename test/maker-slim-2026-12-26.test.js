// 改 app 时，代码里塞着的图和字体不发给模型（她 2026-12-26：把字体塞进作品里）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/maker.js"), "utf8"), i = src.indexOf("  const FAT_RE = "), j = src.indexOf("  async function writeThin(", i);
const mk = writeThin => new Function("S", "writeThin", src.slice(i, j) + "return { slim, fatten, writeCode };")(x => String(x == null ? "" : x), writeThin);
const font = "data:font/woff2;base64," + "A".repeat(5000), pic = "data:image/png;base64," + "B".repeat(3000), small = "data:image/png;base64,abc=";
const html = `<style>@font-face{src:url(${font})}</style><img src="${pic}"><img src="${pic}"><img src="${small}">`;
test("换成记号再换回来，一字不差；同一坨只占一个号；小图不动", () => {
  const K = mk(), box = [], t = K.slim(html, box); assert.ok(t.length < 300); assert.equal(box.length, 2); assert.ok(t.includes(small)); assert.equal(K.fatten(t, box), html); assert.equal(K.slim(html, []), t, "每次换出来都一样");
});
test("发出去的要求里没有那坨；写回来的补齐；没塞东西的一个字不动", async () => {
  let got = null; const K = mk(async (p, ins, cur) => { got = { ins, cur }; return { html: cur.replace("<style>", "<style>/*改*/"), name: "x" }; });
  const r = await K.writeCode({}, "说明\n" + html + "\n要改", html, () => {}); assert.ok(!got.ins.includes("AAAAAA") && !got.cur.includes("AAAAAA") && got.ins.includes("qiu-keep/1")); assert.equal(r.html, html.replace("<style>", "<style>/*改*/")); assert.equal(r.name, "x");
  await K.writeCode({}, "说明<b>1</b>", "<b>1</b>", () => {}); assert.equal(got.ins, "说明<b>1</b>");
});
test("看代码那页也收着，存的时候放回去", () => { assert.match(src, /useState\(\(\) => slim\(init \|\| "", boxR\.current\)\)/); assert.match(src, /onSave\(fatten\(v, boxR\.current\)\)/); });
