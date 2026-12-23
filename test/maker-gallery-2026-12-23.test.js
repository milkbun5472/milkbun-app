const test = require("node:test"); const assert = require("node:assert");
const S = require("fs").readFileSync(__dirname + "/../js/maker.js", "utf8");
const F = require("fs").readFileSync(__dirname + "/../js/gen-frame.js", "utf8");
test("它画过的图：一页里能存到手机、转发到聊天", () => {
  assert.match(S, /function GalleryPage\(/);
  assert.match(S, /label: "存到手机", wk: "makerimgsave"/);
  assert.match(S, /label: "转发到聊天", wk: "makerimgsend"/);
  assert.match(S, /row\("pics", "它画过的图（"/);
});
test("app 里也能 qiu.saveImage，只认图片地址", () => {
  assert.match(F, /saveImage:function\(u,n\)\{return call\('saveImage'/);
  assert.match(S, /saveImage: async \(\[u, name\]\) => \{ u = S\(u\); if \(!\/\^data:image\\\/\/\.test\(u\)\) throw/);
  assert.match(S, /qiu\.saveImage\(图片地址, 文件名\)/);
});
