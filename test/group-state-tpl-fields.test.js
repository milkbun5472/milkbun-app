const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("群心声卡能带自己的栏：设置里存下栏、群回复要各人交 extra、写进他那张卡、点开照群的栏", () => {
  const cm = rd("js/components.js"), app = rd("js/app.js");
  assert.strictEqual((cm.match(/stateTpl: cleanStateTpl\(\{ html: gStateTpl\.html, fields: gStateTpl\.fields \|\| \[\] \}\)/g) || []).length, 2);
  assert.ok(/"data-wk": "statetplgroupfieldnote"/.test(cm));
  // 2026-12-22 起每人各一张（群盲盒／群那张／各人自己的），栏照各人那张要：stateTplPickGroup → gFieldsOf
  assert.ok(/gCardPick\[c\.id\] = stateTplPickGroup\(gs, settingsFor\(c\.id\)/.test(app) && /const thoughtHint = gExtraHint \+ \(/.test(app));
  assert.ok(/extra: spk && gFieldsOf\(spk\.id\) && typeof pickStateExtra === "function" \? pickStateExtra\(gFieldsOf\(spk\.id\), item\.extra\) : null, tplId:/.test(app));
  assert.ok(/if \(data\.extra\) patch\.extra = Object\.assign\(\{\}, live\.extra \|\| \{\}, data\.extra\);/.test(app));
  assert.ok(/fields: \(gt\.fields && gt\.fields\.length\) \? gt\.fields :/.test(app));
});
