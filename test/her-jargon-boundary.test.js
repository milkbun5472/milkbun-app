const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("她资料里的行话是她的，不是他的（她 2026-11-28：高中生张口就是审计行话）", () => {
  const eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
  const i = eng.indexOf("const ANTI_CLICHE = `"), seg = eng.slice(i, eng.indexOf("`;", i));
  assert.match(seg, /她资料里写的行当和经历是她的：你知道她干这个，但那一行的门道和行话你懂多少，看你自己是谁、接触过什么。/);
  assert.ok(!/审计/.test(seg), "不点名哪一行");
});
