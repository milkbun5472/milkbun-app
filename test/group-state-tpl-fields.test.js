const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("群心声卡能带自己的栏：设置里存下栏、群回复要各人交 extra、写进他那张卡、点开照群的栏", () => {
  const cm = rd("js/components.js"), app = rd("js/app.js");
  assert.strictEqual((cm.match(/stateTpl: cleanStateTpl\(\{ html: gStateTpl\.html, fields: gStateTpl\.fields \|\| \[\] \}\)/g) || []).length, 2);
  assert.ok(/"data-wk": "statetplgroupfieldnote"/.test(cm));
  assert.ok(/const gExtraHint = gExtraTpl && typeof stateExtraSpec === "function"/.test(app) && /const thoughtHint = gExtraHint \+ \(/.test(app));
  assert.ok(/extra: gExtraTpl && typeof pickStateExtra === "function" \? pickStateExtra\(gExtraTpl, item\.extra\) : null/.test(app));
  assert.ok(/if \(data\.extra\) patch\.extra = Object\.assign\(\{\}, live\.extra \|\| \{\}, data\.extra\);/.test(app));
  assert.ok(/fields: \(gt\.fields && gt\.fields\.length\) \? gt\.fields :/.test(app));
});
