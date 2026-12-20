const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("头像框那一行能直接传到小窝：打好包当选好的文件交过去", () => {
  const c = rd("js/components.js"), n = rd("js/nest.js");
  assert.ok(c.includes('"data-wk": "decotonest"') && c.includes('window.__nestPending = { kind: "look"') && c.includes('packChatLook({ layout: { deco: { [k === "me" ? "me" : "ta"]: d } } }'));
  assert.ok(n.includes("useState(() => pre && pre.file ? pre.file : null)"));
});
